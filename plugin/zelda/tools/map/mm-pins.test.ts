import { describe, expect, it } from 'vitest';
import type { Collision } from './collision.js';
import { mmExitLabel, mmExitPins, mmHeartPieces } from './mm-pins.js';

const entrance = (scene: number, spawn: number, layer = 0) => (scene << 9) | (spawn << 4) | layer;

describe('mmExitLabel', () => {
    it("names the entrance's scene, or the spawn when it is a place of its own", () => {
        expect(mmExitLabel(entrance(0x6c, 3, 2))).toBe('Exit to South Clock Town');
        expect(mmExitLabel(entrance(0x5e, 0))).toBe('Exit to Stock Pot Inn');
        expect(mmExitLabel(entrance(0x5e, 1))).toBe('Stock Pot Inn (Upstairs)');
        expect(mmExitLabel(entrance(0x0a, 16))).toBe('Exit to Lone Peak Shrine');
        expect(mmExitLabel(0xffff)).toBe('Exit (back the way you came)');
    });

    it('refuses an entrance to no scene', () => {
        expect(() => mmExitLabel(entrance(0x08, 0))).toThrow(/no scene/);
        expect(() => mmExitLabel(entrance(0x6e, 0))).toThrow(/no scene/);
    });
});

describe('mmExitPins', () => {
    const col: Collision = {
        vertices: [
            { x: 0, y: 0, z: 0 },
            { x: 10, y: 0, z: 0 },
            { x: 0, y: 3, z: 10 },
            { x: 100, y: 0, z: 100 },
        ],
        polys: [
            { type: 1, vertices: [0, 1, 2], normalY: 0 },
            { type: 1, vertices: [1, 3, 2], normalY: 0 },
            { type: 0, vertices: [0, 1, 3], normalY: 1 },
            { type: 2, vertices: [0, 1, 3], normalY: 1 },
        ],
        surfaces: [0, 2 << 8, 1 << 8],
        waterBoxes: [],
    };

    it('pins each exit at the mean of its polygons’ corners, rounded to a tenth', () => {
        expect(mmExitPins(col, [entrance(0x2a, 0), entrance(0x69, 1)])).toEqual([
            {
                id: 'ex_1',
                label: 'Exit to Termina Field',
                world: [36.7, 0, 33.3],
                kind: 'exit',
                spoilerFree: true,
            },
            {
                id: 'ex_2',
                label: 'Exit to East Clock Town',
                world: [20, 1, 20],
                kind: 'exit',
                spoilerFree: true,
            },
        ]);
    });

    it('refuses an exit the exit list lacks', () => {
        expect(() => mmExitPins(col, [entrance(0x2a, 0)])).toThrow(/exit 2/);
    });
});

describe('mmHeartPieces', () => {
    it('pins the collectibles that are Pieces of Heart', () => {
        const actors = new Map([
            [2, [{ id: 0x000e | 0x2000, x: -5, y: 1, z: 7, params: 0x1006 }]],
            [0, [
                { id: 0x000e, x: 1, y: 2, z: 3, params: 0x0006 },
                { id: 0x000e, x: 1, y: 2, z: 3, params: 0x0003 },
                { id: 0x000f, x: 1, y: 2, z: 3, params: 0x0006 },
            ]],
        ]);
        expect(mmHeartPieces(actors)).toEqual([
            { id: 'hp_r0_1_3', label: 'Piece of Heart', world: [1, 2, 3], kind: 'poi' },
            { id: 'hp_r2_-5_7', label: 'Piece of Heart', world: [-5, 1, 7], kind: 'poi' },
        ]);
    });
});
