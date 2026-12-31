import type { TwoShipRawSnapshot } from './decode.js';
import { decodeTwoShipSnapshot } from './decode.js';
import { MM_ITEM_IDS } from './ids.js';
import {
    createEvaluationContext,
    evaluate,
    getCollectibleStatus,
    getMissionStatus,
    isPinCollected,
    isPinHidden,
    spoilerProblems,
} from '@mabelguide/sdk';
import { TimelineViewSchema, variantShuffling, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { alwaysDrawn } from '../testing/always-drawn.js';
import { NAMED_FROM_THE_START } from '../testing/named-from-the-start.js';
import { catalogue, shortMaskName } from './catalogue.js';
import { MM_BOSS_REMAINS, MM_MASK_GUIDE, MM_PAUSE_MASK_GRID_24 } from './data/masks.js';
import { MM_OCARINA_SONGS } from './data/songs.js';
import { MM_BOMBER_SCHEDULE } from './data/bombers.js';
import { whatIsLeft, whenOf } from './schedule.js';
import { ITEM_TEXT } from './data/manual-text.js';
import { countedRewardsInProse, entriesOf } from '../zelda/entry-prose.js';
import pack from './pack.js';
import { twoShipPlugin } from './source.js';
import { mmChestSet, mmWeekEvent } from '../zelda/live.js';
import { MM_SCENES } from '../zelda/tools/data/mm-scenes.js';

function snapshot(overrides: Partial<TwoShipRawSnapshot> = {}): TwoShipRawSnapshot {
    return {
        timestamp: 0,
        frame: 0,
        gameMode: 0,
        hasValidSave: true,
        saveType: 0,
        isFirstCycle: 0,
        day: 1,
        isNight: 0,
        timeU16: 0x8000,
        playerForm: 4,
        equippedMask: 0,
        sceneId: 0x6f,
        roomId: 0,
        pauseState: 0,
        csState: 0,
        health: 48,
        healthCapacity: 48,
        magicLevel: 1,
        magic: 48,
        magicCapacity: 48,
        rupees: 0,
        equipsMask: 0,
        equippedBtn0: 0xff,
        invItems: Array<number>(48).fill(0xff),
        invUpgrades: 0,
        owlActivationFlags: 0,
        skullTokenCount: 0,
        dungeonFairies: [0, 0, 0, 0],
        returnsToFirstDay: 0,
        questItems: 0,
        dungeonItemsByte: 0,
        smallKeys: 0,
        strayFairies: 0,
        doubleDefense: 0,
        weekEventReg: Array<number>(100).fill(0),
        pos: null,
        yawU16: 0,
        ...overrides,
    };
}

/* The items a decoded state holds; these snapshots are in play, so the list is read. */
function held(s: GameState): string[] {
    if (!s.inventory) throw new Error('an in-play snapshot reads the inventory');
    return s.inventory;
}

/** Everything the decoder can put in `inventory`, across item/mask slots and quest bits. */
function emittableItemIds(): Set<string> {
    const ids = new Set<string>();
    const codes = Object.keys(MM_ITEM_IDS).map(Number);
    for (let i = 0; i < codes.length; i += 48) {
        const chunk = codes.slice(i, i + 48);
        const invItems = [...chunk, ...Array<number>(48 - chunk.length).fill(0xff)];
        held(decodeTwoShipSnapshot(snapshot({ invItems, ammo: Array<number>(24).fill(1) }))).forEach(id => ids.add(id));
    }
    held(decodeTwoShipSnapshot(snapshot({ questItems: 0x01ffffff }))).forEach(id =>
        ids.add(id),
    );
    /* sword/shield levels live in equipsMask nibbles; dungeon items in dungeonItemsByte */
    for (const equipsMask of [0x01, 0x02, 0x03, 0x10, 0x20]) {
        held(decodeTwoShipSnapshot(snapshot({ equipsMask }))).forEach(id => ids.add(id));
    }
    held(decodeTwoShipSnapshot(snapshot({ dungeonItemsByte: 0x07 }))).forEach(id =>
        ids.add(id),
    );
    return ids;
}

/** The week events with these bits set, as [index, mask]. */
function week(...bits: Array<readonly [number, number]>): number[] {
    const reg = Array<number>(100).fill(0);
    for (const [i, m] of bits) reg[i] = (reg[i] ?? 0) | m;
    return reg;
}

/* Everyone in the notebook, the mountains seen, and every item held: nothing left to hold back. */
const EVERYTHING_MET: GameState = (() => {
    const state = decodeTwoShipSnapshot(
        snapshot({ day: 1, weekEventReg: week([66, 0xff], [67, 0xff], [68, 0x0f], [0, 0x20]) }),
    );
    return { ...state, inventory: [...pack.catalogue.items.map(i => i.id), ...emittableItemIds()] };
})();

describe('2ship2harkinian pack ↔ decoder', () => {
    /* Regression guard: an undeclared variant withholds every curated hint. */
    /* No randomizer support (2026-12-12): a randomizer save is shuffled, never plain. */
    it('MM-90: a randomizer is told as shuffled; a save type the pack does not know is unknown', () => {
        const shuffling = (saveType: number) =>
            variantShuffling(decodeTwoShipSnapshot(snapshot({ saveType })), pack.catalogue);
        expect([0, 1, 2].map(shuffling)).toEqual(['plain', 'shuffled', 'unknown']);
        const moved = (saveType: number) => decodeTwoShipSnapshot(snapshot({ saveType })).flags['things_moved'];
        expect([0, 1, 2].map(moved)).toEqual([false, true, true]);
    });

    it('every catalogue item is an id the decoder can emit', () => {
        const emittable = emittableItemIds();
        expect(pack.catalogue.items.map(i => i.id).filter(id => !emittable.has(id))).toEqual([]);
    });

    it('every catalogue counter is emitted by the decoder, somewhere', () => {
        const words = (n: number) => new Array<number>(n).fill(0);
        const sceneFlags = { chests: words(120), collect: words(120), switches: words(240), clears: words(120) };
        /* Clock Town, each temple, and the two Spider Houses: some counts are one place's alone, and some a
         * randomizer's (MM-91) */
        const [PLAIN, RANDOMIZER] = [0, 1];
        const emitted = new Set(
            [0x6f, 0x1b, 0x21, 0x49, 0x16, 0x27, 0x28].flatMap(sceneId =>
                [PLAIN, RANDOMIZER].flatMap(saveType => {
                    const at = snapshot({ sceneId, sceneFlags, skullTokenCount: 0, saveType });
                    return Object.keys(decodeTwoShipSnapshot(at).counters ?? {});
                }),
            ),
        );
        expect(pack.catalogue.counters.map(c => c.id).filter(id => !emitted.has(id))).toEqual([]);
    });

    it('decodes owl statue bits into the owls flag set the checklist reads', () => {
        /* bit 4 = Clock Town, bit 9 = Stone Tower */
        const state = decodeTwoShipSnapshot(snapshot({ owlActivationFlags: (1 << 4) | (1 << 9) }));
        const owls = pack.catalogue.collectibles.find(c => c.id === 'owl_statues')?.entries ?? [];
        const byLoc = (loc: string) => {
            const e = owls.find(o => o.locationId === loc);
            if (!e) throw new Error(`no owl for ${loc}`);
            return getCollectibleStatus(e, state);
        };
        expect(byLoc('south_clock_town')).toBe('collected');
        expect(byLoc('stone_tower')).toBe('collected');
        expect(byLoc('woodfall')).toBe('missing');
    });

    it('MM-14: names each Owl Statue row by its place, the set naming the statue', () => {
        const set = pack.catalogue.collectibles.find(c => c.id === 'owl_statues');
        expect(set?.noun).toBe('Owl Statue');
        const names = (set?.entries ?? []).map(e => e.name);
        expect(names).toContain('Woodfall');
        expect(names.filter(n => /owl/i.test(n))).toEqual([]);
    });

    it('computes the 3-day status strip and Bombers timeline', () => {
        const state = decodeTwoShipSnapshot(snapshot({ day: 3, isNight: 1 }));
        const strip = pack.ui?.statusStrip?.(state);
        expect(strip?.label).toBe('Final Night');
        expect(strip?.tone).toBe('warning');
        expect(pack.ui?.timelines?.(state)?.map(t => t.id)).toEqual(['bombers_notebook']);
    });

    /* MM-10: the reward on its own line, never the detail's first sentence */
    it("gives each Bombers' Notebook entry its reward apart from how to get it", () => {
        const [bombers] = pack.ui?.timelines?.(EVERYTHING_MET) ?? [];
        const entries = bombers?.entries ?? [];
        expect(entries.length).toBe(MM_BOMBER_SCHEDULE.length);
        for (const event of MM_BOMBER_SCHEDULE) {
            const entry = entries.find(e => e.id === event.id);
            expect(entry?.reward).toBe(event.rewardLabel);
            expect(entry?.detail).toBe(whatIsLeft(event, EVERYTHING_MET).summary);
        }
        expect(TimelineViewSchema.safeParse(bombers).success).toBe(true);
    });

    /* MM-13: the place, the needs and the reward each on its own line, not in the title or detail */
    describe("a Bombers' Notebook entry's Where and Needs lines", () => {
        const entries = pack.ui?.timelines?.(EVERYTHING_MET)[0]?.entries ?? [];
        const entry = (id: string) => {
            const found = entries.find(e => e.id === id);
            if (!found) throw new Error(`no notebook entry ${id}`);
            return found;
        };

        it('MM-13: gives the place on the Where line, the time alone above it', () => {
            expect(entries.length).toBe(MM_BOMBER_SCHEDULE.length);
            for (const event of MM_BOMBER_SCHEDULE) {
                expect(entry(event.id).where).toBe(event.locationLabel);
                expect(entry(event.id).when).toContain(whenOf(event));
                expect(entry(event.id).when).not.toContain(event.locationLabel);
            }
        });

        it('MM-13: names no reward in a title', () => {
            const parts = (reward: string) => reward.split(/\s*&\s*/);
            const repeating = MM_BOMBER_SCHEDULE.filter(ev =>
                parts(ev.rewardLabel).some(r => ev.title.includes(r)),
            ).map(ev => ev.title);
            expect(repeating).toEqual([]);
        });

        it.each([
            ['anju_kafei_talk', "Kafei's Mask"],
            ['romani_practice', 'Powder Keg'],
            ['anju_midnight_letter', 'Room Key'],
            ['sakon_robbery', 'sword'],
            ['romani_aliens', 'Inverted Song of Time'],
            ['kamaro_dance', 'Song of Healing'],
            ['guru_guru_laundry', 'Human form'],
            ['cucco_shack_grog', 'Bremen Mask'],
            ['mountain_smithy_gilded', 'Gold Dust'],
            ['kafei_pendant_day2', 'letter to Kafei'],
            ['cremia_milk_escort', 'barn defended'],
            ['milk_bar_gorman_troupe', "Romani's Mask"],
        ])('MM-13: %s needs %s, on its Needs line only', (id, need) => {
            const e = entry(id);
            expect(e.needsText).toContain(need);
            expect(`${e.title} ${e.detail ?? ''}`).not.toContain(need);
        });
    });

    /* Regression: an unread inventory read as "0/20 masks" in the notebook and to the AI. */
    it('claims no mask counts or rewards when the inventory is not read', () => {
        const invItems = [0x37, ...Array<number>(47).fill(0xff)]; /* Kafei's Mask */
        const read = decodeTwoShipSnapshot(snapshot({ day: 2, invItems, weekEventReg: week([66, 0x80]) }));
        const { inventory: _unread, ...unread } = read;
        const aroma = (state: GameState) =>
            pack.ui
                ?.timelines?.(state)[0]
                ?.entries.find(e => e.id === 'kafeis_mask_aroma')?.status;
        expect(aroma(read)).toBe('done');
        expect(aroma(unread)).toBeDefined();
        expect(aroma(unread)).not.toBe('done');
        expect(pack.ui?.timelines?.(read)[0]?.subtitle).toMatch(/1\/24 masks/);
        expect(pack.ui?.timelines?.(unread)[0]?.subtitle ?? '').not.toMatch(/masks/);
        expect((pack.describeState?.(read) ?? []).join('\n')).toMatch(/1\/24 masks/);
        expect((pack.describeState?.(unread) ?? []).join('\n')).not.toMatch(/masks|Giants/);
    });

    /* Regression: the notebook said "0/20 masks" (forms left out) while Items' Masks grid said "1/24" */
    it('MM-11: counts masks as the Masks grid does, the forms included', () => {
        const invItems = [0x37, 0x32, ...Array<number>(46).fill(0xff)]; /* Kafei's Mask, Deku Mask */
        const state = decodeTwoShipSnapshot(snapshot({ day: 2, invItems }));
        const grid = catalogue.inventoryLayouts.find(l => l.id === 'masks');
        if (grid?.kind !== 'slotGrid') throw new Error('no Masks grid');
        const held = grid.slots.filter(id => typeof id === 'string' && state.inventory?.includes(id));
        expect(held).toHaveLength(2);
        const count = `${held.length}/${grid.slots.length} masks`;
        expect(count).toBe('2/24 masks');
        expect(pack.ui?.timelines?.(state)[0]?.subtitle).toContain(count);
        expect((pack.describeState?.(state) ?? []).join('\n')).toContain(count);
    });

    it('derives chapter steps from songs and remains', () => {
        const state = decodeTwoShipSnapshot(snapshot());
        const ctx = createEvaluationContext(pack.catalogue, state);
        const woodfall = pack.catalogue.missions.find(m => m.id === 'woodfall');
        if (!woodfall) throw new Error('missing woodfall chapter');
        expect(getMissionStatus(woodfall, state, ctx)).toBe('active');
    });
});

describe('shortMaskName', () => {
    it.each([
        ['Mask of Truth', 'Truth'],
        ['Mask of Scents', 'Scents'],
        ["Postman's Hat", 'Postman'],
        ['Deku Mask', 'Deku'],
        ['Fierce Deity Mask', 'Fierce Deity'],
    ])('%s → %s', (name, short) => expect(shortMaskName(name)).toBe(short));
});

describe('2ship2harkinian clock', () => {
    it('reads the clock from the counters', () => {
        const state = {
            ...decodeTwoShipSnapshot(snapshot()),
            counters: { clockMinutes: 6 * 60 + 30 },
        };
        expect(pack.ui?.statusStrip?.(state)?.detail).toBe('6:30 AM');
    });

    /* Regression: on the title the notebook timed its events and the AI was told "it is Day 1" */
    it('times no notebook event and tells the AI no day on the title or file select', () => {
        for (const gameMode of [1, 2]) {
            const state = decodeTwoShipSnapshot(snapshot({ gameMode, day: 2 }));
            expect(pack.ui?.timelines?.(state)).toEqual([]);
            expect((pack.describeState?.(state) ?? []).join('\n')).not.toMatch(/Day|Night|moon/);
        }
        const play = decodeTwoShipSnapshot(snapshot({ day: 2 }));
        expect(pack.ui?.timelines?.(play)).toHaveLength(1);
        expect((pack.describeState?.(play) ?? []).join('\n')).toMatch(/it is Day 2/);
    });

    /* Regression: after the moon crash (save day 4) the strip fell back to "Day 1" from the clock alone */
    it('shows no day once the moon has crashed', () => {
        const crashed = decodeTwoShipSnapshot(snapshot({ day: 4 }));
        expect(crashed).not.toHaveProperty('difficulty');
        expect(pack.ui?.statusStrip?.({ ...crashed, counters: { clockMinutes: 6 * 60 } })).toBeNull();
        expect(pack.ui?.timelines?.(crashed)).toEqual([]);
    });

    it('shows no clock on the title or file-select screen', () => {
        const state = { ...decodeTwoShipSnapshot(snapshot()), counters: { clockMinutes: 0 } };
        expect(pack.ui?.statusStrip?.({ ...state, phase: 'menu' })).toBeNull();
        expect(pack.ui?.statusStrip?.({ ...state, phase: 'title' })).toBeNull();
        expect(pack.ui?.statusStrip?.({ ...state, phase: 'in_stage' })).not.toBeNull();
    });
});

describe('2ship2harkinian pin rules', () => {
    const rules = pack.catalogue.pinRules;
    const at = (locationId: string, over: Partial<TwoShipRawSnapshot> = {}) => ({
        ...decodeTwoShipSnapshot(snapshot(over)),
        locationId,
    });

    it('marks an owl statue activated from the owls flag set', () => {
        const pin = { id: 'owl', label: 'Owl Statue' };
        expect(isPinCollected(pin, rules, at('woodfall', { owlActivationFlags: 1 << 6 }))).toBe(
            true,
        );
        expect(isPinCollected(pin, rules, at('woodfall', { owlActivationFlags: 1 << 4 }))).toBe(
            false,
        );
    });

    it('marks temple stray fairies once that temple has 15', () => {
        const pin = { id: 'f', label: 'Stray Fairy (Room 2)' };
        const state = { ...at('snowhead_temple'), counters: { fairiesSnowhead: 15 } };
        expect(isPinCollected(pin, rules, state)).toBe(true);
        expect(isPinCollected(pin, rules, { ...state, locationId: 'woodfall_temple' })).toBe(false);
    });

    /* MM-24, MM-25: the full count ticks them all, as a map built before 0.8.18 needs; short of
     * it only the pin's own flag does, and a plain Skulltula in a Spider House never */
    it.each([
        ['Stray Fairy (in a pot)', 'snowhead_temple', 'fairiesSnowhead', 15],
        ['Gold Skulltula (in a pot)', 'swamp_spider_house', 'swampSkulltulas', 30],
        ['Gold Skulltula', 'oceanside_spider_house', 'oceanSkulltulas', 30],
    ])('ticks %s in %s at the full count, or by its own flag', (label, place, counter, total) => {
        const own = { id: 'p', label, collectedBy: { bit: { set: 'chests', index: 0, mask: 1 } } };
        const having = (n: number, byte: number) => ({
            ...at(place),
            counters: { [counter]: n },
            flagSets: { chests: [byte] },
        });
        expect(isPinCollected(own, rules, having(total, 0))).toBe(true);
        expect(isPinCollected(own, rules, having(total - 1, 0))).toBe(false);
        expect(isPinCollected(own, rules, having(1, 1))).toBe(true);
        expect(isPinCollected({ id: 's', label: 'Skulltula' }, rules, having(total, 1))).toBe(false);
    });

    it('moves Koume between Woods of Mystery rooms by day', () => {
        const koume7 = { id: 'act_r7_1', label: 'Koume' };
        const koume3 = { id: 'act_r3_1', label: 'Koume' };
        const day2 = { ...at('woods_of_mystery'), difficulty: 'night_2' };
        expect(isPinHidden(koume7, rules, day2)).toBe(true);
        expect(isPinHidden(koume3, rules, day2)).toBe(false);
        expect(isPinHidden({ id: 'act_r1_0', label: 'Monkey' }, rules, day2)).toBe(false);
    });

    it('marks an item chest opened once its item is held', () => {
        const pin = { id: 'c', label: 'Hookshot Chest' };
        const at_ = at('pirates_fortress');
        expect(isPinCollected(pin, rules, { ...at_, inventory: ['hookshot'] })).toBe(true);
        expect(isPinCollected(pin, rules, { ...at_, inventory: [] })).toBe(false);
    });
});

/* Live, 2026-11-30: MM's opening read as gameplay between its scripted shots, because csCtx alone
 * doesn't run them. Builds that read Player_InBlockingCsMode's fields report them. */
describe('the phase when the player has no control', () => {
    it.each([
        ['a screen transition', { inTransition: true, playerInCutscene: true }, 'loading'],
        ['a scripted scene csCtx misses', { playerInCutscene: true }, 'cutscene'],
        ['control', { inTransition: false, playerInCutscene: false }, 'in_stage'],
        ['a build that reads neither (2Ship PC today)', {}, 'in_stage'],
    ])('%s', (_, flags, phase) => {
        expect(decodeTwoShipSnapshot(snapshot({ hasValidSave: true, ...flags })).phase).toBe(phase);
    });
});

describe('2ship2harkinian wrapper gaps', () => {
    /* a wrapper from before contract 4 sends no chests:<scene>: the daemon fills them by prefix */
    it("lists the chests' prefix, which every scene's chest set starts with", () => {
        const prefixes = twoShipPlugin.wrapperMayOmit?.flagSetPrefixes ?? [];
        expect(prefixes.some(p => mmChestSet(0x6f).startsWith(p))).toBe(true);
    });

    it("MM-23: lists the sets a wrapper from before 0.8.18 doesn't send", () => {
        expect(twoShipPlugin.wrapperMayOmit?.flagSets).toEqual(
            expect.arrayContaining(['chests', 'collect', 'switches', 'weekEvents']),
        );
    });
});

describe("MM-29, MM-30: the sets the fog and the enemies' pins read", () => {
    it('are declared, and an older wrapper may leave them out: every room drawn, every pin kept', () => {
        const sets = ['clears', 'dungeonItems', 'rooms'];
        expect(twoShipPlugin.wrapperMayOmit?.flagSets).toEqual(expect.arrayContaining(sets));
        expect(catalogue.flagSets).toEqual(expect.arrayContaining(sets));
    });
});

describe("an entry's facts, labelled and apart (design rule 10, 2026-12-16)", () => {
    const mission = (id: string) => {
        const m = catalogue.missions.find(x => x.id === id);
        if (!m) throw new Error(`no mission ${id}`);
        return m;
    };

    /* the design audit's M5: the reward was the title, the place and needs one detail line */
    it.each<[string, string, string | undefined, string, string]>([
        ['fairy_clock_town', 'Clock Town’s fountain', 'North Clock Town', 'The town’s Stray Fairy: in the Laundry Pool by day, in East Clock Town by night', "Magic Meter & Great Fairy's Mask"],
        ['fairy_woodfall', 'Woodfall’s fountain', 'Woodfall, outside the temple', 'The 15 Stray Fairies of Woodfall Temple', 'Great Spin Attack'],
        ['fairy_stone_tower', 'Stone Tower’s fountain', 'Ikana Canyon', 'The 15 Stray Fairies of Stone Tower Temple', "Great Fairy's Sword"],
        ['spider_swamp', 'Clear the Swamp Spider House', undefined, '30 Gold Skulltulas', 'Mask of Truth'],
        ['spider_ocean', 'Clear the Oceanside Spider House', undefined, '30 Gold Skulltulas, claimed on Day 1', "Giant's Wallet"],
    ])('MM-17: %s is titled %s, with its Where, Needs and Reward lines and no detail', (id, title, where, needs, reward) => {
        const m = mission(id);
        expect(m.title).toBe(title);
        expect(m.where).toBe(where);
        expect(m.needsText).toBe(needs);
        expect(m.reward).toBe(reward);
        expect(m.detail).toBeUndefined();
    });

    it('MM-18: gives no gated name away in always-drawn text', () =>
        expect(spoilerProblems(alwaysDrawn(catalogue), { allowedNames: NAMED_FROM_THE_START })).toEqual([]));

    const entries = [...entriesOf(catalogue.reference ?? []), ...(catalogue.itemGuide ?? [])];

    it('MM-08: the bank gives its rewards one tier a line, the rupees deposited first', () => {
        const bank = entries.find(e => e.id === 'bank_and_smithy_tiers');
        expect(bank?.where).toMatch(/West Clock Town/);
        expect(bank?.reward).toEqual([
            { count: 200, text: "Adult's Wallet (200 max)" },
            { count: 5000, text: 'Piece of Heart' },
        ]);
    });

    it('MM-08: no Ref entry or mask lists rewards by count in its prose', () => {
        expect(entries.length).toBeGreaterThan(0);
        expect(countedRewardsInProse(entries)).toEqual([]);
    });

    it('MM-15: the forms are drawn with their masks, as Items draws them', () => {
        const forms = (catalogue.reference ?? []).find(s => s.id === 'how_to_play')?.entries.filter(e => e.item);
        expect(forms?.map(e => e.item)).toEqual([
            'deku_mask',
            'goron_mask',
            'zora_mask',
            'fierce_deity_mask',
        ]);
        expect(forms?.every(e => e.summary)).toBe(true);
    });

    it('MM-15: the Gilded Sword gives its Where and Needs apart, not one arrow sentence', () => {
        const sword = entries.find(e => e.id === 'smithy_gilded_sword');
        expect(sword?.item).toBe('gilded_sword');
        expect(sword?.where).toMatch(/Mountain Smithy/);
        expect(sword?.needsText).toMatch(/Razor Sword.*Gold Dust/);
        expect(entries.flatMap(e => e.rows ?? []).filter(r => /->|→/.test(r.detail))).toEqual([]);
    });

    it("MM-09: a mask's slot opens its Where and Needs lines, not one line of prose", () => {
        const guide = catalogue.itemGuide ?? [];
        /* the masks, the remains, then the manual's items (2026-12-21) */
        const remains = MM_BOSS_REMAINS.map(r => r.id);
        expect(guide.map(e => e.item)).toEqual([...MM_PAUSE_MASK_GRID_24, ...remains, ...Object.keys(ITEM_TEXT)]);
        expect(catalogue.items.filter(i => i.source && guide.some(e => e.item === i.id))).toEqual([]);
        const geros = guide.find(e => e.id === 'don_geros_mask');
        expect(geros?.where).toBe('Mountain Village · Any Day');
        expect(geros?.needs).toEqual(['goron_mask']);
        expect(guide.find(e => e.id === 'captains_hat')?.needs).toEqual(['song_sonata', 'heros_bow']);
        expect(guide.find(e => e.id === 'great_fairys_mask')?.needsText).toBe('Human Form');
        expect(guide.filter(e => /require|\(human form\)/i.test(e.where ?? '')).map(e => e.id)).toEqual([]);
    });
});

describe('what the Song of Time does not undo', () => {
    const status = (id: string, state: GameState) => {
        const m = catalogue.missions.find(x => x.id === id);
        if (!m) throw new Error(`no mission ${id}`);
        return getMissionStatus(m, state, createEvaluationContext(catalogue, state));
    };
    const holding = (...codes: number[]) => ({ invItems: [...codes, ...Array<number>(48 - codes.length).fill(0xff)] });
    const code = (id: string) => Number(Object.entries(MM_ITEM_IDS).find(([, v]) => v === id)?.[0]);

    it.each<[string, Partial<TwoShipRawSnapshot>]>([
        ['fairy_clock_town', holding(code('great_fairys_mask'))],
        ['fairy_woodfall', { weekEventReg: week([23, 0x02]) }],
        ['fairy_snowhead', { magicLevel: 2 }],
        ['fairy_great_bay', { doubleDefense: 1 }],
        ['fairy_stone_tower', holding(code('great_fairys_sword'))],
    ])('MM-52: %s stays done by what she gave, with no fairy held in the new cycle', (id, rewarded) => {
        const fairies = { dungeonFairies: [0, 0, 0, 0] as [number, number, number, number] };
        expect(status(id, decodeTwoShipSnapshot(snapshot({ ...fairies, ...rewarded })))).toBe('done');
        expect(status(id, decodeTwoShipSnapshot(snapshot(fairies)))).toBe('active');
        /* all fifteen in hand is not yet her reward */
        const carried = decodeTwoShipSnapshot(snapshot({ dungeonFairies: [15, 15, 15, 15] }));
        expect(status(id, carried)).toBe('active');
    });

    it.each(['woodfall', 'snowhead', 'great_bay', 'stone_tower'])(
        'MM-52: with all 15 of %s in hand only the walk to her fountain is left to do',
        id => {
            const left = (n: number) => {
                const state = decodeTwoShipSnapshot(snapshot({ dungeonFairies: [n, n, n, n] }));
                const ctx = createEvaluationContext(catalogue, state);
                const steps = catalogue.missions.find(m => m.id === `fairy_${id}`)?.steps ?? [];
                expect(steps.map(s => s.id)).toEqual(['way_in', 'find', 'return']);
                return steps.filter(s => evaluate(s.done, state, ctx) !== 'met').map(s => s.id);
            };
            expect(left(0)).toEqual(['way_in', 'find', 'return']);
            expect(left(14)).toEqual(['find', 'return']);
            expect(left(15)).toEqual(['return']);
        },
    );

    /* scenes by the decomp's numbers; the trials' bits are set by their entrance scenes' own scripts */
    it('MM-53: the last quest is done while Link is on the moon, and for good once in a trial', () => {
        const remains = { questItems: 0b1111 };
        const moon = (over: Partial<TwoShipRawSnapshot>) =>
            status('moon', decodeTwoShipSnapshot(snapshot({ ...remains, ...over })));
        expect(moon({})).toBe('active');
        expect([0x67, 0x2a, 0x3f, 0x47, 0x66, 0x0b].map(sceneId => moon({ sceneId }))).toEqual(Array(6).fill('done'));
        expect([0x10, 0x20, 0x40].map(m => moon({ weekEventReg: week([3, m]) }))).toEqual(Array(3).fill('done'));
    });

    /* z64save.h calls these three unused, and the scenes' files agree: no way in starts the script
     * that would set them, so a condition on one never comes true */
    it.each([
        ['ENTERED_IKANA_CASTLE', 2, 0x01],
        ['ENTERED_PIRATES_FORTRESS_EXTERIOR', 3, 0x01],
        ['ENTERED_THE_MOON', 3, 0x08],
    ])('MM-53: nothing waits on %s, which the game never sets', (_, index, mask) => {
        const asked = JSON.stringify([catalogue, MM_BOMBER_SCHEDULE]);
        expect(asked).toContain(JSON.stringify(mmWeekEvent(3, 0x02)));
        expect(asked).not.toContain(JSON.stringify(mmWeekEvent(index, mask)));
    });

    it('MM-53: the Moon and the last fight each say what to do there', () => {
        for (const id of ['the_moon', 'majoras_lair'])
            expect(MM_SCENES.find(s => s.id === id)?.objectives?.map(o => o.id)).toEqual(['last_fight']);
    });

    it('MM-53: no quest waits on a flag the decoder never gives', () => {
        const flags = decodeTwoShipSnapshot(snapshot()).flags;
        const asked = JSON.stringify(catalogue.missions).matchAll(/"flag":"([^"]+)"/g);
        expect([...asked].map(m => m[1]).filter(id => id !== undefined && !(id in flags))).toEqual([]);
    });
});

/* The app says so in the walkthrough's place wherever the file's variant isn't the pack's own. */
describe('MM-56: a randomizer file', () => {
    it('is told the walkthrough is not for it, and the plain game is walked through', () => {
        const shuffling = (saveType: number) =>
            variantShuffling(decodeTwoShipSnapshot(snapshot({ saveType })), catalogue);
        expect(catalogue.walkthrough?.chapters.length).toBeGreaterThan(0);
        expect([0, 1].map(shuffling)).toEqual(['plain', 'shuffled']);
    });
});

describe('MM-58: facts of this game, not of the 3DS remake', () => {
    it('the Song of Double Time skips to the next dawn or dusk; no hour is chosen', () => {
        const effect = MM_OCARINA_SONGS.find(s => s.id === 'song_double_time')?.effect;
        expect(effect).toMatch(/next dawn or dusk/);
        expect(effect).not.toMatch(/hour|chosen/);
    });
    it('Shiro waits on the road to Ikana, and nowhere else', () =>
        expect(MM_MASK_GUIDE['stone_mask']?.region).toBe('Road to Ikana'));
    it("the Giant's Mask is won from the temple's Eyegore, not in Twinmold's room", () => {
        const { region, timing } = MM_MASK_GUIDE['giants_mask'] ?? {};
        expect([region, timing]).toEqual(['Inverted Stone Tower Temple', 'Dungeon Eyegore Miniboss']);
    });
    it('there are six bottles, not seven', () =>
        expect(catalogue.counters?.find(c => c.id === 'bottlesOwned')?.max).toBe(6));
});
