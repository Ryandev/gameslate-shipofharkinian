import { createEvaluationContext, getStepStatus, guardNotNull } from '@mabelguide/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { walkthrough } from '../../../ship-of-harkinian/catalogue/walkthrough.js';
import { saveBefore } from '../../../ship-of-harkinian/fixtures/story.js';
import { catalogue } from '../../../ship-of-harkinian/pack.js';
import { ARCHIVES, closeArchives, openArchive } from './archive-files.js';
import { readSceneData } from './scene-data.js';

/*
 * The big web and the great skull are ticked by the switch each sets, and that number is the actor's own, read from
 * the player's archive (gated on ZELDA_OOT_O2R).
 */

afterAll(closeArchives);

const WEB = 0x0f; // BgYdanSp: its kind in the top four bits, its switch in the low six
const FLOOR_WEB = 0;
const SKULL = 0x3f; // BgDodoago: its switch in the low six

/** The value itself, or a failed test. */
function present<T>(value: T | null | undefined, message: string): T {
    guardNotNull(value, message);
    return value;
}

describe.skipIf(!ARCHIVES.oot)('OOT-177: the switch a step is ticked by is the thing’s own', () => {
    it.each([
        ['web_drop', 'ydan_scene', 0x00, WEB, (params: number) => params >> 12 === FLOOR_WEB],
        ['skull_eyes', 'ddan_scene', 0x01, SKULL, () => true],
    ])('%s', (id, sceneName, scene, actor, isIt) => {
        const archive = openArchive(present(ARCHIVES.oot, 'no archive'));
        const { actors } = present(readSceneData(archive, 'oot', sceneName), 'no scene');
        /* the entrance hall of each: the basement has a floor web of its own */
        const [thing, ...others] = (actors.get(0) ?? []).filter(a => (a.id & 0xfff) === actor && isIt(a.params & 0xffff));
        expect(others).toEqual([]);
        const flag = present(thing, 'not there').params & 0x3f;

        const step = present(walkthrough.chapters.flatMap(c => c.steps).find(s => s.id === id), 'no step');
        const statusWith = (switchFlag: number) => {
            const state = saveBefore(id);
            const switches = [...(state.flagSets?.['switches'] ?? [])];
            const at = scene * 4 + (switchFlag >> 3);
            switches[at] = (switches[at] ?? 0) | (1 << (switchFlag & 7));
            const set = { ...state, flagSets: { ...state.flagSets, switches } };
            return getStepStatus(step, set, createEvaluationContext(catalogue, set));
        };
        const ticking = Array.from({ length: 32 }, (_, f) => f).filter(f => statusWith(f) === 'done');
        expect(ticking).toEqual([flag]);
    });
});
