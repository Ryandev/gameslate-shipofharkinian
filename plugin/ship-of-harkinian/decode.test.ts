import { evaluate, getObjectiveStatus } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { BOTTLES } from './pack.js';
import { decodeSohSnapshot, type SohRawSnapshot } from './decode.js';
import { gsCollectedBy, ootChestCollectedBy, ootRoomClearedBy, ootSwitchSetBy } from '../zelda/live.js';
import { OOT_SCENES } from '../zelda/tools/data/oot-scenes.js';
import { sohSnapshot, waterTempleSnapshot } from './fixtures/snapshots.js';

describe('decodeSohSnapshot', () => {
    it('decodes adult Link in the Water Temple: age, items, keys, chests and heading', () => {
        const state = decodeSohSnapshot(waterTempleSnapshot());
        expect(state.locationId).toBe('water_temple');
        expect(state.flags['is_adult']).toBe(true);
        expect(state.inventory).toContain('iron_boots');
        expect(state.counters?.['smallKeys']).toBe(2);
        expect(evaluate(ootChestCollectedBy(5, 5), state)).toBe('met');
        expect(evaluate(ootChestCollectedBy(5, 4), state)).toBe('unmet');
        expect(state.position?.headingDeg).toBeCloseTo(180, 1);
        expect(state.counters?.['heartContainers']).toBe(10); // 0xa0 / 16
        expect(state.counters?.['heartPieces']).toBe(0);
        expect(state.counters?.['isAdult']).toBe(1);
        /* contract 4: no `stats` copy of the counters and flag sets */
        expect(state).not.toHaveProperty('stats');
    });

    it('decodes hearts, Pieces of Heart and upgrade tiers', () => {
        expect(decodeSohSnapshot(sohSnapshot()).counters).toMatchObject({
            heartContainers: 3,
            heartPieces: 3,
            quiverTier: 2,
            bombBagTier: 1,
            walletTier: 2,
            bulletBagTier: 1,
            isAdult: 0,
        });
    });

    /* fail-loud.md, "The game's own value" (decided 2026-12-17): a hacked save shows as held */
    it("OOT-21: shows a hacked save's counters and meters as the game holds them, not clamped", () => {
        const state = decodeSohSnapshot({
            ...waterTempleSnapshot(),
            health: 0x400,
            healthCapacity: 0x200,
            magicLevel: 1,
            magic: 0x60,
            magicCapacity: 0x30,
            rupees: 9999,
            gsTokens: 500,
            smallKeys: 9,
        });
        expect(state).not.toBeNull();
        expect(state.counters).toMatchObject({
            healthPct: 200,
            magicPct: 200,
            heartContainers: 32,
            rupees: 9999,
            skulltulas: 500,
            smallKeys: 9,
        });
        const negative = decodeSohSnapshot({
            ...waterTempleSnapshot(),
            health: -16,
            rupees: -5,
            gsTokens: -1,
        });
        expect(negative.counters).toMatchObject({ healthPct: -10, rupees: -5, skulltulas: -1 });
        const negativeCapacity = decodeSohSnapshot({ ...waterTempleSnapshot(), healthCapacity: -0x20 });
        expect(negativeCapacity).not.toBeNull();
        expect(negativeCapacity.counters?.['heartContainers']).toBe(-2);
        /* z_lifemeter.c's s16 healthCapacity / 0x10 truncates toward 0: -1.5 hearts is -1 */
        const partHeart = decodeSohSnapshot({ ...waterTempleSnapshot(), healthCapacity: -0x18 });
        expect(partHeart).not.toBeNull();
        expect(partHeart.counters?.['heartContainers']).toBe(-1);
    });

    it('OOT-21: leaves a meter out while its capacity reads 0, never full', () => {
        const state = decodeSohSnapshot({
            ...waterTempleSnapshot(),
            healthCapacity: 0,
            magicLevel: 1,
            magicCapacity: 0,
        });
        expect(state).not.toBeNull();
        expect(state.counters).toBeDefined();
        expect(state.counters).not.toHaveProperty('healthPct');
        expect(state.counters).not.toHaveProperty('magicPct');
        expect(state.counters).toHaveProperty('rupees');
    });

    /* Kokiri Forest "GS Know It All House" = params 0x4C02 -> byte 0x0C, bit 0x02 */
    it('streams the Gold Skulltula token flags four bytes to a word', () => {
        const state = decodeSohSnapshot({ ...sohSnapshot(), gsFlags: [0, 0, 0, 0x02, 0, 0] });
        expect(state.flagSets?.['gs']?.[12]).toBe(0x02);
        expect(evaluate(gsCollectedBy(12, 0x02), state)).toBe('met');
    });

    /* Giant's Knife and Biggoron's Sword share an equipment bit; bgsFlag tells them apart */
    it("OOT-27: streams every scene's collected items, wherever Link is", () => {
        const sceneCollect = new Array<number>(0x65).fill(0);
        sceneCollect[0x3e] = 0x02000002; /* the grottos' */
        const sets = decodeSohSnapshot({ ...waterTempleSnapshot(), sceneCollect })?.flagSets;
        expect(sets?.['collect']?.slice(0x3e * 4, 0x3f * 4)).toEqual([2, 0, 0, 2]);
        expect(sets?.['collect']?.filter(b => b !== 0)).toEqual([2, 2]);
    });

    it("tells the Giant's Knife from Biggoron's Sword", () => {
        const knife = decodeSohSnapshot({ ...sohSnapshot(), invEquipment: 0x0004, bgsFlag: 0 });
        expect(knife.inventory).toContain('giants_knife');
        expect(knife.inventory).not.toContain('biggoron_sword');
        const bgs = decodeSohSnapshot({ ...sohSnapshot(), invEquipment: 0x0004, bgsFlag: 1 });
        expect(bgs.inventory).toContain('biggoron_sword');
    });
});

/* gSaveContext.gameMode 1 is the title (its attract demo), 2 the file select: not the player's file. */
describe('what clears a room and keeps enemies away', () => {
    const scenes = (scene: number, word: number) =>
        Array.from({ length: 101 }, (_, s) => (s === scene ? word : 0));

    it('streams room-clear and switch words so a pin can read them', () => {
        const snap = { ...waterTempleSnapshot(), sceneClear: scenes(10, 1 << 9), sceneSwitch: scenes(10, 1 << 0x1a) };
        const state = decodeSohSnapshot(snap);
        expect(evaluate(ootRoomClearedBy(10, 9), state)).toBe('met');
        expect(evaluate(ootRoomClearedBy(10, 8), state)).toBe('unmet');
        expect(evaluate(ootSwitchSetBy(10, 0x1a), state)).toBe('met');
        expect(evaluate(ootSwitchSetBy(11, 0x1a), state)).toBe('unmet');
    });

    it('leaves them unknown when the build has no verified offsets for them', () => {
        const state = decodeSohSnapshot(waterTempleSnapshot());
        expect(evaluate(ootRoomClearedBy(10, 9), state)).toBe('unknown');
        expect(state.flags).not.toHaveProperty('double_defense');
    });

    it.each([
        [{ doubleDefense: true }, 'double_defense', true],
        [{ doubleDefense: false }, 'double_defense', false],
        [{ ganonsTowerItems: 0x07 }, 'ganons_tower_boss_key', true],
        [{ ganonsTowerItems: 0x06 }, 'ganons_tower_boss_key', false],
    ])('reads %o as %s %s', (extra, flag, want) => {
        expect(decodeSohSnapshot({ ...waterTempleSnapshot(), ...extra }).flags[flag]).toBe(want);
    });

    it('reads met_malon from EVENTCHKINF_TALKED_TO_MALON_FIRST_TIME (0x10), not its neighbours', () => {
        const snap = sohSnapshot();
        const words = snap.eventChkInf.map(() => 0);
        expect(decodeSohSnapshot({ ...snap, eventChkInf: words }).flags['met_malon']).toBe(false);
        /* 0x0f and 0x11 */
        words[0] = 0x8000;
        words[1] = 0x0002;
        expect(decodeSohSnapshot({ ...snap, eventChkInf: words }).flags['met_malon']).toBe(false);
        words[1] = 0x0003;
        expect(decodeSohSnapshot({ ...snap, eventChkInf: words }).flags['met_malon']).toBe(true);
    });
});

describe("Ganon's Castle", () => {
    const TRIALS = [
        ['forest_trial_clear', 0xbb],
        ['water_trial_clear', 0xbc],
        ['shadow_trial_clear', 0xbd],
        ['fire_trial_clear', 0xbe],
        ['light_trial_clear', 0xbf],
        ['spirit_trial_clear', 0xad],
        ['ganons_tower_barrier_dispelled', 0xc3],
    ] as const;

    it.each(TRIALS)('reads %s from its own eventChkInf bit (%i), alone', (flag, bit) => {
        const snap = waterTempleSnapshot();
        snap.eventChkInf[bit >> 4] = 1 << (bit & 0x0f);
        const flags = decodeSohSnapshot(snap).flags;
        expect(TRIALS.filter(([f]) => flags[f]).map(([f]) => f)).toEqual([flag]);
    });

    it('reads every barrier still up on a fresh save', () => {
        const flags = decodeSohSnapshot(waterTempleSnapshot()).flags;
        expect(TRIALS.map(([f]) => flags[f])).toEqual(TRIALS.map(() => false));
    });
});

describe("the player's save", () => {
    /* Water Temple Link, holding the Kokiri Emerald (quest bit 18) as well */
    const withEmerald = (over: Partial<SohRawSnapshot> = {}) =>
        decodeSohSnapshot({
            ...waterTempleSnapshot(),
            questItems: waterTempleSnapshot().questItems | (1 << 18),
            ...over,
        });
    /* the objective as the registry and the extracted maps list it: the Emerald completes it */
    const emerald = OOT_SCENES.flatMap(s => s.objectives ?? []).find(o => o.id === 'emerald');
    if (!emerald) throw new Error('no emerald objective');

    it.each([
        ['on the title', { gameMode: 1 }],
        ['on the file select', { gameMode: 2 }],
        ['with no valid save', { hasValidSave: false }],
    ])('is not read %s: unread, not empty or false', (_, over) => {
        const state = withEmerald(over);
        for (const field of ['inventory', 'equipped', 'counters', 'flagSets']) {
            expect(state).not.toHaveProperty(field);
        }
        expect(evaluate({ has: 'iron_boots' }, state)).toBe('unknown');
        expect(state.objectives).toEqual({});
        expect(state.flags).toEqual({});
        /* the decoder reports no objectives: the sdk can't tell, so unknown, not incomplete */
        expect(getObjectiveStatus(emerald, state, false)).toBe('unknown');
    });

    /* Regression: the title's quest id (its demo save) read as the player's quest and variant */
    it.each([
        ['on the title', { gameMode: 1 }],
        ['on the file select', { gameMode: 2 }],
        ['with no valid save', { hasValidSave: false }],
    ])('gives no quest %s: no difficulty or variant', (_, over) => {
        const state = withEmerald({ ...over, questId: 1 });
        expect(state).not.toHaveProperty('difficulty');
        expect(state).not.toHaveProperty('variant');
        expect(evaluate({ variant: 'master_quest' }, state)).toBe('unknown');
    });

    it('reads the quest from the save in play', () => {
        expect(withEmerald({ questId: 1 })).toMatchObject({
            difficulty: 'master_quest',
            variant: 'master_quest',
        });
        expect(withEmerald({ questId: 0 })).toMatchObject({ difficulty: 'normal', variant: 'vanilla' });
        /* no difficulty: neither is a quest the pack covers (no randomizer support, 2026-12-12) */
        expect([2, 3, 9].map(questId => withEmerald({ questId }).variant)).toEqual(['randomizer', 'boss_rush', 'unsupported']);
        expect(withEmerald({ questId: 2 })).not.toHaveProperty('difficulty');
        /* OOT-90: things are where the game put them in either quest, and in no other kind of file */
        expect([0, 1, 4, 5, 2, 3, 9].map(questId => withEmerald({ questId }).flags['things_moved'])).toEqual([
            false, false, false, false, true, true, true,
        ]);
        /* OOT-53: known not to be Master Quest, or every row that quest moves would go untracked */
        expect([0, 1, 2].map(questId => withEmerald({ questId }).flags['master_quest'])).toEqual([false, true, false]);
    });

    it.each([
        ['in play', {}],
        ['paused', { pauseState: 1 }],
        ['in a screen transition', { inTransition: true }],
    ])('is read %s', (_, over) => {
        const state = withEmerald(over);
        expect(state.inventory).toContain('iron_boots');
        expect(state.equipped).toBe('master_sword');
        expect(state.counters?.['heartContainers']).toBe(10);
        expect(state.flags['deku_tree_clear']).toBe(true);
        /* the registry's completedByItems decide it, not the decoder */
        expect(state.objectives).toEqual({});
        expect(getObjectiveStatus(emerald, state, false)).toBe('complete');
        const without = withEmerald({ ...over, questItems: waterTempleSnapshot().questItems & ~(1 << 18) });
        expect(getObjectiveStatus(emerald, without, false)).toBe('incomplete');
    });
});

describe('the Bottles checklist', () => {
    const giverBits = (itemGetInf: number[], eventChkInf?: number[]) => {
        const base = waterTempleSnapshot();
        return decodeSohSnapshot({ ...base, itemGetInf, eventChkInf: eventChkInf ?? base.eventChkInf });
    };
    const status = (state: ReturnType<typeof decodeSohSnapshot>) =>
        BOTTLES.map(b => [b.id, b.collectedBy ? evaluate(b.collectedBy, state) : 'untracked']);

    it('ticks each bottle off by its giver’s own flag', () => {
        /* itemGetInf word 0: bit 0x02 Talon, bit 0x0C Anju; eventChkInf 0x31 Ruto's letter */
        const ev = Array.from({ length: 14 }, (_, i) => (i === 3 ? 1 << 1 : 0));
        expect(status(giverBits([(1 << 0x02) | (1 << 0x0c), 0, 0, 0], ev))).toEqual([
            ['bottle_talon', 'met'],
            ['bottle_anju', 'met'],
            ['bottle_ruto', 'met'],
            /* worked out from the count (pack.test.ts): this save holds none, so not his */
            ['bottle_poes', 'unmet'],
        ]);
        expect(status(giverBits([0, 0, 0, 0], ev.map(() => 0))).slice(0, 3)).toEqual([
            ['bottle_talon', 'unmet'],
            ['bottle_anju', 'unmet'],
            ['bottle_ruto', 'unmet'],
        ]);
    });
});
