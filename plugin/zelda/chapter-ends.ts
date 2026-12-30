import { guard, type Walkthrough } from '@mabelguide/sdk';

/**
 * A chapter's last step ticks every step before it (OOT-179, MM-196): a tunic never fetched, or eaten by a Like
 * Like, would else hold the chapter open for ever, though its boss is beaten and Next has gone on.
 */
export const closedByTheirEnds = (w: Walkthrough): Walkthrough => ({
    ...w,
    chapters: w.chapters.map(chapter => {
        const end = chapter.steps.at(-1)?.done;
        guard(end, `the chapter ${chapter.id} ends on a step nothing ticks`);
        const last = chapter.steps.length - 1;
        return {
            ...chapter,
            steps: chapter.steps.map((step, i) => (step.done && i < last ? { ...step, done: { any: [step.done, end] } } : step)),
        };
    }),
});
