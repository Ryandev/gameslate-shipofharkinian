import {
    collectibleRowStatus,
    findCounterChecklist,
    getCounterView,
    type GameState,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue } from './catalogue.js';
import { decodeTwoShipSnapshot, type TwoShipRawSnapshot } from './decode.js';
import { mmSnapshot } from './fixtures/snapshots.js';

/* MM-66 and MM-67: the small keys and boss keys, opened from their counts on Items. */

const INVERTED = 0x18;
/*
 * Transcribed apart from keys.ts, from 2 Ship 2 Harkinian 4.0.2's check list: each temple's scene, its
 * boss's room, and the chests its small keys are in. A boss key's chest is 0x1e in all four.
 */
const TEMPLES = [
    ['woodfall_temple', 0x1b, 0x1f, [0x01]],
    ['snowhead_temple', 0x21, 0x44, [0x03, 0x01, 0x04]],
    ['great_bay_temple', 0x49, 0x5f, [0x01]],
    ['stone_tower_temple', 0x16, 0x36, [0x01, 0x05, 0x04, 0x02]],
] as const;
const BOSS_KEY_CHEST = 0x1e;
const ALL_SMALL_KEYS = TEMPLES.flatMap(([at, , , chests]) => chests.map(c => `${at} chest_${c}`));

const SCENES = 120;
const opened = (scene: number, chests: readonly number[]): TwoShipRawSnapshot['sceneFlags'] => {
    const words = new Array<number>(SCENES).fill(0);
    words[scene] = chests.reduce((all, c) => all | (1 << c), 0) >>> 0;
    return {
        chests: words,
        collect: new Array<number>(SCENES).fill(0),
        switches: new Array<number>(SCENES * 2).fill(0),
        clears: new Array<number>(SCENES).fill(0),
    };
};
const save = (over: Partial<TwoShipRawSnapshot>): GameState =>
    decodeTwoShipSnapshot({ ...mmSnapshot(), sceneFlags: opened(0, []), ...over });

const setOf = (counterId: string) => {
    const set = findCounterChecklist(catalogue, counterId);
    if (!set) throw new Error(`${counterId} opens nothing`);
    return set;
};
const rowsIn = (counterId: string, state: GameState) =>
    (setOf(counterId).entries ?? []).flatMap(e => {
        const status = collectibleRowStatus(e, state);
        return status === null ? [] : [{ at: `${e.locationId} ${e.pinId}`, status, where: e.where }];
    });
const ticked = (counterId: string, state: GameState) =>
    rowsIn(counterId, state).flatMap(r => (r.status === 'collected' ? [r.at] : []));
const cardText = (counterId: string, state: GameState) => {
    const counter = catalogue.counters.find(c => c.id === counterId);
    return counter && getCounterView(counter, state)?.text;
};

describe.each(TEMPLES)('MM-66: the small keys of %s', (at, scene, lair, chests) => {
    it('lists this temple’s and no other’s, in the boss’s room too', () => {
        for (const sceneId of [scene, lair])
            expect(
                rowsIn('smallKeysHere', save({ sceneId }))
                    .map(r => r.at)
                    .sort(),
            ).toEqual(chests.map(c => `${at} chest_${c}`).sort());
    });

    it.each(chests)('chest %i ticks its own row alone', chest =>
        expect(ticked('smallKeysHere', save({ sceneId: scene, sceneFlags: opened(scene, [chest]) }))).toEqual([
            `${at} chest_${chest}`,
        ]));

    it('MM-67: its boss key, by its chest', () => {
        const state = save({ sceneId: scene, sceneFlags: opened(scene, [BOSS_KEY_CHEST]) });
        /* Stone Tower's is in a room it has only upside down (MM-122) */
        const on = at === 'stone_tower_temple' ? 'stone_tower_temple_inverted' : at;
        expect(rowsIn('bossKey', state).map(r => r.at)).toEqual([`${on} chest_${BOSS_KEY_CHEST}`]);
        expect(ticked('bossKey', state)).toHaveLength(1);
        expect(ticked('smallKeysHere', state)).toHaveLength(0);
        expect(ticked('bossKey', save({ sceneId: scene }))).toHaveLength(0);
    });
});

describe.each([
    ['dungeonMap', 0x1d, 0x04],
    ['compass', 0x1c, 0x02],
])('MM-84: the %s card opens its chest', (counter, flag, held) => {
    /* inventory.dungeonItems, a byte a temple in the order the save keeps them */
    const ORDER = [0x1b, 0x21, 0x49, 0x16];
    const holding = (scene: number, item: number) => ORDER.map(s => (s === scene ? item : 0));

    /* the Song of Time leaves it held and shuts the chest: still found, as the card says */
    it.each(TEMPLES)('in %s, ticked while the save has it, whatever its chest says', (at, scene) => {
        const state = save({ sceneId: scene, dungeonItems: holding(scene, held) });
        expect(rowsIn(counter, state).map(r => r.at)).toEqual([`${at} chest_${flag}`]);
        expect(ticked(counter, state)).toHaveLength(1);
        for (const others of [holding(scene, 0x07 & ~held), holding(-1, 0), ORDER.map(s => (s === scene ? 0 : 0x07))])
            expect(ticked(counter, save({ sceneId: scene, dungeonItems: others }))).toHaveLength(0);
    });
});

describe('MM-66: found, not held', () => {
    /* Woodfall's one key taken and spent on its door: the card holds 0, the list has it */
    const spent = save({ sceneId: 0x1b, smallKeys: 0, sceneFlags: opened(0x1b, [1]) });

    it('a key spent on a door is still found', () => {
        expect(cardText('smallKeysHere', spent)).toBe('0');
        expect(ticked('smallKeysHere', spent)).toEqual(['woodfall_temple chest_1']);
    });

    /* the sheet heads a set that names a counter with that counter: the keys held, not those found */
    it('the list counts its own rows, and says what it counts', () => {
        expect(setOf('smallKeysHere').counter).toBeUndefined();
        expect(setOf('smallKeysHere').title).toBe('Small Keys found');
        expect(setOf('bossKey').counter).toBeUndefined();
    });

    it('the Song of Time shuts the chests', () =>
        expect(ticked('smallKeysHere', save({ sceneId: 0x1b }))).toEqual([]));
});

describe('MM-66: outside the temples', () => {
    it('lists every temple’s once, the inverted one’s left out', () => {
        const state = save({ sceneId: 0x6f, sceneFlags: opened(0x21, [3]) });
        expect(
            rowsIn('smallKeysHere', state)
                .map(r => r.at)
                .sort(),
        ).toEqual([...ALL_SMALL_KEYS].sort());
        expect(ticked('smallKeysHere', state)).toEqual(['snowhead_temple chest_3']);
        expect(rowsIn('bossKey', state)).toHaveLength(4);
    });
});

describe('MM-66: Stone Tower Temple upside down', () => {
    it('lists the same keys on that map, by the same flags', () => {
        const state = save({ sceneId: INVERTED, sceneFlags: opened(0x16, [1, 2, 4, 5, BOSS_KEY_CHEST]) });
        const inverted = [1, 2, 4, 5].map(c => `stone_tower_temple_inverted chest_${c}`);
        expect(ticked('smallKeysHere', state).sort()).toEqual(inverted);
        expect(rowsIn('smallKeysHere', state)).toHaveLength(4);
        expect(ticked('bossKey', state)).toEqual(['stone_tower_temple_inverted chest_30']);
        for (const r of [...rowsIn('smallKeysHere', state), ...rowsIn('bossKey', state)])
            expect(r.where).toMatch(/right way up|upside down/);
    });
});

describe('MM-66: the rows', () => {
    it('need only items the pack knows', () => {
        const items = new Set(catalogue.items.map(i => i.id));
        const needs = ['smallKeysHere', 'bossKey', 'dungeonMap', 'compass'].flatMap(c =>
            (setOf(c).entries ?? []).flatMap(e => e.needItems ?? []),
        );
        expect(needs.length).toBeGreaterThan(0);
        expect(needs.filter(i => !items.has(i))).toEqual([]);
    });
});
