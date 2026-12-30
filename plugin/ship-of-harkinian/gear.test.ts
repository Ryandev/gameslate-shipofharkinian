import { createEvaluationContext, layoutSlotViews, slotItemIds, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { decodeSohSnapshot, type SohRawSnapshot } from './decode.js';
import { sohSnapshot } from './fixtures/snapshots.js';
import { OOT_ITEM_IDS } from './ids.js';
import { catalogue } from './pack.js';
import { IN_HAND_GRID } from '../zelda/in-hand.js';

/* OOT-87: what Link carries, as slots that open what each thing does and where it came from. */

const GRIDS = ['items', 'equipment', 'carried'];
const gridOf = (id: string) => {
    const layout = catalogue.inventoryLayouts.find(l => l.id === id);
    if (layout?.kind !== 'slotGrid') throw new Error(`no grid ${id}`);
    return layout;
};
const slotIds = GRIDS.flatMap(id => gridOf(id).slots.flatMap(slotItemIds));
const refEntries = catalogue.reference.flatMap(s => s.entries);
const entries = [...(catalogue.itemGuide ?? []), ...refEntries];

const NO_ITEM = 0xff;
const save = (over: Partial<SohRawSnapshot> = {}): GameState =>
    decodeSohSnapshot({ ...sohSnapshot(), invEquipment: 0, invUpgrades: 0, questItems: 0, invItems: bag(), ...over });
const bag = (...codes: number[]) => [...codes, ...new Array<number>(24 - codes.length).fill(NO_ITEM)];
const codeOf = (id: string): number => {
    const code = Object.entries(OOT_ITEM_IDS).find(([, v]) => v === id)?.[0];
    if (code === undefined) throw new Error(`the game has no item ${id}`);
    return Number(code);
};
const drawn = (grid: string, state: GameState) =>
    layoutSlotViews(gridOf(grid), state, createEvaluationContext(catalogue, state)).map(s => s.id);

describe('OOT-87: every thing carried has a slot', () => {
    it('leaves nothing the save can hold to the plain list', () => {
        const shown = new Set([...slotIds, ...[IN_HAND_GRID, 'locks_ahead'].flatMap(id => gridOf(id).slots.flatMap(slotItemIds)), ...refEntries.flatMap(e => (e.item === undefined ? [] : [e.item]))]);
        /* in a dungeon, with every quest item, dungeon item and piece of equipment, and each code in turn */
        const always = { sceneNum: 0, questItems: 0x00ffffff, dungeonItemsByte: 0x07, invEquipment: 0xffff };
        const canHold = [
            ...Object.keys(OOT_ITEM_IDS).map(code => ({ invItems: bag(Number(code)), ammo: bag().map(() => 1) })),
            ...[0, 1].map(bgsFlag => ({ bgsFlag })),
            ...[1, 2, 3].map(level => ({ invUpgrades: (level << 6) | (Math.min(level, 2) << 9) })),
        ].flatMap(over => save({ ...always, ...over }).inventory ?? []);
        expect(canHold).toEqual(
            expect.arrayContaining(['boss_key', 'giants_knife', 'claim_check', 'gerudo_mask', 'blue_fire', 'golden_scale', 'bombs_in_hand', 'bomb_bag']),
        );
        expect([...new Set(canHold)].filter(id => !shown.has(id))).toEqual([]);
    });

    it.each(GRIDS)('each slot of %s opens what it does and where it came from', id => {
        for (const item of gridOf(id).slots.flatMap(slotItemIds)) {
            const entry = entries.find(e => e.item === item);
            expect([item, entry?.summary]).toEqual([item, expect.any(String)]);
            expect([item, entry?.where]).toEqual([item, expect.any(String)]);
        }
    });

    it('nothing has two slots', () => expect(new Set(slotIds).size).toBe(slotIds.length));

    it('an entry needs only items the pack knows', () => {
        const known = new Set(catalogue.items.map(i => i.id));
        expect(entries.flatMap(e => e.needs ?? []).filter(i => !known.has(i))).toEqual([]);
    });
});

describe('OOT-87: what is drawn', () => {
    it('what is carried for a while is there while it is held, and never missing', () => {
        expect(drawn('carried', save())).toEqual([]);
        const held = ['zeldas_letter', 'eyeball_frog'];
        expect(drawn('carried', save({ invItems: bag(...held.map(codeOf)) }))).toEqual(held);
    });

    it('what is in hand for a while has no total beside its name, and what is kept has one (core ITEMS-81)', () => {
        expect(GRIDS.map(id => gridOf(id).count !== false)).toEqual([true, true, false]);
    });

    const LONG_SWORD = 0x0004;
    it.each([
        ['neither', {}, 'biggoron_sword'],
        ['the knife', { invEquipment: LONG_SWORD, bgsFlag: 0 }, 'giants_knife'],
        ['the sword', { invEquipment: LONG_SWORD, bgsFlag: 1 }, 'biggoron_sword'],
    ])('one slot for the two long swords: %s', (_, over, want) => {
        const long = drawn('equipment', save(over)).filter(id => ['giants_knife', 'biggoron_sword'].includes(id));
        expect(long).toEqual([want]);
    });
});
