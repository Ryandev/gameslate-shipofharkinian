import type { Condition, Walkthrough } from '@mabelguide/sdk';
import type { ExtraLocationSpec, ItemSpec, SceneSpec } from '../../plugin/zelda/tools/data/specs.js';
import { toHintNode } from './hints.js';
import type { HintNode, HintSpec } from './hints.js';
import { namedByStep } from './named-places.js';

/*
 * A Zelda port's committed registry entry: our own location names, areas, objectives, items,
 * chips and hints. The maps aren't here: the plugin's extractor builds them on the player's
 * machine from their archive, and the core merges them over this entry.
 */

export interface ManifestHeader {
    title: string;
    capabilities: string[];
    difficulties: Record<string, { label: string; rank: number }>;
    chips: Array<{ id: string; label: string; prompt: string }>;
}

export interface GameSpec {
    gameId: string;
    header: ManifestHeader;
    scenes: readonly SceneSpec[];
    extraLocations: readonly ExtraLocationSpec[];
    items: Readonly<Record<string, ItemSpec>>;
    hints: readonly HintSpec[];
    walkthrough: Walkthrough;
    /** places a side quest's row names, and when it does (OOT-172, MM-182): the Map keeps no name back a row has given */
    namedByRows: Readonly<Record<string, Condition>>;
    /** the shops and houses of a town, and when Link has been on their street (MM-203, OOT-197) */
    knownByDoor: Readonly<Record<string, Condition>>;
}

export interface Location {
    name: string;
    act: string;
    reachedWhen?: Condition;
    objectives?: SceneSpec['objectives'];
}

export interface Manifest {
    schemaVersion: 1;
    gameId: string;
    requiresStateSchema: 1;
    title: string;
    capabilities: string[];
    difficulties: ManifestHeader['difficulties'];
    locations: Record<string, Location>;
    items: Readonly<Record<string, ItemSpec>>;
    chips: ManifestHeader['chips'];
}

export interface HintGraphFile {
    schemaVersion: 1;
    gameId: string;
    hints: HintNode[];
}

function locations(game: GameSpec): Record<string, Location> {
    const out: Record<string, Location> = {};
    const place = (id: string, name: string, act: string): Location => {
        const [first, ...more] = [namedByStep(game.walkthrough, name), game.namedByRows[id], game.knownByDoor[id]].filter(c => c !== undefined);
        const reachedWhen = first && more.length > 0 ? { any: [first, ...more] } : first;
        return { name, act, ...(reachedWhen ? { reachedWhen } : {}) };
    };
    for (const { id, name, act, objectives } of game.scenes) {
        out[id] = { ...place(id, name, act), ...(objectives?.length ? { objectives } : {}) };
    }
    for (const { id, name, act } of game.extraLocations) out[id] = place(id, name, act);
    return out;
}

export const gameManifest = (game: GameSpec): Manifest => ({
    schemaVersion: 1,
    gameId: game.gameId,
    requiresStateSchema: 1,
    title: game.header.title,
    capabilities: game.header.capabilities,
    difficulties: game.header.difficulties,
    locations: locations(game),
    items: game.items,
    chips: game.header.chips,
});

export const gameHints = (game: GameSpec): HintGraphFile => ({
    schemaVersion: 1,
    gameId: game.gameId,
    hints: game.hints.map(toHintNode),
});

/** The file text as committed: two-space JSON and a final newline. */
export const jsonText = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
