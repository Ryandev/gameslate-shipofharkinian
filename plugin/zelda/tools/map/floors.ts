import type { Collision, CollisionPoly, Vec3, WaterBox } from './collision.js';
import { FLOOR_PROPERTY_VOID, floorPropertyOf } from './collision.js';

/*
 * The walkable floor of a scene, from its collision: polygons facing up (normal y above
 * FLOOR_MIN_NORMAL_Y) that don't void the player out. A floor under a water box's surface is
 * the bed of that water. Each is filed under every room that draws it, since collision carries no
 * room numbers.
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

/** What a scene's rooms draw, by room. */
export interface DrawnRooms {
    boxes: ReadonlyMap<number, Box>;
    /** the room's drawn vertices, by their `placeOf` */
    vertices: ReadonlyMap<number, ReadonlyMap<string, Vec3>>;
}

export const placeOf = (p: Vec3): string => `${p.x},${p.y},${p.z}`;

export const verticesByPlace = (points: readonly Vec3[]): ReadonlyMap<string, Vec3> =>
    new Map(points.map(p => [placeOf(p), p]));

export interface SceneFloors {
    /** every floor, the water beds included */
    all: Triangle[];
    /** floors under a water box's surface */
    submerged: Map<number, Triangle[]>;
    /** the other floors, by the room they fall in */
    byRoom: Map<number, Triangle[]>;
}

/** A polygon's three corners. */
export function cornersOf(col: Collision, p: CollisionPoly): Triangle {
    const [a, b, c] = p.vertices.map(i => col.vertices[i]);
    if (!a || !b || !c) throw new Error('a polygon names a missing vertex');
    return [a, b, c];
}

/** The polygons that are floor. */
export function floorPolys(col: Collision): CollisionPoly[] {
    return col.polys.filter(p => {
        if (p.normalY <= FLOOR_MIN_NORMAL_Y) return false;
        const surface = col.surfaces[p.type];
        if (surface === undefined) throw new Error('a polygon names a missing surface type');
        return floorPropertyOf(surface) !== FLOOR_PROPERTY_VOID;
    });
}

export const floorTriangles = (col: Collision): Triangle[] => floorPolys(col).map(p => cornersOf(col, p));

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

/** The rooms with the highest count, in room order; none when every count is 0. */
function highest(rooms: Iterable<number>, countOf: (room: number) => number): number[] {
    let best: number[] = [];
    let most = 1;
    for (const room of rooms) {
        const count = countOf(room);
        if (count > most) [best, most] = [[room], count];
        else if (count === most) best.push(room);
    }
    return best;
}

/** The rooms that draw the most of a floor's corners; none when no room draws any. */
export function roomsDrawing(t: Triangle, vertices: DrawnRooms['vertices']): number[] {
    const corners = t.map(placeOf);
    return highest(vertices.keys(), r => corners.filter(c => vertices.get(r)?.has(c)).length);
}

/* the rooms that draw the most on a floor's level across its extent: a hall's one collision slab
 * under a floor drawn in tiles shares no corner with them */
function roomsLevelWith(t: Triangle, vertices: DrawnRooms['vertices']): number[] {
    const box = boxOf(t);
    if (!box) return [];
    const { min, max } = box;
    const on = (p: Vec3) =>
        min.x <= p.x && p.x <= max.x &&
        min.z <= p.z && p.z <= max.z &&
        min.y - ROOM_Y_SLACK <= p.y && p.y <= max.y + ROOM_Y_SLACK;
    return highest(vertices.keys(), r => [...(vertices.get(r)?.values() ?? [])].filter(on).length);
}

/* whether the rooms draw every corner of the floor, not only some, as at a doorway they share */
const drawnWhole = (t: Triangle, rooms: readonly number[], vertices: DrawnRooms['vertices']): boolean =>
    t.every(p => rooms.every(r => vertices.get(r)?.has(placeOf(p))));

/** How far a floor's corners lie from the nearest places the room draws, together. */
function cornerGap(t: Triangle, drawn: ReadonlyMap<string, Vec3>): number {
    const nearest = [Infinity, Infinity, Infinity];
    for (const p of drawn.values()) {
        t.forEach((c, i) => {
            nearest[i] = Math.min(nearest[i] ?? Infinity, Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z));
        });
    }
    return nearest.reduce((sum, d) => sum + d, 0);
}

/** Of these rooms, those that draw nearest the floor's corners; none when none draws anything. */
function roomsNearest(t: Triangle, among: Iterable<number>, vertices: DrawnRooms['vertices']): number[] {
    let best: number[] = [];
    let least = Infinity;
    for (const room of among) {
        const gap = cornerGap(t, vertices.get(room) ?? new Map());
        if (gap < least) [best, least] = [[room], gap];
        else if (gap === least && gap < Infinity) best.push(room);
    }
    return best;
}

/*
 * The rooms a floor is filed under: each that draws all of it, or the one that draws the most of it;
 * else, of the rooms whose extent holds it, the one that draws on its level across it, or nearest it.
 * Rooms' extents overlap in every dungeon, so the extent alone often names the room beside it, or the
 * one below. Rooms that draw equally many of its corners, but not all, meet at it (a doorway, the edge of a
 * pit): it is the one's that draws nearest the rest of it, or the other would show it before Link has
 * been in.
 */
function fileUnder(t: Triangle, rooms: DrawnRooms): number[] {
    const drawing = roomsDrawing(t, rooms.vertices);
    if (drawing.length === 1 || (drawing.length > 1 && drawnWhole(t, drawing, rooms.vertices))) return drawing;
    if (drawing.length > 1) return roomsNearest(t, drawing, rooms.vertices);
    const c = centroid(t);
    const around = new Set([...rooms.boxes].filter(([, box]) => contains(box, c)).map(([r]) => r));
    const level = roomsLevelWith(t, rooms.vertices).filter(r => around.has(r));
    if (level.length) return level;
    const near = roomsNearest(t, around, rooms.vertices);
    return near.length ? near : [roomOf(t, rooms.boxes)];
}

export function sceneFloors(col: Collision, rooms: DrawnRooms): SceneFloors {
    const all = floorTriangles(col);
    const submerged = new Map<number, Triangle[]>();
    const byRoom = new Map<number, Triangle[]>();
    for (const t of all) {
        const floors = isSubmerged(t, col.waterBoxes) ? submerged : byRoom;
        for (const room of fileUnder(t, rooms)) {
            const list = floors.get(room);
            if (list) list.push(t);
            else floors.set(room, [t]);
        }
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
