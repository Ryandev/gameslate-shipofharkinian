import type { Collision, Vec3, WaterBox } from './collision.js';
import { FLOOR_PROPERTY_VOID, floorPropertyOf } from './collision.js';

/*
 * The walkable floor of a scene, from its collision: polygons facing up (normal y above
 * FLOOR_MIN_NORMAL_Y) that don't void the player out. A floor under a water box's surface is
 * the bed of that water; the rest is sorted into rooms by the rooms' drawn extents, since
 * collision carries no room numbers.
 */

/** Steeper than this (about 70° from level) is a wall or a slope Link slides off. */
export const FLOOR_MIN_NORMAL_Y = 0.35;
/** Water shallower than this over a floor is a puddle Link walks through (he wades until about
 * 22 units deep as a child), so the floor stays a floor. */
const WADE_DEPTH = 20;
/** A floor this close above or below a room's drawn extent still counts as in it. */
const ROOM_Y_SLACK = 1;

export type Triangle = [Vec3, Vec3, Vec3];

/** A room's drawn extent (the bounding box of its display-list vertices). */
export interface Box {
    min: Vec3;
    max: Vec3;
}

export interface SceneFloors {
    /** every floor, the water beds included */
    all: Triangle[];
    /** floors under a water box's surface */
    submerged: Triangle[];
    /** the other floors, by the room they fall in */
    byRoom: Map<number, Triangle[]>;
}

export function floorTriangles(col: Collision): Triangle[] {
    const out: Triangle[] = [];
    for (const p of col.polys) {
        if (p.normalY <= FLOOR_MIN_NORMAL_Y) continue;
        const surface = col.surfaces[p.type];
        if (surface === undefined) throw new Error('a polygon names a missing surface type');
        if (floorPropertyOf(surface) === FLOOR_PROPERTY_VOID) continue;
        const [a, b, c] = p.vertices.map(i => col.vertices[i]);
        if (!a || !b || !c) throw new Error('a polygon names a missing vertex');
        out.push([a, b, c]);
    }
    return out;
}

const centroid = (t: Triangle): Vec3 => ({
    x: (t[0].x + t[1].x + t[2].x) / 3,
    y: (t[0].y + t[1].y + t[2].y) / 3,
    z: (t[0].z + t[1].z + t[2].z) / 3,
});

/** Centred (in x and z) inside a water box, and wholly more than wading depth below its surface. */
export function isSubmerged(t: Triangle, boxes: readonly WaterBox[]): boolean {
    const c = centroid(t);
    const top = Math.max(t[0].y, t[1].y, t[2].y);
    return boxes.some(
        b =>
            b.xMin <= c.x &&
            c.x <= b.xMin + b.xLength &&
            b.zMin <= c.z &&
            c.z <= b.zMin + b.zLength &&
            top < b.ySurface - WADE_DEPTH,
    );
}

const volume = (b: Box): number =>
    (b.max.x - b.min.x) * (b.max.y - b.min.y + 1) * (b.max.z - b.min.z);

const contains = (b: Box, p: Vec3): boolean =>
    b.min.x <= p.x &&
    p.x <= b.max.x &&
    b.min.y - ROOM_Y_SLACK <= p.y &&
    p.y <= b.max.y + ROOM_Y_SLACK &&
    b.min.z <= p.z &&
    p.z <= b.max.z;

function distance2(b: Box, p: Vec3): number {
    const d = (lo: number, hi: number, v: number) => Math.max(lo - v, 0, v - hi);
    return (
        d(b.min.x, b.max.x, p.x) ** 2 + d(b.min.y, b.max.y, p.y) ** 2 + d(b.min.z, b.max.z, p.z) ** 2
    );
}

/**
 * The room a floor belongs to: the smallest room whose extent holds its centre, else the room
 * nearest it. Ties go to the lower room number.
 */
export function roomOf(t: Triangle, rooms: ReadonlyMap<number, Box>): number {
    const c = centroid(t);
    const ids = [...rooms.keys()].sort((a, b) => a - b);
    let best: number | undefined;
    let bestKey = Infinity;
    for (const id of ids) {
        const box = rooms.get(id);
        if (!box || !contains(box, c)) continue;
        if (volume(box) < bestKey) [best, bestKey] = [id, volume(box)];
    }
    if (best !== undefined) return best;
    for (const id of ids) {
        const box = rooms.get(id);
        if (box && distance2(box, c) < bestKey) [best, bestKey] = [id, distance2(box, c)];
    }
    if (best === undefined) throw new Error('a scene with floors has no rooms');
    return best;
}

export function sceneFloors(col: Collision, rooms: ReadonlyMap<number, Box>): SceneFloors {
    const all = floorTriangles(col);
    const submerged: Triangle[] = [];
    const byRoom = new Map<number, Triangle[]>();
    for (const t of all) {
        if (isSubmerged(t, col.waterBoxes)) {
            submerged.push(t);
            continue;
        }
        const room = roomOf(t, rooms);
        const list = byRoom.get(room);
        if (list) list.push(t);
        else byRoom.set(room, [t]);
    }
    return { all, submerged, byRoom };
}

/** The box around a list of points; undefined for none. */
export function boxOf(points: Iterable<Vec3>): Box | undefined {
    let box: Box | undefined;
    for (const p of points) {
        if (!box) box = { min: { ...p }, max: { ...p } };
        else {
            box.min = {
                x: Math.min(box.min.x, p.x),
                y: Math.min(box.min.y, p.y),
                z: Math.min(box.min.z, p.z),
            };
            box.max = {
                x: Math.max(box.max.x, p.x),
                y: Math.max(box.max.y, p.y),
                z: Math.max(box.max.z, p.z),
            };
        }
    }
    return box;
}
