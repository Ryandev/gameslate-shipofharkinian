import { createEvaluationContext, layoutSlotViews, slotItemIds, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue } from './catalogue.js';
import { decodeTwoShipSnapshot, type TwoShipRawSnapshot } from './decode.js';
import { mmSnapshot } from './fixtures/snapshots.js';
import { MM_ITEM_IDS, MM_QUEST_BITS } from './ids.js';

/* MM-83: what Link carries, as slots that open what each thing does and where it came from. */

const GEAR = ['items', 'equipment', 'carried'];
const gridOf = (id: string) => {
    const layout = catalogue.inventoryLayouts.find(l => l.id === id);
    if (layout?.kind !== 'slotGrid') throw new Error(`no grid ${id}`);
    return layout;
};
const entries = [...(catalogue.itemGuide ?? []), ...catalogue.reference.flatMap(s => s.entries)];

const NO_ITEM = 0xff;
const codeOf = (id: string): number => {
    const code = Object.entries(MM_ITEM_IDS).find(([, v]) => v === id)?.[0];
    if (code === undefined) throw new Error(`the game has no item ${id}`);
    return Number(code);
};
const holding = (ids: string[], over: Partial<TwoShipRawSnapshot> = {}): GameState => {
    const codes = ids.map(codeOf);
    const invItems = [...codes, ...new Array<number>(48 - codes.length).fill(NO_ITEM)];
    return decodeTwoShipSnapshot({ ...mmSnapshot(), invItems, ...over });
};
const drawn = (grid: string, state: GameState) =>
    layoutSlotViews(gridOf(grid), state, createEvaluationContext(catalogue, state)).map(s => [s.id, s.status]);

describe('MM-83: every thing carried has a slot', () => {
    /* the core lists whatever has none as plain rows, which open nothing */
    it('leaves nothing the save can hold to the plain list', () => {
        const shown = new Set([
            ...catalogue.inventoryLayouts.flatMap(l => (l.kind === 'slotGrid' ? l.slots.flatMap(slotItemIds) : [])),
            ...catalogue.reference.flatMap(s => s.entries.flatMap(e => (e.item === undefined ? [] : [e.item]))),
        ]);
        /* in a temple, with every quest item, dungeon item and code of the game's in turn */
        const always = { sceneId: 0x1b, questItems: 0x01ffffff, dungeonItemsByte: 0x07 };
        const canHold = Object.keys(MM_ITEM_IDS).flatMap(code =>
            [0x11, 0x22, 0x23].flatMap(equipsMask => {
                const invItems = [Number(code), ...new Array<number>(47).fill(NO_ITEM)];
                return decodeTwoShipSnapshot({ ...mmSnapshot(), ...always, invItems, equipsMask, ammo: invItems.map(() => 1) }).inventory ?? [];
            }),
        );
        expect(canHold).toEqual(expect.arrayContaining(['boss_key', 'compass', 'dungeon_map', 'razor_sword', 'bombs_in_hand', 'bomb_bag']));
        expect([...new Set(canHold)].filter(id => !shown.has(id))).toEqual([]);
    });

    it('what is in hand for a while has no total beside its name, and what is kept has one (core ITEMS-81)', () => {
        expect(GEAR.map(id => gridOf(id).count !== false)).toEqual([true, true, false]);
    });

    it.each(GEAR)('each slot of %s opens what it does and where it came from', id => {
        const told = gridOf(id)
            .slots.flatMap(slotItemIds)
            .map(item => [item, entries.find(e => e.item === item)] as const);
        for (const [item, entry] of told) {
            expect([item, entry?.summary ?? entry?.notes?.[0]]).toEqual([item, expect.any(String)]);
            expect([item, entry?.where]).toEqual([item, expect.any(String)]);
        }
    });

    it('a guide entry needs only items the pack knows', () => {
        const known = new Set(catalogue.items.map(i => i.id));
        expect(entries.flatMap(e => e.needs ?? []).filter(i => !known.has(i))).toEqual([]);
    });
});

describe('MM-84: nothing stands on Items twice', () => {
    it('a bottle is counted on its card; one whose contents the save names has a slot as well', () => {
        const EMPTY = 0x12;
        const state = decodeTwoShipSnapshot({
            ...mmSnapshot(),
            invItems: [...new Array<number>(18).fill(NO_ITEM), EMPTY, codeOf('spring_water'), ...new Array<number>(28).fill(NO_ITEM)],
        });
        expect(state.counters?.['bottlesOwned']).toBe(2);
        expect(state.inventory).toContain('spring_water');
        expect(state.inventory).not.toContain('bottle');
    });

    it('the Boss Key, Dungeon Map and Compass are cards, in no slot of a grid', () => {
        const slots = catalogue.inventoryLayouts.flatMap(l =>
            l.kind === 'slotGrid' ? l.slots.flatMap(slotItemIds) : [],
        );
        expect(slots.filter(id => ['boss_key', 'dungeon_map', 'compass'].includes(id))).toEqual([]);
        expect(new Set(slots).size).toBe(slots.length);
    });
});

describe('MM-83: what is drawn', () => {
    it('the items, held or still to find', () => {
        const slots = new Map(drawn('items', holding(['hookshot', 'bombs'])).map(([id, s]) => [id, s]));
        expect(slots.size).toBe(15);
        expect([...slots].filter(([, s]) => s === 'collected').map(([id]) => id)).toEqual(['bombs', 'hookshot']);
    });

    /* equips.equipment: the sword in the low nibble, the shield in the next, from 1 */
    it.each([
        [0x11, 'kokiri_sword', 'heros_shield'],
        [0x12, 'razor_sword', 'heros_shield'],
        [0x23, 'gilded_sword', 'mirror_shield'],
    ])('one slot for the sword and one for the shield: %i', (equipsMask, sword, shield) => {
        const slots = drawn('equipment', holding([], { equipsMask, equippedBtn0: NO_ITEM }));
        expect(slots.slice(0, 2)).toEqual([
            [sword, 'collected'],
            [shield, 'collected'],
        ]);
    });

    it('what is only carried for a while is there while it is held, and never missing', () => {
        expect(drawn('carried', holding([]))).toEqual([]);
        expect(drawn('carried', holding(['swamp_title_deed', 'zora_egg']))).toEqual([
            ['swamp_title_deed', 'collected'],
            ['zora_egg', 'collected'],
        ]);
    });

    /* form 0 is the Fierce Deity, 4 Link as himself; no slot of the save's holds the sword */
    it.each([
        [0, true],
        [4, false],
    ])('the Fierce Deity’s sword is there while his mask is worn: form %i', (playerForm, there) => {
        const slots = drawn('equipment', holding([], { playerForm })).map(([id]) => id);
        expect(slots.includes('fierce_deity_sword')).toBe(there);
    });

    it('the half-learnt lullaby goes once the whole song is known', () => {
        const [half, whole] = ['song_lullaby_intro', 'song_goron_lullaby'].map(song => {
            const bit = MM_QUEST_BITS.find(([, id]) => id === song)?.[0];
            if (bit === undefined) throw new Error(`no quest bit for ${song}`);
            return 1 << bit;
        });
        const at = (questItems: number) => drawn('carried', holding([], { questItems }));
        expect(at(half ?? 0)).toEqual([['song_lullaby_intro', 'collected']]);
        expect(at((half ?? 0) | (whole ?? 0))).toEqual([]);
    });
});
