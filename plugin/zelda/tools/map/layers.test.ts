import { describe, expect, it } from 'vitest';
import { computeAffine } from './affine.js';
import type { RoomGeom, SceneGeom } from './geometry.js';
import { planLayers } from './layers.js';

const room = (medY: number, x = 0): RoomGeom => ({
    cells: new Set(),
    loops: [],
    medY,
    ownMedY: medY,
    minY: medY - 10,
    maxY: medY + 10,
    cx: x,
    cz: 0,
    extent: { xMin: x, xMax: x + 400, zMin: 0, zMax: 300 },
});
const scene = (heights: number[], allRooms = heights.map((_, i) => i)): SceneGeom => ({
    grid: 10,
    bounds: { xMin: 0, xMax: 1000, zMin: 0, zMax: 1000 },
    allRooms,
    rooms: new Map(heights.map((y, i) => [i, room(y, i * 1000)])),
    waterLoops: [],
    roomWater: new Map(),
    floors: { byRoom: new Map(), submerged: new Map() },
});

describe('planLayers', () => {
    it('keeps a flat scene, or one of few rooms, on one floor with every room', () => {
        const flat = planLayers('town', scene([0, 100, 200, 250, 0, 0], [0, 1, 2, 3, 4, 5, 6]));
        expect(flat).toEqual([
            {
                id: 'town-main',
                name: 'Main Floor',
                rooms: [0, 1, 2, 3, 4, 5, 6],
                yRange: [-500, 750],
            },
        ]);
        expect(planLayers('hut', scene([0, 1000, 2000, 3000, 4000]))).toHaveLength(1);
    });

    it('OOT-01: splits at the biggest height jumps, top floor first, with unlisted rooms on it', () => {
        const layers = planLayers('temple', scene([0, 10, 20, 500, 510, 520, 1500, 1510, 1520], [...Array(10).keys()]));
        expect(layers.map(l => [l.id, l.name, l.rooms])).toEqual([
            ['temple-l3', '3F+', [6, 7, 8, 9]],
            ['temple-l2', '2F', [3, 4, 5]],
            ['temple-l1', 'B1/1F', [0, 1, 2]],
        ]);
        expect(layers[2]?.yRange).toEqual([-130, 150]);
    });

    it('halves the rooms when no jump is big enough', () => {
        const layers = planLayers('tower', scene([0, 100, 200, 300, 400, 500]));
        expect(layers.map(l => [l.name, l.rooms])).toEqual([
            ['2F+', [3, 4, 5]],
            ['B1/1F', [0, 1, 2]],
        ]);
    });

    it('OOT-28: puts a room outside the split on the floor nearest its height, one with none on the top', () => {
        const split = scene([0, 0, 0, 1000, 1000, 1000], [0, 1, 2, 3, 4, 5, 6, 7, 8]);
        const heights = new Map([[6, 100], [7, 900]]);
        expect(planLayers('dungeon', split, r => heights.get(r)).map(l => [l.id, l.rooms])).toEqual([
            ['dungeon-l2', [3, 4, 5, 7, 8]],
            ['dungeon-l1', [0, 1, 2, 6]],
        ]);
    });

    it('gives each grotto a layer framed on its own floor', () => {
        const layers = planLayers('grottos', scene([0, 0], [0, 1, 2]));
        expect(layers.map(l => [l.id, l.name, l.rooms])).toEqual([
            ['grottos-r0', 'Grotto 1', [0, 2]],
            ['grottos-r1', 'Grotto 2', [1]],
        ]);
        expect(layers[1]?.ownAffine).toEqual({ scale: 2.1, tx: -2020, ty: 180 });
        expect(layers[0]?.yRange).toEqual([-310, 310]);
    });

    it("MM-28: frames a grotto with its own water, not another's", () => {
        const flooded = { cells: new Set<number>(), loops: [], extent: { xMin: 100, xMax: 500, zMin: -700, zMax: 200 } };
        const layers = planLayers('grottos', { ...scene([0, 0]), roomWater: new Map([[0, flooded]]) });
        expect(layers[0]?.ownAffine).toEqual(computeAffine({ xMin: 0, xMax: 500, zMin: -700, zMax: 300 }));
        expect(layers[1]?.ownAffine).toEqual(computeAffine({ xMin: 1000, xMax: 1400, zMin: 0, zMax: 300 }));
    });

    it('frames floors of more rooms than the sandbox call-argument limit (65535)', () => {
        const heights = Array.from({ length: 300_000 }, (_, i) => (i < 150_000 ? 0 : 1000));
        const layers = planLayers('huge', scene(heights));
        expect(layers.map(l => [l.id, l.rooms.length, l.yRange])).toEqual([
            ['huge-l2', 150_000, [870, 1130]],
            ['huge-l1', 150_000, [-130, 130]],
        ]);
    });
});
