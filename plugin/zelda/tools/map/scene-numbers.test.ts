import { describe, expect, it } from 'vitest';
import { MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import { MM_SCENE_IDS } from '../../../2ship2harkinian/ids.js';
import { OOT_SCENE_IDS } from '../../../ship-of-harkinian/ids.js';
import { getSceneNumber } from './scene-numbers.js';

describe('the scene number a map names its chests by', () => {
    it.each([
        ['oot', OOT_SCENES],
        ['mm', MM_SCENES],
    ] as const)('is told for every %s map', (game, specs) => {
        for (const spec of specs) expect(() => getSceneNumber(game, spec)).not.toThrow();
    });

    it.each([
        ['oot', { id: 'water_temple', scene: 'MIZUsin_scene' }, 0x05],
        /* market day, night and ruins: the map renders the day folder */
        ['oot', { id: 'market', scene: 'market_day_scene' }, 0x20],
        /* poisoned and cleared swamp: the map renders the poisoned one */
        ['mm', { id: 'southern_swamp', scene: 'Z2_20SICHITAI' }, 0x45],
        ['mm', { id: 'woodfall_temple', scene: 'Z2_MITURIN' }, 0x1b],
    ] as const)('%s %o is scene %i', (game, spec, n) => {
        expect(getSceneNumber(game, spec)).toBe(n);
    });

    it("refuses a location the decoder doesn't name", () => {
        expect(() => getSceneNumber('oot', { id: 'nowhere', scene: 'x_scene' })).toThrow(
            /nowhere \(x_scene\): scene numbers none/,
        );
    });
});

/*
 * One id has one map, so the scenes that share one must be the same place at another time: two shops under one id
 * showed one's map for both. Each row's ground was compared by its collision (Ship of Harkinian 9.1.2, 2 Ship 2 Harkinian 4.0.2).
 */
const SHARED_IDS = {
    oot: {
        market_entrance: [[0x1b, 0x1c, 0x1d], 'day, night and ruins: the same ground'],
        back_alley: [[0x1e, 0x1f], 'day and night: the same ground'],
        market: [[0x20, 0x21, 0x22], 'day, night and ruins: the same ground, and the ruins have no way to the shops'],
        temple_of_time_exterior: [[0x23, 0x24, 0x25], 'day, night and ruins: the same ground, but for rubble'],
        great_fairys_fountain: [[0x3b, 0x3d], 'two fountains of one shape'],
        castle_courtyard: [[0x45, 0x46], 'day and night: at night only the first stretch of the same hall'],
    },
    mm: {
        southern_swamp: [[0x00, 0x45], 'cleared and poisoned: the poisoned one is drawn'],
        goron_village: [[0x48, 0x4d], 'spring and winter: the winter is drawn'],
        mountain_village: [[0x50, 0x5a], 'winter and spring: the winter is drawn'],
        path_to_goron_village: [[0x5d, 0x5e], 'winter and spring: the same ground'],
    },
} as const;

describe('OOT-188, MM-199: an id that stands for several scenes', () => {
    it.each([
        ['oot', OOT_SCENE_IDS],
        ['mm', MM_SCENE_IDS],
    ] as const)('is the same place at another time, in %s', (game, ids) => {
        const scenes = new Map<string, number[]>();
        for (const [n, id] of Object.entries(ids)) scenes.set(id, [...(scenes.get(id) ?? []), Number(n)]);
        const shared = [...scenes].filter(([, numbers]) => numbers.length > 1);
        const listed = Object.entries(SHARED_IDS[game]).map(([id, [numbers]]) => [id, [...numbers]]);
        expect(Object.fromEntries(shared)).toEqual(Object.fromEntries(listed));
    });
});
