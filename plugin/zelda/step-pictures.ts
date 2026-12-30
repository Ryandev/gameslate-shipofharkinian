import type { CatalogueMission, StepShow, Walkthrough } from '@mabelguide/sdk';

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

/** Each side quest with its entry of `pictures` as `shows`, by its id (OOT-186, MM-197). */
export const withMissionPictures = (missions: readonly CatalogueMission[], pictures: Readonly<Record<string, StepPicture>>): CatalogueMission[] =>
    missions.map(m => {
        const shown = pictures[m.id];
        return shown ? { ...m, shows: [shown] } : m;
    });
