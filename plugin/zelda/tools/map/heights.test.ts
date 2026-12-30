import {
    cellViewFor,
    decodeHeights,
    isValidAssetOutput,
    type GameState,
    type SpoilerLevel,
} from '@mabelguide/sdk';
import { unmarkedLines } from '../../../testing/plan-walls.js';
import { describe, expect, it } from 'vitest';
import { ROOMS_ENTERED_SET } from '../../live.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import type { Vec3 } from './collision.js';
import { verticesByPlace } from './floors.js';
import type { Triangle } from './floors.js';
import { CLIMB_MAX, FACE_MAX, feetOf, floorEnds, heightAt, heightsOf } from './heights.js';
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

/** Each line of a floor's heights file: its two ends in the plan, and the heights it spans. */
const wallsIn = ({ walls }: { walls: Float32Array }) =>
    Array.from({ length: walls.length / 6 }, (_, i) => Array.from(walls.slice(i * 6, i * 6 + 6)));

describe('OOT-47, MM-64: a line reaches down to the floor its face stands on', () => {
    const FLOOR = square(0, 400, 0, 400);
    /* a slab over x 100 to 200, z 100 to 200, turned over or not */
    const slab = (y: number, flip = false): Triangle[] =>
        square(100, 200, 100, 200, y).map(([a, b, c]): Triangle => (flip ? [a, c, b] : [a, b, c]));
    const feet = (top: readonly Triangle[], under: readonly Triangle[]) =>
        feetOf([...top, ...under], floorEnds(top, 200), 200);

    it.each([
        ['a kerb', 30, 0],
        ['a bed', FACE_MAX, 0],
        ['another storey', FACE_MAX + 1, FACE_MAX + 1],
    ])('%s %i up is lined from %i', (_, y, foot) => {
        for (const flip of [false, true]) expect(feet(slab(y, flip), FLOOR)).toEqual([foot, foot, foot, foot]);
    });
    it('is its own height with nothing under it, or only a lip', () => {
        expect(feet(slab(50), [])).toEqual([50, 50, 50, 50]);
        expect(feet(slab(50), square(0, 400, 0, 400, 41))).toEqual([50, 50, 50, 50]);
    });
    it('goes to the nearest floor under it, not the lowest', () => {
        expect(feet(slab(120), [...FLOOR, ...square(0, 400, 0, 400, 60)])).toEqual([60, 60, 60, 60]);
    });
    it('finds a floor beside only part of a side, whichever way it is wound', () => {
        /* beside the last of the side at x 200 */
        for (const flip of [false, true]) {
            const found = feet(slab(100, flip), square(201, 400, 160, 400));
            expect(found.sort((a, b) => a - b)).toEqual([0, 100, 100, 100]);
        }
    });
    it("gives a ramp's sides its foot, and nothing under the ground", () => {
        const ramp: Triangle[] = [
            [v(100, 0, 100), v(300, 200, 100), v(300, 200, 200)],
            [v(100, 0, 100), v(300, 200, 200), v(100, 0, 200)],
        ];
        expect(Math.min(...feet(ramp, FLOOR))).toBe(0);
    });
    it("looks only at a room's own floors: another's, 100 under, would tell of it", () => {
        const groups = [
            { cell: 'room-0', floors: FLOOR },
            { cell: 'room-1', floors: slab(100) },
        ];
        const { walls, cells } = decodeHeights(heightsOf({ scale: 1, tx: 0, ty: 0 }, groups, 200).data);
        const high = wallsIn({ walls }).filter((_, i) => cells?.names[(cells.walls[i] ?? 0) - 1] === 'room-1');
        expect(high.map(w => w[4])).toEqual([100, 100, 100, 100]);
    });
});

describe('OOT-123, MM-125: a sloping edge is drawn only where it is near Link', () => {
    /* a hillside climbing 200 over x 0 to 1000, level along z */
    const hill: Triangle[] = [
        [v(0, 0, 0), v(1000, 200, 0), v(1000, 200, 400)],
        [v(0, 0, 0), v(1000, 200, 400), v(0, 0, 400)],
    ];
    const lines = (floors: readonly Triangle[]) =>
        wallsIn(decodeHeights(heightsOf({ scale: 1, tx: 0, ty: 0 }, [{ floors }], 200).data));

    it('is lines one above the other, end to end, none climbing far', () => {
        const side = lines(hill)
            .filter(([, y0, , y1]) => y0 === 0 && y1 === 0)
            .map(([x0 = 0, , x1 = 0, , low = 0, high = 0]) => ({ from: Math.min(x0, x1), to: Math.max(x0, x1), low, high }))
            .sort((p, q) => p.from - q.from);
        expect(side.length).toBeGreaterThan(1);
        expect(side[0]).toMatchObject({ from: 0, low: 0 });
        expect(side.at(-1)).toMatchObject({ to: 1000, high: 200 });
        side.forEach((s, i) => {
            expect(s.high - s.low).toBeLessThanOrEqual(CLIMB_MAX);
            const next = side[i + 1];
            if (next) expect([next.from, next.low]).toEqual([s.to, s.high]);
        });
    });

    it('leaves a level edge, however long, one line', () => {
        const level = lines(square(0, 5000, 0, 150));
        expect(level.filter(([x0 = 0, , x1 = 0]) => Math.abs(x1 - x0) === 5000)).toHaveLength(2);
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
        /* an ordinary door between the hall and the room beside it */
        transitionActors: [{ front: 0, back: 2, id: 0x0009, x: 1000, y: 0, z: 75, rotY: 0, params: 0 }],
        exits: [],
        roomBoxes: new Map(drawn.map((ts, r) => [r, box(ts)])),
        roomVertices: new Map(drawn.map((ts, r) => [r, verticesByPlace(ts.flat())])),
    };
}

/* the water's own edge, drawn whatever Link's height */
const WATER_EDGE = '#1e3a5f';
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

describe('OOT-61, MM-72: a way through names the room it leaves', () => {
    const named = (id: string) => layerOf(id).nav.graph.links.map(l => [l.from, l.to, l.cell]);

    it('on a map that hides rooms, so a hidden one’s ways out stay hidden', () => {
        expect(named('fire_temple')).toEqual([[2, 0, 'room-2'], [0, 2, 'room-0']]);
        const { exploredWhen } = layerOf('fire_temple').layer;
        expect(Object.keys(exploredWhen ?? {})).toEqual(expect.arrayContaining(['room-0', 'room-2']));
    });
    it('and none on a map that hides nothing', () => {
        expect(named('gerudo_training_ground')).toEqual([[2, 0, undefined], [0, 2, undefined]]);
    });
});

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
        const [rim, ends] = fire.drawing.layers.filter(l => l.lineCap === 'round');
        expect([rim?.cells, ends?.cells]).toEqual([
            ['room-0', 'room-1', 'room-2'],
            ['room-0', 'room-1', 'room-2'],
        ]);
    });

    it('is what the core takes, the rooms marked as the ground it draws itself', () => {
        expect(isValidAssetOutput({ kind: 'floorplan', id: 'a', drawing: fire.drawing })).toBe(true);
        const role = (l: (typeof fire.drawing.layers)[number]) => (l.ground ? 'ground' : l.walls ? 'walls' : 'none');
        expect(fire.drawing.layers.map(l => [l.fill ?? l.stroke, role(l)])).toEqual([
            ['#131c2e', 'none'],
            ['#0a1424', 'none'],
            ['#13263e', 'none'],
            ['#6e7586', 'walls'],
            ['#13263e', 'ground'],
            ['#38bdf8', 'ground'],
        ]);
    });

    it('OOT-47, MM-64: marks every line of its floors as a wall, on a map that hides rooms or not', () => {
        for (const l of [fire, layerOf('gerudo_training_ground')]) expect(unmarkedLines(l.drawing, [WATER_EDGE])).toEqual([]);
    });

    it('holds a line for each it marks, the bed of the pool with them', () => {
        const marked = fire.drawing.layers.find(l => l.walls);
        const places = wallsIn(fire.heights);
        const held = (x: number, y: number) =>
            places.some(([x1 = 0, y1 = 0, x2 = 0, y2 = 0]) => {
                const long = Math.hypot(x2 - x1, y2 - y1);
                const along = ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / long;
                const off = Math.abs((x - x1) * (y2 - y1) - (y - y1) * (x2 - x1)) / long;
                return off < 0.2 && along > -0.2 && along < long + 0.2;
            });
        const lines = [...(marked?.paths.join('') ?? '').matchAll(/M([\d.-]+),([\d.-]+)L([\d.-]+),([\d.-]+)/g)].map(m =>
            m.slice(1).map(Number),
        );
        expect(lines.length).toBeGreaterThan(8);
        expect(lines.filter(([a = 0, b = 0, c = 0, d = 0]) => !held((a + c) / 2, (b + d) / 2))).toEqual([]);
        expect(places.map(w => w[5])).toContain(-200);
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
