import { describe, expect, it } from 'vitest';
import type { Collision, Vec3 } from './collision.js';
import { floorTriangles, isSubmerged, roomOf, roomsDrawing, sceneFloors, verticesByPlace } from './floors.js';
import type { Box, Triangle } from './floors.js';

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const tri = (x: number, y: number, z: number, size = 30): Triangle => [
    v(x, y, z),
    v(x + size, y, z),
    v(x, y, z + size),
];
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
    min: v(x0, y0, z0),
    max: v(x1, y1, z1),
});

describe('floorTriangles', () => {
    it('keeps upward faces that do not void out', () => {
        const col: Collision = {
            vertices: [v(0, 0, 0), v(10, 0, 0), v(0, 0, 10)],
            polys: [
                { type: 0, vertices: [0, 1, 2], normalY: 1 },
                { type: 0, vertices: [0, 1, 2], normalY: 0.36 },
                { type: 0, vertices: [0, 1, 2], normalY: 0.35 },
                { type: 1, vertices: [0, 1, 2], normalY: 1 },
                { type: 2, vertices: [0, 1, 2], normalY: 1 },
            ],
            surfaces: [0, 12 << 26, 11 << 26],
            waterBoxes: [],
        };
        expect(floorTriangles(col)).toHaveLength(3);
    });
});

describe('isSubmerged', () => {
    const water = [{ xMin: 0, ySurface: 100, zMin: 0, xLength: 100, zLength: 100 }];
    it('is a floor centred in a water box, deeper than wading', () => {
        expect(isSubmerged(tri(10, 50, 10), water)).toBe(true);
        expect(isSubmerged(tri(10, 79, 10), water)).toBe(true);
        expect(isSubmerged(tri(10, 80, 10), water)).toBe(false);
        expect(isSubmerged(tri(110, 50, 10), water)).toBe(false);
        expect(isSubmerged(tri(10, 50, -40), water)).toBe(false);
    });
});

describe('roomOf', () => {
    const rooms = new Map([
        [0, box(0, 0, 0, 1000, 500, 1000)],
        [1, box(100, 0, 100, 300, 100, 300)],
        [2, box(2000, 0, 0, 2100, 100, 100)],
        [3, box(100, 0, 100, 300, 100, 300)],
    ]);
    it('is the smallest room around the centre, the lower number on a tie', () => {
        expect(roomOf(tri(150, 50, 150), rooms)).toBe(1);
        expect(roomOf(tri(500, 50, 500), rooms)).toBe(0);
    });
    it('allows a unit of height either side', () => {
        expect(roomOf(tri(150, 101, 150), rooms)).toBe(1);
        expect(roomOf(tri(150, 102, 150), rooms)).toBe(0);
    });
    it('is the nearest room when none holds it', () => {
        expect(roomOf(tri(1900, 50, 50), rooms)).toBe(2);
        expect(roomOf(tri(1200, 50, 50), rooms)).toBe(0);
    });
    it('needs a room', () => {
        expect(() => roomOf(tri(0, 0, 0), new Map())).toThrow(/no rooms/);
    });
});

const drawn = (...tris: Triangle[]) => verticesByPlace(tris.flat());

describe('roomsDrawing', () => {
    const floor = tri(0, 0, 0);
    const [a, b] = floor;
    it('is each room that draws the most of the floor’s corners', () => {
        const places = new Map([
            [1, drawn(tri(500, 0, 0))],
            [2, verticesByPlace([a])],
            [3, verticesByPlace([a, b])],
            [4, verticesByPlace([b, a])],
        ]);
        expect(roomsDrawing(floor, places)).toEqual([3, 4]);
        expect(roomsDrawing(floor, new Map([...places, [5, drawn(floor)]]))).toEqual([5]);
    });
    it('is none when no room draws a corner of it', () => {
        expect(roomsDrawing(floor, new Map([[1, drawn(tri(500, 0, 0))]]))).toEqual([]);
    });
});

describe('sceneFloors', () => {
    /* rooms' extents overlap in every dungeon: room 1's box, the smaller, holds room 0's floor */
    it('OOT-28: files a floor under each room that draws it, not the smaller room around it', () => {
        const mine = tri(110, 0, 110);
        const both = tri(210, 0, 210);
        /* no corner of it is drawn, but room 0 draws on its level across it, and room 1 above it */
        const slab = tri(110, 0, 200, 60);
        const neither = tri(150, 0, 110);
        const col: Collision = {
            vertices: [...mine, ...both, ...slab, ...neither],
            polys: [0, 3, 6, 9].map(i => ({ type: 0, vertices: [i, i + 1, i + 2], normalY: 1 })),
            surfaces: [0],
            waterBoxes: [],
        };
        const floors = sceneFloors(col, {
            boxes: new Map([[0, box(0, -10, 0, 1000, 10, 1000)], [1, box(100, -10, 100, 300, 10, 300)]]),
            vertices: new Map([[0, drawn(mine, both, tri(115, 0, 205))], [1, drawn(both, tri(115, 8, 205), tri(120, 8, 210))]]),
        });
        /* the last is in both extents, and room 0 draws nearest it */
        expect(floors.byRoom).toEqual(new Map([[0, [mine, both, slab, neither]], [1, [both]]]));
    });

    it('OOT-28: files a floor at a doorway two rooms share under the room it is in', () => {
        /* both rooms draw the doorway's two corners; the third, inside room 1, neither does */
        const inside = tri(110, 0, 10);
        const [a, b, c] = inside;
        const col: Collision = {
            vertices: inside,
            polys: [{ type: 0, vertices: [0, 1, 2], normalY: 1 }],
            surfaces: [0],
            waterBoxes: [],
        };
        const filed = (nearRest: Vec3[]) =>
            sceneFloors(col, {
                boxes: new Map([[0, box(0, -10, 0, 200, 10, 100)], [1, box(100, -10, 0, 200, 10, 100)]]),
                vertices: new Map([[0, verticesByPlace([a, c])], [1, verticesByPlace([a, c, ...nearRest])]]),
            }).byRoom;
        expect([...filed([{ ...b, y: 3 }]).keys()]).toEqual([1]);
        /* neither draws nearer the rest of it: it is both's */
        expect([...filed([]).keys()]).toEqual([0, 1]);
    });

    it('OOT-35: files no floor under a room that lies outside it, though it draws on its level there', () => {
        /* room 1 stops short of the floor's middle but draws on its level; room 0 holds it, drawn lower */
        const edge = tri(100, 0, 0, 90);
        const col: Collision = {
            vertices: edge,
            polys: [{ type: 0, vertices: [0, 1, 2], normalY: 1 }],
            surfaces: [0],
            waterBoxes: [],
        };
        const floors = sceneFloors(col, {
            boxes: new Map([[0, box(100, -50, 0, 200, 10, 100)], [1, box(0, -10, 0, 110, 10, 100)]]),
            vertices: new Map([[0, drawn(tri(120, -40, 10))], [1, drawn(tri(101, 0, 5, 5))]]),
        });
        expect([...floors.byRoom.keys()]).toEqual([0]);
    });

    it('sets the water beds apart and sorts the rest into rooms', () => {
        const col: Collision = {
            vertices: [...tri(10, 0, 10), ...tri(510, 0, 10), ...tri(10, -200, 10)],
            polys: [0, 3, 6].map(i => ({ type: 0, vertices: [i, i + 1, i + 2], normalY: 1 })),
            surfaces: [0],
            waterBoxes: [{ xMin: 0, ySurface: -100, zMin: 0, xLength: 100, zLength: 100 }],
        };
        const rooms = new Map([
            [0, box(0, -10, 0, 100, 10, 100)],
            [1, box(500, -10, 0, 600, 10, 100)],
        ]);
        const floors = sceneFloors(col, { boxes: rooms, vertices: new Map() });
        expect(floors.all).toHaveLength(3);
        expect(floors.submerged).toEqual(new Map([[0, [tri(10, -200, 10)]]]));
        expect([...floors.byRoom].map(([r, ts]) => [r, ts.length])).toEqual([
            [0, 1],
            [1, 1],
        ]);
    });
});
