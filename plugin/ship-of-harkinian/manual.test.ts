import {
    createEvaluationContext,
    evaluate,
    referenceFound,
    spoilerView,
    walkthroughReach,
    type Condition,
    type GameState,
    type ReferenceEntry,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { OOT_PORTRAITS } from '../zelda/tools/data/portraits.js';
import { maskedOnAFreshSave, saveMeeting as saveOf, summariesEchoingTitles } from '../zelda/story-saves.js';
import path from 'node:path';
import { decodeSohSnapshot } from './decode.js';
import { sohSnapshot } from './fixtures/snapshots.js';
import { readAndClear } from './fixtures/story.js';
import { STORY_SECTION_ID, storyEntryId } from '../zelda/manual.js';
import { walkthrough } from './catalogue/walkthrough.js';
import pack from './pack.js';

const cat = pack.catalogue;
/* the decoder's flags and sets, each read unset unless a condition sets it */
const FLAGS = Object.keys(decodeSohSnapshot(sohSnapshot()).flags);
const saveMeeting = (conds: Condition[]) => saveOf(conds, FLAGS, readAndClear());
const section = (id: string) => {
    const s = cat.reference.find(x => x.id === id);
    if (!s) throw new Error(`no Ref section ${id}`);
    return s;
};
const story = section(STORY_SECTION_ID).entries;
const chapters = walkthrough.chapters;

/* every tracked step of the first `n` chapters done */
const saveThrough = (n: number): GameState =>
    saveMeeting(chapters.slice(0, n).flatMap(c => c.steps.flatMap(s => (s.done ? [s.done] : []))));

const reveal = (e: ReferenceEntry | undefined, s: GameState) =>
    e?.revealWhen ? evaluate(e.revealWhen, s, createEvaluationContext(cat, s)) : 'met';

describe("OOT-22: the manual's story so far", () => {
    it('has one entry per walkthrough chapter, in its order', () =>
        expect(story.map(e => e.id)).toEqual(chapters.map(c => storyEntryId(c.id))));

    /* every chapter's closing step done but one earlier chapter's: the entries after it wait, as
     * the walkthrough holds back their titles (a temple done out of order) */
    const closing = chapters.map(c => c.steps.filter(s => s.done).at(-1)?.done);
    it.each(chapters.slice(0, -1).map((c, i) => [c.id, i] as const))(
        'with %s left open and every other chapter closed, no later entry opens',
        (_, open) => {
            const s = saveMeeting(closing.flatMap((c, i) => (c && i !== open ? [c] : [])));
            const reach = walkthroughReach(walkthrough, s, createEvaluationContext(cat, s));
            story.forEach((e, i) => {
                const id = chapters[i]?.id ?? '';
                if (i <= open) expect(reveal(e, s), id).toBe('met');
                else {
                    expect(reveal(e, s), id).toBe('unmet');
                    expect(reach.chapter(id) === 'met' && !chapters[i]?.steps.some(st => st.done && evaluate(st.done, s, createEvaluationContext(cat, s)) === 'met'), id).toBe(false);
                }
            });
        },
    );

    it("tells Sheik's secret only with all six temples done: the Spirit Temple before the Shadow Temple isn't enough", () => {
        const last = story.at(-1);
        const allBut = (skip: string) =>
            saveMeeting(closing.flatMap(c => (c && JSON.stringify(c) !== JSON.stringify({ has: skip }) ? [c] : [])));
        expect(reveal(last, allBut('medallion_shadow'))).toBe('unmet');
        expect(reveal(last, saveMeeting(closing.flatMap(c => (c ? [c] : []))))).toBe('met');
    });

    /* the sdk's own reach (walkthroughReach, which hides chapter titles) agrees, chapter by chapter */
    it.each(chapters.map((c, i) => [c.id, i] as const))(
        'with every chapter before %s done: its entry and the walkthrough open, the next ones wait',
        (id, k) => {
            const s = saveThrough(k);
            const reach = walkthroughReach(walkthrough, s, createEvaluationContext(cat, s));
            expect(reach.chapter(id)).toBe('met');
            expect(reveal(story[k], s)).toBe('met');
            const next = chapters[k + 1];
            if (!next) return;
            expect(reach.chapter(next.id)).toBe('unmet');
            expect(reveal(story[k + 1], s)).toBe('unmet');
        },
    );

    it('draws the first entry at every level, and the rest as "?" at level 2 and not at all at level 1', () => {
        const s = saveThrough(0);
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
});

describe("OOT-22: the manual's people", () => {
    const people = section('people').entries;

    it("OOT-23: says something besides the title in each summary", () =>
        expect(summariesEchoingTitles(people)).toEqual([]));

    /* the picture sits centred beside the title and summary: a summary past two short lines
     * leaves the title above it (the core demo's "isn't before its title on its row") */
    it("OOT-23: keeps each summary to 80 characters, so the picture stays beside the title", () =>
        expect(people.filter(p => (p.summary?.length ?? 0) > 80).map(p => p.id)).toEqual([]));

    it('OOT-23: pictures each person whose model the assets draw, and only them', () => {
        const pictured = (entryId: string) => {
            const id = entryId.slice('person_'.length);
            return Object.hasOwn(OOT_PORTRAITS, id) ? `person_${id}` : undefined;
        };
        for (const p of people) expect(p.icon, p.id).toBe(pictured(p.id));
        expect(people.filter(p => p.icon)).toHaveLength(Object.keys(OOT_PORTRAITS).length);
        /* a light with no model, and a tree that's part of its scene */
        expect(people.filter(p => !p.icon).map(p => p.id)).toEqual(['person_navi', 'person_great_deku_tree']);
    });
    const person = (id: string) => {
        const p = people.find(e => e.id === `person_${id}`);
        if (!p) throw new Error(`no person ${id}`);
        return p;
    };
    const chapterReach = (id: string): Condition | undefined =>
        story.find(e => e.id === storyEntryId(id))?.revealWhen;

    it('names each person with the reach of the chapter they first appear in', () => {
        expect(person('saria').revealWhen).toBeUndefined();
        expect(person('princess_zelda').revealWhen).toEqual(chapterReach('hyrule_castle'));
        expect(person('darunia').revealWhen).toEqual(chapterReach('death_mountain'));
        expect(person('sheik').revealWhen).toEqual(chapterReach('forest_temple'));
        expect(person('ganondorf').revealWhen).toEqual(chapterReach('death_mountain'));
        expect(person('nabooru').revealWhen).toEqual(chapterReach('spirit_temple'));
    });

    it("names Malon once the game records meeting her, not before", () => {
        const malon = person('malon_and_talon');
        expect(reveal(malon, saveMeeting([]))).toBe('unmet');
        expect(reveal(malon, saveMeeting([{ flag: 'met_malon' }]))).toBe('met');
    });

    it('gives every person a Where line and a one-line summary', () => {
        for (const p of people) {
            expect(p.rows?.find(r => r.label === 'Where')?.detail, p.id).toBeTruthy();
            expect(p.summary?.length ?? 0, p.id).toBeGreaterThan(0);
        }
    });
});

describe("OOT-22: the manual's other sections", () => {
    it('reads in a manual order after the game’s own pages', () => {
        const ids = cat.reference.map(s => s.id);
        expect(ids.slice(-4)).toEqual(['backstory', 'story_so_far', 'people', 'how_to_play']);
    });

    it('names no gated entry or unvisited place in an always-shown title, which would mask it', () => {
        const masked = maskedOnAFreshSave({
            catalogue: cat,
            fresh: saveMeeting([]),
            manifestPath: path.resolve(__dirname, '../registry/games/ship-of-harkinian/manifest.json'),
            sectionIds: ['backstory', 'how_to_play'],
        });
        expect(masked).toEqual([]);
    });

    it('shows the backstory and how to play from the start', () => {
        for (const id of ['backstory', 'how_to_play'])
            for (const e of section(id).entries) expect(e.revealWhen, e.id).toBeUndefined();
    });
});
