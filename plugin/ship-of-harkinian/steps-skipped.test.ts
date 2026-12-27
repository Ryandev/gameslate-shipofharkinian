import { createEvaluationContext, findNextStep, getStepStatus, walkthroughReach, type Condition, type GameState } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { FINISHED_SET, OOT_INF_TABLE_SET, ootEventChkInf, ootInfTable, ootSwitchSetBy, ROOMS_ENTERED_SET } from '../zelda/live.js';
import { walkthrough } from './catalogue/walkthrough.js';
import { saveBefore } from './fixtures/story.js';
import { catalogue } from './pack.js';

/*
 * OOT-178: a moment a setting of the port's passes by leaves no step open behind the player. The flags are written
 * here by number, as the game's source gives them, on the story's own saves (OOT-177).
 */

const steps = walkthrough.chapters.flatMap(c => c.steps);
const at = (id: string): number => {
    const i = steps.findIndex(s => s.id === id);
    if (i < 0) throw new Error(`no step ${id}`);
    return i;
};
const ctxOf = (state: GameState) => createEvaluationContext(catalogue, state);
const nextOf = (state: GameState) => findNextStep(walkthrough, state, ctxOf(state))?.step.id;
const statusOf = (id: string, state: GameState) => {
    const step = steps[at(id)];
    return step && getStepStatus(step, state, ctxOf(state));
};

type Mark = { flag: string } | { bit: { set: string; index: number; mask: number } };
const put = (state: GameState, mark: Mark, on: boolean): GameState => {
    if ('flag' in mark) return { ...state, flags: { ...state.flags, [mark.flag]: on } };
    const { set, index, mask } = mark.bit;
    const bytes = (state.flagSets?.[set] ?? []).map((b, i) => (i === index ? (on ? b | mask : b & ~mask) : b));
    if (bytes.length <= index) throw new Error(`the save holds no ${set} ${index}`);
    return { ...state, flagSets: { ...state.flagSets, [set]: bytes } };
};
const without = (state: GameState, marks: readonly Mark[]) => marks.reduce((s, m) => put(s, m, false), state);
const withMarks = (state: GameState, marks: readonly Mark[]) => marks.reduce((s, m) => put(s, m, true), state);
/* a room of a dungeon entered, as the save keeps it: a word a scene */
const room = (scene: number, number: number): Mark => ({
    bit: { set: ROOMS_ENTERED_SET, index: scene * 4 + (number >> 3), mask: 1 << (number & 7) },
});

const [WATERFALL, FISH, INTO_DOMAIN] = [ootEventChkInf(0x39), ootEventChkInf(0x3a), ootEventChkInf(0xa4)];

describe('OOT-178: what a setting passes by is ticked by what comes after it', () => {
    /* both settings on: no song at the waterfall, no fish. The Domain and Jabu-Jabu are walked into all the same. */
    const skipping = (id: string): GameState => {
        const past = (step: string) => at(id) > at(step);
        return withMarks(without(saveBefore(id), [WATERFALL, FISH]), [
            ...(past('zora_waterfall') ? [INTO_DOMAIN] : []),
            ...(past('feed_jabu') ? [room(2, 0)] : []),
        ]);
    };

    it('Next goes through the whole game in order, with no song at the waterfall and no fish for Jabu-Jabu', () => {
        expect(steps.map(s => nextOf(skipping(s.id)))).toEqual(steps.map(s => s.id));
    });

    it('a room of him is enough, whichever it is, and one of another dungeon is not', () => {
        const outside = without(saveBefore('boomerang'), [FISH]);
        expect([room(2, 0), room(2, 15), room(1, 0), room(3, 0)].map(m => nextOf(withMarks(outside, [m])))).toEqual([
            'boomerang', 'boomerang', 'feed_jabu', 'feed_jabu',
        ]);
    });
});

/* every other step resting on one moment: the moment lost, and the first step by which something later has ticked it */
const LOST: Array<[step: string, lost: Mark, by: string, also: Mark[]]> = [
    ['show_mido', { flag: 'showed_mido' }, 'slingshot', [room(0, 0)]],
    ['web_drop', ootSwitchSetBy(0x00, 0x05), 'gohma', []],
    ['basement', ootEventChkInf(0x70), 'fairy_ocarina', []],
    ['into_grounds', ootEventChkInf(0x14), 'lullaby', []],
    ['mountain_gate', ootInfTable(0x76), 'open_cavern', []],
    ['mountain_gate', ootInfTable(0x76), 'bomb_bag', []],
    ['open_cavern', { flag: 'dodongo_opened' }, 'bomb_bag', [room(1, 0)]],
    ['skull_eyes', ootSwitchSetBy(0x01, 0x1a), 'king_dodongo', [ootEventChkInf(0x71)]],
    ['skull_eyes', ootSwitchSetBy(0x01, 0x1a), 'zora_waterfall', []],
    ['zora_waterfall', WATERFALL, 'feed_jabu', []],
    ['king_zora', { flag: 'king_zora_moved' }, 'boomerang', []],
    ['feed_jabu', FISH, 'barinade', []],
    ['rainbow_bridge', ootEventChkInf(0x4d), 'water_trial', []],
    ['forest_trial', { flag: 'forest_trial_clear' }, 'tower', []],
    ['water_trial', { flag: 'water_trial_clear' }, 'tower', []],
    ['spirit_trial', { flag: 'spirit_trial_clear' }, 'tower', []],
    ['shadow_trial', { flag: 'shadow_trial_clear' }, 'tower', []],
    ['fire_trial', { flag: 'fire_trial_clear' }, 'tower', []],
    ['light_trial', { flag: 'light_trial_clear' }, 'tower', []],
    ['last_barrier', { flag: 'ganons_tower_barrier_dispelled' }, 'ganondorf', []],
];

/* a step resting on what Link carries needs no row: no setting takes a thing away */
const ALSO_BY_HAND = ['fairy_ocarina', 'malon_egg', 'rutos_letter', 'ocarina_of_time', 'door_of_time', 'water_level'];
const restsOnAFlag = (c: Condition | undefined): boolean =>
    !!c && ('any' in c ? c.any.some(restsOnAFlag) : 'all' in c ? c.all.some(restsOnAFlag) : 'flag' in c || 'bit' in c);

describe('OOT-178: any one moment lost is made good by what follows it', () => {
    it.each(LOST)('%s without %j, by %s', (step, lost, by, also) => {
        const before = without(saveBefore(step), [lost]);
        const after = withMarks(without(saveBefore(by), [lost]), also);
        expect([statusOf(step, before), statusOf(step, after), nextOf(after)]).toEqual(['not_done', 'done', by]);
    });

    it('every step resting on a flag has a row, but a chapter’s boss and the last fight', () => {
        const rowed = new Set([...LOST.map(([id]) => id), ...ALSO_BY_HAND]);
        const left = steps.filter(s => restsOnAFlag(s.done) && !rowed.has(s.id)).map(s => s.id);
        expect(left).toEqual([
            /* the shield goes by Mido's row; the others are each closed by what the boss, Zelda or the tower gives, or by the place */
            'deku_shield', 'gohma', 'zeldas_letter', 'king_dodongo', 'barinade',
            'tower', 'ganondorf', 'escape', 'ganon',
        ]);
    });
});

describe('OOT-178: a wrapper from before these sets were read', () => {
    const older = (state: GameState): GameState => {
        const { [FINISHED_SET]: _finished, [OOT_INF_TABLE_SET]: _infos, ...flagSets } = state.flagSets ?? {};
        return { ...state, flagSets };
    };
    const reachOf = (state: GameState) => walkthroughReach(walkthrough, state, ctxOf(state));

    it('names nothing ahead, on every save until the tower is climbed', () => {
        const upTo = steps.slice(0, at('ganondorf'));
        for (const step of upTo) {
            const state = older(saveBefore(step.id));
            const next = nextOf(state);
            /* the gate's flag is the only other thing it can't read: Next is the step after it */
            const expected = step.id === 'mountain_gate' ? 'saria_song' : step.id;
            expect(next).toBe(expected);
            const ahead = steps.slice(at(expected) + 1).filter(s => reachOf(state).step(s.id) === 'met' && statusOf(s.id, state) !== 'done');
            expect([step.id, ahead.map(s => s.id)]).toEqual([step.id, []]);
        }
    });

    it('the tower climbed, it can’t tell whether the last fight is won: Next names none', () => {
        const climbed = older(saveBefore('ganondorf'));
        expect(['ganondorf', 'escape', 'ganon'].map(id => statusOf(id, climbed))).toEqual(['untracked', 'untracked', 'untracked']);
        expect(nextOf(climbed)).toBeUndefined();
    });
});
