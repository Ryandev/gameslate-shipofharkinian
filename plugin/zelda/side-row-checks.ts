import type { Catalogue, CatalogueMission, GameState, RowPin, SpoilerLevel } from '@mabelguide/sdk';
import {
    createEvaluationContext,
    evaluate,
    findRowPin,
    GameManifestSchema,
    getMissionReach,
    getMissionStatus,
    isPinCollected,
    isMissionAvailable,
    isMissionSectionWithheld,
    namesMatcher,
    reachedAreas,
    spoilerView,
    unseenNames,
} from '@mabelguide/sdk';
import fs from 'node:fs';

/* For tests: a side quest's Show on map on a save, as the core draws it (OOT-170, MM-180). */

export const sideQuests = (catalogue: Catalogue): CatalogueMission[] => catalogue.missions.filter(m => m.group === 'side');

/** Where a row's button goes, as `place/pin`; undefined for no button (done, or nowhere to send him). */
export function goesTo(catalogue: Catalogue, id: string, state: GameState): string | undefined {
    const row = catalogue.missions.find(m => m.id === id);
    if (!row) throw new Error(`no mission ${id}`);
    const ctx = createEvaluationContext(catalogue, state);
    return getMissionStatus(row, state, ctx) === 'active' ? nameOf(findRowPin(row.pins, state, ctx)) : undefined;
}
export const nameOf = (pin: RowPin | null | undefined): string | undefined => pin ? `${pin.locationId}/${pin.pinId}` : undefined;

/** The row's own words, in every part of it a side quest or an event has. */
export const wordsOf = (row: {
    title: string;
    detail?: string | undefined;
    where?: string | undefined;
    needsText?: string | undefined;
    summary?: string | undefined;
    steps?: CatalogueMission['steps'];
}): string =>
    [row.title, row.detail, row.where, row.needsText, row.summary, ...(row.steps ?? []).map(s => s.label)].filter(Boolean).join(' ');

/* what every pin's name may have in it that says nothing of which one it is */
const SAYS_NOTHING = /^(exit|the|of|to|a|at|great)$/;
/* "Anju's" and "the carpenters" name Anju and a carpenter */
const plain = (text: string): string[] => (text.toLowerCase().replace(/[’']/g, '').match(/[a-z]+/g) ?? []).map(w => w.replace(/s$/, ''));

/** Whether a row's words mention what its button shows, by a word of that pin's name or how the row describes it. */
export function mentions(words: string, whom: string, describedAs: Readonly<Record<string, string>>): boolean {
    const said = new Set(plain(words));
    const known = Object.hasOwn(describedAs, whom) ? describedAs[whom] : undefined;
    return known === undefined
        ? plain(whom).some(w => !SAYS_NOTHING.test(w) && said.has(w))
        : plain(known).every(w => said.has(w));
}

/** Whether the Map draws the pin as done on the save. */
export const isTicked = (catalogue: Catalogue, pin: Parameters<typeof isPinCollected>[0], state: GameState): boolean =>
    isPinCollected(pin, catalogue.pinRules ?? [], state);

/** What a device that has seen no place yet still keeps back at a level. */
export function keptBackAt(p: {
    catalogue: Catalogue;
    state: GameState;
    level: SpoilerLevel;
    manifestPath: string;
}): (text: string) => boolean {
    const { catalogue, state, level } = p;
    if (level === 'all') return () => false;
    const { locations } = GameManifestSchema.parse(JSON.parse(fs.readFileSync(p.manifestPath, 'utf8')));
    const ctx = createEvaluationContext(catalogue, state);
    const reached = new Set([...reachedAreas(locations, state, ctx), state.locationId]);
    const unvisitedAreas = Object.entries(locations).flatMap(([id, l]) => (reached.has(id) ? [] : [l.name]));
    return namesMatcher(unseenNames({ catalogue, state, ctx, level, isRevealed: () => false, unvisitedAreas }));
}

/** The side quests whose own words a level draws, which are the only ones with a button. */
export function drawnSideQuests(p: Parameters<typeof keptBackAt>[0]): string[] {
    const { catalogue, state, level } = p;
    const ctx = createEvaluationContext(catalogue, state);
    const keptBack = keptBackAt(p);
    const reads = { reached: 'met', ahead: 'unmet', unknown: 'unknown' } as const;
    return sideQuests(catalogue)
        .filter(
            m =>
                isMissionAvailable(m, state, ctx) &&
                !isMissionSectionWithheld(level, { section: m.section, sections: catalogue.missionSections }, state, ctx) &&
                spoilerView(level, {
                    found: reads[getMissionReach(m, state, ctx)],
                    safe: m.revealWhen ? evaluate(m.revealWhen, state, ctx) : undefined,
                    kind: 'title',
                    namesUnseen: keptBack(m.title),
                }) === 'shown',
        )
        .map(m => m.id);
}
