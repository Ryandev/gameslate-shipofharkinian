import { afterAll, describe, expect, it } from 'vitest';
import { buildLayer, layerBatches, layerTask, locationMap, wholeBatches } from './assets.js';
import { MM_SCENES } from './data/mm-scenes.js';
import { OOT_SCENES } from './data/oot-scenes.js';
import { drawnResources, level, type FixtureTriangle } from './fixture-drawn.js';
import { ARCHIVES, archiveInput, closeArchives } from './map/archive-files.js';
import { FLOOR_PROPERTY_VOID } from './map/collision.js';
import { cornersOf, floorPolys, placeOf, type Triangle } from './map/floors.js';
import { buildMesh } from './mesh.js';
import { depthsOf } from './pits.js';
import { gapBetween } from './scene-ground.js';
import { ZeldaResources } from './resources.js';
import { BAND_SLACK, heightBandOf, type Batch, type LayerTask } from './scene.js';

/* A made-up room (no game data) on the upper of two floors: its floor, a pipe that goes down from it under
 * water, with a wall along it, and a pit beside it that Link is lost in. */
const DEEP = -1000;
/** where the walls along the pipe and the pit stand */
const [PIPE_AT, PIT_AT] = [0, 800];
const WATER: [number, number, number] = [10, 20, 200];
const FLOOR = level([0, 400], [0, 400], 0);
const PIPE = level([400, 800], [0, 200], DEEP);
const PIPE_WALL: FixtureTriangle = [[400, DEEP, PIPE_AT], [800, DEEP, PIPE_AT], [800, DEEP + 200, PIPE_AT]];
/* higher on the pipe's side, clear of its floor and deeper than Tilt goes */
const SHAFT_WALL: FixtureTriangle = [[400, DEEP + 200, PIPE_AT], [800, DEEP + 200, PIPE_AT], [800, DEEP + 700, PIPE_AT]];
const PIT = level([400, 800], [600, 800], DEEP);
const PIT_WALL: FixtureTriangle = [[400, DEEP, PIT_AT], [800, DEEP, PIT_AT], [800, 0, PIT_AT]];
/* the water over the pipe's far half, and as high over the pit */
const POOL = [...level([600, 800], [0, 200], DEEP + 400), ...level([400, 800], [600, 800], DEEP + 400)];
/* a floor down there with no wall of its own */
const SLAB = level([1000, 1200], [0, 200], DEEP);
const LOFT = level([0, 400], [600, 800], 900);

const resources = drawnResources('mm', {
    sceneKey: 'Z2_CLOCKTOWER',
    floors: [{ tris: [...FLOOR, ...PIPE, ...SLAB, ...LOFT] }, { tris: PIT, surface: (FLOOR_PROPERTY_VOID << 26) >>> 0 }],
    shapes: [{ tris: [...FLOOR, ...PIPE, PIPE_WALL, SHAFT_WALL, ...PIT, PIT_WALL, ...SLAB, ...LOFT], texel: [90, 80, 70] }, { tris: POOL, texel: WATER }],
    waterBoxes: [{ x: 400, y: DEEP + 400, z: 0, xLength: 400, zLength: 800 }],
    actors: [{ id: 0x10, pos: [100, 0, 100], params: 0 }],
});
const { map, data } = locationMap(resources, 'mm', 'south_clock_town');
if (!map) throw new Error('the fixture has a map');
const task: LayerTask = { ...layerTask('Z2_CLOCKTOWER', map, 0), yRange: [-120, 500], wholeScene: false };

function pictureOf(layer: LayerTask) {
    const picture = buildLayer(resources, layer, layerBatches(resources, layer, data.collision), data.collision).find(
        o => o.kind === 'image' && o.purpose === 'map',
    );
    if (picture?.kind !== 'image') throw new Error('the layer has a picture');
    const [a, , tx, , d, ty] = layer.affine;
    const [across, down] = [picture.width / layer.viewBox[0], picture.height / layer.viewBox[1]];
    return (x: number, z: number): 'nothing' | 'water' | 'ground' => {
        const at = Math.floor((d * z + ty) * down) * picture.width + Math.floor((a * x + tx) * across);
        const [r = 0, , b = 0, alpha = 0] = picture.pixels.subarray(at * 4, at * 4 + 4);
        if (alpha === 0) return 'nothing';
        return b > r ? 'water' : 'ground';
    };
}

const MESH_HEADER = 32;
const MESH_VERTEX = 36;
const keyOf = (corners: ReadonlyArray<readonly number[]>): string => corners.map(p => p.join()).join(' ');

/* a mesh's triangles, by their corners */
function cornersIn(mesh: Uint8Array): Set<string> {
    const view = new DataView(mesh.buffer, mesh.byteOffset, mesh.byteLength);
    const out = new Set<string>();
    for (let at = MESH_HEADER; at + 3 * MESH_VERTEX <= mesh.length; at += 3 * MESH_VERTEX) {
        const corner = (i: number) => [0, 4, 8].map(k => view.getFloat32(at + i * MESH_VERTEX + k, true));
        out.add(keyOf([corner(0), corner(1), corner(2)]));
    }
    return out;
}

describe("OOT-132, MM-132: what a floor's rooms draw below it", () => {
    it('a pipe down from the floor is painted, a pit stays a hole, and what towers over goes', () => {
        const painted = pictureOf(task);
        expect(painted(200, 200)).toBe('ground');
        expect(painted(500, 100)).toBe('ground');
        expect(painted(700, 50)).toBe('water');
        expect(painted(1100, 100)).toBe('ground');
        expect(painted(600, 700)).toBe('nothing');
        expect(painted(200, 700)).toBe('nothing');
    });

    it("Tilt keeps the pit's wall as far down as it goes, and all of the pipe's", () => {
        const { picture, tilt } = depthsOf(layerBatches(resources, task, data.collision), task, data.collision);
        const wallsOf = (batches: readonly Batch[]) =>
            batches
                .flatMap(b => b.tris)
                .filter(t => new Set(t.v.map(p => p.z)).size === 1)
                .map(t => t.v[0].z);
        expect(wallsOf(picture)).toEqual([PIPE_AT]);
        expect(wallsOf(tilt)).toEqual([PIPE_AT, PIPE_AT, PIT_AT]);
        /* the pit's bottom is deeper than Tilt goes, and the slab would hang by itself */
        const mesh = buildLayer(resources, task, layerBatches(resources, task, data.collision), data.collision).find(o => o.kind === 'mesh');
        if (mesh?.kind !== 'mesh') throw new Error('the layer has a mesh');
        const triangles = cornersIn(mesh.data);
        expect(triangles.has(keyOf(PIT_WALL))).toBe(true);
        for (const t of [PIPE_WALL, SHAFT_WALL, ...PIPE]) expect(triangles.has(keyOf(t))).toBe(true);
        for (const t of [...PIT, ...SLAB]) expect(triangles.has(keyOf(t))).toBe(false);
    });

    it('a layer that names no rooms draws only its own heights', () => {
        expect(pictureOf({ ...task, rooms: [] })(500, 100)).toBe('nothing');
    });
});

afterAll(closeArchives);

/** how far from a floor's height what is drawn on it may lie */
const NEAR = 60;
const PLACES = { oot: OOT_SCENES, mm: MM_SCENES };

describe.each(['oot', 'mm'] as const)("OOT-132, MM-132: %s from the player's own archive", game => {
    it.skipIf(!ARCHIVES[game])('paints every deep floor that a room on the layer draws', { timeout: 600_000 }, () => {
        const file = ARCHIVES[game];
        if (!file) throw new Error('no archive');
        const input = archiveInput(file);
        const res = ZeldaResources.open([input], game, input);
        const missing: string[] = [];
        let deep = 0;
        for (const { id } of PLACES[game]) {
            const place = locationMap(res, game, id);
            const { map: built } = place;
            if (!built || built.layers.length === 1) continue;
            const { collision, roomVertices } = place.data;
            const floors = floorPolys(collision).map(p => cornersOf(collision, p));
            built.layers.forEach((_, i) => {
                const layer = layerTask(place.spec.scene, built, i);
                if (!layer.yRange) return;
                const lowest = layer.yRange[0];
                /* 100 under the band, well clear of what the band lets through */
                const onLayer = (t: Triangle) =>
                    layer.rooms.some(r => t.every(p => roomVertices.get(r)?.has(placeOf(p))));
                const below = floors.filter(t => t.every(p => p.y < lowest - 100) && onLayer(t));
                if (!below.length) return;
                const [from] = heightBandOf(layer) ?? [-Infinity];
                const drawn = depthsOf(layerBatches(res, layer, collision), layer, collision)
                    .picture.flatMap(b => b.tris)
                    .filter(d => (d.v[0].y + d.v[1].y + d.v[2].y) / 3 >= from);
                deep += below.length;
                for (const t of below) {
                    const y = t[0].y;
                    const over = drawn.some(d => d.v.some(p => Math.abs(p.y - y) < NEAR) && gapBetween(d.v, t) === 0);
                    if (!over) missing.push(`${layer.id} at ${y}`);
                }
            });
        }
        expect(deep).toBeGreaterThan(0);
        expect(missing).toEqual([]);
    });

    it.skipIf(!ARCHIVES[game])("leaves nothing out of Tilt that its floor's heights show", { timeout: 900_000 }, () => {
        const file = ARCHIVES[game];
        if (!file) throw new Error('no archive');
        const input = archiveInput(file);
        const res = ZeldaResources.open([input], game, input);
        const missing: string[] = [];
        let compared = 0;
        for (const { id } of PLACES[game]) {
            const { map: built, whole, spec, data: scene } = locationMap(res, game, id);
            built?.layers.forEach((_, i) => {
                const layer = layerTask(spec.scene, built, i);
                const batches = whole ? wholeBatches(res, spec.scene, whole) : layerBatches(res, layer, scene.collision);
                const { tilt } = depthsOf(batches, layer, scene.collision);
                compared++;
                /* one floor: all of it is drawn */
                if (!layer.yRange) {
                    if (tilt !== batches) missing.push(layer.id);
                    return;
                }
                const [from, to] = layer.yRange;
                const shown = buildMesh(res, batches, [from - BAND_SLACK, to + BAND_SLACK]);
                const mesh = buildMesh(res, tilt, heightBandOf(layer));
                if (!shown) return;
                const has = mesh ? cornersIn(mesh.mesh) : new Set<string>();
                const gone = [...cornersIn(shown.mesh)].filter(t => !has.has(t)).length;
                if (gone) missing.push(`${layer.id}: ${gone}`);
            });
        }
        expect(compared).toBeGreaterThan(0);
        expect(missing).toEqual([]);
    });
});
