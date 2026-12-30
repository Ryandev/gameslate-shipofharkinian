import { createEvaluationContext, findNextStep, getStepStatus, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue } from './catalogue.js';
import { eggsNeeded, fortressBottled, item, merge, quest, ROWS, saveBefore, stateAfterSong, stateOf, week, type Save } from './fixtures/story.js';
import { FINISHED_SET } from '../zelda/live.js';
import { walkthrough } from './walkthrough.js';

/*
 * MM-189: a moment a setting of the port's passes by leaves no step open behind the player. The flags are written
 * here by number, on the story's own saves (MM-188).
 */

const steps = walkthrough.chapters.flatMap(c => c.steps);
const ctxOf = (state: GameState) => createEvaluationContext(catalogue, state);
const nextOf = (state: GameState) => findNextStep(walkthrough, state, ctxOf(state))?.step.id;
const statusOf = (id: string, state: GameState) => {
    const step = steps.find(s => s.id === id);
    if (!step) throw new Error(`no step ${id}`);
    return getStepStatus(step, state, ctxOf(state));
};
const same = (a: readonly number[], b: readonly number[]) => a.join() === b.join();
const without = (save: Save, lost: Save): Save => ({
    ...save,
    week: (save.week ?? []).filter(w => !(lost.week ?? []).some(l => same(l, w))),
    owls: (save.owls ?? []).filter(o => !(lost.owls ?? []).includes(o)),
});

describe('MM-189: the port’s settings that shorten the story', () => {
    it('Skip Intro and First Cycle starts as a human in town: Next is the swamp', () => {
        const start = merge(
            { magic: true, human: true, items: ['ocarina_of_time', 'deku_mask'], quest: ['song_time', 'song_healing'] },
            week(59, 0x04), week(31, 0x04),
        );
        expect(nextOf(stateOf(start))).toBe('enter_swamp');
    });

    it('with fewer Zora eggs asked for, the ones left behind are never next again', () => {
        const three: Save = { switches: fortressBottled.switches?.slice(1) ?? [] };
        const hatched = merge(eggsNeeded, three, week(19, 0x40));
        expect(nextOf(stateOf(merge(eggsNeeded, three)))).toBe('fortress_eggs');
        expect(nextOf(stateOf(hatched))).toBe('bossa_nova');
        expect(nextOf(stateOf(merge(hatched, quest('song_bossa_nova'))))).toBe('wake_turtle');
        expect(nextOf(stateAfterSong(merge(hatched, quest('song_bossa_nova'))))).toBe('wake_turtle');
    });
});

const [DEED, ROOF] = [week(17, 0x80), { scene: 'clock_tower_rooftop' }];
/* the moments lost, and the first step by which something later has ticked the step they are for */
const LOST: Array<[step: string, lost: Save, by: string]> = [
    ['bombers_code', week(73, 0x20), 'moons_tear'],
    ['telescope', week(74, 0x80), 'town_deed'],
    ['moons_tear', week(74, 0x40), 'first_midnight'],
    ['first_midnight', week(8, 0x40), 'take_ocarina'],
    ['enter_swamp', week(1, 0x01), 'song_of_soaring'],
    ['find_koume', merge(week(16, 0x10), week(84, 0x40), week(12, 0x08)), 'monkeys_song'],
    ['koume_potion', merge(week(84, 0x40), week(12, 0x08)), 'monkeys_song'],
    ['save_koume', week(12, 0x08), 'monkeys_song'],
    ['enter_mountains', week(0, 0x20), 'goron_mask'],
    ['enter_coast', week(1, 0x08), 'hookshot'],
    ['climb_canyon', { owls: [8] }, 'gibdo_mask'],
    ['climb_stone_tower', { owls: [9] }, 'turn_tower'],
];

describe('MM-189: any one moment lost is made good by what follows it', () => {
    it.each(LOST)('%s without %j, by %s', (step, lost, by) => {
        const before = stateOf(without(saveBefore(step), lost));
        const after = stateOf(without(saveBefore(by), lost));
        expect([statusOf(step, before), statusOf(step, after), nextOf(after)]).toEqual(['not_done', 'done', by]);
    });

    it.each<[string, Save[]]>([
        ['enter_swamp', [{ owls: [7] }, quest('song_soaring'), quest('song_sonata'), quest('remains_odolwa')]],
        ['enter_mountains', [{ owls: [3] }, item('lens_of_truth'), item('goron_mask'), quest('remains_goht')]],
        ['enter_coast', [{ owls: [0] }, item('zora_mask'), quest('remains_gyorg')]],
    ])('%s: each thing won beyond it is enough, and outlives the Song of Time', (id, ways) => {
        for (const way of ways) expect([way, statusOf(id, stateAfterSong(way))]).toEqual([way, 'done']);
    });

    it('the statues of other places are not those', () => {
        const others = (own: number): Save => ({ owls: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(o => o !== own) });
        expect([['enter_swamp', 7], ['enter_mountains', 3], ['enter_coast', 0]].map(([id, own]) => statusOf(String(id), stateOf(others(Number(own)))))).toEqual([
            'not_done', 'not_done', 'not_done',
        ]);
    });

    it('nothing of the first night is ticked by the roof alone, nor kept by the song', () => {
        expect(['bombers_code', 'telescope', 'moons_tear', 'town_deed'].map(id => statusOf(id, stateOf(ROOF)))).toEqual(Array(4).fill('not_done'));
        expect(['bombers_code', 'telescope', 'moons_tear', 'town_deed'].map(id => statusOf(id, stateAfterSong(DEED)))).toEqual(Array(4).fill('not_done'));
        expect(ROWS.map(r => r.id)).toEqual(steps.map(s => s.id));
    });
});

describe('MM-196: what a player never fetched holds no chapter open', () => {
    /* the save as each chapter ends: what its last step rests on, that night and after the Song of Time once the remains are held */
    it('a chapter’s end closes every step in it', () => {
        for (const c of walkthrough.chapters) {
            const end = c.steps.at(-1);
            const save = ROWS.find(r => r.id === end?.id)?.on[0];
            if (!save) throw new Error(`no end in ${c.id}`);
            expect([c.id, c.steps.filter(s => statusOf(s.id, stateOf(save)) !== 'done').map(s => s.id)]).toEqual([c.id, []]);
        }
    });

    it('the four remains alone: every temple and the way to it is finished, and stays so', () => {
        const remains: Save = { quest: ['remains_odolwa', 'remains_goht', 'remains_gyorg', 'remains_twinmold'] };
        const ways = ['to_the_swamp', 'swamp_temple', 'mountain_temple', 'to_the_mountains', 'sea_temple', 'to_the_sea', 'tower_temple', 'to_the_canyon'];
        const open = walkthrough.chapters.filter(c => ways.includes(c.id)).flatMap(c => c.steps).filter(s => statusOf(s.id, stateAfterSong(remains)) !== 'done');
        expect(open.map(s => s.id)).toEqual([]);
    });
});

describe('MM-189: a wrapper from before the port’s note of the last fight was read', () => {
    const older = (state: GameState): GameState => {
        const { [FINISHED_SET]: _finished, ...flagSets } = state.flagSets ?? {};
        return { ...state, flagSets };
    };
    const upTo = ROWS.slice(0, ROWS.findIndex(r => r.id === 'last_midnight')).map(r => r.id);

    it('Next goes on as it did up to the last night', () => {
        expect(upTo.map(id => nextOf(older(stateOf(saveBefore(id)))))).toEqual(upTo);
    });

    it('with all four remains, it can’t tell whether the last fight is won: Next names none', () => {
        const lastDays = older(stateAfterSong(saveBefore('last_midnight')));
        expect(['last_midnight', 'call_giants', 'moon_field', 'last_fight'].map(id => statusOf(id, lastDays))).toEqual(Array(4).fill('untracked'));
        expect(nextOf(lastDays)).toBeUndefined();
    });
});
