import { cellViewFor, type GameState, type MapLandmark, type MapLayer, type SpoilerLevel } from '@mabelguide/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { DUNGEON_ITEMS_SET, ROOMS_ENTERED_SET } from '../../live.js';
import { MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import { ARCHIVES, closeArchives, openArchive } from './archive-files.js';
import type { Vec3 } from './collision.js';
import { roomsOfWayOut } from './exit-pins.js';
import { verticesByPlace } from './floors.js';
import { cellRooms, layerFog, pinOnLayer } from './fog.js';
import type { SceneGeom } from './geometry.js';
import { buildLocationMap } from './location.js';
import { ootHeartPieces } from './oot-pins.js';
import { roomPins } from './room-pins.js';
import type { ActorSpawn } from './scene-commands.js';
import { readSceneData } from './scene-data.js';
import type { SceneData } from './scene-data.js';
import { getSceneNumber } from './scene-numbers.js';

afterAll(closeArchives);

const FIRE_TEMPLE = 4;
/* the inverted Stone Tower Temple's rooms are kept as the upright one's */
const ROOMS_KEPT_AS = new Map([[0x18, 0x16]]);

/** A save with these rooms of a scene entered, and no dungeon's Map held. */
function entered(scene: number, rooms: readonly number[]): GameState {
    const seen = new Array<number>(120 * 4).fill(0);
    for (const r of rooms) {
        const at = (ROOMS_KEPT_AS.get(scene) ?? scene) * 4 + (r >> 3);
        seen[at] = (seen[at] ?? 0) | (1 << (r & 7));
    }
    return {
        phase: 'playing',
        flagSets: { [ROOMS_ENTERED_SET]: seen, [DUNGEON_ITEMS_SET]: new Array(19).fill(0) },
    } as unknown as GameState;
}

/** The pins a level leaves out, as the core does (MAP-99): those whose cell it withholds. */
const leftOut = (layer: Pick<MapLayer, 'exploredWhen' | 'landmarks'>, state: GameState, level: SpoilerLevel) => {
    const view = cellViewFor(layer, state, level);
    return layer.landmarks.filter(p => p.cell !== undefined && view(p.cell) === 'withheld');
};

const KEESE = 0x13;
const CHEST = 0x0a;
const spawn = (id: number, x: number, params = 0): ActorSpawn => ({ id, x, y: 0, z: 0, rotX: 0, rotZ: 0, params });

/* room 2 is on another floor; a Keese by the door is in both lists, as is a chest at night */
const rooms = {
    main: new Map([
        [0, [spawn(KEESE, 100), spawn(KEESE, 500, 2)]],
        [1, [spawn(KEESE, 510, 2), spawn(CHEST, 900, 3)]],
    ]),
    night: new Map([[0, [spawn(CHEST, 900, 3), spawn(CHEST, 200, 5)]]]),
};
const pins = roomPins({
    game: 'oot',
    sceneKey: 'S',
    sceneNum: FIRE_TEMPLE,
    actors: rooms.main,
    otherSetupActors: rooms.night,
    hidesRooms: true,
    rooms: [0, 1],
    inBounds: () => true,
});

describe('OOT-36, MM-34: a pin goes with the room it is in', () => {
    const noFloors: Pick<SceneGeom, 'grid' | 'rooms' | 'roomWater' | 'floors'> = {
        grid: 10,
        rooms: new Map(),
        roomWater: new Map(),
        floors: { byRoom: new Map(), submerged: new Map() },
    };
    const layerOf = (sceneNum: number, all: readonly MapLandmark[]) => {
        const fog = layerFog({ game: 'oot', sceneNum }, noFloors, [0, 1]);
        const landmarks = all.map(p => pinOnLayer(p, fog));
        return { landmarks, ...(fog ? { exploredWhen: fog.exploredWhen } : {}) };
    };

    it('names the rooms whose lists hold it, both for one in two', () => {
        expect(pins.map(p => [p.id, p.cell])).toEqual([
            ['act_r0_0', 'room-0'],
            ['act_r0_1', 'room-0.1'],
            ['chest_3', 'room-0.1'],
            ['chest_5', 'room-0'],
        ]);
    });

    it('OOT-42: keeps two enemies one above the other apart, each in its own room', () => {
        const above = { ...spawn(KEESE, 100), y: 700 };
        const stacked = (hidesRooms: boolean) => roomPins({
            hidesRooms,
            game: 'oot',
            sceneKey: 'S',
            sceneNum: FIRE_TEMPLE,
            actors: new Map([[0, [spawn(KEESE, 100)]], [1, [above]]]),
            otherSetupActors: new Map(),
            rooms: [0, 1],
            inBounds: () => true,
        });
        expect(stacked(true).map(p => [p.world[1], p.cell])).toEqual([[0, 'room-0'], [700, 'room-1']]);
        /* a town's flat map would show one marker on the other */
        expect(stacked(false).map(p => p.world[1])).toEqual([0]);
    });

    it('takes a Piece of Heart from the room that lists it, in any setup', () => {
        const heart = spawn(0x15, 0, 0x0106);
        const cells = (...setups: Array<Map<number, ActorSpawn[]>>) => ootHeartPieces(FIRE_TEMPLE, setups).map(p => p.cell);
        expect(cells(new Map([[7, [heart]]]))).toEqual(['room-7']);
        expect(cells(new Map([[7, [heart]]]), new Map([[3, [heart]]]))).toEqual(['room-3.7']);
    });

    it('leaves a hidden room’s out at "Only what I’ve found" alone, one of two rooms with neither', () => {
        /* one more, in a room this floor doesn't draw */
        const layer = layerOf(FIRE_TEMPLE, [...pins, ...ootHeartPieces(FIRE_TEMPLE, [new Map([[2, [spawn(0x15, 0, 0x0106)]]])])]);
        const out = (entries: number[], level: SpoilerLevel) =>
            leftOut(layer, entered(FIRE_TEMPLE, entries), level).map(p => p.id);
        expect(out([], 'found')).toEqual(['act_r0_0', 'act_r0_1', 'chest_3', 'chest_5', 'heart_c1']);
        expect(out([1], 'found')).toEqual(['act_r0_0', 'chest_5', 'heart_c1']);
        expect(out([0], 'found')).toEqual(['heart_c1']);
        expect(out([0, 2], 'found')).toEqual([]);
        expect(out([], 'left')).toEqual([]);
        expect(out([], 'all')).toEqual([]);
    });

    it('names none where the game keeps no rooms entered', () => {
        const HYRULE_FIELD = 0x51;
        const layer = layerOf(HYRULE_FIELD, pins);
        expect(layer.landmarks.filter(p => 'cell' in p)).toEqual([]);
        expect(layer).not.toHaveProperty('exploredWhen');
    });

    it('puts a way out in each room that draws a corner of it and the two of the door beside it, or in none', () => {
        const at = (x: number, y = 0): Vec3 => ({ x, y, z: 0 });
        const vertices = new Map([[4, verticesByPlace([at(60)])], [9, verticesByPlace([at(60), at(70)])]]);
        const door = (x: number, front: number | null, back: number | null) => ({ ...at(x), front, back });
        const doors = [door(1000, 7, 3), door(1900, 5, null), door(3000, 1, 2), door(3100, 2, 6)];
        const cells = (...corners: Vec3[]) => roomsOfWayOut(corners, { vertices, doors });
        expect(cells(at(60), at(80))).toEqual([4, 9]);
        expect(cells(at(70), at(80))).toEqual([9]);
        expect(cells(at(1150), at(1400))).toEqual([3, 7]);
        /* only the room behind the door draws it: it shows from the room before it too */
        const behind = new Map([[7, verticesByPlace([at(1100)])]]);
        expect(roomsOfWayOut([at(1100)], { vertices: behind, doors })).toEqual([3, 7]);
        expect(cells(at(1900))).toEqual([5]);
        /* too far, on another level, or by two doors */
        expect(cells(at(1400))).toEqual([]);
        expect(cells(at(1000, 500))).toEqual([]);
        expect(cells(at(3050))).toEqual([]);
    });
});

/* a drop no room draws, by no door: the scene doesn't say whose it is */
const NO_ROOM = {
    oot: [],
    mm: ['stone_tower_temple_inverted ex_2'],
};

describe.each(['oot', 'mm'] as const)('%s dungeon maps from the archive', game => {
    const file = ARCHIVES[game];
    interface Dungeon {
        id: string;
        sceneNum: number;
        data: SceneData;
        layers: MapLayer[];
    }
    const dungeons = (): Dungeon[] => {
        if (!file) throw new Error('no archive');
        const base = openArchive(file);
        return (game === 'oot' ? OOT_SCENES : MM_SCENES).flatMap(spec => {
            const data = readSceneData(base, game, spec.scene);
            const map = data && buildLocationMap(game, spec, data);
            const layers = map?.layers.map(l => l.layer).filter(l => l.exploredWhen) ?? [];
            return data && layers.length ? [{ id: spec.id, sceneNum: getSceneNumber(game, spec), data, layers }] : [];
        });
    };

    it.skipIf(!file)('OOT-36, OOT-42, MM-34, MM-39: every pin names a cell its layer has, of the rooms that list it, on a floor that draws one', () => {
        const all = dungeons();
        expect(all).toHaveLength(game === 'oot' ? 10 : 5);
        const none: string[] = [];
        const wrong: string[] = [];
        for (const { id, data, layers } of all) {
            const lists = [...data.actors, ...data.otherSetupActors];
            for (const layer of layers) {
                for (const pin of layer.landmarks.filter(p => p.kind !== 'calibration')) {
                    const at = `${id} ${pin.id}`;
                    if (pin.cell === undefined) none.push(at);
                    else if (!Object.hasOwn(layer.exploredWhen ?? {}, pin.cell)) wrong.push(`${at}: ${pin.cell} is no cell`);
                    else if (!cellRooms(pin.cell).some(r => layer.rooms?.includes(r))) wrong.push(`${at}: ${layer.id} doesn't draw ${pin.cell}`);
                    else if (pin.kind !== 'exit') {
                        const [x, y, z] = pin.world;
                        /* pins hold the first list's place; another room's copy may stand a step off */
                        const listing = (r: number) => lists.some(([n, l]) => n === r && l.some(a => Math.hypot(a.x - x, a.y - y, a.z - z) < 24));
                        if (!cellRooms(pin.cell).every(listing)) wrong.push(`${at}: not in ${pin.cell}`);
                    }
                }
            }
        }
        expect(wrong).toEqual([]);
        expect(none.sort()).toEqual(NO_ROOM[game]);
    }, 120_000);

    it.skipIf(!file)('OOT-36, MM-34: the way to a boss shows from both rooms of its door', () => {
        let bosses = 0;
        const oneSided: string[] = [];
        for (const { id, data, layers } of dungeons()) {
            for (const pin of layers.flatMap(l => l.landmarks)) {
                if (!/^Exit to the boss$|Lair$/.test(pin.label) || NO_ROOM[game].some(n => n === `${id} ${pin.id}`)) continue;
                bosses++;
                const [x, y, z] = pin.world;
                const far = (d: Vec3) => Math.hypot(d.x - x, d.y - y, d.z - z);
                const inside = cellRooms(pin.cell ?? '');
                const [door] = data.transitionActors
                    .filter(d => inside.some(r => r === d.front || r === d.back))
                    .sort((a, b) => far(a) - far(b));
                if (!door || ![door.front, door.back].every(r => inside.some(i => i === r))) oneSided.push(`${id} ${pin.cell}`);
            }
        }
        expect(bosses).toBeGreaterThan(0);
        expect(oneSided).toEqual([]);
    }, 120_000);

    it.skipIf(!file)('OOT-36, MM-34: with one room entered, only its pins are drawn; the other levels leave out none', () => {
        for (const { id, sceneNum, layers } of dungeons()) {
            for (const layer of layers) {
                const named = layer.landmarks.filter(p => p.cell !== undefined);
                for (const room of layer.rooms ?? []) {
                    const state = entered(sceneNum, [room]);
                    const elsewhere = named.filter(p => !cellRooms(p.cell ?? '').includes(room)).map(p => p.id);
                    expect(leftOut(layer, state, 'found').map(p => p.id), `${id} room ${room}`).toEqual(elsewhere);
                    expect([...leftOut(layer, state, 'left'), ...leftOut(layer, state, 'all')]).toEqual([]);
                }
            }
        }
    }, 120_000);
});
