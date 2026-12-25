import { describe, expect, it } from 'vitest';
import { exitIndexOf, floorPropertyOf, readCollision } from './collision.js';
import { collisionFile } from './fixture-scene.js';

const EXIT_3_VOID = (12 << 26) | (3 << 8);

describe('readCollision', () => {
    const bytes = collisionFile({
        vertices: [
            [0, 0, 0],
            [100, -5, 0],
            [0, 0, -100],
        ],
        polys: [{ surface: 1, vertices: [0, 1, 2 | 0x2000], normalY: 0.5 }],
        surfaces: [0, EXIT_3_VOID],
        waterBoxes: [{ x: -10, y: 40, z: -20, xLength: 300, zLength: 200 }],
    });

    it('reads vertices, polygons (masking the vertex flags), surfaces and water boxes', () => {
        const col = readCollision(bytes);
        expect(col.vertices[1]).toEqual({ x: 100, y: -5, z: 0 });
        expect(col.polys).toEqual([{ type: 1, vertices: [0, 1, 2], normalY: expect.closeTo(0.5, 4) }]);
        expect(col.surfaces).toEqual([0, EXIT_3_VOID]);
        expect(col.waterBoxes).toEqual([
            { xMin: -10, ySurface: 40, zMin: -20, xLength: 300, zLength: 200 },
        ]);
    });

    it("takes a surface's exit index and floor property from its first word", () => {
        expect(exitIndexOf(EXIT_3_VOID)).toBe(3);
        expect(floorPropertyOf(EXIT_3_VOID)).toBe(12);
        expect(exitIndexOf(0x1f00 | 0x2000)).toBe(0x1f);
    });

    it("OOT-43: reads the scene's cameras, and the words each one's settings start at", () => {
        const col = readCollision(collisionFile({
            vertices: [],
            polys: [],
            surfaces: [],
            cameras: [{ setting: 3, at: 0 }, { setting: 25, at: 1 }],
            cameraWords: [[1, 2, 3], [-4, 5, 6000]],
        }));
        expect(col.cameras).toEqual([{ setting: 3, at: 0 }, { setting: 25, at: 1 }]);
        expect(col.cameraWords).toEqual([{ x: 1, y: 2, z: 3 }, { x: -4, y: 5, z: 6000 }]);
    });

    it('refuses what is not a whole collision header', () => {
        const other = bytes.slice();
        other.set([0x58], 4);
        expect(() => readCollision(other)).toThrow(/LOCO/);
        expect(() => readCollision(bytes.subarray(0, bytes.length - 1))).toThrow();
        const longer = new Uint8Array(bytes.length + 2);
        longer.set(bytes);
        expect(() => readCollision(longer)).toThrow(/ends at/);
    });

    it('refuses polygons naming missing vertices or surfaces', () => {
        const base = { vertices: [[0, 0, 0] as [number, number, number]], surfaces: [0] };
        const vertex = { surface: 0, vertices: [0, 0, 1] as [number, number, number], normalY: 1 };
        expect(() => readCollision(collisionFile({ ...base, polys: [vertex] }))).toThrow(/vertex/);
        const surface = { surface: 1, vertices: [0, 0, 0] as [number, number, number], normalY: 1 };
        expect(() => readCollision(collisionFile({ ...base, polys: [surface] }))).toThrow(/surface/);
    });
});
