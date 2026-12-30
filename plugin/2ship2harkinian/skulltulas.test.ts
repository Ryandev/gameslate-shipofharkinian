import { collectibleRowStatus, findCounterChecklist, getCounterView, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue } from './catalogue.js';
import { decodeTwoShipSnapshot } from './decode.js';
import { mmSnapshot } from './fixtures/snapshots.js';

/* MM-85: a Spider House's 30 Gold Skulltulas, opened from their count on Items. */

/* Transcribed apart from skulltulas.ts, from 2 Ship 2 Harkinian 4.0.2's check list: the chest flags by room. */
const SWAMP = {
    'Main room': [0x1e, 0x09, 0x0c, 0x00, 0x0f, 0x13, 0x0b, 0x08],
    'Monument room': [0x0a, 0x1b, 0x0d, 0x0e, 0x02],
    'Gold room': [0x12, 0x01, 0x04, 0x19],
    'Pot room': [0x14, 0x17, 0x1c, 0x05, 0x10, 0x11, 0x16],
    'Tree room': [0x06, 0x07, 0x1a, 0x15, 0x18, 0x1d],
};
const OCEAN = {
    'Entrance': [0x0d, 0x0c, 0x0f],
    'Main room': [0x1d, 0x1e, 0x05, 0x06, 0x0b, 0x1b, 0x18, 0x0e, 0x17],
    'Coloured skulls room': [0x13, 0x07, 0x10, 0x11, 0x12, 0x19],
    'Library': [0x15, 0x1c, 0x14, 0x08, 0x03, 0x02, 0x04],
    'Storage room': [0x01, 0x0a, 0x09, 0x16, 0x1a],
};
/* the count's place in skullTokenCount: the swamp's in the high half */
const HOUSES = [
    ['swamp_spider_house', 0x27, SWAMP, 16],
    ['oceanside_spider_house', 0x28, OCEAN, 0],
] as const;

const save = (scene: number, taken: { scene: number; flags: readonly number[] }, tokens = 0): GameState => {
    const words = (n: number) => new Array<number>(n).fill(0);
    const chests = words(120);
    for (const flag of taken.flags) chests[taken.scene] = ((chests[taken.scene] ?? 0) | (1 << flag)) >>> 0;
    return decodeTwoShipSnapshot({
        ...mmSnapshot(),
        sceneId: scene,
        skullTokenCount: tokens,
        sceneFlags: { chests, collect: words(120), switches: words(240), clears: words(120) },
    });
};
const rows = (state: GameState) =>
    (findCounterChecklist(catalogue, 'skulltulas')?.entries ?? []).flatMap(e => {
        const status = collectibleRowStatus(e, state);
        return status === null ? [] : [{ ...e, status }];
    });

describe.each(HOUSES)('MM-85: the Gold Skulltulas of %s', (at, scene, rooms, shift) => {
    const all = Object.values(rooms).flat();
    const none = { scene, flags: [] };

    it('lists its 30, each once and named apart, and none of the other house’s', () => {
        const here = rows(save(scene, none));
        expect(here.map(r => r.locationId)).toEqual(Array(30).fill(at));
        expect(new Set(here.map(r => r.pinId))).toEqual(new Set(all.map(f => `gs_${f}`)));
        expect(new Set(here.map(r => r.name)).size).toBe(30);
        expect(here.filter(r => !r.where)).toEqual([]);
    });

    it('ticks each by its own flag, and names the room it is in', () => {
        for (const [room, flags] of Object.entries(rooms))
            for (const flag of flags) {
                const got = rows(save(scene, { scene, flags: [flag] })).filter(r => r.status === 'collected');
                expect(got.map(r => [r.pinId, r.name.split(':')[0]])).toEqual([[`gs_${flag}`, room]]);
            }
    });

    it('ticks as many as the card counts, and nothing by the other house’s flags', () => {
        const flags = all.slice(0, 7);
        const state = save(scene, { scene, flags }, flags.length << shift);
        const card = catalogue.counters.find(c => c.id === 'skulltulas');
        if (!card) throw new Error('no Gold Skulltulas card');
        expect(getCounterView(card, state)?.text).toBe('7/30');
        expect(rows(state).filter(r => r.status === 'collected')).toHaveLength(7);
        const other = scene === 0x27 ? 0x28 : 0x27;
        expect(rows(save(scene, { scene: other, flags })).filter(r => r.status === 'collected')).toEqual([]);
    });
});

describe('MM-85: the list', () => {
    it('is empty outside the houses, where there is no card', () => {
        expect(rows(save(0x6f, { scene: 0x27, flags: [1] }))).toEqual([]);
    });
    it('needs only items the pack knows', () => {
        const items = new Set(catalogue.items.map(i => i.id));
        const needs = HOUSES.flatMap(([, scene]) => rows(save(scene, { scene, flags: [] })).flatMap(r => r.needItems ?? []));
        expect(needs.length).toBeGreaterThan(0);
        expect(needs.filter(i => !items.has(i))).toEqual([]);
    });
});
