import type { Condition, GameState } from '@gameslate/sdk';
import { saveMeeting } from '../../zelda/story-saves.js';
import { walkthrough } from '../catalogue/walkthrough.js';

const steps = walkthrough.chapters.flatMap(c => c.steps);
const flagsIn = (c: Condition): string[] =>
    'flag' in c ? [c.flag] : 'any' in c ? c.any.flatMap(flagsIn) : 'all' in c ? c.all.flatMap(flagsIn) : [];
const flags = steps.flatMap(s => (s.done ? flagsIn(s.done) : []));

/** For tests: the save with every step before this one done, as each step's own condition says it. */
export const saveBefore = (id: string): GameState =>
    saveMeeting(
        steps.slice(0, steps.findIndex(s => s.id === id)).flatMap(s => (s.done ? [s.done] : [])),
        flags,
    );
