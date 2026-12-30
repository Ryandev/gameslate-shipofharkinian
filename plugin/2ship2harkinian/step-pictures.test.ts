import { createEvaluationContext, evaluate, findNextStep, spoilerView, walkthroughReach, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { MM_ACTOR_OBJECTS } from '../zelda/tools/data/actor-tables.js';
import { MM_ICON_RESOURCES, MM_TINTED_ICONS } from '../zelda/tools/data/icon-tables.js';
import { MM_PORTRAITS, portraitIcon } from '../zelda/tools/data/portraits.js';
import { mmBossStatus } from './boss-pins.js';
import { catalogue } from './catalogue.js';
import { ROWS, saveBefore, STAGES, stateOf } from './fixtures/story.js';
import { STEP_PICTURES, STEPS_WITHOUT_PICTURE } from './step-pictures.js';
import { walkthrough } from './walkthrough.js';

const steps = walkthrough.chapters.flatMap(c => c.steps);

describe('core #731: who or what each step shows', () => {
    it("MM-153: gives the catalogue each step's pictures, and nothing to a step without", () => {
        const given = catalogue.walkthrough?.chapters.flatMap(c => c.steps) ?? [];
        expect(given.length).toBe(steps.length);
        for (const s of given) expect(s.shows, s.id).toEqual(STEP_PICTURES[s.id]);
        expect(given.filter(s => s.shows).length).toBe(Object.keys(STEP_PICTURES).length);
    });

    it('has every step once: with its pictures, or with why it has none', () => {
        const ids = steps.map(s => s.id).sort();
        expect([...Object.keys(STEP_PICTURES), ...Object.keys(STEPS_WITHOUT_PICTURE)].sort()).toEqual(ids);
    });

    it('shows one or two, each an actor the maps draw, an item with an icon, or an icon the pack builds', () => {
        const icons = new Map(catalogue.items.map(i => [i.id, i.icon]));
        const drawn = Object.keys(MM_ACTOR_OBJECTS);
        const built = [...Object.keys(MM_ICON_RESOURCES), ...Object.keys(MM_TINTED_ICONS)];
        const people = Object.keys(MM_PORTRAITS).map(portraitIcon);
        for (const [id, shown] of Object.entries(STEP_PICTURES)) {
            expect([1, 2], id).toContain(shown.length);
            for (const s of shown) {
                if ('actor' in s) expect(drawn, id).toContain(s.actor);
                else if ('item' in s) expect(built, `${id}: ${s.item}`).toContain(icons.get(s.item));
                else expect([...built, ...people], id).toContain(s.icon);
            }
        }
    });

    it('never shows neighbours the same picture', () => {
        const same = steps.filter((s, i) => {
            const [shown, before] = [STEP_PICTURES[s.id] ?? [], STEP_PICTURES[steps[i - 1]?.id ?? ''] ?? []];
            return shown.some(a => before.some(b => JSON.stringify(a) === JSON.stringify(b)));
        });
        expect(same.map(s => s.id)).toEqual([]);
    });

    it('shows no twins, and no two skeletons, beside each other', () => {
        const alike = [['koume', 'kotake'], ['captain_keeta', 'stalchild']];
        const actorsOf = (id = '') => (STEP_PICTURES[id] ?? []).flatMap(s => ('actor' in s ? [s.actor] : []));
        const same = steps.filter((s, i) => alike.some(pair => [s.id, steps[i - 1]?.id].every(id => actorsOf(id).some(a => pair.includes(a)))));
        expect(same.map(s => s.id)).toEqual([]);
    });
});

/* each temple's chapter, its lair, and the boss in it, written out here */
const TEMPLES = [
    ['swamp_temple', 'odolwas_lair', 'odolwa'],
    ['mountain_temple', 'gohts_lair', 'goht'],
    ['sea_temple', 'gyorgs_lair', 'gyorg'],
    ['tower_temple', 'twinmolds_lair', 'twinmold'],
] as const;
const LAIRS: ReadonlyMap<string, string> = new Map([...TEMPLES.map(([, lair, boss]) => [boss, lair] as const), ['majora', 'majoras_lair']]);
/* a boss's body, or the face he leaves */
const bossOf = (picture: string) => picture.replace(/^remains_/, '');

describe('MM-184: a temple done shows its boss, and nobody sees him sooner', () => {
    const nextIn = (state: GameState) => findNextStep(walkthrough, state, createEvaluationContext(catalogue, state))?.step;
    const bossesOn = (id: string) => (STEP_PICTURES[id] ?? []).flatMap(s => ('icon' in s ? s.icon : 'item' in s ? s.item : s.actor)).map(bossOf).filter(b => LAIRS.has(b));

    it.each(TEMPLES)('%s: its last picture, which is a finished chapter’s, is its boss', (chapterId, _lair, boss) => {
        const chapter = walkthrough.chapters.find(c => c.id === chapterId);
        const pictured = (chapter?.steps ?? []).filter(s => STEP_PICTURES[s.id]);
        expect(STEP_PICTURES[pictured.at(-1)?.id ?? '']).toEqual([{ item: `remains_${boss}` }]);
    });

    it.each(TEMPLES)('%s: the way to him is Next until Link is in the lair, and again once he is out', (chapterId, lair, boss) => {
        const [way, fight] = (walkthrough.chapters.find(c => c.id === chapterId)?.steps ?? []).slice(-2);
        if (!way || !fight) throw new Error(`${chapterId} has no last two steps`);
        const outside = { ...stateOf(saveBefore(way.id)), locationId: chapterId };
        const ctx = createEvaluationContext(catalogue, outside);
        expect([nextIn(outside)?.id, bossesOn(way.id)]).toEqual([way.id, []]);
        /* so his step is a "?" there, and its picture is not even asked for (the core's SPOILERS-53, 54) */
        const found = walkthroughReach(walkthrough, outside, ctx).step(fight.id);
        expect(spoilerView('left', { found, safe: undefined, kind: 'find' })).toBe('masked');
        expect([nextIn({ ...outside, locationId: lair })?.id, bossesOn(fight.id)]).toEqual([fight.id, [boss]]);
    });

    /* Reveal is kept by the step's id, and 0.8.37 had one step here, by these */
    it.each(['woodfall_boss', 'snowhead_boss', 'great_bay_boss', 'stone_tower_boss'])('a Reveal of the old %s shows no boss', id => {
        expect([steps.some(s => s.id === id), bossesOn(id)]).toEqual([true, []]);
    });

    /* both valves turn back when pushed again, and hold while Link is out of the temple */
    it('sends nobody to a valve already turned', () => {
        const way = steps.find(s => s.id === 'great_bay_boss');
        expect(way?.text).toMatch(/^If the whirlpool still runs the way it did/);
        expect(way?.text).toContain('leave both alone');
    });

    /* the song wipes the switch and keeps what its own step was for, so that step stays done */
    it.each([
        ['great_bay_boss_key', 'the bay’s jet', 'great_bay_ice', /^If no water jet lifts you .* turn the yellow valve/],
        ['stone_tower_boss', 'the tower’s first chest', 'giants_mask', /^If no chest hangs by the door .* stand on the switch/],
        ['woodfall_boss_key', 'a way up without the hall’s ladders', 'woodfall_bow', /^If the main hall’s two ladders are gone, .* lower east door/],
    ])('%s says how to bring back %s, for the step that did stays done', (id, _what, kept, words) => {
        const row = ROWS.find(r => r.id === kept);
        expect([row?.kind, steps.find(s => s.id === id)?.text]).toEqual(['kept', expect.stringMatching(words)]);
    });

    /* Next draws its picture at once at the default level, whatever the step's title */
    it('Next never shows a boss before his pin would name him, at any stage and in any place', () => {
        const named = walkthrough.chapters.flatMap(c => [c.locationId, ...c.steps.map(s => s.locationId)]);
        const places = [...new Set([...named.filter(p => p !== undefined), ...LAIRS.values()])];
        const met = new Set<string>();
        const early = STAGES.flatMap(([stage, save]) =>
            places.flatMap(locationId => {
                const state: GameState = { ...stateOf(save), locationId };
                return bossesOn(nextIn(state)?.id ?? '').flatMap(boss => {
                    const { revealWhen } = mmBossStatus(LAIRS.get(boss) ?? '');
                    if (revealWhen && evaluate(revealWhen, state) === 'met') {
                        met.add(boss);
                        return [];
                    }
                    return [`${stage}, at ${locationId}: ${boss}`];
                });
            }),
        );
        expect(early).toEqual([]);
        expect(met).toContain('odolwa');
    });
});
