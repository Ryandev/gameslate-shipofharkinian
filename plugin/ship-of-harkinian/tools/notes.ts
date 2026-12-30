/*
 * OoT per-check notes (local only), built on the player's PC from Ship of Harkinian's own source:
 * parses the pinned SoH files and writes check-notes.json's text for the LAN-only web UI. Runs in
 * the core's sandbox. Ported from the retired tools/oot_check_notes.py, byte-identical to its
 * output until contract 4 keyed the location notes by pin id (the soh-tiny golden).
 */
import { PinNotesFileSchema } from '@mabelguide/sdk';
import { pyJsonDumps } from '../../shared/py.js';
import { decodeUtf8 } from '../../shared/utf8.js';
import { OOT_SCENE_KEYS } from '../../zelda/tools/data/scene-keys.js';
import type { LocMap, SohParsed } from './build.js';
import { buildCheckNotes, type CheckPlaces } from './build.js';
import { parseLocations, parseLogic, parseSceneTable } from './parse.js';

const SCENE_TABLE = 'soh/include/tables/scene_table.h';
const LOCATION_LIST = 'soh/soh/Enhancements/randomizer/location_list.cpp';
const LOCATION_ACCESS = 'soh/soh/Enhancements/randomizer/location_access/';

/** Every registry location and the scene that renders it, in the renderer's order. */
export const OOT_LOC_MAP: LocMap = new Map(Object.entries(OOT_SCENE_KEYS));

/** open(path, encoding="utf-8").read(): strict UTF-8, BOM kept, universal newlines. */
export const pyText = (bytes: Uint8Array): string => decodeUtf8(bytes).replace(/\r\n?/g, '\n');

function textOf(files: ReadonlyMap<string, Uint8Array>, rel: string): string {
    const bytes = files.get(rel);
    if (!bytes) throw new Error(`SoH's source has no ${rel}`);
    return pyText(bytes);
}

/* The original walked the folder in sorted order; the output doesn't depend on it. */
const logicFiles = (files: ReadonlyMap<string, Uint8Array>): string[] =>
    [...files.keys()].filter(f => f.startsWith(LOCATION_ACCESS) && f.endsWith('.cpp')).sort();

/** SoH's scene table, randomizer locations and access logic, from its files by repo path. */
export function readSohSource(files: ReadonlyMap<string, Uint8Array>): SohParsed {
    return {
        scenes: parseSceneTable(textOf(files, SCENE_TABLE)),
        locs: parseLocations(textOf(files, LOCATION_LIST)),
        logic: parseLogic(logicFiles(files).map(f => textOf(files, f))),
    };
}

/*
 * JSON.parse moves integer-like keys first, which would reorder Python's dict; location ids are
 * slugs, so refuse rather than silently reorder.
 */
export function toLocMap(record: Record<string, string>): LocMap {
    const entries = Object.entries(record);
    const numeric = entries.find(([k]) => /^(?:0|[1-9][0-9]*)$/.test(k));
    if (numeric) throw new Error(`loc-map key "${numeric[0]}" is integer-like; order would differ`);
    return new Map(entries);
}

/**
 * check-notes.json's text: Python's json.dumps(indent=1, ensure_ascii=False) and a newline.
 * Checked against the core's pin notes schema, so a build the core can't read fails here.
 */
export function checkNotesJson(parsed: SohParsed, locMap: LocMap, places?: CheckPlaces): string {
    const text = `${pyJsonDumps(buildCheckNotes(parsed, locMap, places), { indent: 1, ensureAscii: false })}\n`;
    PinNotesFileSchema.parse(JSON.parse(text));
    return text;
}
