import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { OOT_SCENE_IDS } from '../../../ship-of-harkinian/ids.js';
import { MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import type { ZeldaGame } from '../icons.js';
import { ARCHIVES, closeArchives, openArchive } from './archive-files.js';
import { floorNumber, OOT_ROOM_FLOORS } from './floor-names.js';
import { sceneGeometry } from './geometry.js';
import { GROTTOS_LOCATION } from './layers.js';
import { buildLocationMap } from './location.js';
import { readSceneData } from './scene-data.js';
import type { SceneData } from './scene-data.js';

/*
 * Our floors' names on the maps built from the player's own archives (gated on ZELDA_MM_O2R /
 * ZELDA_OOT_O2R), and Ocarina of Time's room list against the game's own (gated on SOH_SOURCE too:
 * a checkout of Ship of Harkinian 9.1.2, of which nothing is committed).
 */

afterAll(closeArchives);

/* every place of more than one floor, its floors top first */
function floorsByPlace(game: ZeldaGame): Record<string, string> {
    const file = ARCHIVES[game];
    if (!file) throw new Error(`no archive for ${game}`);
    const archive = openArchive(file);
    return Object.fromEntries(
        (game === 'mm' ? MM_SCENES : OOT_SCENES).flatMap(spec => {
            const data = spec.id === GROTTOS_LOCATION ? undefined : readSceneData(archive, game, spec.scene);
            const layers = (data && buildLocationMap(game, spec, data)?.layers) ?? [];
            return layers.length > 1 ? [[spec.id, layers.map(l => l.layer.name).join(', ')]] : [];
        }),
    );
}

const TIMEOUT_MS = 120_000;

describe.skipIf(!ARCHIVES.mm)("MM-69: Majora's Mask's floors by the mm.o2r in ZELDA_MM_O2R", () => {
    it('names every place of several floors', { timeout: TIMEOUT_MS }, () => {
        expect(floorsByPlace('mm')).toEqual({
            woodfall_temple: '2F, 1F, 1F lower',
            snowhead_temple: '4F, 3F, B1-2F',
            great_bay_temple: '1F, B2-1F',
            stone_tower_temple: '1F, 1F lower, B1',
            stone_tower_temple_inverted: '1F/2F, 1F',
            /* the game's map numbers no floors of these */
            ancient_castle_of_ikana: '2F+, B1/1F',
            deku_shrine: '2F+, B1/1F',
            moon_link_trial: '2F+, B1/1F',
            pirates_fortress_interior: '2F+, B1/1F',
        });
    });
});

describe.skipIf(!ARCHIVES.oot)("OOT-58: Ocarina of Time's floors by the oot.o2r in ZELDA_OOT_O2R", () => {
    it('names every place of several floors', { timeout: TIMEOUT_MS }, () => {
        expect(floorsByPlace('oot')).toEqual({
            deku_tree: '1F-3F, B2/B1',
            dodongos_cavern: '2F, 1F',
            jabu_jabu: 'B1/1F, B1/1F lower',
            forest_temple: '2F, B1-2F, B2',
            fire_temple: '4F, 2F/3F/5F, 1F/2F/5F',
            water_temple: '2F/3F, 1F, B1/1F',
            spirit_temple: '4F, 2F/3F, 1F',
            shadow_temple: 'B2/B1, B2, B4/B3',
            ice_cavern: '1F, 1F lower',
            /* the game's map numbers no floors of these */
            gerudo_training_ground: '2F+, B1/1F',
            inside_ganons_castle: '2F+, B1/1F',
            ganons_tower: '3F+, 2F, B1/1F',
            lost_woods: '2F+, B1/1F',
            windmill_dampes_grave: '2F+, B1/1F',
        });
    });
});

/* one of z_map_data.c's tables of ten dungeons, each row's cells as written */
function sourceTable(source: string, name: string): string[][] {
    const body = source.split(`${name}[10][8]`)[1]?.split(/\n\};/)[0]?.split('=')[1];
    if (body === undefined) throw new Error(`z_map_data.c has no ${name}`);
    const cells = body.match(/\{[^{}]*\}|-?[\w.]+/g) ?? [];
    /* a table of plain values gives its rows whole, one of lists its cells */
    const flat = cells.length === 80 ? cells : cells.flatMap(row => row.match(/-?[\w.]+/g) ?? []);
    expect(flat, name).toHaveLength(80);
    return Array.from({ length: 10 }, (_, i) => flat.slice(i * 8, i * 8 + 8));
}

const SOURCE = process.env['SOH_SOURCE'];

describe.skipIf(!SOURCE || !ARCHIVES.oot)('OOT-58: the rooms listed on each floor against the source in SOH_SOURCE', () => {
    const NO_ROOM = 0xff;
    const drawnHeights = (data: SceneData) =>
        sceneGeometry(data.collision, { boxes: data.roomBoxes, vertices: data.roomVertices }, [...data.actors.keys()])?.rooms;

    it('has every room the pause map does, on the highest of its floors it is drawn at', { timeout: TIMEOUT_MS }, () => {
        const file = path.join(SOURCE ?? '', 'soh/src/code/z_map_data.c');
        const source = fs.readFileSync(file, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*.*?\*\//gs, '');
        const ids = sourceTable(source, 'sFloorID');
        const heights = sourceTable(source, 'sFloorCoordY');
        const palettes = sourceTable(source, 'sPaletteRoom');
        const archive = openArchive(ARCHIVES.oot ?? '');
        for (const [locId, listed] of Object.entries(OOT_ROOM_FLOORS)) {
            const scene = Number(Object.entries(OOT_SCENE_IDS).find(([, id]) => id === locId)?.[0]);
            const spec = OOT_SCENES.find(s => s.id === locId);
            const data = spec && readSceneData(archive, 'oot', spec.scene);
            if (!data) throw new Error(`no ${locId}`);
            const rooms = drawnHeights(data);
            /* its floors, highest first: name, the height it starts at, the rooms shown on it */
            const floors = (palettes[scene] ?? []).flatMap((cell, slot) => {
                const shown = (cell.match(/\w+/g) ?? []).map(Number).filter(r => r !== NO_ROOM);
                const name = (ids[scene]?.[slot] ?? '').replace('F_', '');
                return shown.length > 0 ? [{ name, from: Number.parseFloat(heights[scene]?.[slot] ?? ''), shown }] : [];
            });
            const expected = new Map<number, string>();
            for (const room of new Set(floors.flatMap(f => f.shown))) {
                const y = rooms?.get(room)?.medY;
                const on = floors.filter(f => f.shown.includes(room));
                /* a room with no floor out of the water isn't drawn, so it names none */
                const at = on.length > 1 && y === undefined ? undefined : (on.find(f => y !== undefined && f.from <= y) ?? on.at(-1));
                if (at && y !== undefined) expected.set(room, at.name);
            }
            const ours = new Map(Object.entries(listed).flatMap(([name, on]) => on.map((r): [number, string] => [r, name])));
            expect(Object.fromEntries(ours), locId).toEqual(Object.fromEntries(expected));
            expect([...ours.values()].every(n => Number.isInteger(floorNumber(n)))).toBe(true);
        }
    });
});
