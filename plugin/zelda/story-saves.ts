import type { Catalogue, Condition, GameState } from '@mabelguide/sdk';
import { GameManifestSchema, createEvaluationContext, namesMatcher, unseenNames } from '@mabelguide/sdk';
import fs from 'node:fs';

/*
 * For tests: a save on which the given conditions hold, built from the conditions themselves (an
 * item held, a flag or a bit set, a count reached, a place), so a story test needs no hand-kept list of
 * what each chapter's end leaves in the save. `any` is met by its first choice; a `not` can't be
 * met this way and throws.
 */

export function emptySave(): GameState {
    return {
        phase: 'in_stage',
        provenance: { source: 'ram', asOf: 0 },
        /* a place no condition here names */
        locationId: 'nowhere',
        position: null,
        inventory: [],
        objectives: {},
        flags: {},
        counters: {},
    };
}

function meet(c: Condition, s: GameState): void {
    if ('has' in c) s.inventory = [...(s.inventory ?? []), c.has];
    else if ('flag' in c) s.flags[c.flag] = true;
    else if ('at' in c) s.locationId = c.at;
    else if ('all' in c) c.all.forEach(x => meet(x, s));
    else if ('any' in c) c.any.slice(0, 1).forEach(x => meet(x, s));
    else if ('counter' in c && c.gte !== undefined) s.counters = { ...s.counters, [c.counter]: c.gte };
    else if ('bit' in c) {
        const { set, index, mask } = c.bit;
        const bytes = [...(s.flagSets?.[set] ?? [])];
        while (bytes.length <= index) bytes.push(0);
        bytes[index] = (bytes[index] ?? 0) | mask;
        s.flagSets = { ...s.flagSets, [set]: bytes };
    } else throw new Error(`a story save can't meet ${JSON.stringify(c)}`);
}

/** A save on which every one of `conds` holds; the decoder's other flags, and the sets given, read unset and not unknown. */
export function saveMeeting(conds: readonly Condition[], decodedFlags: readonly string[] = [], sets: Record<string, number[]> = {}): GameState {
    const s: GameState = { ...emptySave(), flagSets: sets };
    for (const f of decodedFlags) s.flags[f] = false;
    conds.forEach(c => meet(c, s));
    return s;
}

/**
 * The titles of the always-shown manual sections (backstory, how to play) that a fresh save at
 * the middle spoiler level would mask: each one naming a gated entry or a place not yet visited.
 * An always-shown entry is masked by a name in its title just the same (MM's "A land under the
 * moon" showed as "?" in the demo, 2026-12-21), so these titles must name none.
 */
export function maskedOnAFreshSave(p: {
    catalogue: Catalogue;
    fresh: GameState;
    manifestPath: string;
    sectionIds: readonly string[];
}): string[] {
    const manifest = GameManifestSchema.parse(JSON.parse(fs.readFileSync(p.manifestPath, 'utf8')));
    const names = namesMatcher(
        unseenNames({
            catalogue: p.catalogue,
            state: p.fresh,
            ctx: createEvaluationContext(p.catalogue, p.fresh),
            level: 'left',
            isRevealed: () => false,
            unvisitedAreas: Object.values(manifest.locations).map(l => l.name),
        }),
    );
    return (p.catalogue.reference ?? [])
        .filter(s => p.sectionIds.includes(s.id))
        .flatMap(s => s.entries.map(e => e.title))
        .filter(names);
}

/**
 * For tests: the entries whose summary repeats three or more words in a row from their own title
 * ("Ganondorf, the Gerudo king" over "The Gerudo king, a man …"), which reads as the line said
 * twice. Words compare without case or punctuation.
 */
export function summariesEchoingTitles(
    entries: ReadonlyArray<{ id: string; title: string; summary?: string | undefined }>,
): string[] {
    const RUN = 3;
    const words = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const runs = (ws: string[]) => ws.slice(0, Math.max(0, ws.length - RUN + 1)).map((_, i) => ws.slice(i, i + RUN).join(' '));
    return entries.flatMap(e => {
        const inTitle = new Set(runs(words(e.title)));
        const echo = runs(words(e.summary ?? '')).find(r => inTitle.has(r));
        return echo ? [`${e.id}: "${echo}"`] : [];
    });
}
