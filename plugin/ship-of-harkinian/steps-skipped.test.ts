import { createEvaluationContext, findNextStep, getStepStatus, walkthroughReach, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { FINISHED_SET, OOT_BOSS_KEY_BIT, OOT_INF_TABLE_SET, ootChestCollectedBy, ootDungeonItemHeld, ootEventChkInf, ootInfTable, ootSwitchSetBy, ROOMS_ENTERED_SET } from '../zelda/live.js';
import { walkthrough } from './catalogue/walkthrough.js';
import { saveMeeting } from '../zelda/story-saves.js';
import { readAndClear, saveBefore } from './fixtures/story.js';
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
    ['basement', room(0, 7), 'gohma', []],
    ['basement_web', ootEventChkInf(0x70), 'fairy_ocarina', []],
    ['dodongo_east', ootSwitchSetBy(1, 25), 'bomb_bag', []],
    ['dodongo_stairs', room(1, 9), 'skull_eyes', []],
    ['dodongo_mouth', ootEventChkInf(0x71), 'zora_waterfall', []],
    ['jabu_ruto', ootSwitchSetBy(2, 28), 'jabu_tentacles', []],
    ['jabu_tentacles', ootSwitchSetBy(2, 10), 'barinade', []],
    ['jabu_octorok', room(2, 4), 'barinade', []],
    ['jabu_last_switch', ootEventChkInf(0x76), 'ocarina_of_time', []],
    ['door_of_time', ootEventChkInf(0x4b), 'hookshot', []],
    ['forest_first_keys', ootChestCollectedBy(3, 3), 'fairy_bow', []],
    ['forest_blocks', ootSwitchSetBy(3, 2), 'forest_sisters', []],
    ['forest_sisters', ootChestCollectedBy(3, 13), 'forest_twist', [ootSwitchSetBy(3, 0)]],
    ['forest_boss_key', ootChestCollectedBy(3, 2), 'forest_amy', []],
    ['forest_twist', ootSwitchSetBy(3, 4), 'forest_basement', []],
    ['forest_amy', ootSwitchSetBy(3, 0x1f), 'goron_tunic', []],
    ['forest_basement', ootSwitchSetBy(3, 0x11), 'goron_tunic', []],
    ['shadow_scythe_key', ootChestCollectedBy(7, 2), 'shadow_spikes_key', [ootSwitchSetBy(7, 22)]],
    ['shadow_spikes_key', ootChestCollectedBy(7, 4), 'shadow_pot_key', [ootSwitchSetBy(7, 23)]],
    ['shadow_pot_key', ootSwitchSetBy(7, 24), 'gerudo_card', []],
    ['shadow_bones_key', ootChestCollectedBy(7, 20), 'shadow_ship_key', [ootSwitchSetBy(7, 21)]],
    ['shadow_ship_key', ootChestCollectedBy(7, 13), 'bongo_bongo', []],
    ['shadow_boss_key', ootDungeonItemHeld(7, OOT_BOSS_KEY_BIT), 'gerudo_card', []],
    ['shadow_statue', ootSwitchSetBy(7, 25), 'gerudo_card', []],
    ['spirit_bridge_key', ootChestCollectedBy(6, 0), 'spirit_sun_key', [ootSwitchSetBy(6, 30)]],
    ['spirit_sun_key', ootChestCollectedBy(6, 1), 'spirit_boulder_key', []],
    ['spirit_boulder_key', ootChestCollectedBy(6, 7), 'spirit_light_key', []],
    ['spirit_hand_key', ootChestCollectedBy(6, 2), 'spirit_light_key', []],
    ['spirit_light_key', ootChestCollectedBy(6, 5), 'spirit_boss_key', [ootSwitchSetBy(6, 28)]],
    ['spirit_boss_key', ootDungeonItemHeld(6, OOT_BOSS_KEY_BIT), 'light_arrows', []],
    ['spirit_face', ootSwitchSetBy(6, 4), 'light_arrows', []],
    ['into_grounds', ootEventChkInf(0x14), 'lullaby', []],
    ['mountain_gate', ootInfTable(0x76), 'open_cavern', []],
    ['mountain_gate', ootInfTable(0x76), 'bomb_bag', []],
    ['open_cavern', { flag: 'dodongo_opened' }, 'bomb_bag', [room(1, 0)]],
    ['skull_eyes', ootSwitchSetBy(0x01, 0x1a), 'king_dodongo', [ootEventChkInf(0x71)]],
    ['skull_eyes', ootSwitchSetBy(0x01, 0x1a), 'zora_waterfall', []],
    ['zora_waterfall', WATERFALL, 'feed_jabu', []],
    ['king_zora', { flag: 'king_zora_moved' }, 'boomerang', []],
    ['feed_jabu', FISH, 'barinade', []],
    ['fire_ground_keys', ootChestCollectedBy(4, 1), 'fire_boulder_keys', [ootSwitchSetBy(4, 24)]],
    ['fire_boulder_keys', ootChestCollectedBy(4, 8), 'fire_high_keys', [ootSwitchSetBy(4, 26)]],
    ['fire_high_keys', ootChestCollectedBy(4, 11), 'megaton_hammer', []],
    ['fire_maze', ootSwitchSetBy(4, 25), 'fire_last_goron', []],
    ['fire_last_goron', ootChestCollectedBy(4, 9), 'volvagia', []],
    ['fire_pillar', ootSwitchSetBy(4, 14), 'volvagia', []],
    ['fire_boss_key', ootDungeonItemHeld(4, OOT_BOSS_KEY_BIT), 'iron_boots', []],
    ['ice_blue_fire', ootChestCollectedBy(9, 0), 'iron_boots', []],
    ['ice_block', ootSwitchSetBy(9, 9), 'zora_tunic', []],
    ['water_low_key', ootChestCollectedBy(5, 1), 'water_river_key', []],
    ['water_dragon_key', ootChestCollectedBy(5, 10), 'water_river_key', []],
    ['water_middle_keys', ootChestCollectedBy(5, 6), 'water_river_key', []],
    ['water_high', ootSwitchSetBy(5, 11), 'longshot', [ootSwitchSetBy(5, 10)]],
    ['water_high', ootSwitchSetBy(5, 11), 'water_boss_key', []],
    ['water_river_key', ootChestCollectedBy(5, 3), 'morpha', []],
    ['water_gate_key', ootChestCollectedBy(5, 8), 'morpha', []],
    ['water_boss_key', ootDungeonItemHeld(5, OOT_BOSS_KEY_BIT), 'nocturne', []],
    ['magic_meter', { flag: 'magic_acquired' }, 'hover_boots', []],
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
const ALSO_BY_HAND = ['fairy_ocarina', 'malon_egg', 'silver_scale', 'rutos_letter', 'ocarina_of_time', 'water_level', 'fire_arrows'];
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
        /* a step's own way of being done: its chapter's end, which ticks it too (OOT-179), stands second */
        const own = (chapter: { steps: typeof steps }) =>
            chapter.steps.map((s, i) => ({ id: s.id, done: i < chapter.steps.length - 1 && s.done && 'any' in s.done ? s.done.any[0] : s.done }));
        const left = walkthrough.chapters.flatMap(own).filter(s => restsOnAFlag(s.done) && !rowed.has(s.id)).map(s => s.id);
        expect(left).toEqual([
            /* the shield goes by Mido's row; the others are each closed by what the boss, Zelda or the tower gives, or by the place */
            'deku_shield', 'gohma', 'zeldas_letter', 'king_dodongo', 'barinade',
            'tower', 'ganondorf', 'escape', 'ganon',
        ]);
    });
});

const lacking = (state: GameState, items: readonly string[]): GameState => ({ ...state, inventory: (state.inventory ?? []).filter(i => !items.includes(i)) });
const openIn = (state: GameState) => steps.filter(s => statusOf(s.id, state) !== 'done').map(s => s.id);

describe('OOT-179: what a player never fetched, or lost, holds no chapter open', () => {
    it('all six medallions and no Zora Tunic: every chapter before Ganon’s Castle is finished', () => {
        const castle = saveBefore('light_arrows');
        const eaten = lacking(castle, ['zora_tunic', 'goron_tunic', 'deku_shield']);
        expect(lacking(castle, ['zora_tunic']).inventory).not.toContain('zora_tunic');
        for (const state of [castle, lacking(castle, ['zora_tunic']), eaten]) {
            const before = steps.slice(0, at('light_arrows')).map(s => s.id);
            expect([openIn(state).filter(id => before.includes(id)), nextOf(state)]).toEqual([[], 'light_arrows']);
        }
    });

    it('what the temple gives passes by the tunic and the boots, and what comes before it does not', () => {
        const rows = [['goron_tunic', 'megaton_hammer', 'fairy_bow'], ['zora_tunic', 'longshot', 'iron_boots'], ['iron_boots', 'longshot', 'zora_tunic']] as const;
        for (const [step, by, notBy] of rows) {
            const fresh = saveBefore('kokiri_sword');
            expect([by, notBy].map(i => [i, statusOf(step, { ...fresh, inventory: [i] })])).toEqual([[by, 'done'], [notBy, 'not_done']]);
        }
    });

    it('a chapter’s end closes every step in it, and none of the next chapter’s', () => {
        walkthrough.chapters.forEach((c, i) => {
            const end = c.steps.at(-1)?.done;
            if (!end) throw new Error(`no end in ${c.id}`);
            const state = saveMeeting([end], Object.keys(saveBefore('kokiri_sword').flags), readAndClear());
            expect([c.id, c.steps.filter(s => statusOf(s.id, state) !== 'done').map(s => s.id)]).toEqual([c.id, []]);
            const next = walkthrough.chapters[i + 1]?.steps.at(-1);
            if (next) expect([next.id, statusOf(next.id, state)]).toEqual([next.id, 'not_done']);
        });
    });
});

describe('OOT-189: an errand is passed by only once nothing ahead needs it', () => {
    const missing = (id: string, items: readonly string[]) => lacking(without(saveBefore(id), [{ flag: 'magic_acquired' }]), items);

    it.each([
        /* what comes after can't be had without it, or is past the last use of it */
        ['silver_scale', ['silver_scale'], 'king_zora'],
        ['magic_meter', [], 'hover_boots'],
        ['dins_fire', ['dins_fire'], 'gerudo_card'],
        ['fire_arrows', ['fire_arrows'], 'fire_trial'],
        ['fire_arrows', ['fire_arrows'], 'tower'],
    ])('%s, without %j, is over at %s', (step, items, now) => {
        const past = missing(now, items);
        expect([statusOf(step, past), nextOf(past)]).toEqual(['done', now]);
    });

    it.each([
        /* the bridge and the other trials do without them */
        ['fire_arrows', ['fire_arrows'], 'forest_trial'],
        ['fire_arrows', ['fire_arrows'], 'water_trial'],
        ['fire_arrows', ['fire_arrows'], 'spirit_trial'],
        ['fire_arrows', ['fire_arrows'], 'shadow_trial'],
        /* a Fire Arrow lights the way in as well, but the boss key takes the spell */
        ['dins_fire', ['dins_fire'], 'bongo_bongo'],
        ['silver_scale', ['silver_scale'], 'rutos_letter'],
    ])('%s, without %j, is next at %s', (step, items, now) =>
        expect(nextOf(lacking(saveBefore(now), items))).toBe(step));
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
