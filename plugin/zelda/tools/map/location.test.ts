import type { InputFile } from '@gameslate/sdk';
import { LocationMetaSchema, NavGraphSchema } from '@gameslate/sdk';
import { mmSwitchSetBy } from '../../live.js';
import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { MM_SCENES } from '../data/mm-scenes.js';
import { O2rArchive } from '../o2r.js';
import { rooftopScene } from './fixture-scene.js';
import { buildLocationMap, layerForPin } from './location.js';
import type { BuiltLayer } from './location.js';
import { readSceneData } from './scene-data.js';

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
    });

    it('is a valid location entry named from our own tables', () => {
        expect(LocationMetaSchema.parse(map.location)).toEqual(map.location);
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
