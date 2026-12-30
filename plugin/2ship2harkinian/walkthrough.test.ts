import {
    createEvaluationContext,
    evaluate,
    findNextStep,
    GameManifestSchema,
    getStepStatus,
    isPinHidden,
    spoilerView,
    walkthroughReach,
    type Condition,
    type GameState,
} from '@mabelguide/sdk';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { drawnText, linesNaming } from '../zelda/drawn-text.js';
import { keptBackWaysOut, placesNamedBy } from '../zelda/named-ways.js';
import { catalogue } from './catalogue.js';
import {
    ROWS,
    STAGES,
    allRemains,
    eggsNeeded,
    fortressBottled,
    goht,
    gyorg,
    human,
    item,
    lullaby,
    merge,
    mountainsDone,
    newGame,
    ocarina,
    ocarinaBack,
    quest,
    saveBefore,
    seaDone,
    stateAfterSong,
    stateOf,
    storyDone,
    swampDone,
    week,
    type Save,
} from './fixtures/story.js';
import { SMALL_KEYS_LIST } from './keys.js';
import { walkthrough as ootWalkthrough } from '../ship-of-harkinian/catalogue/walkthrough.js';
import { walkthrough } from './walkthrough.js';

const ctxOf = (s: GameState) => createEvaluationContext(catalogue, s);

const allSteps = walkthrough.chapters.flatMap(c => c.steps.map(step => ({ chapter: c, step })));
const stepOf = (id: string) => {
    const hit = allSteps.find(s => s.step.id === id);
    if (!hit) throw new Error(`no step ${id}`);
    return hit.step;
};
const statusOf = (id: string, state: GameState) => getStepStatus(stepOf(id), state, ctxOf(state));
const nextOf = (state: GameState) => findNextStep(walkthrough, state, ctxOf(state))?.step.id;

describe('MM-41: a step ticks from the save, through the three-day cycle', () => {
    /* MM-188: a step nothing ticks stays open for ever: fold what it says into the next one that is read */
    it('MM-188: every step has a condition, and a row here', () => {
        expect(allSteps.filter(s => !s.step.done).map(s => s.step.id)).toEqual([]);
        expect(ROWS.map(r => r.id)).toEqual(allSteps.map(s => s.step.id));
    });

    it.each(ROWS)('$id ($kind) is open on a new game', ({ id }) => {
        expect(statusOf(id, stateOf({}))).toBe('not_done');
    });

    it.each(ROWS)('$id ($kind) ticks', ({ id, on }) => {
        for (const save of on) expect([save, statusOf(id, stateOf(save))]).toEqual([save, 'done']);
    });

    it.each(ROWS.filter(r => r.kind === 'kept'))('$id stays ticked after the Song of Time', ({ id, on }) => {
        for (const save of on) expect([save, statusOf(id, stateAfterSong(save))]).toEqual([save, 'done']);
    });

    it.each(ROWS.filter(r => r.kind === 'cycle'))(
        '$id comes back after the Song of Time, until what follows it is won',
        ({ id, on, later }) => {
            for (const save of on) {
                expect([save, statusOf(id, stateAfterSong(save))]).toEqual([save, 'not_done']);
                for (const won of later)
                    expect([won, statusOf(id, stateAfterSong(merge(save, won)))]).toEqual([won, 'done']);
            }
        },
    );

    it('the first Song of Time is learnt on the roof but only done once the clock has gone back', () => {
        const learnt = merge(ocarina, quest('song_time'), { day: 3, night: true, scene: 'clock_tower_rooftop' });
        expect(statusOf('first_song_of_time', stateOf(learnt))).toBe('not_done');
        expect(statusOf('first_song_of_time', stateAfterSong(learnt))).toBe('done');
    });
});

describe('MM-42: Next names the right step', () => {
    it.each(STAGES)('%s', (_stage, save, next) => expect(nextOf(stateOf(save))).toBe(next));

    it.each(STAGES)('right after the Song of Time: %s', (_stage, save, _next, afterSong) =>
        expect(nextOf(stateAfterSong(save))).toBe(afterSong),
    );

    it('goes back to the mountains when the third temple was done before the second', () => {
        const seaFirst = merge(lullaby, item('powder_keg'), item('ice_arrows'), gyorg, {
            items: ['zora_mask', 'hookshot'],
            quest: ['song_epona', 'song_bossa_nova'],
        });
        expect(nextOf(stateOf(seaFirst))).toBe('sleeping_giant');
        /* and with the second done too, past the sea */
        expect(nextOf(stateOf(merge(seaFirst, item('fire_arrows'), goht)))).toBe('captains_hat');
    });

    /* the ladders' switch: the way to the key goes round it, so it never changes what is next */
    it.each([
        ['the ladders down, on a first visit or a later one', { switches: [[0x1b, 0x09]] }],
        ['the ladders gone, after the song', {}],
    ] satisfies Array<[string, Save]>)('the boss key is next with the bow won, %s', (_visit, ladders) =>
        expect(nextOf(stateOf(merge(saveBefore('woodfall_boss_key'), ladders)))).toBe('woodfall_boss_key'),
    );

    it('MM-188: goes on step by step to the end, and once it is won there is nothing next, on that night or any later', () => {
        /* the last night is a cycle of its own: every one before it has ended in the song */
        const before = (id: string) => (id === 'last_midnight' ? stateAfterSong : stateOf)(saveBefore(id));
        expect(ROWS.map(r => nextOf(before(r.id)))).toEqual(ROWS.map(r => r.id));
        expect(nextOf(stateOf(storyDone))).toBeUndefined();
        expect(nextOf(stateAfterSong(storyDone))).toBeUndefined();
        const LAST_NIGHT = ['last_midnight', 'call_giants', 'moon_field', 'last_fight'];
        const open = (state: GameState) => LAST_NIGHT.filter(id => statusOf(id, state) !== 'done');
        expect([open(stateOf(storyDone)), open(stateAfterSong(storyDone))]).toEqual([[], []]);
    });

    it('MM-188: a timed run finished early is not the last fight won', () => {
        expect(statusOf('last_fight', stateOf(merge(mountainsDone, { finished: true })))).toBe('not_done');
    });

    it('one egg short is not all of them', () => {
        const three = merge(eggsNeeded, { switches: fortressBottled.switches?.slice(1) ?? [] });
        expect(nextOf(stateOf(three))).toBe('fortress_eggs');
    });

    it('does not count the roof’s open door in a later cycle as the end', () => {
        expect(nextOf(stateOf(merge(swampDone, week(8, 0x40), { day: 3, night: true })))).toBe('bomb_bag');
    });
});

/* every item a condition asks for */
const itemsIn = (c: Condition | undefined): string[] => {
    if (!c) return [];
    if ('has' in c) return [c.has];
    if ('all' in c) return c.all.flatMap(itemsIn);
    if ('any' in c) return c.any.flatMap(itemsIn);
    return 'not' in c ? itemsIn(c.not) : [];
};

describe('MM-40: someone who moves with the day is looked for in each place', () => {
    it.each([
        ['koume_potion', ['First Day', 'Second and Third', 'Woods of Mystery', 'as yourself'], ['by the shop']],
        ['frozen_elder', ['on the first', 'on the second', 'on the third', 'Mountain Village itself'], []],
        /* the brothers race in daylight on all three days (EnIn) */
        ['garos_mask', ['any of the three days', '10 Rupees'], ['before the third']],
    ])('%s', (id, places, wrong) => {
        expect(places.filter(p => !stepOf(id).text.includes(p))).toEqual([]);
        expect(wrong.filter(p => stepOf(id).text.includes(p))).toEqual([]);
    });
});

/* the steps with nothing to point at, and why */
const NO_PIN: Record<string, string> = {};

describe('MM-134, MM-206: a step names what the player goes to', () => {
    it('every step names a pin, but for those that are not one place', () =>
        expect(allSteps.filter(s => !s.step.pinId).map(s => s.step.id)).toEqual(Object.keys(NO_PIN)));

    /* where the player stands when the step opens is the side the way in is drawn on */
    it.each([
        ['enter_swamp', 'termina_field', 'ex_2'],
        ['find_koume', 'southern_swamp', 'ex_8'],
        ['bomb_bag', 'bomb_shop', 'act_r0_0'],
        ['enter_mountains', 'termina_field', 'ex_4'],
        ['enter_coast', 'termina_field', 'ex_3'],
        ['pinnacle_eggs', 'great_bay_coast', 'ex_4'],
        ['eggs_to_lab', 'great_bay_coast', 'ex_8'],
    ])('%s names the way in, from %s', (id, place, pin) => {
        const hit = allSteps.find(s => s.step.id === id);
        expect([hit?.step.locationId ?? hit?.chapter.locationId, hit?.step.pinId]).toEqual([place, pin]);
    });
});

describe('MM-135: what stands somewhere else by the day is on the Map only where it is now', () => {
    const shown = (at: string, id: string, label: string, day: number, night = false): boolean =>
        !isPinHidden({ id, label, kind: 'npc' }, catalogue.pinRules ?? [], { ...stateOf({ day, night }), locationId: at });

    it.each([
        ['act_r0_3', 1],
        ['act_r0_5', 2],
        ['act_r0_4', 3],
    ])('the wounded Zora at %s on day %i alone, by day and by night', (id, on) => {
        for (const day of [1, 2, 3])
            for (const night of [false, true])
                expect([day, night, shown('great_bay_coast', id, 'Mikau', day, night)]).toEqual([day, night, day === on]);
    });

    it.each([
        ['act_r8_0', 2],
        ['act_r6_0', 3],
    ])('Kotake in the woods at %s on day %i alone, and her counter empty until the potion is given', (id, on) => {
        for (const day of [1, 2, 3]) {
            expect([day, shown('woods_of_mystery', id, 'Kotake', day)]).toEqual([day, day === on]);
            expect([day, shown('magic_hags_potion_shop', 'act_r0_0', 'Kotake', day)]).toEqual([day, day === 1]);
        }
    });

    it('the town’s Stray Fairy over the pool by day and in East Clock Town by night', () => {
        for (const day of [1, 2, 3])
            for (const night of [false, true]) {
                expect(shown('laundry_pool', 'act_r0_4', 'Stray Fairy', day, night)).toBe(!night);
                expect(shown('east_clock_town', 'act_r0_1', 'Stray Fairy', day, night)).toBe(night);
            }
    });
});

describe('MM-209: an errand is a step of its own, open until the thing is in hand', () => {
    const heard = saveBefore('hot_spring_water');
    const water = item('hot_spring_water');
    const missing = (save: Save) => (stepOf('frozen_elder').needs ?? []).filter(id => !stateOf(save).inventory?.includes(id));

    it('with the Goron Mask won and the child heard, Next is the water under the grave', () => {
        expect(stateOf(heard).inventory).toContain('goron_mask');
        expect(nextOf(stateOf(heard))).toBe('hot_spring_water');
        expect(missing(heard)).toEqual(['hot_spring_water']);
    });

    it('with it in the bottle Next is the elder; gone cold, it is the grave again', () => {
        expect(nextOf(stateOf(merge(heard, water)))).toBe('frozen_elder');
        expect(missing(merge(heard, water))).toEqual([]);
        expect(nextOf(stateOf(merge(heard, item('spring_water'))))).toBe('hot_spring_water');
    });

    it('never comes back once the elder has taught his song, in a later cycle too', () => {
        const taught = merge(heard, item('bottle'), { quest: ['song_lullaby_intro'] });
        expect([stateOf(taught), stateAfterSong(taught)].map(nextOf)).toEqual(['goron_lullaby', 'goron_lullaby']);
    });

    it('says which grave, the way up, the Goron, the empty bottle and the minute, on the Map there', () => {
        const step = stepOf('hot_spring_water');
        expect([step.locationId, step.pinId]).toEqual(['goron_graveyard', 'act_r0_4']);
        expect(['Mountain Village', 'ladder', 'Goron Graveyard', 'as a Goron', 'empty bottle', 'the witch’s potion', 'a minute'].filter(w => !step.text.includes(w))).toEqual([]);
    });

    it('a step ticked by walking in asks for nothing there: the next one does', () => {
        const byArrival = allSteps.filter(s => s.step.id.startsWith('enter_')).map(s => s.step);
        expect(byArrival.map(s => s.id)).toEqual(['enter_swamp', 'enter_mountains', 'enter_coast']);
        expect(byArrival.filter(s => /Owl Statue/.test(s.text)).map(s => s.id)).toEqual([]);
        expect(['find_koume', 'lens_of_truth'].filter(id => !stepOf(id).text.includes('Strike the Owl Statue'))).toEqual([]);
    });
});

describe('MM-41: a step that is left after the Song of Time asks for no work twice', () => {
    it('goes back into the castle by its front gate, not through the well', () =>
        expect(stepOf('elegy').text).toMatch(/front gate.*floor switch.*sun block/));
});

describe('MM-43: a step points at the Map and lists its needs', () => {
    it("puts every step on one of the game's maps", () => {
        const file = path.join(import.meta.dirname, '../registry/games/2ship2harkinian/manifest.json');
        const manifest = GameManifestSchema.parse(JSON.parse(fs.readFileSync(file, 'utf8')));
        for (const { chapter, step } of allSteps)
            expect(manifest.locations, step.id).toHaveProperty(step.locationId ?? chapter.locationId ?? 'none');
    });

    it('needs only items the catalogue draws', () => {
        const known = new Set(catalogue.items.map(i => i.id));
        const needed = allSteps.flatMap(s => s.step.needs ?? []);
        expect(needed.length).toBeGreaterThan(0);
        expect(needed.filter(id => !known.has(id))).toEqual([]);
    });

    it.each([
        ['town_fairy', 'laundry_pool', 'act_r0_4'],
        ['bombers_code', 'north_clock_town', 'act_r0_14'],
        ['woodfall_bow', 'woodfall_temple', 'chest_27'],
        ['snowhead_boss_key', 'snowhead_temple', 'chest_30'],
        ['hookshot', 'pirates_fortress_interior', 'chest_2'],
        ['mirror_shield', 'beneath_the_well', 'chest_27'],
        ['giants_mask', 'stone_tower_temple_inverted', 'chest_26'],
    ])('%s points at its pin in %s', (id, location, pin) => {
        const hit = allSteps.find(s => s.step.id === id);
        expect(hit?.step.locationId ?? hit?.chapter.locationId).toBe(location);
        expect(hit?.step.pinId).toBe(pin);
    });

    it('needs nothing the player could not have by then', () => {
        /* each step's needs are won in an earlier step (the Deku Mask with the Song of Healing), come with the game, or are bought */
        const BOUGHT = ['moons_tear', 'deku_stick', 'powder_keg', 'magic_beans', 'deku_nut', 'pictograph_box']; // where, in step-needs.test.ts
        const START = ['kokiri_sword', 'deku_mask', 'boss_key', 'song_oath', ...BOUGHT];
        const won = new Set(START);
        for (const { step } of allSteps) {
            expect([step.id, (step.needs ?? []).filter(id => !won.has(id))]).toEqual([step.id, []]);
            for (const id of itemsIn(step.done)) won.add(id);
        }
    });
});

const REGIONS = /Swamp|Woodfall|Mountain|Goron|Snowhead|Great Bay|Zora|Pirate|Ikana|Canyon|Stone Tower/;
const BOSSES = /Odolwa|Goht|Gyorg|Twinmold|Giants?\b(?!['’]s)/;

describe('MM-44: a first-time player reads no region, boss or Giant early', () => {
    const titlesDrawn = (state: GameState): string[] => {
        const ctx = ctxOf(state);
        const reach = walkthroughReach(walkthrough, state, ctx);
        return walkthrough.chapters
            .filter(
                c =>
                    spoilerView('left', {
                        found: reach.chapter(c.id),
                        safe: c.revealWhen ? evaluate(c.revealWhen, state, ctx) : undefined,
                        kind: 'title',
                    }) === 'shown',
            )
            .flatMap(c => [c.title, ...c.steps.map(s => s.title)]);
    };

    it('draws the first chapter alone on Day 1, and one more at each milestone', () => {
        const chapters = (save: Save) =>
            walkthrough.chapters.filter(c => titlesDrawn(stateOf(save)).includes(c.title)).map(c => c.id);
        expect(chapters(newGame)).toEqual(['first_three_days']);
        expect(chapters(ocarinaBack)).toEqual(['first_three_days', 'human_again']);
        expect(chapters(human)).toEqual(['first_three_days', 'human_again', 'to_the_swamp']);
        expect(chapters(swampDone).at(-1)).toBe('to_the_mountains');
        expect(chapters(mountainsDone).at(-1)).toBe('to_the_sea');
        expect(chapters(seaDone).at(-1)).toBe('to_the_canyon');
        expect(chapters(allRemains).at(-1)).toBe('the_last_night');
    });

    it('names no region on Day 1, in a title or in the hint of a step', () => {
        expect(titlesDrawn(stateOf(newGame)).filter(t => REGIONS.test(t))).toEqual([]);
        const first = walkthrough.chapters[0]?.steps ?? [];
        expect(first.length).toBeGreaterThan(0);
        expect(first.filter(s => REGIONS.test(s.text) || BOSSES.test(s.text))).toEqual([]);
    });

    it('names no boss, and no Giant before all four are freed', () => {
        const early = walkthrough.chapters.filter(c => c.id !== 'the_last_night');
        const lines = early.flatMap(c => [c.title, ...c.steps.flatMap(s => [s.title, s.text])]);
        expect(lines.filter(l => BOSSES.test(l))).toEqual([]);
    });

    it('draws none of it anywhere at levels 1 and 2 on Day 1', () => {
        for (const level of ['found', 'left'] as const)
            expect(linesNaming(drawnText(catalogue, stateOf(newGame), level), BOSSES)).toEqual([]);
    });
});

describe('MM-40, MM-45: the story, and only the story', () => {
    it('MM-40: the pack ships it, the three days first, then region by region', () => {
        expect(catalogue.walkthrough?.chapters.map(c => c.id)).toEqual([
            'first_three_days',
            'human_again',
            'to_the_swamp',
            'swamp_temple',
            'to_the_mountains',
            'mountain_temple',
            'to_the_sea',
            'sea_temple',
            'to_the_canyon',
            'tower_temple',
            'the_last_night',
        ]);
    });

    it('MM-40: each step is short and says how', () => {
        for (const { step } of allSteps) {
            expect([step.id, step.title.length <= 40]).toEqual([step.id, true]);
            expect([step.id, step.text.length <= 480]).toEqual([step.id, true]);
        }
    });

    it('MM-45: asks for no mask the story does without, no fairy count and no Notebook', () => {
        const STORY_MASKS = [
            'deku_mask',
            'goron_mask',
            'zora_mask',
            'captains_hat',
            'garos_mask',
            'gibdo_mask',
            'giants_mask',
        ];
        const masks = catalogue.items.filter(i => i.category === 'mask' || i.category === 'form').map(i => i.id);
        const optional = [...masks.filter(id => !STORY_MASKS.includes(id)), 'gilded_sword'];
        const asked = allSteps.flatMap(s => [...(s.step.needs ?? []), ...itemsIn(s.step.done)]);
        expect(asked.filter(id => optional.includes(id))).toEqual([]);
        expect(JSON.stringify(allSteps)).not.toMatch(/"counter"|"met_|bombers_notebook/);
    });
});

describe('MM-98: a temple gives its keys in any order', () => {
    it('no step counts the small keys, which any order would make wrong', () => {
        const texts = (catalogue.walkthrough?.chapters ?? []).flatMap(c => c.steps.map(s => s.text));
        expect(texts.filter(t => /small key/.test(t))).not.toEqual([]);
        expect(texts.filter(t => /\b(first|second|third|next|last|final) (small )?key\b/i.test(t))).toEqual([]);
    });
});

const REGISTRY = path.join(import.meta.dirname, '../registry/games/2ship2harkinian/manifest.json');

describe('MM-103: the Map names a way out to a place the open step names', () => {
    it.each(allSteps.map(s => s.step.id))('%s', id => {
        /* the tower opened on the first cycle's last night, so the last night to come is after the song */
        const state = (id === 'last_midnight' ? stateAfterSong : stateOf)(saveBefore(id));
        expect(nextOf(state)).toBe(id);
        expect(keptBackWaysOut({ catalogue, state, manifestPath: REGISTRY, step: stepOf(id) })).toEqual([]);
    });

    it('has places to name, Termina Field for the south gate among them', () => {
        expect(placesNamedBy(REGISTRY, stepOf('enter_swamp'))).toEqual(['Termina Field', 'Southern Swamp']);
        expect(allSteps.filter(s => placesNamedBy(REGISTRY, s.step).length > 0).length).toBeGreaterThan(20);
    });

    it('keeps back a place no step has named yet', () => {
        const kept = (id: string) =>
            keptBackWaysOut({ catalogue, state: stateOf(saveBefore(id)), manifestPath: REGISTRY, step: stepOf('enter_swamp') });
        for (const id of ['town_fairy', 'song_of_healing'])
            expect(kept(id)).toEqual(['found: Termina Field', 'found: Southern Swamp', 'left: Termina Field', 'left: Southern Swamp']);
    });
});

describe('MM-99: where a spare key is stays true once it is taken', () => {
    it.each([['Majora’s Mask', walkthrough], ['Ocarina of Time', ootWalkthrough]] as const)('%s', (_game, { chapters }) => {
        const hints = chapters
            .flatMap(c => c.steps.flatMap(s => s.text.split(/(?<=[.!?])\s+/)))
            .filter(line => /\b(if|short|missing|spare)\b/i.test(line) && /\b(small key|key short|stray fair|skulltula|spare)/i.test(line));
        expect(hints.filter(line => !/ in Items\b/.test(line))).toEqual([]);
    });

    it('the hall in the snow points at the card that ticks each place', () => {
        expect(stepOf('snowhead_boss_key').text).toContain('tap Small Keys in Items');
        const card = catalogue.counters.find(c => c.label === 'Small Keys' && c.opens);
        expect(card?.opens).toEqual({ checklist: SMALL_KEYS_LIST });
    });
});
