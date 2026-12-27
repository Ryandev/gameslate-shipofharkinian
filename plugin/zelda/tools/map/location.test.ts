import type { InputFile } from '@gameslate/sdk';
import { LocationMetaSchema, NavGraphSchema } from '@gameslate/sdk';
import { asSdkKeeps } from '../../../testing/as-sdk-keeps.js';
import { mmSwitchSetBy } from '../../live.js';
import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import { O2rArchive } from '../o2r.js';
import type { Vec3 } from './collision.js';
import { rooftopScene } from './fixture-scene.js';
import { boxOf, verticesByPlace } from './floors.js';
import { buildLocationMap, layerForPin } from './location.js';
import type { BuiltLayer } from './location.js';
import { readSceneData } from './scene-data.js';
import type { SceneData } from './scene-data.js';

const archive = (files: Record<string, Uint8Array>): O2rArchive => {
    const bytes = zipSync(files);
    const file: InputFile = {
        name: 'mm.o2r',
        size: bytes.length,
        read: (o, n) => bytes.slice(o, o + n),
    };
    return O2rArchive.open(file);
};

const spec = MM_SCENES.find(s => s.id === 'clock_tower_rooftop');
/* zeldaret/mm scene_table.h */
const SCENE_OKUJOU = 0x19;

describe('a location map from a scene', () => {
    if (!spec) throw new Error('no clock_tower_rooftop location');
    const data = readSceneData(archive(rooftopScene()), 'mm', spec.scene);
    if (!data) throw new Error('the fixture has the scene');
    const map = buildLocationMap('mm', spec, data);
    if (!map) throw new Error('the fixture has floors');
    const layer = map.location.map?.layers[0];

    it("reads the scene's rooms, actors, exits and the rooms' drawn extents", () => {
        expect([...data.actors].map(([r, a]) => [r, a.length])).toEqual([
            [0, 2],
            [1, 1],
        ]);
        expect(data.exits).toEqual([0x6c << 9]);
        expect(data.roomBoxes.get(1)).toEqual({
            min: { x: 1200, y: -300, z: 0 },
            max: { x: 2000, y: 200, z: 800 },
        });
        for (const [room, box] of data.roomBoxes) {
            expect(boxOf(data.roomVertices.get(room)?.values() ?? [])).toEqual(box);
        }
    });

    it('is a valid location entry named from our own tables', () => {
        const kept = asSdkKeeps(map.location);
        expect(kept).not.toEqual(map.location);
        expect(LocationMetaSchema.parse(map.location)).toEqual(kept);
        expect([map.location.name, map.location.act]).toEqual([spec.name, spec.act]);
        expect(map.location.map?.layers.map(l => [l.id, l.svg, l.rooms])).toEqual([
            ['clock_tower_rooftop-main', 'maps/clock_tower_rooftop-main.svg', [0, 1]],
        ]);
    });

    it('frames the floors, and draws the pond bed as water, not room', () => {
        expect(layer?.affine).toEqual([0.42, 0, 80, 0, 0.42, 285]);
        const [built] = map.layers;
        const rooms = built?.drawing.layers.find(l => l.fill === '#13263e');
        const water = built?.drawing.layers.find(l => l.fill === '#0a1424');
        expect(water?.paths).toHaveLength(1);
        expect(rooms?.paths).toHaveLength(2);
    });

    it('pins the actors, the exit and the Piece of Heart, with three calibration points', () => {
        expect(layer?.landmarks.map(l => [l.id, l.label, l.kind])).toEqual([
            /* two room centres are too few, so floor corners: the x extremes and the corner
             * making the largest triangle with them */
            ['ref_0', 'Sector R0', 'calibration'],
            ['ref_1', 'Sector R1', 'calibration'],
            ['ref_2', 'Sector R0', 'calibration'],
            ['act_r0_0', 'Owl Statue', 'entry'],
            ['fairy_s0', 'Stray Fairy', 'poi'],
            ['ex_1', 'Exit to South Clock Town', 'exit'],
            ['heart_c5', 'Piece of Heart', 'poi'],
        ]);
        /* by its flag in the rooftop's own scene, 0x19 */
        expect(layer?.landmarks.find(l => l.id === 'heart_c5')?.collectedBy).toEqual({
            bit: { set: 'collect', index: 0x19 * 4, mask: 0x20 },
        });
    });

    it("pins a chest from a room's other setups", () => {
        /* an En_Box (MM id 6) holding a Red Rupee (GI 0x04), chest flag 3, in room 0's other setup */
        const chest = { id: 0x0006, x: 500, y: 0, z: 500, rotX: 0, rotZ: 0, params: (0x04 << 5) | 3 };
        const withSetup = buildLocationMap('mm', spec, {
            ...data,
            otherSetupActors: new Map([[0, [chest]]]),
        });
        const pins = withSetup?.location.map?.layers[0]?.landmarks ?? [];
        expect(pins.find(p => p.id === 'chest_3')).toMatchObject({ label: 'Red Rupee Chest (20)' });
    });

    it("OOT-26, OOT-27: pins Ocarina's exits, and the Pieces of Heart of either age", () => {
        const colossus = OOT_SCENES.find(s => s.id === 'desert_colossus');
        if (!colossus) throw new Error('no desert_colossus location');
        const heart = (flag: number) => ({ id: 0x0015, x: 500, y: 0, z: 500, rotX: 0, rotZ: 0, params: (flag << 8) | 6 });
        const oot = buildLocationMap('oot', colossus, {
            ...data,
            exits: [0x130],
            transitionActors: [],
            actors: new Map([[0, [heart(1)]], [1, []]]),
            otherSetupActors: new Map([[0, [heart(2)]]]),
        });
        const pins = oot?.location.map?.layers[0]?.landmarks.filter(l => l.kind !== 'calibration');
        const SCENE_DESERT_COLOSSUS = 0x5c;
        const taken = (mask: number) => ({ bit: { set: 'collect', index: SCENE_DESERT_COLOSSUS * 4, mask } });
        expect(pins?.map(p => [p.id, p.label, p.collectedBy])).toEqual([
            ['ex_1', 'Exit to Haunted Wasteland', undefined],
            ['heart_c1', 'Piece of Heart', taken(2)],
            ['heart_c2', 'Piece of Heart', taken(4)],
        ]);
    });

    it("MM-28: gives a grotto its own water and its own room's pins", () => {
        const grottos = MM_SCENES.find(s => s.id === 'grottos');
        if (!grottos) throw new Error('no grottos location');
        const heart = (x: number, flag: number) => ({ id: 0x000e, x, y: 0, z: 400, rotX: 0, rotZ: 0, params: (flag << 8) | 6 });
        /* room 1 moved up against room 0, so each room's frame shows the other's near edge */
        const nearer = (x: number) => (x >= 1200 ? x - 150 : x);
        const moved = (v: Vec3): Vec3 => ({ ...v, x: nearer(v.x) });
        const { collision } = data;
        const built = buildLocationMap('mm', grottos, {
            ...data,
            collision: {
                ...collision,
                vertices: collision.vertices.map(moved),
                waterBoxes: collision.waterBoxes.map(w => ({ ...w, xMin: nearer(w.xMin) })),
            },
            roomBoxes: new Map([...data.roomBoxes].map(([r, b]) => [r, { min: moved(b.min), max: moved(b.max) }])),
            roomVertices: new Map(),
            transitionActors: [],
            actors: new Map([[0, [heart(600, 1), heart(1060, 2)]], [1, []]]),
        });
        /* the fixture's pond is in one room of the two */
        const wet = built?.layers.map(l => l.drawing.layers.filter(d => d.fill === '#0a1424' && d.paths.length > 0).length);
        expect([...(wet ?? [])].sort()).toEqual([0, 1]);
        const hearts = built?.layers.map(l => l.layer.landmarks.map(p => p.id).filter(id => id.startsWith('heart_')));
        expect(hearts).toEqual([['heart_c1'], ['heart_c2']]);
    });

    it("carries the location's objectives when it has some", () => {
        expect(map.location.objectives).toEqual(spec.objectives);
        expect(spec.objectives?.length).toBeGreaterThan(0);
        const none = buildLocationMap('mm', { ...spec, objectives: [] }, data);
        expect(none?.location).not.toHaveProperty('objectives');
    });

    it('walks room to room: an area per room at its floor, and the locked door both ways', () => {
        const nav = map.layers[0]?.nav;
        expect(NavGraphSchema.parse(nav?.graph)).toEqual(nav?.graph);
        expect(nav?.rooms).toEqual([0, 1]);
        expect(nav?.graph.areas.map(a => a.floor)).toEqual([0, 0]);
        const key = {
            any: [mmSwitchSetBy(SCENE_OKUJOU, 0x3d), { counter: 'smallKeys', gte: 1 }],
        };
        /* the door faces +x, so its opening runs along z, 20 either side; the door out of the
         * scene has no link */
        expect(nav?.graph.links).toEqual([
            { from: 0, to: 1, a: [1100, 420], b: [1100, 380], kind: 'door', requires: key, requiresLabel: 'a small key' },
            { from: 1, to: 0, a: [1100, 420], b: [1100, 380], kind: 'door', requires: key, requiresLabel: 'a small key' },
        ]);
    });

    it('is undefined for a scene the archive lacks', () => {
        expect(readSceneData(archive(rooftopScene()), 'mm', 'Z2_SEA')).toBeUndefined();
    });
});

describe('layerForPin', () => {
    const layer = (id: string, yRange: [number, number], tx = 0): BuiltLayer => ({
        plan: { id, name: id, rooms: [], yRange },
        affine: { scale: 1, tx, ty: 0 },
        layer: {
            id,
            name: id,
            priority: 1,
            rooms: [],
            svg: '',
            affine: [1, 0, tx, 0, 1, 0],
            headingOffsetDeg: 180,
            headingSign: -1,
            landmarks: [],
        },
        fog: undefined,
        drawing: { width: 1, height: 1, background: '#000000', layers: [] },
        nav: { graph: { schemaVersion: 1, areas: [], links: [] }, rooms: [] },
    });
    const top = layer('top', [500, 900]);
    const low = layer('low', [-100, 600]);
    const far = layer('far', [-100, 900], -2000);

    it('is the first layer showing the pin whose height band holds it', () => {
        expect(layerForPin([top, low], [100, 550, 100])?.plan.id).toBe('top');
        expect(layerForPin([top, low], [100, 0, 100])?.plan.id).toBe('low');
        expect(layerForPin([top, low], [100, -500, 100])?.plan.id).toBe('top');
    });

    it('skips layers whose frame does not show it, and is none when no frame does', () => {
        expect(layerForPin([far, low], [100, 0, 100])?.plan.id).toBe('low');
        expect(layerForPin([far, low], [5000, 0, 100])).toBeUndefined();
    });
});

describe('OOT-28, MM-30: a dungeon map from a scene', () => {
    const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
    /* eight rooms in a row, four low and four high, each a triangle of its own; the extent of room 2,
     * the smaller, holds room 1's floor, as neighbouring rooms' do in the games */
    const floors = Array.from({ length: 8 }, (_, r): [Vec3, Vec3, Vec3] => {
        const [x, y] = [r * 500, r < 4 ? 0 : 1000];
        return [v(x, y, 0), v(x + 400, y, 0), v(x, y, 400)];
    });
    const boxes = new Map(floors.map(([a, b, c], r) => [r, { min: a, max: v(b.x, a.y, c.z) }]));
    boxes.set(1, { min: v(400, -500, -500), max: v(1000, 500, 1000) });
    boxes.set(2, { min: v(500, 0, 0), max: v(1400, 0, 400) });
    const data: SceneData = {
        collision: {
            vertices: floors.flat(),
            polys: floors.map((_, r) => ({ type: 0, vertices: [r * 3, r * 3 + 1, r * 3 + 2], normalY: 1 })),
            surfaces: [0],
            waterBoxes: [],
            cameras: [],
            cameraWords: [],
        },
        actors: new Map(floors.map((_, r) => [r, []])),
        otherSetupActors: new Map(),
        starts: [],
        spawns: [],
        mapRooms: floors.map(([a]) => ({ y: a.y, extraFloors: 0 })),
        pictures: [],
        transitionActors: [],
        exits: [],
        roomBoxes: boxes,
        roomVertices: new Map(floors.map((t, r) => [r, verticesByPlace(t)])),
    };
    const build = (game: 'oot' | 'mm', id: string, scene: SceneData = data) => {
        const place = (game === 'oot' ? OOT_SCENES : MM_SCENES).find(s => s.id === id);
        const map = place && buildLocationMap(game, place, scene);
        if (!map) throw new Error(`no map of ${id}`);
        return map.layers;
    };
    const cellsOf = (game: 'oot' | 'mm', id: string) =>
        build(game, id).map(({ layer, drawing }) => ({
            fog: layer.exploredWhen && Object.keys(layer.exploredWhen).sort(),
            floors: drawing.layers.find(l => l.fill === '#13263e')?.cells,
        }));

    it.each([
        ['oot', 'fire_temple'],
        ['mm', 'woodfall_temple'],
    ] as const)('%s %s: each floor fogs its own rooms, each room the floor it draws', (game, id) => {
        const high = ['room-4', 'room-5', 'room-6', 'room-7'];
        const low = ['room-0', 'room-1', 'room-2', 'room-3'];
        expect(cellsOf(game, id)).toEqual([
            { fog: high, floors: high },
            { fog: low, floors: low },
        ]);
    });

    it('OOT-42: puts a Piece of Heart on the floor that draws its room, not the one its height falls in', () => {
        /* in the low room 1, as high as the high rooms' floors */
        const heart = { id: 0x15, x: 600, y: 1000, z: 50, rotX: 0, rotZ: 0, params: 0x0106 };
        const scene: SceneData = { ...data, actors: new Map([...data.actors, [1, [heart]]]) };
        const at = (id: string) =>
            build('oot', id, scene).map(l => l.layer.landmarks.some(p => p.id === 'heart_c1'));
        expect(at('fire_temple')).toEqual([false, true]);
        /* and where the map hides no rooms */
        expect(at('gerudo_training_ground')).toEqual([false, true]);
    });

    it.each([
        ['a small key', 'key_c1', { id: 0x15, params: 0x0111 }],
        ['a hanging target', 'woods_target', { id: 0x1a3, params: 0 }],
    ])('OOT-80, OOT-85: puts %s on the floor that draws its room, in an open place too', (_, pin, actor) => {
        const high = { ...actor, x: 600, y: 1000, z: 50, rotX: 0, rotZ: 0 };
        const scene: SceneData = { ...data, actors: new Map([...data.actors, [1, [high]]]) };
        for (const id of ['fire_temple', 'gerudo_training_ground'])
            expect(build('oot', id, scene).map(l => l.layer.landmarks.some(p => p.id === pin))).toEqual([false, true]);
    });

    it.each([
        ['oot', 'fire_temple', 'gerudo_training_ground'],
        ['mm', 'woodfall_temple', 'pirates_fortress_interior'],
    ] as const)('OOT-42, MM-39: %s puts a way out on the floor that draws its room, not its height’s', (game, dungeon, open) => {
        /* a wall from a corner of the low room 1's floor, its middle as high as the high rooms' floors */
        const { collision } = data;
        const at = collision.vertices.length;
        const scene: SceneData = {
            ...data,
            exits: [0],
            collision: {
                ...collision,
                vertices: [...collision.vertices, v(500, 0, 0), v(500, 1500, 0), v(520, 1500, 0)],
                polys: [...collision.polys, { type: 1, vertices: [at, at + 1, at + 2], normalY: 0 }],
                surfaces: [0, 1 << 8],
            },
        };
        const has = (id: string) => build(game, id, scene).map(l => l.layer.landmarks.some(p => p.id === 'ex_1'));
        expect(has(dungeon)).toEqual([false, true]);
        expect(has(open)).toEqual([false, true]);
    });

    it('MM-122: a room that only stands in for the temple the other way up is on no floor, nor what it lists', () => {
        const chest = { id: 0x6, x: 650, y: 0, z: 50, rotX: 0, rotZ: 0, params: 0x8a };
        const listed = (r: number): SceneData => ({ ...data, actors: new Map([...data.actors, [r, [chest]]]) });
        const chests = (r: number) =>
            build('mm', 'stone_tower_temple', listed(r)).flatMap(l => l.layer.landmarks.filter(p => p.id === 'chest_10'));
        expect(build('mm', 'stone_tower_temple').map(l => l.plan.rooms)).toEqual([[4, 7], [0, 1, 2, 3]]);
        expect(build('mm', 'woodfall_temple').map(l => l.plan.rooms)).toEqual([[4, 5, 6, 7], [0, 1, 2, 3]]);
        expect(chests(1)).toHaveLength(1);
        expect(chests(5)).toEqual([]);
    });

    it('has no fog in a place whose rooms the game keeps no record of', () => {
        const none = { fog: undefined, floors: undefined };
        expect(cellsOf('oot', 'gerudo_training_ground')).toEqual([none, none]);
        expect(cellsOf('mm', 'pirates_fortress_interior')).toEqual([none, none]);
    });

    it('puts a walkway that also draws the hall below on the floor of its own', () => {
        /* room 8 draws the four low rooms' floors, and room 7's second, high one is its alone */
        const high: [Vec3, Vec3, Vec3] = [v(4000, 1000, 0), v(4400, 1000, 0), v(4000, 1000, 400)];
        const { collision } = data;
        const at = collision.vertices.length;
        const walkway: SceneData = {
            ...data,
            collision: {
                ...collision,
                vertices: [...collision.vertices, ...high],
                polys: [...collision.polys, { type: 0, vertices: [at, at + 1, at + 2], normalY: 1 }],
            },
            actors: new Map([...data.actors, [8, []]]),
            /* by extent, room 7 takes its floor */
            roomBoxes: new Map([...boxes, [7, { min: v(3500, 1000, 0), max: v(4400, 1000, 400) }], [8, { min: v(-9000, -9000, -9000), max: v(9000, 9000, 9000) }]]),
            roomVertices: new Map([...data.roomVertices, [8, verticesByPlace([...floors.slice(0, 4).flat(), ...high])]]),
        };
        expect(build('oot', 'fire_temple', walkway).map(l => l.layer.rooms)).toEqual([[4, 5, 6, 7, 8], [0, 1, 2, 3]]);
    });
});
