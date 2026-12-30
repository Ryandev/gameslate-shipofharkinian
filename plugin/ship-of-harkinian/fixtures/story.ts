import type { Condition, GameState } from '@mabelguide/sdk';
import { DUNGEON_ITEMS_SET, FINISHED_SET, finishedBytes, OOT_INF_TABLE_SET, ROOMS_ENTERED_SET } from '../../zelda/live.js';
import { saveMeeting } from '../../zelda/story-saves.js';
import { walkthrough } from '../catalogue/walkthrough.js';

const SCENES = 101;
const SCENE_FLAG_BYTES = 4;

const steps = walkthrough.chapters.flatMap(c => c.steps);
const flagsIn = (c: Condition): string[] =>
    'flag' in c ? [c.flag] : 'any' in c ? c.any.flatMap(flagsIn) : 'all' in c ? c.all.flatMap(flagsIn) : [];
const flags = steps.flatMap(s => (s.done ? flagsIn(s.done) : []));

const everyScene = () => Array<number>(SCENES * SCENE_FLAG_BYTES).fill(0);
/** For tests: the sets the decoder reads, all of them clear. */
export const readAndClear = () => ({
    [ROOMS_ENTERED_SET]: everyScene(),
    switches: everyScene(),
    chests: everyScene(),
    [DUNGEON_ITEMS_SET]: Array<number>(20).fill(0),
    eventChkInf: Array<number>(28).fill(0),
    [OOT_INF_TABLE_SET]: Array<number>(60).fill(0),
    [FINISHED_SET]: finishedBytes(false),
});

/** For tests: the save with every step before this one done, as each step's own condition says it. */
export const saveBefore = (id: string): GameState =>
    saveMeeting(
        steps.slice(0, steps.findIndex(s => s.id === id)).flatMap(s => (s.done ? [s.done] : [])),
        flags,
        readAndClear(),
    );
