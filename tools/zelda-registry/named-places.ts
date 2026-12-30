import { namesMatcher } from '@mabelguide/sdk';
import type { Condition, Walkthrough, WalkthroughStep } from '@mabelguide/sdk';

/*
 * The places the walkthrough has named by now (MM-103, OOT-104). The Map keeps back a way out's
 * name while the place it leads to is unvisited; one the player's own step has just sent them to
 * is no secret, so its location carries a `reachedWhen` for the first step whose words name it.
 */

type Chapter = Walkthrough['chapters'][number];

const doneOf = (steps: readonly WalkthroughStep[]): Condition[] => steps.flatMap(s => (s.done ? [s.done] : []));

/* as the core's findNextStep: a chapter is behind once its last tracked step is done */
const behind = (chapter: Chapter): Condition[] => doneOf(chapter.steps).slice(-1);

/** Holds once a step is the next one, and from then on: all before it is done, or its chapter is behind. */
function openedBy(walkthrough: Walkthrough, chapterAt: number, stepAt: number): Condition {
    const chapter = walkthrough.chapters[chapterAt];
    if (!chapter) throw new Error(`the walkthrough has no chapter ${chapterAt}`);
    const before = [
        ...walkthrough.chapters.slice(0, chapterAt).flatMap(behind),
        ...doneOf(chapter.steps.slice(0, stepAt)),
    ];
    const [first] = doneOf(chapter.steps);
    /* nothing comes before the first step: open on any save that can be read at all */
    if (before.length === 0) {
        if (!first) throw new Error('the walkthrough’s first chapter has no step the save records');
        return { any: [first, { not: first }] };
    }
    return { any: [...behind(chapter), { all: before }] };
}

/** When a place's name has been read in a step: undefined for one no step names. */
export function namedByStep(walkthrough: Walkthrough, place: string): Condition | undefined {
    if (walkthrough.chapters.some(c => c.optional === true)) throw new Error('an optional chapter isn’t waited for: teach openedBy that');
    const names = namesMatcher([place]);
    for (const [chapterAt, chapter] of walkthrough.chapters.entries()) {
        const stepAt = chapter.steps.findIndex(s => names(`${s.title}\n${s.text}`));
        if (stepAt >= 0) return openedBy(walkthrough, chapterAt, stepAt);
    }
    return undefined;
}
