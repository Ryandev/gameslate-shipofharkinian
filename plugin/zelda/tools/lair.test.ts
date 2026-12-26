import { afterAll, describe, expect, it } from 'vitest';
import { drawnBatches, layerTask, locationMap } from './assets.js';
import { MM_SCENES } from './data/mm-scenes.js';
import { OOT_SCENES } from './data/oot-scenes.js';
import { drawnResources, level } from './fixture-drawn.js';
import { roomBeforeLair, withoutRoomBefore } from './lair.js';
import { ARCHIVES, archiveInput, closeArchives } from './map/archive-files.js';
import { floorTriangles } from './map/floors.js';
import { ZeldaResources } from './resources.js';
import type { Batch, SceneTriangle, SceneVertex } from './scene.js';
import { facesUp } from './scene-ground.js';
import { SceneGrid } from './scene-grid.js';

/*
 * Made-up rooms (no game data): the floor before a boss's door, sloping, and the room drawn round it.
 * Heights rise by a tenth of x.
 */

const SLOPE = 0.1;
const place = ([x, y, z]: readonly number[]): [number, number, number] => [x ?? 0, (y ?? 0) + (x ?? 0) * SLOPE, z ?? 0];
const FLOOR = level([0, 400], [0, 400], 0).map(t => t.map(place) as (typeof t));
const { map, data } = locationMap(
    drawnResources('oot', {
        sceneKey: 'spot01_scene',
        floors: [{ tris: FLOOR }],
        shapes: [{ tris: FLOOR, texel: [90, 80, 70] }],
        actors: [{ id: 0x10, pos: [200, 20, 200], params: 0 }],
    }),
    'oot',
    'kakariko_village',
);

/* its texture runs a texel a unit, so a corner's place tells what its texture should be */
const corner = (p: readonly number[]): SceneVertex => {
    const [x, y, z] = place(p);
    return { x, y, z, s: x, t: z, r: 255, g: 255, b: 255, a: 255 };
};
const surface = ([a, b, c]: readonly (readonly number[])[]): SceneTriangle => ({
    v: [corner(a ?? []), corner(b ?? []), corner(c ?? [])],
    tex: 'stone', tlut: null, cms: 0, cmt: 0, scaleS: 1, scaleT: 1, uls: 0, ult: 0, lighting: false,
    prim: [255, 255, 255, 255], secTex: null, cms1: 0, cmt1: 0, uls1: 0, ult1: 0,
});
const batch = (tris: SceneTriangle[]): Batch[] => [{ translucent: false, tris }];
const cut = (before: SceneTriangle[], drawn = before) => withoutRoomBefore(batch(drawn), batch(before), data).flatMap(b => b.tris);
const seenArea = (tris: readonly SceneTriangle[]) =>
    tris.reduce((sum, { v: [a, b, c] }) => sum + Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2, 0);

describe("OOT-126: the room before a boss's lair", () => {
    it('is cut to its floor, its texture where it was', () => {
        const room = level([-500, 900], [-300, 600], 0).map(surface);
        const left = cut(room);
        expect(seenArea(left)).toBeCloseTo(400 * 400, 0);
        for (const p of left.flatMap(t => t.v)) {
            expect(Math.min(p.x, p.z)).toBeGreaterThanOrEqual(-0.01);
            expect(Math.max(p.x, p.z)).toBeLessThanOrEqual(400.01);
            expect([p.s, p.t, p.y]).toEqual([expect.closeTo(p.x, 2), expect.closeTo(p.z, 2), expect.closeTo(p.x * SLOPE, 2)]);
        }
        expect(left.every(t => facesUp(t.v) > 0)).toBe(true);
    });

    it('loses the ground far under or over its floor, and its walls', () => {
        expect(cut(level([0, 400], [0, 400], -100).map(surface))).toEqual([]);
        expect(cut(level([0, 400], [0, 400], 100).map(surface))).toEqual([]);
        expect(cut([surface([[0, 0, 0], [0, 200, 0], [0, 0, 400]])])).toEqual([]);
    });

    it("the lair's own room is as it was, off its floor too", () => {
        const [arena, pillar] = [level([600, 900], [0, 300], 0).map(surface), surface([[0, 0, 0], [0, 200, 0], [0, 0, 400]])];
        expect(cut([], [...arena, pillar])).toEqual([...arena, pillar]);
    });

    it('no place without a boss has one, whatever its doors', () => {
        if (!map) throw new Error('the place has a map');
        const door = { id: 0x2e, front: 1, back: 0, x: 0, y: 0, z: 0, rotY: 0, params: 0 };
        const rooms = { ...data, spawns: [{ start: 0, room: 1 }, { start: 0, room: 0 }], transitionActors: [door] };
        expect(roomBeforeLair(map, rooms)).toBeUndefined();
        const [layer] = map.location.map?.layers ?? [];
        if (!layer || !map.location.map) throw new Error('the place has a floor');
        const boss = { id: 'boss', label: 'A boss', world: [0, 0, 0] as [number, number, number], kind: 'poi' as const };
        const lair = { ...map, location: { ...map.location, map: { ...map.location.map, layers: [{ ...layer, landmarks: [boss] }] } } };
        expect(roomBeforeLair(lair, rooms)).toBe(0);
        expect(roomBeforeLair(lair, { ...rooms, transitionActors: [{ ...door, front: 0 }] })).toBeUndefined();
    });
});

afterAll(closeArchives);
const TIMEOUT_MS = 300_000;
/** a cell at the floor's edge may be the drawing's and not the floor's */
const EDGE_SHARE = 0.03;

describe.each(['oot', 'mm'] as const)("OOT-126: the lairs of %s, from the player's own archive", game => {
    it.skipIf(!ARCHIVES[game])('draw nothing off the floor before the boss’s door, and all of the lair', { timeout: TIMEOUT_MS }, () => {
        const file = ARCHIVES[game];
        if (!file) throw new Error(`no archive for ${game}`);
        const input = archiveInput(file);
        const resources = ZeldaResources.open([input], game, input);
        const cutIn: string[] = [];
        for (const { id } of game === 'oot' ? OOT_SCENES : MM_SCENES) {
            const place = locationMap(resources, game, id);
            const room = place.map && roomBeforeLair(place.map, place.data);
            if (!place.map || room === undefined) continue;
            cutIn.push(id);
            const task = layerTask(place.spec.scene, place.map, 0);
            const own = (rooms: number[]) => drawnBatches(resources, { ...task, rooms }, place.data.collision).flatMap(b => b.tris);
            const key = (t: SceneTriangle) => JSON.stringify(t.v);
            const drawn = place.whole?.drawn.flatMap(b => b.tris) ?? [];
            const kept = new Set(drawn.map(key));
            const lair = [...place.data.roomBoxes.keys()].filter(r => r !== room);
            const before = new Set(own([room]).map(key));
            expect({ id, lost: own(lair).filter(t => !before.has(key(t)) && !kept.has(key(t))).length }).toEqual({ id, lost: 0 });
            const lairs = new Set(own(lair).map(key));
            const grid = new SceneGrid(floorTriangles(place.data.collision));
            const floor = new Set<number>();
            for (const t of floorTriangles(place.data.collision)) grid.under(t, i => floor.add(i));
            let [cells, off] = [0, 0];
            for (const t of drawn.filter(d => !lairs.has(key(d)))) {
                grid.under(t.v, i => {
                    cells++;
                    if (!floor.has(i)) off++;
                });
            }
            expect(cells).toBeGreaterThan(0);
            expect({ id, off: off / cells < EDGE_SHARE }).toEqual({ id, off: true });
        }
        /* every dungeon's boss in Ocarina; Majora's Mask's lairs are one room each */
        const lairs = OOT_SCENES.map(s => s.id).filter(id => /_(tree|cavern|jabu|temple)_boss$/.test(id));
        expect(cutIn.sort()).toEqual(game === 'oot' ? lairs.sort() : []);
    });
});
