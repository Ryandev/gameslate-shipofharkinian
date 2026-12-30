import type { Condition, ReferenceEntry, ReferenceRow, ReferenceSection } from '@mabelguide/sdk';
import { portraitIcon } from './tools/data/portraits.js';

/*
 * The Ref page read like a game's manual (the maintainer, 2026-12-21: "think of [the Ref page] a
 * little like the manuals that used to come with some games"): the backstory, the story so far,
 * the people, how to play. Shared by both games; each game gives its own text and its story's
 * stages.
 */

/** One stage of the story (a walkthrough chapter, a main quest) and what closes it in the save. */
export interface StoryStage {
    id: string;
    /** the condition that puts it behind the player (its last tracked step); none: never closed */
    closedBy: Condition | undefined;
}

/**
 * When each stage is reached: the first from the start, every other once every stage before it is
 * closed (each closed as the sdk counts a chapter behind, its last tracked step done). The next
 * step is then in this stage or later (`findNextStep`), so the walkthrough draws its title too. A
 * stage's own steps done early don't reach it, and neither does the stage before it done out of
 * order: an entry tells how the stages before it ended, which the player hasn't all seen then.
 */
export function stageReaches(stages: readonly StoryStage[]): Map<string, Condition | undefined> {
    return new Map(stages.map((s, i) => [s.id, reachAfter(stages.slice(0, i))]));
}

function reachAfter(before: readonly StoryStage[]): Condition | undefined {
    const closed = before.map(closedOrThrow);
    if (closed.length <= 1) return closed[0];
    return { all: closed };
}

function closedOrThrow(stage: StoryStage | undefined): Condition {
    if (!stage?.closedBy) throw new Error(`the stage before a story entry is never closed (${stage?.id})`);
    return stage.closedBy;
}

/** The reach of one stage, for a person met in it. */
export function reachOf(reaches: ReadonlyMap<string, Condition | undefined>, stageId: string): Condition | undefined {
    if (!reaches.has(stageId)) throw new Error(`no story stage ${stageId}`);
    return reaches.get(stageId);
}

export interface ManualText {
    title: string;
    summary: string;
    notes: string[];
}
export interface PersonText {
    summary: string;
    where: string;
    notes?: string[];
}
export interface ControlsText {
    title: string;
    summary?: string;
    rows: ReferenceRow[];
    /** a pad of its own, beside the others (a form Link takes): the item it's drawn with, and when it is there */
    ownPad?: { item?: string; revealWhen?: Condition };
}

/** A person: their name, what the text says, and when they're safe to name (absent: from the start). */
export interface Person {
    id: string;
    title: string;
    revealWhen: Condition | undefined;
    /** their picture, an icon the player's assets build (none where the archives give none) */
    icon?: string;
}

/** Each person whose picture the assets build (`pictured`) names it as their entry's icon. */
export function withPortraits(people: readonly Person[], pictured: Readonly<Record<string, unknown>>): Person[] {
    const ids = new Set(people.map(p => p.id));
    const stray = Object.keys(pictured).filter(id => !ids.has(id));
    if (stray.length) throw new Error(`pictures for no one in the manual: ${stray.join(', ')}`);
    return people.map(p => (Object.hasOwn(pictured, p.id) ? { ...p, icon: portraitIcon(p.id) } : p));
}

/** The pad both games were made for. */
const PAD = 'n64';

const withReveal = (c: Condition | undefined) => (c ? { revealWhen: c } : {});

export const STORY_SECTION_ID = 'story_so_far';
export const storyEntryId = (stageId: string) => `story_${stageId}`;

export interface ManualInput {
    backstory: ReadonlyArray<{ id: string } & ManualText>;
    stages: readonly StoryStage[];
    story: Readonly<Record<string, ManualText>>;
    people: readonly Person[];
    peopleText: Readonly<Record<string, PersonText>>;
    howToPlay: ReadonlyArray<{ id: string } & ControlsText>;
}

function textFor<T>(texts: Readonly<Record<string, T>>, id: string, what: string): T {
    const t = texts[id];
    if (!t) throw new Error(`no ${what} text for ${id}`);
    return t;
}

/** The manual's sections, in the order a manual reads: backstory, story, people, how to play. */
export function manualSections(m: ManualInput): ReferenceSection[] {
    const reaches = stageReaches(m.stages);
    const story: ReferenceEntry[] = m.stages.map(s => {
        const t = textFor(m.story, s.id, 'story');
        return { id: storyEntryId(s.id), title: t.title, summary: t.summary, notes: t.notes, ...withReveal(reaches.get(s.id)) };
    });
    const people: ReferenceEntry[] = m.people.map(p => {
        const t = textFor(m.peopleText, p.id, 'person');
        return {
            id: `person_${p.id}`,
            title: p.title,
            summary: t.summary,
            /* a labelled line each, ruled off, as a manual's page of people has them */
            rows: [{ label: 'Where', detail: t.where }, ...(t.notes ? [{ label: 'About', detail: t.notes.join(' ') }] : [])],
            ...(p.icon ? { icon: p.icon } : {}),
            ...withReveal(p.revealWhen),
        };
    });
    return [
        {
            id: 'backstory',
            title: 'Backstory',
            entries: m.backstory.map(b => ({ id: `backstory_${b.id}`, title: b.title, summary: b.summary, notes: b.notes })),
        },
        {
            id: STORY_SECTION_ID,
            title: 'The Story So Far',
            intro: 'Each part opens once you reach it.',
            entries: story,
        },
        { id: 'people', title: 'Characters', intro: 'The people of the story, each named once you have met them.', entries: people },
        {
            id: 'how_to_play',
            title: 'How to Play',
            pad: PAD,
            intro: 'The N64’s buttons, which your own pad stands in for. Tap one to see what it does.',
            /* else it would count the pads, and say there are more to come */
            badge: '',
            entries: m.howToPlay.map(h => ({
                id: `how_${h.id}`,
                title: h.title,
                ...(h.summary ? { summary: h.summary } : {}),
                rows: h.rows,
                ...(h.ownPad ? { pad: PAD, ...h.ownPad } : {}),
            })),
        },
    ];
}
