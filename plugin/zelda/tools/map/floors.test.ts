import { describe, expect, it } from 'vitest';
import type { Collision, Vec3 } from './collision.js';
import { floorTriangles, isSubmerged, roomOf, sceneFloors } from './floors.js';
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

describe('sceneFloors', () => {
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
        const floors = sceneFloors(col, rooms);
        expect(floors.all).toHaveLength(3);
        expect(floors.submerged).toEqual(new Map([[0, [tri(10, -200, 10)]]]));
        expect([...floors.byRoom].map(([r, ts]) => [r, ts.length])).toEqual([
            [0, 1],
            [1, 1],
        ]);
    });
});
