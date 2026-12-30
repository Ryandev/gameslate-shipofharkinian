import { computeAffine } from './affine.js';
import type { Affine } from './affine.js';
import type { Extent, RoomGeom, RoomWater, SceneGeom } from './geometry.js';
import { extent } from '@mabelguide/sdk';

/* A scene's rooms split into floor layers by their median height. */

export interface LayerPlan {
    id: string;
    name: string;
    rooms: number[];
    yRange: [number, number];
    /** Set when the layer is framed on its own rooms rather than the whole scene. */
    ownAffine?: Affine;
}

export type RoomEntry = [number, RoomGeom];

/** The location whose rooms are separate grottos, each its own layer. */
export const GROTTOS_LOCATION = 'grottos';

const GROTTO_Y_PAD = 300;
const SINGLE_Y_PAD = 500;
const FLOOR_Y_PAD = 120;
const MIN_MULTI_FLOOR_SPAN = 260;
const MIN_MULTI_FLOOR_ROOMS = 6;
const MIN_FLOOR_GAP = 160;
const MAX_SPLITS = 2;

const byNumber = (a: number, b: number): number => a - b;
const sortedNumbers = (xs: Iterable<number>): number[] => [...new Set(xs)].sort(byNumber);

function at<T>(xs: readonly T[], i: number): T {
    const v = xs[i < 0 ? xs.length + i : i];
    if (v === undefined) throw new Error(`index ${i} out of range (length ${xs.length})`);
    return v;
}

/** Rooms in room order, stably sorted by median height. */
export const roomsByHeight = (scene: SceneGeom): RoomEntry[] =>
    [...scene.rooms].sort((a, b) => a[1].medY - b[1].medY);

/** A room's median floor height, by the floors only it draws; undefined for a room with none. */
export type HeightOf = (room: number) => number | undefined;

/* a room outside the split goes on the layer holding the room nearest its height, or the first */
function mergeUnassigned(layers: LayerPlan[], scene: SceneGeom, assigned: Set<number>, heightOf: HeightOf): void {
    const split = layers.flatMap(layer =>
        layer.rooms.map(r => ({ layer, medY: scene.rooms.get(r)?.medY ?? 0 })),
    );
    for (const room of sortedNumbers(scene.allRooms.filter(r => !assigned.has(r)))) {
        const height = heightOf(room);
        const off = (medY: number) => (height === undefined ? 0 : Math.abs(medY - height));
        const [near] = [...split].sort((a, b) => off(a.medY) - off(b.medY));
        const layer = height === undefined ? layers[0] : near?.layer;
        if (layer) layer.rooms = [...layer.rooms, room].sort(byNumber);
    }
}

/* a grotto that is mostly water is framed with it: Link swims there, and finds hang over it */
const withWater = (floor: Extent, water: RoomWater | undefined): Extent =>
    water === undefined
        ? floor
        : {
              xMin: Math.min(floor.xMin, water.extent.xMin),
              xMax: Math.max(floor.xMax, water.extent.xMax),
              zMin: Math.min(floor.zMin, water.extent.zMin),
              zMax: Math.max(floor.zMax, water.extent.zMax),
          };

function planGrottos(locId: string, scene: SceneGeom, heightOf: HeightOf): LayerPlan[] {
    const layers: LayerPlan[] = [];
    const assigned = new Set<number>();
    for (const [r, room] of scene.rooms) {
        assigned.add(r);
        layers.push({
            id: `${locId}-r${r}`,
            name: `Grotto ${r + 1}`,
            rooms: [r],
            yRange: [Math.trunc(room.minY - GROTTO_Y_PAD), Math.trunc(room.maxY + GROTTO_Y_PAD)],
            ownAffine: computeAffine(withWater(room.extent, scene.roomWater.get(r))),
        });
    }
    mergeUnassigned(layers, scene, assigned, heightOf);
    return layers;
}

function planSingle(locId: string, scene: SceneGeom, ys: number[]): LayerPlan[] {
    const rooms = sortedNumbers([...scene.allRooms, ...scene.rooms.keys()]);
    const yLo = ys.length ? at(ys, 0) : 0;
    const yHi = ys.length ? at(ys, -1) : 0;
    return [
        {
            id: `${locId}-main`,
            name: 'Main Floor',
            rooms,
            yRange: [Math.trunc(yLo - SINGLE_Y_PAD), Math.trunc(yHi + SINGLE_Y_PAD)],
        },
    ];
}

/** Indexes where the biggest height jumps (≥ MIN_FLOOR_GAP) between consecutive rooms fall. */
function floorSplits(ys: number[]): number[] {
    const gaps: Array<[number, number]> = [];
    for (let i = 2; i < ys.length - 2; i++) {
        const diff = at(ys, i) - at(ys, i - 1);
        if (diff >= MIN_FLOOR_GAP) gaps.push([diff, i]);
    }
    gaps.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
    const splits = gaps
        .slice(0, MAX_SPLITS)
        .map(g => g[1])
        .sort(byNumber);
    return splits.length ? splits : [Math.floor(ys.length / 2)];
}

/* By height, for a place whose floors the game's own map doesn't number (floor-names.ts names the rest). */
const TWO_FLOOR_NAMES = ['B1/1F', '2F+'];
const THREE_FLOOR_NAMES = ['B1/1F', '2F', '3F+'];

function planFloors(locId: string, scene: SceneGeom, sorted: RoomEntry[], heightOf: HeightOf): LayerPlan[] {
    const ys = sorted.map(e => e[1].medY);
    const bounds = [0, ...floorSplits(ys), sorted.length];
    const nLayers = bounds.length - 1;
    const names = nLayers === 2 ? TWO_FLOOR_NAMES : THREE_FLOOR_NAMES;
    const layers: LayerPlan[] = [];
    const assigned = new Set<number>();
    for (let li = nLayers - 1; li >= 0; li--) {
        const sub = sorted.slice(bounds[li], bounds[li + 1]);
        const rooms = sub.map(e => e[0]).sort(byNumber);
        rooms.forEach(r => assigned.add(r));
        const yLo = Math.trunc(extent(sub.map(e => e[1].minY), 'floor room minYs').min - FLOOR_Y_PAD);
        const yHi = Math.trunc(extent(sub.map(e => e[1].maxY), 'floor room maxYs').max + FLOOR_Y_PAD);
        layers.push({ id: `${locId}-l${li + 1}`, name: at(names, li), rooms, yRange: [yLo, yHi] });
    }
    mergeUnassigned(layers, scene, assigned, heightOf);
    return layers;
}

/**
 * The layers, top priority first: grottos one each, a flat scene one, else up to three floors.
 * `scene` files floors by the rooms' extents, which the split's gaps and the floors' names were
 * settled on; a room that has no floor there is placed by `heightOf`.
 */
export function planLayers(locId: string, scene: SceneGeom, heightOf: HeightOf = () => undefined): LayerPlan[] {
    const sorted = roomsByHeight(scene);
    const ys = sorted.map(e => e[1].medY);
    const ySpan = ys.length ? at(ys, -1) - at(ys, 0) : 0;
    if (locId === GROTTOS_LOCATION && sorted.length > 1) return planGrottos(locId, scene, heightOf);
    if (ySpan < MIN_MULTI_FLOOR_SPAN || sorted.length < MIN_MULTI_FLOOR_ROOMS) {
        return planSingle(locId, scene, ys);
    }
    return planFloors(locId, scene, sorted, heightOf);
}
