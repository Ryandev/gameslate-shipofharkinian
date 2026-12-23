import { describe, expect, it } from 'vitest';
import type { Collision, Vec3 } from './collision.js';
import { sceneGeometry } from './geometry.js';

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

describe('sceneGeometry', () => {
    /* room 0: two level floors at heights 0 and 30; room 1: one at 100; a pond bed in room 1 */
    const col: Collision = {
        vertices: [
            v(0, 0, 0), v(400, 0, 0), v(0, 0, 400),
            v(0, 30, 0), v(100, 30, 0), v(0, 30, 50),
            v(1000, 100, 0), v(1400, 100, 0), v(1000, 100, 400),
            v(1100, -50, 100), v(1300, -50, 100), v(1100, -50, 300),
        ],
        polys: [0, 3, 6, 9].map(i => ({ type: 0, vertices: [i, i + 1, i + 2], normalY: 1 })),
        surfaces: [0],
        waterBoxes: [{ xMin: 1050, ySurface: 100, zMin: 50, xLength: 300, zLength: 300 }],
    };
    const boxes = new Map([
        [0, { min: v(0, 0, 0), max: v(400, 40, 400) }],
        [1, { min: v(1000, 100, 0), max: v(1400, 100, 400) }],
    ]);
    const scene = sceneGeometry(col, { boxes, vertices: new Map() }, [0, 1, 2]);

    it('frames every floor, the pond bed included', () => {
        expect(scene?.bounds).toEqual({ xMin: 0, xMax: 1400, zMin: 0, zMax: 400 });
        expect(scene?.allRooms).toEqual([0, 1, 2]);
    });

    it("measures each room's floor heights (the upper median) and centre", () => {
        const room0 = scene?.rooms.get(0);
        expect([room0?.medY, room0?.minY, room0?.maxY]).toEqual([30, 0, 30]);
        expect([room0?.cx, room0?.cz]).toEqual([(400 + 100) / 6, (400 + 50) / 6]);
        expect(room0?.extent).toEqual({ xMin: 0, xMax: 400, zMin: 0, zMax: 400 });
        expect([...(scene?.rooms.keys() ?? [])]).toEqual([0, 1]);
    });

    it('outlines the rooms and the water on one grid', () => {
        expect(scene?.rooms.get(1)?.loops).toHaveLength(1);
        expect(scene?.waterLoops).toHaveLength(1);
        /* the pond is room 1's */
        expect([...(scene?.roomWater ?? [])].map(([id, w]) => [id, w.loops.length, w.extent])).toEqual([
            [1, 1, { xMin: 1100, xMax: 1300, zMin: 100, zMax: 300 }],
        ]);
    });

    it('is undefined without floors', () => {
        expect(sceneGeometry({ ...col, polys: [] }, { boxes, vertices: new Map() }, [0])).toBeUndefined();
    });
});
