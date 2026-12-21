import fs from 'node:fs';
import path from 'node:path';
import {
    FloorplanDrawingSchema,
    LocationMetaSchema,
    NavGraphSchema,
    navGraphProblems,
    signedTriangleArea2D,
    worldToMapPoint,
    type MapLandmark,
    type MapLayer,
} from '@gameslate/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { MM_ACTOR_OBJECTS, OOT_ACTOR_OBJECTS } from '../data/actor-tables.js';
import { MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import type { ZeldaGame } from '../icons.js';
import { actorModel, pickedModel } from '../model.js';
import { MM_PORTRAITS, OOT_PORTRAITS, portraitIcon, type Portrait } from '../data/portraits.js';
import { zeldaExtractor } from '../assets.js';
import { ARCHIVES, archiveInput, closeArchives, openArchive } from './archive-files.js';
import { buildLocationMap } from './location.js';
import type { LocationMap } from './location.js';
import { readSceneData } from './scene-data.js';

/*
 * Every location's map built from the player's own archives, checked as the app will use it.
 * Gated on the archives (local tier, never committed):
 *   ZELDA_OOT_O2R / ZELDA_MM_O2R   the ports' oot.o2r and mm.o2r
 *   ZELDA_REFERENCE_REGISTRY       optional: a registry folder holding the maps published before
 *                                  the extractor (games/<id>/manifest.json), to compare with
 */

const REFERENCE = process.env['ZELDA_REFERENCE_REGISTRY'];
const GAME_IDS: Record<ZeldaGame, string> = { oot: 'ship-of-harkinian', mm: '2ship2harkinian' };

afterAll(closeArchives);

const built = new Map<ZeldaGame, Map<string, LocationMap>>();

/* every location's map, built once per game when a test first asks */
function buildAll(game: ZeldaGame): Map<string, LocationMap> {
    const ready = built.get(game);
    if (ready) return ready;
    const file = ARCHIVES[game];
    if (!file) throw new Error(`no archive for ${game}`);
    const base = openArchive(file);
    const out = new Map<string, LocationMap>();
    for (const spec of game === 'oot' ? OOT_SCENES : MM_SCENES) {
        const data = readSceneData(base, game, spec.scene);
        if (!data) throw new Error(`${file} has no scene ${spec.scene}`);
        const map = buildLocationMap(game, spec, data);
        if (!map) throw new Error(`${spec.scene} has no floor`);
        out.set(spec.id, map);
    }
    built.set(game, out);
    return out;
}

const layersOf = (maps: Map<string, LocationMap>, locId: string): MapLayer[] =>
    maps.get(locId)?.location.map?.layers ?? [];
const pinsOf = (maps: Map<string, LocationMap>, locId: string): MapLandmark[] =>
    layersOf(maps, locId).flatMap(l => l.landmarks.filter(lm => lm.kind !== 'calibration'));
const uvOf = (layer: MapLayer, lm: MapLandmark) =>
    worldToMapPoint(layer, { x: lm.world[0], y: lm.world[1], z: lm.world[2], headingDeg: 0 });

function checkLayer(game: string, layer: MapLayer): void {
    expect(layer.landmarks.length).toBeGreaterThanOrEqual(3);
    for (const lm of layer.landmarks) {
        const p = uvOf(layer, lm);
        const at = `${game}:${layer.id}:${lm.id}`;
        expect(p.u, `${at} u`).toBeGreaterThan(15);
        expect(p.u, `${at} u`).toBeLessThan(1000 - 15);
        expect(p.v, `${at} v`).toBeGreaterThan(15);
        expect(p.v, `${at} v`).toBeLessThan(950 - 15);
    }
    const [l0, l1, l2] = layer.landmarks;
    if (!l0 || !l1 || !l2) throw new Error(`${layer.id} has under 3 landmarks`);
    const worldArea = signedTriangleArea2D(
        { x: l0.world[0], y: l0.world[2] },
        { x: l1.world[0], y: l1.world[2] },
        { x: l2.world[0], y: l2.world[2] },
    );
    const [uv0, uv1, uv2] = [uvOf(layer, l0), uvOf(layer, l1), uvOf(layer, l2)];
    const svgArea = signedTriangleArea2D(
        { x: uv0.u, y: uv0.v },
        { x: uv1.u, y: uv1.v },
        { x: uv2.u, y: uv2.v },
    );
    expect(Math.abs(svgArea), `Collinear landmarks on ${layer.id}`).toBeGreaterThan(150);
    expect(Math.sign(svgArea), `Mirrored orientation on ${layer.id}`).toBe(Math.sign(worldArea));
}

/* MM-07, OOT-11: valid walk graphs, keyed by the map's own layer ids, whose links all lead to
 * an area that is there, on the same floor or another (the core's build fails otherwise) */
function checkNavs(locId: string, map: LocationMap): void {
    const ids = (map.location.map?.layers ?? []).map(l => l.id);
    expect(map.layers.map(l => l.layer.id), locId).toEqual(ids);
    for (const l of map.layers) expect(NavGraphSchema.parse(l.nav.graph)).toEqual(l.nav.graph);
    const graphs = Object.fromEntries(map.layers.map(l => [l.layer.id, l.nav.graph]));
    expect(navGraphProblems(graphs), locId).toEqual([]);
}

const referenceLocations = (game: ZeldaGame): Record<string, { map?: { layers: MapLayer[] } }> =>
    REFERENCE
        ? z
              .object({ locations: z.record(z.string(), LocationMetaSchema) })
              .parse(
                  JSON.parse(
                      fs.readFileSync(path.join(REFERENCE, 'games', GAME_IDS[game], 'manifest.json'), 'utf8'),
                  ),
              ).locations
        : {};

/* the reference's pins this build lacks or places differently, as "location:pin" */
function referenceMisses(game: ZeldaGame, maps: Map<string, LocationMap>, prefix: string) {
    const misses: string[] = [];
    for (const [locId, loc] of Object.entries(referenceLocations(game))) {
        const ours = pinsOf(maps, locId);
        for (const pin of loc.map?.layers.flatMap(l => l.landmarks) ?? []) {
            if (!pin.id.startsWith(prefix)) continue;
            /* by place and label: chests and tokens are named by their flag since contract 4 */
            const same = ours.some(
                mine =>
                    mine.label === pin.label &&
                    mine.world.every((v, i) => Math.abs(v - (pin.world[i] ?? NaN)) < 0.051),
            );
            if (!same) misses.push(`${locId}:${pin.id}`);
        }
    }
    return misses.sort();
}

describe.skipIf(!ARCHIVES.oot)("Ocarina of Time's maps from the oot.o2r in ZELDA_OOT_O2R", () => {
    const maps = () => buildAll('oot');

    it('builds a valid map for every location, its pins on screen and calibrated', () => {
        for (const [locId, map] of maps()) {
            LocationMetaSchema.parse(map.location);
            for (const l of map.layers) {
                FloorplanDrawingSchema.parse(l.drawing);
                checkLayer('oot', l.layer);
            }
            checkNavs(locId, map);
        }
    });

    it("draws the Water Temple's floors with Zelda's yaw turned for the screen", () => {
        const [layer] = layersOf(maps(), 'water_temple');
        if (!layer) throw new Error('no Water Temple map');
        expect(layersOf(maps(), 'water_temple').length).toBeGreaterThanOrEqual(2);
        /* yaw 0 faces south (down the map), 90 east, 180 north, 270 west */
        const at = (headingDeg: number) =>
            worldToMapPoint(layer, { x: 0, y: 0, z: 0, headingDeg }).screenHeadingDeg;
        expect(at(0)).toBeCloseTo(180, 1);
        expect(at(90)).toBeCloseTo(90, 1);
        expect(at(180)).toBeCloseTo(0, 1);
        expect(at(270)).toBeCloseTo(270, 1);
    });

    it("pins the Water Temple's key chests and enemies", () => {
        const pins = pinsOf(maps(), 'water_temple');
        for (const label of ['Small Key Chest', 'Boss Key Chest']) {
            expect(
                pins.some(p => p.label === label && p.kind === 'objective' && p.collectedBy !== undefined),
                label,
            ).toBe(true);
        }
        expect(pins.some(p => p.kind === 'enemy')).toBe(true);
    });

    it.skipIf(!REFERENCE)('carries the published maps’ actor pins', () => {
        /* two enemies fell just inside the old frames' edges and just outside these */
        expect(referenceMisses('oot', maps(), 'act_')).toEqual([
            'jabu_jabu:act_r3_3',
            'shadow_temple:act_r5_0',
        ]);
    });
});

describe.skipIf(!ARCHIVES.mm)("Majora's Mask's maps from the mm.o2r in ZELDA_MM_O2R", () => {
    const maps = () => buildAll('mm');

    it('builds a valid map for every location, its pins on screen and calibrated', () => {
        for (const [locId, map] of maps()) {
            LocationMetaSchema.parse(map.location);
            for (const l of map.layers) {
                FloorplanDrawingSchema.parse(l.drawing);
                checkLayer('mm', l.layer);
            }
            checkNavs(locId, map);
        }
    });

    it('pins Stray Fairies, Owl Statues and the NPCs of the Woods of Mystery', () => {
        expect(pinsOf(maps(), 'woodfall_temple').some(p => p.label === 'Stray Fairy')).toBe(true);
        const owls = [...maps().keys()]
            .flatMap(id => pinsOf(maps(), id))
            .filter(p => p.label === 'Owl Statue' && p.kind === 'entry' && p.spoilerFree);
        expect(owls.length).toBeGreaterThanOrEqual(5);
        const npcs = pinsOf(maps(), 'woods_of_mystery').filter(p => p.kind === 'npc');
        expect(npcs.some(p => p.label === 'Koume' && p.id.startsWith('act_r7_'))).toBe(true);
        expect(npcs.some(p => p.label === 'Monkey')).toBe(true);
    });

    it('pins the exits and the freestanding Pieces of Heart', () => {
        const all = [...maps().keys()].flatMap(id => pinsOf(maps(), id));
        expect(all.filter(p => p.kind === 'exit').length).toBeGreaterThanOrEqual(270);
        expect(all.filter(p => p.id.startsWith('hp_')).length).toBe(17);
    });

    it.skipIf(!REFERENCE)('carries every published actor pin, exit and Piece of Heart', () => {
        expect(referenceMisses('mm', maps(), 'act_')).toEqual([]);
        expect(referenceMisses('mm', maps(), 'ex_')).toEqual([]);
        expect(referenceMisses('mm', maps(), 'hp_')).toEqual([]);
        /* the one other published pin was placed by hand on a moving platform (not derivable) */
        expect(referenceMisses('mm', maps(), 'grotto_')).toEqual(['deku_palace:grotto_bean_seller']);
    });
});

/* every actor token's model selection and posing from the real archive (not its drawing) */
describe.each<[ZeldaGame, Readonly<Record<string, readonly [string, string | null]>>]>([
    ['oot', OOT_ACTOR_OBJECTS],
    ['mm', MM_ACTOR_OBJECTS],
])('%s actor models from the archive', (game, table) => {
    it.skipIf(!ARCHIVES[game])("selects and poses every actor's model without a throw", () => {
        const base = openArchive(ARCHIVES[game] ?? '');
        const failed: string[] = [];
        for (const [slug, [objectDir, variant]] of Object.entries(table)) {
            try {
                actorModel(base, objectDir, variant, game);
            } catch (err) {
                failed.push(`${slug}: ${err instanceof Error ? err.message : String(err)}`);
            }
        }
        expect(failed).toEqual([]);
    });
});

/* every Characters picture built from the real archive as the cog builds it: its files found, a
 * posed skeleton (not the loose lists), and an icon under the id its Ref entry names, with pixels */
describe.each<[ZeldaGame, Readonly<Record<string, Portrait>>]>([
    ['oot', OOT_PORTRAITS],
    ['mm', MM_PORTRAITS],
])('%s portraits from the archive', (game, table) => {
    it.skipIf(!ARCHIVES[game])("builds every portrait, posed, as its entry's icon", () => {
        const file = ARCHIVES[game] ?? '';
        const base = openArchive(file);
        const input = archiveInput(file);
        const failed: string[] = [];
        for (const [id, portrait] of Object.entries(table)) {
            try {
                if (!pickedModel(base, portrait, game)?.flex.length) failed.push(`${id}: no posed limbs`);
                const out = zeldaExtractor(game).buildAsset(`portrait.${id}`, [input]);
                const [icon, ...rest] = out;
                if (rest.length || icon?.kind !== 'image' || icon.purpose !== 'icon' || icon.id !== portraitIcon(id))
                    failed.push(`${id}: built ${JSON.stringify(out.map(o => [o.kind, o.id]))}`);
                else if (!(icon.pixels instanceof Uint8Array) || !icon.pixels.some((v, i) => i % 4 === 3 && v > 0))
                    failed.push(`${id}: no pixels drawn`);
            } catch (err) {
                failed.push(`${id}: ${err instanceof Error ? err.message : String(err)}`);
            }
        }
        expect(failed).toEqual([]);
    }, 300_000);
});
