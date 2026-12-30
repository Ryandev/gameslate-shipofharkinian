import type { GameState } from '@mabelguide/sdk';
import { cellViewFor, decodeHeights, FloorplanDrawingSchema, MapLayerSchema } from '@mabelguide/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { DUNGEON_ITEMS_SET, ROOMS_ENTERED_SET } from '../../live.js';
import { MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import { ARCHIVES, closeArchives, openArchive } from './archive-files.js';
import { foggedDrawing } from './floorplan.js';
import { sceneFloors } from './floors.js';
import type { Triangle } from './floors.js';
import { layerFog } from './fog.js';
import type { SceneGeom } from './geometry.js';
import { buildLocationMap } from './location.js';
import type { LocationMap } from './location.js';
import { cellLoops, trianglesToCells } from './raster.js';
import type { Cells } from './raster.js';
import { readSceneData } from './scene-data.js';

afterAll(closeArchives);

const GRID = 10;
/** a rectangle of floor */
function rect(x0: number, x1: number, z1 = 100): Triangle[] {
    const v = (x: number, z: number) => ({ x, y: 0, z });
    return [[v(x0, 0), v(x1, 0), v(x1, z1)], [v(x0, 0), v(x1, z1), v(x0, z1)]];
}
/** the grid squares of one */
const squares = (x0: number, x1: number, z1 = 100): Cells => trianglesToCells(rect(x0, x1, z1), GRID);
const NO_EXTENT = { xMin: 0, xMax: 0, zMin: 0, zMax: 0 };
const floor = (cells: Cells) => ({
    cells, loops: cellLoops(cells, GRID), medY: 0, ownMedY: 0, minY: 0, maxY: 0, cx: 0, cz: 0, extent: NO_EXTENT,
});
const pool = (cells: Cells) => ({ cells, loops: cellLoops(cells, GRID), extent: NO_EXTENT });
/* room 3 lies half over room 1, its floor ending within a square of the grid; room 4 is all water;
 * room 9 is on another floor */
const scene: Pick<SceneGeom, 'grid' | 'rooms' | 'roomWater' | 'floors'> = {
    grid: GRID,
    rooms: new Map([[1, floor(squares(0, 100))], [3, floor(squares(50, 117.5))], [9, floor(squares(0, 100))]]),
    roomWater: new Map([[1, pool(squares(100, 120))], [4, pool(squares(300, 400))]]),
    floors: { byRoom: new Map([[1, rect(0, 100)], [3, rect(50, 117.5)]]), submerged: new Map() },
};
const FIRE_TEMPLE = 4;
const SNOWHEAD = 0x21;
const STONE_TOWER = 0x16;
const STONE_TOWER_INVERTED = 0x18;

/** A state whose save holds these rooms of a scene entered, and this byte of a dungeon's items. */
function entered(scene_: number, rooms: number[], dungeon = 0, items = 0): GameState {
    const bytes = (n: number) => new Array<number>(n).fill(0);
    const seen = bytes(120 * 4);
    for (const r of rooms) seen[scene_ * 4 + (r >> 3)] = (seen[scene_ * 4 + (r >> 3)] ?? 0) | (1 << (r & 7));
    const held = bytes(19);
    held[dungeon] = items;
    return {
        phase: 'playing',
        flagSets: { [ROOMS_ENTERED_SET]: seen, [DUNGEON_ITEMS_SET]: held },
    } as unknown as GameState;
}

function views(sceneNum: number, state: GameState | null, game: 'oot' | 'mm' = 'oot') {
    const fog = layerFog({ game, sceneNum }, scene, [1, 3, 4]);
    if (!fog) throw new Error('no fog');
    const view = cellViewFor(fog, state, 'left');
    return Object.fromEntries(Object.keys(fog.exploredWhen).sort().map(c => [c, view(c)]));
}

describe('OOT-28, MM-30: a dungeon floor’s rooms hidden until they are entered', () => {
    it('hides each room not entered, and draws what two rooms share with either', () => {
        const none = { 'room-1': 'masked', 'room-1.3': 'masked', 'room-3': 'masked', 'room-4': 'masked' };
        expect(views(FIRE_TEMPLE, entered(FIRE_TEMPLE, []))).toEqual(none);
        expect(views(FIRE_TEMPLE, entered(FIRE_TEMPLE, [3]))).toEqual({
            ...none, 'room-1.3': 'shown', 'room-3': 'shown',
        });
        expect(views(FIRE_TEMPLE, entered(FIRE_TEMPLE, [1, 4]))).toEqual({
            ...none, 'room-1': 'shown', 'room-1.3': 'shown', 'room-4': 'shown',
        });
        /* another dungeon's rooms are another dungeon's */
        expect(views(FIRE_TEMPLE, entered(FIRE_TEMPLE + 1, [1, 3, 4]))).toEqual(none);
    });

    it('draws every room once that dungeon’s Map is held, as the game does', () => {
        const shown = (v: Record<string, string>) => Object.values(v).every(x => x === 'shown');
        expect(shown(views(FIRE_TEMPLE, entered(FIRE_TEMPLE, [], FIRE_TEMPLE, 0x04)))).toBe(true);
        /* its Boss Key and Compass don't, nor another dungeon's Map */
        expect(shown(views(FIRE_TEMPLE, entered(FIRE_TEMPLE, [], FIRE_TEMPLE, 0x03)))).toBe(false);
        expect(shown(views(FIRE_TEMPLE, entered(FIRE_TEMPLE, [], FIRE_TEMPLE + 1, 0x04)))).toBe(false);
        /* Majora's temples in the order the save keeps their items */
        expect(shown(views(SNOWHEAD, entered(SNOWHEAD, [], 1, 0x04), 'mm'))).toBe(true);
        expect(shown(views(SNOWHEAD, entered(SNOWHEAD, [], 0, 0x04), 'mm'))).toBe(false);
        expect(shown(views(STONE_TOWER_INVERTED, entered(0, [], 3, 0x04), 'mm'))).toBe(true);
    });

    it('draws a room it can’t read: a launch wrapper or a build that sends none', () => {
        const unread = { phase: 'playing', flagSets: { [DUNGEON_ITEMS_SET]: new Array(19).fill(0) } } as unknown as GameState;
        for (const state of [unread, null]) {
            expect(new Set(Object.values(views(FIRE_TEMPLE, state)))).toEqual(new Set(['shown']));
        }
    });

    it('MM-30: the inverted Stone Tower Temple shares the upright one’s rooms, as its save does', () => {
        expect(views(STONE_TOWER_INVERTED, entered(STONE_TOWER, [4]), 'mm')['room-4']).toBe('shown');
        expect(views(STONE_TOWER_INVERTED, entered(STONE_TOWER_INVERTED, [4]), 'mm')['room-4']).toBe('masked');
    });

    it.each([
        ['oot', 9, true, 'the Ice Cavern'],
        ['oot', 10, false, 'Ganon’s Tower'],
        ['oot', 0x51, false, 'Hyrule Field'],
        ['mm', 0x1b, true, 'Woodfall Temple'],
        ['mm', 0x1f, false, 'Odolwa’s Lair'],
        ['mm', 0x6f, false, 'South Clock Town'],
    ] as const)('%s scene %i keeps its rooms: %s (%s)', (game, sceneNum, kept, _place) => {
        expect(layerFog({ game, sceneNum }, scene, [1]) !== undefined).toBe(kept);
    });

    it('names a cell on every shape but the grid, each with its condition, water and floor alike', () => {
        const fog = layerFog({ game: 'oot', sceneNum: FIRE_TEMPLE }, scene, [4, 3, 1]);
        if (!fog) throw new Error('no fog');
        const drawing = foggedDrawing({ scale: 1, tx: 0, ty: 0 }, fog.shapes);
        expect(FloorplanDrawingSchema.parse(drawing)).toEqual(drawing);
        const [grid, ...rest] = drawing.layers;
        expect(grid?.cells).toBeUndefined();
        expect(new Set(rest.flatMap(l => l.cells ?? []))).toEqual(new Set(Object.keys(fog.exploredWhen)));
        /* the fixture's own rectangles, x from and to; every one is 100 deep. Room 1 is its floor (0 to
         * 100) and its pool (100 to 120), room 3 runs from 50 to 117.5, so to 120 in squares */
        const span = (n: number[]) => [Math.min(...n), Math.max(...n)];
        const extent = (path: string) => {
            const n = (path.match(/-?[\d.]+/g) ?? []).map(Number);
            return [span(n.filter((_, i) => i % 2 === 0)), span(n.filter((_, i) => i % 2 === 1))];
        };
        const shapes = rest.map(l => Object.fromEntries(l.paths.map((p, i) => [l.cells?.[i] ?? '', extent(p)])));
        const deep = [0, 100];
        expect(shapes).toEqual([
            /* the pool is seen with room 3 as far as its floor goes, not to the end of its last square */
            { 'room-1': [[117.5, 120], deep], 'room-1.3': [[100, 117.5], deep], 'room-4': [[300, 400], deep] },
            { 'room-1': [[0, 50], deep], 'room-1.3': [[50, 120], deep] },
            { 'room-1': [[0, 100], deep], 'room-3': [[50, 120], deep], 'room-4': [[300, 400], deep] },
        ]);
        expect(rest.map(l => l.fill)).toEqual(['#0a1424', '#13263e', undefined]);
    });
});

/** Whether an outline path (`M x y L … Z`, even-odd) holds a point. */
function holds(path: string, [x, y]: readonly [number, number]): boolean {
    let inside = false;
    for (const loop of path.split('Z')) {
        const n = (loop.match(/-?[\d.]+/g) ?? []).map(Number);
        const points = Array.from({ length: n.length / 2 }, (_, i) => [n[2 * i] ?? 0, n[2 * i + 1] ?? 0] as const);
        points.forEach(([x1, y1], i) => {
            const [x2, y2] = points[(i + 1) % points.length] ?? [x1, y1];
            if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside;
        });
    }
    return inside;
}

/* the rooms and which of them fog are ids; the shapes stay on the PC */
describe.each(['oot', 'mm'] as const)('%s dungeon maps from the archive', game => {
    const file = ARCHIVES[game];
    const fogged = (): string[] => {
        if (!file) throw new Error('no archive');
        const base = openArchive(file);
        const problems: string[] = [];
        const places = (game === 'oot' ? OOT_SCENES : MM_SCENES).flatMap(spec => {
            const data = readSceneData(base, game, spec.scene);
            const map: LocationMap | undefined = data && buildLocationMap(game, spec, data);
            const layers = map?.layers.filter(l => l.layer.exploredWhen) ?? [];
            for (const { layer, drawing } of layers) {
                MapLayerSchema.parse(layer);
                const named = new Set(drawing.layers.slice(1).flatMap(l => l.cells ?? ['a shape with no cell']));
                for (const cell of named) if (!layer.exploredWhen?.[cell]) problems.push(`${layer.id} ${cell}`);
            }
            return layers.length > 0 ? [spec.id] : [];
        });
        expect(problems).toEqual([]);
        return places;
    };
    it.skipIf(!file)('fogs its dungeons’ floors and nowhere else, every shape naming a room', () => {
        expect(fogged()).toEqual(
            game === 'oot'
                ? [
                      'deku_tree', 'dodongos_cavern', 'jabu_jabu', 'forest_temple', 'fire_temple',
                      'water_temple', 'spirit_temple', 'shadow_temple', 'bottom_of_the_well', 'ice_cavern',
                  ]
                : [
                      'woodfall_temple', 'snowhead_temple', 'great_bay_temple', 'stone_tower_temple',
                      'stone_tower_temple_inverted',
                  ],
        );
    }, 120_000);

    it.skipIf(!file)('OOT-35, MM-33: shades every dungeon, each triangle and line of it naming its own room', () => {
        if (!file) throw new Error('no archive');
        const base = openArchive(file);
        let hiding = 0;
        for (const spec of game === 'oot' ? OOT_SCENES : MM_SCENES) {
            const data = readSceneData(base, game, spec.scene);
            const map = data && buildLocationMap(game, spec, data);
            if (!data || !map?.layers.some(l => l.layer.exploredWhen)) continue;
            const { byRoom, submerged } = sceneFloors(data.collision, { boxes: data.roomBoxes, vertices: data.roomVertices });
            for (const { layer, drawing, affine } of map.layers) {
                hiding++;
                const heights = drawing.heights && decodeHeights(drawing.heights.data);
                if (!heights?.cells) throw new Error(`${layer.id} has no heights naming cells`);
                const { cells, triangles, walls } = heights;
                const drawn = new Set(drawing.layers.flatMap(l => l.cells ?? []));
                expect(cells.names.filter(n => !drawn.has(n) || !layer.exploredWhen?.[n]), layer.id).toEqual([]);
                expect([...cells.triangles, ...cells.walls].filter(slot => slot === 0), layer.id).toEqual([]);
                /* each room's triangles are its own floors, all of them, at their heights */
                const at = (from: ArrayLike<number>, i: number) => Math.round((from[i] ?? NaN) * 10);
                const own = (room: number) =>
                    (byRoom.get(room) ?? []).map(t =>
                        t.flatMap(p => [p.x * affine.scale + affine.tx, p.z * affine.scale + affine.ty, p.y])
                            .map(n => at(new Float32Array([n]), 0)).join());
                const got = new Map<string, string[]>();
                const spans = new Map<string, number[]>();
                cells.triangles.forEach((slot, t) => {
                    const cell = cells.names[slot - 1] ?? '';
                    const nine = Array.from({ length: 9 }, (_, i) => at(triangles, t * 9 + i));
                    got.set(cell, [...(got.get(cell) ?? []), nine.join()]);
                    spans.set(cell, [...(spans.get(cell) ?? []), ...nine.filter((_, i) => i % 3 === 2)]);
                });
                for (const room of layer.rooms ?? []) {
                    expect(got.get(`room-${room}`) ?? [], `${layer.id} room ${room}`).toEqual(own(room));
                }
                /* a line stands on its own room's floor, or on the bed of its own water, which is lined but
                 * not shaded (OOT-47, MM-64) */
                for (const room of layer.rooms ?? []) {
                    const beds = (submerged.get(room) ?? []).flat().map(p => at([p.y], 0));
                    spans.set(`room-${room}`, [...(spans.get(`room-${room}`) ?? []), ...beds]);
                }
                cells.walls.forEach((slot, w) => {
                    const ys = spans.get(cells.names[slot - 1] ?? '') ?? [];
                    expect(at(walls, w * 6 + 4), layer.id).toBeGreaterThanOrEqual(Math.min(...ys));
                    expect(at(walls, w * 6 + 5), layer.id).toBeLessThanOrEqual(Math.max(...ys));
                });
            }
        }
        expect(hiding).toBeGreaterThan(0);
    }, 120_000);

    it.skipIf(!file)('OOT-28, MM-30: lays no hidden room’s water, or its fog, over the floor of a room entered', () => {
        if (!file) throw new Error('no archive');
        const base = openArchive(file);
        let over = 0;
        const fogged: string[] = [];
        for (const spec of game === 'oot' ? OOT_SCENES : MM_SCENES) {
            const data = readSceneData(base, game, spec.scene);
            const map = data && buildLocationMap(game, spec, data);
            if (!data || !map?.layers.some(l => l.layer.exploredWhen)) continue;
            const { byRoom } = sceneFloors(data.collision, { boxes: data.roomBoxes, vertices: data.roomVertices });
            for (const { layer, drawing, affine } of map.layers) {
                const water = drawing.layers.find(l => l.fill === '#0a1424');
                const middles = (room: number) => (byRoom.get(room) ?? []).map(t => [
                    ((t[0].x + t[1].x + t[2].x) / 3) * affine.scale + affine.tx,
                    ((t[0].z + t[1].z + t[2].z) / 3) * affine.scale + affine.ty,
                ] as const);
                water?.paths.forEach((path, i) => {
                    const cell = water.cells?.[i] ?? '';
                    const seenWith = cell.replace('room-', '').split('.').map(Number);
                    for (const room of layer.rooms ?? []) {
                        const under = middles(room).filter(p => holds(path, p)).length;
                        over += under;
                        if (under > 0 && !seenWith.includes(room)) fogged.push(`${layer.id} ${cell} over ${room}: ${under}`);
                    }
                });
            }
        }
        expect(over).toBeGreaterThan(0);
        expect(fogged).toEqual([]);
    }, 120_000);

    it.skipIf(!file)('OOT-28, MM-30: uncovers the floor under a room’s own actors with that room', () => {
        if (!file) throw new Error('no archive');
        const base = openArchive(file);
        const stood = { own: 0, other: 0, nowhere: 0 };
        for (const spec of game === 'oot' ? OOT_SCENES : MM_SCENES) {
            const data = readSceneData(base, game, spec.scene);
            const map = data && buildLocationMap(game, spec, data);
            for (const { layer, drawing, affine } of map?.layers ?? []) {
                if (!layer.exploredWhen) continue;
                const filled = drawing.layers.slice(1).filter(l => l.fill !== undefined && l.fill !== 'none');
                const shapes = filled.flatMap(l => l.paths.map((path, i) => ({ path, cell: l.cells?.[i] ?? '' })));
                for (const room of layer.rooms ?? []) {
                    for (const a of data?.actors.get(room) ?? []) {
                        const at = [a.x * affine.scale + affine.tx, a.z * affine.scale + affine.ty] as const;
                        const under = shapes.filter(s => holds(s.path, at)).map(s => s.cell);
                        const own = under.some(c => c.replace('room-', '').split('.').includes(String(room)));
                        stood[under.length === 0 ? 'nowhere' : own ? 'own' : 'other']++;
                    }
                }
            }
        }
        /* on a wall, or over a drop */
        expect(stood.nowhere / (stood.own + stood.other + stood.nowhere)).toBeLessThan(0.1);
        /* a few stand on a ledge of the next room; filed by the rooms' extents it was up to one in seven */
        expect(stood.other / (stood.own + stood.other)).toBeLessThan(0.05);
    }, 120_000);
});
