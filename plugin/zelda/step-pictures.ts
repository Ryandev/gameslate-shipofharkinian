import type { StepShow, Walkthrough } from '@gameslate/sdk';

/** A picture the pack already has: an actor's (`actors/<id>`), an item's icon, or any icon by its id. */
export type StepPicture = StepShow;

/** Each step with its entry of `pictures` as `shows`: the picture files stay the one source of them. */
export function withStepPictures(walkthrough: Walkthrough, pictures: Readonly<Record<string, readonly StepPicture[]>>): Walkthrough {
    return {
        ...walkthrough,
        chapters: walkthrough.chapters.map(chapter => ({
            ...chapter,
            steps: chapter.steps.map(step => {
                const shows = pictures[step.id];
                return shows ? { ...step, shows: [...shows] } : step;
            }),
        })),
    };
}
