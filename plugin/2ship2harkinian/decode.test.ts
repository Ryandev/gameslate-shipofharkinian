import { evaluate, getObjectiveStatus, type Condition } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import {
    mmChestCollectedBy,
    mmChestSet,
    mmCollectedBy,
    mmRoomClearedBy,
    mmSavedRoomClearedBy,
    mmSavedSwitchSetBy,
    mmSwitchSetBy,
    mmWeekEvent,
} from '../zelda/live.js';
import { MM_SCENES } from '../zelda/tools/data/mm-scenes.js';
import { MM_OWL_STATUES } from './data/masks.js';
import { decodeTwoShipSnapshot, type TwoShipRawSnapshot } from './decode.js';
import { MM_NOTEBOOK_MET } from './ids.js';
import { mmSnapshot, woodfallSnapshot } from './fixtures/snapshots.js';

describe('decodeTwoShipSnapshot', () => {
    it('decodes Deku Link on the first night: place, clock phase, mask and form', () => {
        const state = decodeTwoShipSnapshot(mmSnapshot());
        expect(state.locationId).toBe('south_clock_town');
        expect(state.difficulty).toBe('night_1');
        expect(state.equipped).toBe('deku_mask');
        expect(state.flags['form_deku']).toBe(true);
        /* a town has no count of its own (MM-57) */
        expect(state.counters).not.toHaveProperty('strayFairies');
        /* contract 4: no `stats` copy of the counters */
        expect(state).not.toHaveProperty('stats');
        expect(decodeTwoShipSnapshot(woodfallSnapshot()).locationId).toBe('woodfall');
    });

    it('decodes side-quest progress: owls, temple fairies, Spider Houses, bottles, hearts, upgrades', () => {
        const state = decodeTwoShipSnapshot({
            ...mmSnapshot(),
            isFirstCycle: 0,
            day: 2,
            isNight: 0,
            playerForm: 4,
            sceneId: 0x46, // Woodfall
            healthCapacity: 0x80, // 8 hearts
            questItems: (3 << 28) | (1 << 12) | (1 << 13) | (1 << 15), // 3 Heart Pieces + songs
            invItems: [
                0x01,
                0x06,
                ...Array<number>(16).fill(0xff),
                0x12,
                0x13,
                0x14,
                0xff,
                0xff,
                0xff,
                ...Array<number>(24).fill(0xff),
            ], // 3 Bottles in slots 18..20
            invUpgrades: (2 << 0) | (2 << 3) | (1 << 12), // Large Quiver, Big Bomb Bag, Adult's Wallet
            owlActivationFlags: (1 << 4) | (1 << 6) | (1 << 7), // Clock Town, Woodfall, Southern Swamp
            skullTokenCount: (30 << 16) | 12, // 30 Swamp + 12 Oceanside Skulltulas
            dungeonFairies: [15, 7, 3, 0],
        });
        expect(state.counters).toMatchObject({
            heartContainers: 8,
            heartPieces: 3,
            bottlesOwned: 3,
            quiverTier: 2,
            bombBagTier: 2,
            walletTier: 1,
            swampSkulltulas: 30,
            oceanSkulltulas: 12,
            fairiesWoodfall: 15,
        });
        expect(state.flagSets?.['owls']).toEqual([0xd0, 0x00]);
        expect(MM_OWL_STATUES).toHaveLength(10);
    });

    /* contract 4: the current scene's chest word is its own flag set, which the chest pins read;
     * a map built before 0.8.18 asks it */
    it("streams the current scene's chest word as that scene's set", () => {
        const state = decodeTwoShipSnapshot({ ...mmSnapshot(), sceneId: 0x1b, chestFlags: 1 << 9 });
        expect(state.flagSets?.[mmChestSet(0x1b)]).toEqual([0x00, 0x02, 0x00, 0x00]);
    });

    /* MM-23: the four tables hold different bits, so a condition that asked the wrong one shows */
    it("MM-23: streams every scene's chests, collectibles and saved switches, and the week events", () => {
        const words = (n: number, scene: number, value: number) =>
            Array.from({ length: n }, (_, i) => (i === scene ? value : 0));
        const state = decodeTwoShipSnapshot({
            ...mmSnapshot(),
            sceneFlags: {
                chests: words(120, 0x1b, 1 << 9),
                collect: words(120, 0x1b, 1 << 28),
                switches: words(240, 0x1b * 2 + 1, 1 << 10),
                clears: words(120, 0x1b, 1 << 5),
            },
            weekEventReg: Array.from({ length: 100 }, (_, i) => (i === 81 ? 0x08 : 0)),
        });
        const met = (c: Condition) => evaluate(c, state);
        expect([9, 28].map(f => met(mmChestCollectedBy(0x1b, f)))).toEqual(['met', 'unmet']);
        expect([9, 28].map(f => met(mmCollectedBy(0x1b, f)))).toEqual(['unmet', 'met']);
        /* the second of a scene's two switch words: flag 0x20 + 10 */
        expect([10, 42].map(f => met(mmSavedSwitchSetBy(0x1b, f)))).toEqual(['unmet', 'met']);
        expect([5, 9].map(r => met(mmSavedRoomClearedBy(0x1b, r)))).toEqual(['met', 'unmet']);
        expect(met(mmChestCollectedBy(0x46, 9))).toBe('unmet');
        expect(met(mmWeekEvent(81, 0x08))).toBe('met');
        expect(met(mmWeekEvent(80, 0x08))).toBe('unmet');
    });

    /* MM-06: the map's doors read the scene's live switch and room-cleared words, each that
     * scene's set, so an opened door stops asking; none outside gameplay (unknown, not "locked") */
    it("streams the scene's live switch and room-cleared words as that scene's sets", () => {
        const state = decodeTwoShipSnapshot({
            ...mmSnapshot(),
            sceneId: 0x1b,
            switchFlags: [0, 1 << 29, 0, 1 << 31],
            clearedRooms: 1 << 3,
        });
        expect(evaluate(mmSwitchSetBy(0x1b, 0x3d), state)).toBe('met');
        expect(evaluate(mmSwitchSetBy(0x1b, 0x7f), state)).toBe('met');
        expect(evaluate(mmSwitchSetBy(0x1b, 0x3c), state)).toBe('unmet');
        expect(evaluate(mmRoomClearedBy(0x1b, 3), state)).toBe('met');
        expect(evaluate(mmRoomClearedBy(0x1b, 2), state)).toBe('unmet');
        expect(evaluate(mmSwitchSetBy(0x46, 0x3d), state)).toBe('unknown');
        const outside = decodeTwoShipSnapshot({ ...mmSnapshot(), sceneId: 0x1b });
        expect(evaluate(mmSwitchSetBy(0x1b, 0x3d), outside)).toBe('unknown');
        expect(evaluate(mmRoomClearedBy(0x1b, 3), outside)).toBe('unknown');
    });
});

/* gSaveContext.gameMode 1 is the title, 2 the file select; neither save context is the player's file. */
describe("the player's save", () => {
    /* Deku Link on the first night, holding Odolwa's Remains (quest bit 0) as well */
    const withRemains = (over: Partial<TwoShipRawSnapshot> = {}) =>
        decodeTwoShipSnapshot({
            ...mmSnapshot(),
            questItems: mmSnapshot().questItems | 1,
            ...over,
        });
    /* the objective as the registry and the extracted maps list it: the Remains complete it */
    const odolwa = MM_SCENES.flatMap(s => s.objectives ?? []).find(o => o.id === 'odolwa');
    if (!odolwa) throw new Error('no odolwa objective');

    it.each([
        ['on the title', { gameMode: 1 }],
        ['on the file select', { gameMode: 2 }],
        ['with no valid save', { hasValidSave: false }],
    ])('is not read %s: unread, not empty or false', (_, over) => {
        const state = withRemains(over);
        for (const field of ['inventory', 'equipped', 'counters', 'flagSets']) {
            expect(state).not.toHaveProperty(field);
        }
        expect(evaluate({ has: 'deku_mask' }, state)).toBe('unknown');
        expect(state.objectives).toEqual({});
        expect(state.flags).toEqual({});
        /* the decoder reports no objectives: the sdk can't tell, so unknown, not incomplete */
        expect(getObjectiveStatus(odolwa, state, false)).toBe('unknown');
    });

    /* Regression: the title's clock and save type read as the player's cycle phase and variant */
    it.each([
        ['on the title', { gameMode: 1 }],
        ['on the file select', { gameMode: 2 }],
        ['with no valid save', { hasValidSave: false }],
    ])('gives no cycle phase or variant %s', (_, over) => {
        const state = withRemains({ ...over, day: 3, isNight: 1 });
        expect(state).not.toHaveProperty('difficulty');
        expect(state).not.toHaveProperty('variant');
        expect(evaluate({ difficulty: 'night_3' }, state)).toBe('unknown');
    });

    /* Regression: the clamp showed the moon crash (day 4) and the credits (day 9) as the Final Day */
    it.each([
        [0, 'day_1'],
        [1, 'day_1'],
        [2, 'day_2'],
        [3, 'day_3'],
        [4, undefined],
        [9, undefined],
        [-1, undefined],
    ])('reads save.day %i in play as %s', (day, phase) => {
        expect(withRemains({ day, isNight: 0 }).difficulty).toBe(phase);
    });

    it('reads the cycle phase in play', () => {
        expect(withRemains({ day: 3, isNight: 1 })).toMatchObject({
            difficulty: 'night_3',
            variant: 'vanilla',
        });
    });

    it.each([
        ['in play', {}],
        ['paused', { pauseState: 1 }],
        ['in a screen transition', { inTransition: true }],
    ])('is read %s', (_, over) => {
        const state = withRemains(over);
        expect(state.inventory).toContain('deku_mask');
        expect(state.equipped).toBe('deku_mask');
        expect(state.counters).toHaveProperty('heartContainers');
        expect(state.flags['woodfall_cleared']).toBe(true);
        /* the registry's completedByItems decide it, not the decoder */
        expect(state.objectives).toEqual({});
        expect(getObjectiveStatus(odolwa, state, false)).toBe('complete');
        const without = decodeTwoShipSnapshot({ ...mmSnapshot(), ...over });
        expect(getObjectiveStatus(odolwa, without, false)).toBe('incomplete');
    });
});

describe('MM-57: the Stray Fairies count', () => {
    it.each([
        ['Woodfall Temple', 0x1b, 3],
        ['Gyorg’s room', 0x5f, 3],
        ['South Clock Town', 0x6f, undefined],
        ['Woodfall, outside the temple', 0x46, undefined],
    ])('in %s is %s', (_, sceneId, count) =>
        expect(decodeTwoShipSnapshot({ ...mmSnapshot(), sceneId, strayFairies: 3 }).counters?.['strayFairies']).toBe(count));
});

/* fail-loud.md, "The game's own value" (decided 2026-12-17): a hacked save shows as held */
describe("a hacked save's counters", () => {
    it('MM-19: are shown as the game holds them, not clamped', () => {
        const state = decodeTwoShipSnapshot({
            ...mmSnapshot(),
            sceneId: 0x1b, // Woodfall Temple: a count of its own
            health: 0x30,
            healthCapacity: 0x10,
            magicLevel: 1,
            magic: 0x60,
            magicCapacity: 0x30,
            rupees: 9999,
            strayFairies: 99,
            smallKeys: 9,
        });
        expect(state).not.toBeNull();
        expect(state.counters).toMatchObject({
            healthPct: 300,
            magicPct: 200,
            heartContainers: 1,
            rupees: 9999,
            strayFairies: 99,
            smallKeys: 9,
        });
        const negative = decodeTwoShipSnapshot({
            ...mmSnapshot(),
            sceneId: 0x1b,
            health: -0x18,
            rupees: -5,
            strayFairies: -2,
        });
        expect(negative.counters).toMatchObject({ healthPct: -50, rupees: -5, strayFairies: -2 });
        const negativeCapacity = decodeTwoShipSnapshot({ ...mmSnapshot(), healthCapacity: -0x20 });
        expect(negativeCapacity).not.toBeNull();
        expect(negativeCapacity.counters?.['heartContainers']).toBe(-2);
        /* z_lifemeter.c's s16 healthCapacity / 0x10 truncates toward 0: -1.5 hearts is -1 */
        const partHeart = decodeTwoShipSnapshot({ ...mmSnapshot(), healthCapacity: -0x18 });
        expect(partHeart).not.toBeNull();
        expect(partHeart.counters?.['heartContainers']).toBe(-1);
    });

    it('MM-19: leave a meter out while its capacity reads 0, never full', () => {
        const state = decodeTwoShipSnapshot({ ...mmSnapshot(), healthCapacity: 0, magicCapacity: 0 });
        expect(state).not.toBeNull();
        expect(state.counters).toBeDefined();
        expect(state.counters).not.toHaveProperty('healthPct');
        expect(state.counters).not.toHaveProperty('magicPct');
        expect(state.counters).toHaveProperty('rupees');
    });
});

describe("the Bombers' Notebook's people met", () => {
    const metFlags = (state: ReturnType<typeof decodeTwoShipSnapshot>) =>
        MM_NOTEBOOK_MET.filter(([id]) => state.flags[`met_${id}`]).map(([id]) => id);

    it('reads nobody met on a fresh save', () => expect(metFlags(decodeTwoShipSnapshot(mmSnapshot()))).toEqual([]));

    it.each(MM_NOTEBOOK_MET.map(([id, index, mask]) => [id, index, mask] as const))(
        'reads met_%s from its own weekEventReg bit (%i, %i), alone',
        (id, index, mask) => {
            const snap = mmSnapshot();
            const weekEventReg = snap.weekEventReg.map((_, i) => (i === index ? mask : 0));
            expect(metFlags(decodeTwoShipSnapshot({ ...snap, weekEventReg }))).toEqual([id]);
        },
    );

    it('names twenty people, each on a bit of its own', () => {
        expect(MM_NOTEBOOK_MET).toHaveLength(20);
        expect(new Set(MM_NOTEBOOK_MET.map(([, i, m]) => i * 256 + m)).size).toBe(20);
    });

    it.each([
        ['nobody met', [], 'Boy in a Fox Mask'],
        ['Anju only', [[66, 0x01]], 'Boy in a Fox Mask'],
        ['the Notebook has him', [[66, 0x02]], 'Kafei'],
        ['the Pendant had from him, with no Notebook', [[50, 0x80]], 'Kafei'],
    ] as const)('MM-202: the masked boy, %s', (_, week, label) => {
        const weekEventReg = Array<number>(100).fill(0);
        for (const [i, mask] of week) weekEventReg[i] = mask;
        const npc = { id: 'npc_1', x: 1, y: 2, z: 3 };
        const npcs = [{ ...npc, label: 'Kafei' }, { ...npc, id: 'npc_2', label: 'Anju' }];
        const state = decodeTwoShipSnapshot({ ...mmSnapshot(), weekEventReg, npcs });
        expect(state.npcs?.map(n => n.label)).toEqual([label, 'Anju']);
    });
});
