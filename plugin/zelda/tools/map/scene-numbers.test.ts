import { describe, expect, it } from 'vitest';
import { MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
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
