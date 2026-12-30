import { isPinCollected, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { decodeTwoShipSnapshot } from '../2ship2harkinian/decode.js';
import { mmSnapshot } from '../2ship2harkinian/fixtures/snapshots.js';
import { decodeSohSnapshot } from '../ship-of-harkinian/decode.js';
import { waterTempleSnapshot } from '../ship-of-harkinian/fixtures/snapshots.js';
import { CHEST_ITEMS as MM_CHEST_ITEMS } from '../2ship2harkinian/pins.js';
import mm from '../2ship2harkinian/pack.js';
import oot from '../ship-of-harkinian/pack.js';
import { CHEST_ITEMS as OOT_CHEST_ITEMS } from '../ship-of-harkinian/catalogue/chests.js';
import type { ChestItem } from './chests.js';
import { MM_CHEST_GI_LABELS, OOT_CHEST_GI_LABELS } from './tools/data/actor-labels.js';
import type { ChestLabel } from './tools/data/specs.js';

/*
 * A chest rule matches pins by label, so a label no chest pin carries is a rule that never
 * applies. Until 2026-12-05 OoT had Fire and Light Arrow rows (no chest gives either) and MM a
 * Kokiri Sword row (Link starts with it).
 */
const GAMES: [string, readonly ChestItem[], ReadonlyMap<number, ChestLabel>][] = [
    ['oot', OOT_CHEST_ITEMS, OOT_CHEST_GI_LABELS],
    ['mm', MM_CHEST_ITEMS, MM_CHEST_GI_LABELS],
];

describe.each(GAMES)('%s chest rules', (_game, rows, labels) => {
    const produced = new Set([...labels.values()].map(l => l.label));

    it.each(rows.map(r => r.chest))('%s is a label the chest table gives a pin', chest => {
        expect(produced).toContain(chest);
    });
});

/* A randomizer's save puts anything in any chest: until 2026-12-25 holding the Kokiri Sword ticked
 * the chest it is in on the ordinary game, opened or not. */
describe('OOT-53, MM-50: a chest pin ticks by the item only where the game is as made', () => {
    const state = (id: string, quest: Partial<GameState>, opened: boolean): GameState => ({
        phase: 'in_stage',
        provenance: { source: 'ram', asOf: 0 },
        locationId: 'anywhere',
        position: null,
        objectives: {},
        inventory: ['kokiri_sword', 'hookshot', 'boss_key'],
        flags: { has_boss_key: true },
        flagSets: { [id]: [opened ? 1 : 0] },
        ...quest,
    });
    const own = { bit: { set: 'chests', index: 0, mask: 1 } };

    it.each([
        ['oot', oot, 'Kokiri Sword Chest', { difficulty: 'normal', variant: 'vanilla' }, true],
        ['oot', oot, 'Kokiri Sword Chest', { difficulty: 'master_quest', variant: 'master_quest' }, true],
        ['oot', oot, 'Kokiri Sword Chest', { variant: 'unsupported' }, false],
        ['oot', oot, 'Boss Key Chest', { variant: 'unsupported' }, false],
        ['mm', mm, 'Hookshot Chest', { difficulty: 'day_1', variant: 'vanilla' }, true],
        ['mm', mm, 'Hookshot Chest', { difficulty: 'day_1', variant: 'unsupported' }, false],
        ['mm', mm, 'Boss Key Chest', { difficulty: 'day_1', variant: 'unsupported' }, false],
    ] as const)('%s %#: %s', (_game, pack, label, quest, byItem) => {
        const rules = pack.catalogue.pinRules;
        const pin = { id: 'chest_0', label, collectedBy: own };
        expect(isPinCollected(pin, rules, state('chests', quest, false))).toBe(byItem);
        /* its own flag always counts */
        expect(isPinCollected(pin, rules, state('chests', quest, true))).toBe(true);
    });
});

/* On the map of a place Link isn't in, the Map gives the rules that place's id but the items he holds
 * where he is, and every temple's chests have the same names. */
describe('OOT-60, MM-71: what is held in one temple ticks no chest of another', () => {
    const IN_WOODFALL = { ...mmSnapshot(), sceneId: 0x1b, dungeonItemsByte: 0x07 };
    const IN_WATER_TEMPLE = { ...waterTempleSnapshot(), dungeonItemsByte: 0x07 };

    it.each([
        ['mm', mm, decodeTwoShipSnapshot(IN_WOODFALL)],
        ['oot', oot, decodeSohSnapshot(IN_WATER_TEMPLE)],
    ] as const)('%s', (_game, pack, state) => {
        if (!state) throw new Error('no state');
        expect(state.inventory).toEqual(expect.arrayContaining(['boss_key', 'dungeon_map', 'compass']));
        for (const label of ['Boss Key Chest', 'Dungeon Map Chest', 'Compass Chest', 'Small Key Chest', 'Small Key']) {
            const elsewhere = { id: 'chest_9', label, collectedBy: { bit: { set: 'none', index: 0, mask: 1 } } };
            expect(isPinCollected(elsewhere, pack.catalogue.pinRules, state), label).toBe(false);
        }
    });
});
