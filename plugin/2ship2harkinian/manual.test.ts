import { createEvaluationContext, evaluate, referenceFound, spoilerView, type Condition, type GameState, type ReferenceEntry } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { MM_PORTRAITS } from '../zelda/tools/data/portraits.js';
import { maskedOnAFreshSave, saveMeeting as saveOf, summariesEchoingTitles } from '../zelda/story-saves.js';
import path from 'node:path';
import { decodeTwoShipSnapshot } from './decode.js';
import { mmSnapshot } from './fixtures/snapshots.js';
import { STORY_SECTION_ID, storyEntryId } from '../zelda/manual.js';
import { MM_NOTEBOOK_MET } from './ids.js';
import { itemEntries } from './manual.js';
import pack from './pack.js';

const cat = pack.catalogue;
/* the decoder's flags, each read unset unless a condition sets it */
const FLAGS = Object.keys(decodeTwoShipSnapshot(mmSnapshot()).flags);
const saveMeeting = (conds: Condition[]) => saveOf(conds, FLAGS);
const section = (id: string) => {
    const s = cat.reference.find(x => x.id === id);
    if (!s) throw new Error(`no Ref section ${id}`);
    return s;
};
const story = section(STORY_SECTION_ID).entries;
const main = cat.missions.filter(m => m.group === 'main');
const reveal = (e: ReferenceEntry | undefined, s: GameState) =>
    e?.revealWhen ? evaluate(e.revealWhen, s, createEvaluationContext(cat, s)) : 'met';

describe("MM-20: the manual's story so far", () => {
    it('has one entry per main quest, in the Main Quests order', () => {
        expect(main.map(m => m.id)).toEqual(['prologue', 'woodfall', 'snowhead', 'great_bay', 'ikana', 'moon']);
        expect(story.map(e => e.id)).toEqual(main.map(m => storyEntryId(m.id)));
    });

    it("reveals each entry once the quest before it is done, the first from the start", () =>
        expect(story.map(e => e.revealWhen)).toEqual([
            undefined,
            { has: 'ocarina_of_time' },
            { all: [{ has: 'ocarina_of_time' }, { has: 'remains_odolwa' }] },
            { all: [{ has: 'ocarina_of_time' }, { has: 'remains_odolwa' }, { has: 'remains_goht' }] },
            {
                all: [{ has: 'ocarina_of_time' }, { has: 'remains_odolwa' }, { has: 'remains_goht' }, { has: 'remains_gyorg' }],
            },
            {
                all: [
                    { has: 'ocarina_of_time' },
                    { has: 'remains_odolwa' },
                    { has: 'remains_goht' },
                    { has: 'remains_gyorg' },
                    { has: 'remains_twinmold' },
                ],
            },
        ]));

    it('keeps Ikana\u2019s and the last entry back when Stone Tower falls before Great Bay', () => {
        const s = saveMeeting([{ has: 'ocarina_of_time' }, { has: 'remains_odolwa' }, { has: 'remains_goht' }, { has: 'remains_twinmold' }]);
        expect(reveal(story.at(-1), s)).toBe('unmet');
        expect(reveal(story.at(-2), s)).toBe('unmet');
        expect(reveal(story.at(-3), s)).toBe('met');
    });

    it('draws the first entry at every level, and the rest as "?" at level 2 and not at all at level 1', () => {
        const s = saveMeeting([]);
        const ctx = createEvaluationContext(cat, s);
        const views = (e: ReferenceEntry) =>
            (['found', 'left', 'all'] as const).map(level =>
                spoilerView(level, {
                    found: referenceFound(e, s, ctx),
                    safe: e.revealWhen ? evaluate(e.revealWhen, s, ctx) : undefined,
                    kind: 'title',
                }),
            );
        const [first, ...rest] = story;
        if (!first) throw new Error('no story');
        expect(views(first)).toEqual(['shown', 'shown', 'shown']);
        for (const e of rest) expect(views(e), e.id).toEqual(['withheld', 'masked', 'shown']);
    });

    it.each(main.map((m, k) => [m.id, k] as const))('with every quest before %s done, its entry opens and the next waits', (_, k) => {
        const s = saveMeeting(main.slice(0, k).flatMap(m => (m.done ? [m.done] : [])));
        expect(reveal(story[k], s)).toBe('met');
        if (story[k + 1]) expect(reveal(story[k + 1], s)).toBe('unmet');
    });
});

describe("MM-20: the manual's people", () => {
    const people = section('people').entries;

    it("MM-21: says something besides the title in each summary", () =>
        expect(summariesEchoingTitles(people)).toEqual([]));

    /* the picture sits centred beside the title and summary: a summary past two short lines
     * leaves the title above it (the core demo's "isn't before its title on its row") */
    it("MM-21: keeps each summary to 80 characters, so the picture stays beside the title", () =>
        expect(people.filter(p => (p.summary?.length ?? 0) > 80).map(p => p.id)).toEqual([]));

    it('MM-21: pictures each person whose model the assets draw, and only them', () => {
        const pictured = (entryId: string) => {
            const id = entryId.slice('person_'.length);
            return Object.hasOwn(MM_PORTRAITS, id) ? `person_${id}` : undefined;
        };
        for (const p of people) expect(p.icon, p.id).toBe(pictured(p.id));
        expect(people.filter(p => p.icon)).toHaveLength(Object.keys(MM_PORTRAITS).length);
        /* two lights with no model, a model that faces away, a model that tells the twist */
        expect(people.filter(p => !p.icon).map(p => p.id)).toEqual([
            'person_tatl',
            'person_tael',
            'person_koume_and_kotake',
            'person_kafei',
        ]);
    });
    const person = (id: string) => {
        const p = people.find(e => e.id === `person_${id}`);
        if (!p) throw new Error(`no person ${id}`);
        return p;
    };

    it("lists the Bombers' Notebook's twenty, each named once the game writes them in it", () => {
        for (const [id] of MM_NOTEBOOK_MET) {
            const p = person(id);
            expect(reveal(p, saveMeeting([])), id).toBe('unmet');
            expect(reveal(p, saveMeeting([{ flag: `met_${id}` }])), id).toBe('met');
        }
    });

    it("names the story's people with their quest's reach, and the Giants as the last quest does", () => {
        expect(person('tatl').revealWhen).toBeUndefined();
        expect(person('darmani').revealWhen).toEqual({ all: [{ has: 'ocarina_of_time' }, { has: 'remains_odolwa' }] });
        expect(person('mikau').revealWhen).toEqual({ all: [{ has: 'ocarina_of_time' }, { has: 'remains_odolwa' }, { has: 'remains_goht' }] });
        expect(reveal(person('four_giants'), saveMeeting([]))).toBe('unmet');
        expect(reveal(person('four_giants'), saveMeeting([{ has: 'remains_odolwa' }]))).toBe('met');
    });

    it('gives every person a Where line and a one-line summary', () => {
        for (const p of people) {
            expect(p.rows?.find(r => r.label === 'Where')?.detail, p.id).toBeTruthy();
            expect(p.summary?.length ?? 0, p.id).toBeGreaterThan(0);
        }
    });
});

describe("MM-20: the manual's other sections and items", () => {
    it("reads in a manual's order after the game's own pages, backstory and how to play from the start", () => {
        expect(cat.reference.map(s => s.id).slice(-4)).toEqual(['backstory', 'story_so_far', 'people', 'how_to_play']);
        for (const e of [...section('backstory').entries, ...section('how_to_play').entries.filter(h => !h.item)])
            expect(e.revealWhen, e.id).toBeUndefined();
    });

    it('names no gated entry or unvisited place in an always-shown title, which would mask it', () => {
        const masked = maskedOnAFreshSave({
            catalogue: cat,
            fresh: saveMeeting([]),
            manifestPath: path.resolve(__dirname, '../registry/games/2ship2harkinian/manifest.json'),
            sectionIds: ['backstory', 'how_to_play'],
        });
        /* the forms are held back on purpose (MM-142) */
        expect(masked).toEqual(['Deku Link', 'Goron Link', 'Zora Link', 'Fierce Deity Link']);
    });

    it('refuses an item the catalogue lacks', () => expect(() => itemEntries([])).toThrow(/isn.t a catalogue item/));

    it('gives each described item its own entry in the item guide, opened from the item', () => {
        const guide = cat.itemGuide ?? [];
        for (const id of ['heros_bow', 'hookshot', 'lens_of_truth', 'ice_arrows']) {
            const e = guide.find(g => g.id === id);
            expect(e, id).toMatchObject({ item: id });
            expect(e?.where, id).toBeTruthy();
        }
    });
});
