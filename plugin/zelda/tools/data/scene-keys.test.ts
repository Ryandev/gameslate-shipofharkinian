import { describe, expect, it } from 'vitest';
import { MM_SCENES } from './mm-scenes.js';
import { OOT_SCENES } from './oot-scenes.js';
import { MM_SCENE_KEYS, OOT_SCENE_KEYS } from './scene-keys.js';

/* scene-keys.ts keeps the renderer's location order (the check notes are written in it); the
 * location tables are where the scene folders are kept, so the two must name the same ones. */
describe('the scene key tables', () => {
    it('agree with the location tables', () => {
        for (const [keys, scenes] of [
            [OOT_SCENE_KEYS, OOT_SCENES],
            [MM_SCENE_KEYS, MM_SCENES],
        ] as const) {
            expect(Object.fromEntries(scenes.map(s => [s.id, s.scene]))).toEqual({ ...keys });
        }
    });
});
