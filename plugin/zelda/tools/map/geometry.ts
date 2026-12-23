import type { Collision } from './collision.js';
import { boxOf, sceneFloors } from './floors.js';
import type { Box, Triangle } from './floors.js';
import { cellLoops, gridSize, trianglesToCells } from './raster.js';
import type { Loop } from './raster.js';

/* A scene's floorplan in world units: each room's floor outlines and heights, and the water. */

export interface Extent {
    xMin: number;
    xMax: number;
    zMin: number;
    zMax: number;
}

export interface RoomGeom {
    loops: Loop[];
    /** the upper median height of the room's floor vertices */
    medY: number;
    minY: number;
    maxY: number;
    /** the mean of the room's floor vertices */
    cx: number;
    cz: number;
    /** the extent of the room's floors */
    extent: Extent;
}

export interface RoomWater {
    loops: Loop[];
    extent: Extent;
}

export interface SceneGeom {
    /** the extent of every floor, water beds included */
    bounds: Extent;
    /** every room the scene lists, floored or not */
    allRooms: number[];
    /** the rooms with floors, in room order */
    rooms: Map<number, RoomGeom>;
    waterLoops: Loop[];
    /** the water over each room's own floors, for the rooms with any */
    roomWater: ReadonlyMap<number, RoomWater>;
}

const extentOf = (box: Box): Extent => ({
    xMin: box.min.x,
    xMax: box.max.x,
    zMin: box.min.z,
    zMax: box.max.z,
});

function roomGeom(tris: readonly Triangle[], g: number): RoomGeom {
    const points = tris.flat();
    const box = boxOf(points);
    const ys = points.map(p => p.y).sort((a, b) => a - b);
    const medY = ys[Math.floor(ys.length / 2)];
    const minY = ys[0];
    const maxY = ys[ys.length - 1];
    if (!box || medY === undefined || minY === undefined || maxY === undefined) {
        throw new Error('a room without floors');
    }
    const mean = (f: (p: (typeof points)[number]) => number) =>
        points.reduce((s, p) => s + f(p), 0) / points.length;
    return {
        loops: cellLoops(trianglesToCells(tris, g), g),
        medY,
        minY,
        maxY,
        cx: mean(p => p.x),
        cz: mean(p => p.z),
        extent: extentOf(box),
    };
}

function roomWater(tris: readonly Triangle[], g: number): RoomWater {
    const box = boxOf(tris.flat());
    if (!box) throw new Error('water over no floor');
    return { loops: cellLoops(trianglesToCells(tris, g), g), extent: extentOf(box) };
}

/** Undefined when the scene has no floor at all. */
export function sceneGeometry(
    col: Collision,
    roomBoxes: ReadonlyMap<number, Box>,
    allRooms: readonly number[],
): SceneGeom | undefined {
    const floors = sceneFloors(col, roomBoxes);
    const box = boxOf(floors.all.flat());
    if (!box) return undefined;
    const bounds = extentOf(box);
    const g = gridSize(bounds.xMax - bounds.xMin, bounds.zMax - bounds.zMin);
    const rooms = new Map<number, RoomGeom>();
    for (const id of [...floors.byRoom.keys()].sort((a, b) => a - b)) {
        rooms.set(id, roomGeom(floors.byRoom.get(id) ?? [], g));
    }
    return {
        bounds,
        allRooms: [...allRooms],
        rooms,
        waterLoops: cellLoops(trianglesToCells([...floors.submerged.values()].flat(), g), g),
        roomWater: new Map([...floors.submerged].map(([id, tris]) => [id, roomWater(tris, g)])),
    };
}
