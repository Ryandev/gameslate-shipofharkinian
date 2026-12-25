import { cellViewFor, decodeHeights, isValidAssetOutput, type GameState, type SpoilerLevel } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { ROOMS_ENTERED_SET } from '../../live.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import type { Vec3 } from './collision.js';
import { verticesByPlace } from './floors.js';
import type { Triangle } from './floors.js';
import { floorEnds, heightAt } from './heights.js';
import { buildLocationMap } from './location.js';
import type { SceneData } from './scene-data.js';

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
/** A level square of floor, as two triangles. */
const square = (x0: number, x1: number, z0: number, z1: number, y = 0): Triangle[] => [
    [v(x0, y, z0), v(x1, y, z0), v(x1, y, z1)],
    [v(x0, y, z0), v(x1, y, z1), v(x0, y, z1)],
];
const drawnEnds = (floors: readonly Triangle[]) =>
    floorEnds(floors, 10)
        .map(([a, b]) => [`${a.x},${a.z}`, `${b.x},${b.z}`].sort().join(' '))
        .sort();

describe('heightAt', () => {
    const slope: Triangle = [v(0, 0, 0), v(100, 50, 0), v(0, 0, 100)];
    it.each([
        [0, 0, 0],
        [50, 0, 25],
        [20, 60, 10],
        [80, 80, undefined],
        [-1, 0, undefined],
    ])('at %i, %i is %s', (x, z, y) => expect(heightAt(slope, x, z)).toBe(y));
    it('is none on a triangle seen edge-on', () => {
        expect(heightAt([v(0, 0, 0), v(10, 0, 0), v(20, 9, 0)], 5, 0)).toBeUndefined();
    });
});

describe('floorEnds', () => {
    it('goes round a floor, not across it', () => {
        expect(drawnEnds(square(0, 100, 0, 100))).toEqual(['0,0 0,100', '0,0 100,0', '0,100 100,100', '100,0 100,100']);
    });

    it('leaves out only the stretch of a long side where the next floor goes on', () => {
        const ends = drawnEnds([...square(0, 100, 0, 100), ...square(100, 200, 40, 60)]);
        expect(ends).toContain('100,0 100,40');
        expect(ends).toContain('100,100 100,60');
        expect(ends).not.toContain('100,40 100,60');
    });

    it('ends at a drop, and not at a lip', () => {
        const nextAt = (y: number) => drawnEnds([...square(0, 100, 0, 100), ...square(100, 200, 0, 100, y)]);
        expect(nextAt(5)).not.toContain('100,0 100,100');
        /* both its edges: the top's and the foot's */
        expect(nextAt(60).filter(e => e === '100,0 100,100')).toHaveLength(2);
    });

    it('counts a floor listed twice once', () => {
        expect(drawnEnds([...square(0, 100, 0, 100), ...square(0, 100, 0, 100)].slice(0, 2))).toHaveLength(4);
        const [t] = square(0, 100, 0, 100);
        expect(t && floorEnds([t, t], 10)).toHaveLength(3);
    });
});

/* made up: room 0 is a hall, room 1 lies right over it, 700 higher, and reaches further east; room 2 is
 * beside the hall with a pool; not a dungeon of either game */
const ROOMS: Triangle[][] = [
    square(0, 1000, 0, 1000),
    square(200, 1400, 200, 800, 700),
    square(1000, 1300, 0, 150),
];
const POOL = square(1300, 1600, 0, 150, -200);

function scene(): SceneData {
    const floors = [...ROOMS.flat(), ...POOL];
    const drawn = [ROOMS[0] ?? [], ROOMS[1] ?? [], [...(ROOMS[2] ?? []), ...POOL]];
    const box = (ts: Triangle[]) => {
        const at = (pick: (p: Vec3) => number) => ts.flat().map(pick).sort((a, b) => a - b);
        const [xs, ys, zs] = [at(p => p.x), at(p => p.y), at(p => p.z)];
        const end = (n: number[], i: number) => n.at(i) ?? 0;
        return { min: v(end(xs, 0), end(ys, 0), end(zs, 0)), max: v(end(xs, -1), end(ys, -1), end(zs, -1)) };
    };
    return {
        collision: {
            vertices: floors.flat(),
            polys: floors.map((_, i) => ({ type: 0, vertices: [i * 3, i * 3 + 1, i * 3 + 2], normalY: 1 })),
            surfaces: [0],
            waterBoxes: [{ xMin: 1300, ySurface: 0, zMin: 0, xLength: 300, zLength: 150 }],
            cameras: [],
            cameraWords: [],
        },
        actors: new Map(drawn.map((_, r) => [r, []])),
        otherSetupActors: new Map(),
        starts: [],
        spawns: [],
        mapRooms: [],
        pictures: [],
        transitionActors: [],
        exits: [],
        roomBoxes: new Map(drawn.map((ts, r) => [r, box(ts)])),
        roomVertices: new Map(drawn.map((ts, r) => [r, verticesByPlace(ts.flat())])),
    };
}

const FIRE_TEMPLE = 4;
const entered = (rooms: number[]): GameState => {
    const bytes = new Array<number>(120 * 4).fill(0);
    bytes[FIRE_TEMPLE * 4] = rooms.reduce((sum, r) => sum | (1 << r), 0);
    return { phase: 'playing', flagSets: { [ROOMS_ENTERED_SET]: bytes, dungeonItems: new Array(19).fill(0) } } as unknown as GameState;
};

function layerOf(id: string) {
    const spec = OOT_SCENES.find(s => s.id === id);
    const [layer, ...others] = (spec && buildLocationMap('oot', spec, scene())?.layers) ?? [];
    if (!layer?.drawing.heights || others.length > 0) throw new Error(`no one shaded floor of ${id}`);
    return { ...layer, heights: decodeHeights(layer.drawing.heights.data) };
}

describe('OOT-35, MM-33: a map’s floors with their heights', () => {
    const fire = layerOf('fire_temple');

    /** The heights of the ground, and of the lines, that the app draws with these rooms entered. */
    function shown(rooms: number[], level: SpoilerLevel = 'found') {
        const view = cellViewFor(fire.layer, entered(rooms), level);
        const { cells, triangles, walls } = fire.heights;
        if (!cells) throw new Error('the heights name no cells');
        const drawn = (slot: number) => view(cells.names[slot - 1]) === 'shown';
        const ys = (slots: Uint16Array, from: Float32Array, row: number, y: number) =>
            [...new Set([...slots].flatMap((slot, i) => (drawn(slot) ? [from[i * row + y] ?? NaN] : [])))].sort((a, b) => a - b);
        return { ground: ys(cells.triangles, triangles, 9, 2), lines: ys(cells.walls, walls, 6, 4) };
    }

    it('shows nothing of a hidden room right over, or under, one entered', () => {
        expect(shown([])).toEqual({ ground: [], lines: [] });
        expect(shown([0])).toEqual({ ground: [0], lines: [0] });
        expect(shown([1])).toEqual({ ground: [700], lines: [700] });
        expect(shown([0, 1])).toEqual({ ground: [0, 700], lines: [0, 700] });
        /* at "What's left, not what it is" too, where the app's fog covers it */
        expect(shown([0], 'left')).toEqual({ ground: [0], lines: [0] });
    });

    it('names a room the drawing draws on every triangle and line', () => {
        const { cells } = fire.heights;
        expect(cells?.names).toEqual(['room-0', 'room-1', 'room-2']);
        expect([...(cells?.triangles ?? []), ...(cells?.walls ?? [])]).not.toContain(0);
        expect(Object.keys(fire.layer.exploredWhen ?? {})).toEqual(expect.arrayContaining(cells?.names ?? ['none']));
        /* the quiet outline under the ground names them as well, the pool's in its room */
        const edge = fire.drawing.layers.find(l => l.stroke === '#6e7586');
        expect(edge?.cells).toEqual(['room-0', 'room-1', 'room-2']);
        expect(edge?.ground).toBeUndefined();
    });

    it('is what the core takes, the rooms marked as the ground it draws itself', () => {
        expect(isValidAssetOutput({ kind: 'floorplan', id: 'a', drawing: fire.drawing })).toBe(true);
        expect(fire.drawing.layers.map(l => [l.fill ?? l.stroke, l.ground ?? false])).toEqual([
            ['#131c2e', false],
            ['#0a1424', false],
            ['#6e7586', false],
            ['#13263e', true],
            ['#38bdf8', true],
        ]);
    });

    it('keeps the pool out of the ground, so the water shows', () => {
        expect([...fire.heights.triangles].filter((_, i) => i % 3 === 2)).not.toContain(-200);
    });

    it('puts each corner where the drawing puts it, at its own height', () => {
        const { scale, tx, ty } = fire.affine;
        const first = Array.from(fire.heights.triangles.slice(0, 9));
        const want = [[0, 0], [1000, 0], [1000, 1000]].flatMap(([x = 0, z = 0]) => [x * scale + tx, z * scale + ty, 0]);
        first.forEach((n, i) => expect(n).toBeCloseTo(want[i] ?? NaN, 2));
    });

    it('names no room where the map hides none, and draws no line across a doorway', () => {
        const open = layerOf('gerudo_training_ground');
        expect(open.layer.exploredWhen).toBeUndefined();
        expect(open.heights.cells).toBeUndefined();
        /* rooms 0 and 2 meet along x 1000, z 0 to 150 */
        const across = ({ heights, affine }: typeof open) => {
            const u = 1000 * affine.scale + affine.tx;
            const v0 = 150 * affine.scale + affine.ty;
            const w = heights.walls;
            return Array.from({ length: w.length / 6 }, (_, i) => Array.from(w.slice(i * 6, i * 6 + 6))).filter(
                ([x1 = 0, y1 = 0, x2 = 0, y2 = 0, bottom]) =>
                    bottom === 0 && Math.abs(x1 - u) < 0.1 && Math.abs(x2 - u) < 0.1 && Math.max(y1, y2) <= v0 + 0.1,
            ).length;
        };
        expect(across(open)).toBe(0);
        expect(across(fire)).toBeGreaterThan(0);
    });
});
