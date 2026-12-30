import type { Catalogue, GameState, WalkthroughStep } from '@mabelguide/sdk';
import { createEvaluationContext, GameManifestSchema, namesMatcher, reachedAreas, unseenNames } from '@mabelguide/sdk';
import fs from 'node:fs';

/*
 * For tests: whether the Map would name a way out to each place a walkthrough step names, on a
 * device that has seen no place yet (MM-103, OOT-104).
 */

export const locationsOf = (manifestPath: string) =>
    GameManifestSchema.parse(JSON.parse(fs.readFileSync(manifestPath, 'utf8'))).locations;

/** The registry's places the step's title or text names. */
export const placesNamedBy = (manifestPath: string, step: Pick<WalkthroughStep, 'title' | 'text'>): string[] =>
    Object.values(locationsOf(manifestPath))
        .map(l => l.name)
        .filter(name => namesMatcher([name])(`${step.title}\n${step.text}`));

/** Those whose "Exit to …" a level still keeps back, as "level: place". */
export function keptBackWaysOut(p: {
    catalogue: Catalogue;
    state: GameState;
    manifestPath: string;
    step: Pick<WalkthroughStep, 'title' | 'text'>;
}): string[] {
    const { catalogue, state } = p;
    const locations = locationsOf(p.manifestPath);
    const ctx = createEvaluationContext(catalogue, state);
    const reached = new Set(reachedAreas(locations, state, ctx));
    const unvisitedAreas = Object.entries(locations)
        .filter(([id]) => !reached.has(id))
        .map(([, l]) => l.name);
    return (['found', 'left'] as const).flatMap(level => {
        const unseen = namesMatcher(unseenNames({ catalogue, state, ctx, level, isRevealed: () => false, unvisitedAreas }));
        return placesNamedBy(p.manifestPath, p.step)
            .filter(name => unseen(`Exit to ${name}`))
            .map(name => `${level}: ${name}`);
    });
}
