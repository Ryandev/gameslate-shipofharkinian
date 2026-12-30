import { actorsInDrawnCells, type EnemyActor, type GameState, type MapLayer, type PlacedActor } from '@mabelguide/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { decodeTwoShipSnapshot } from '../../../2ship2harkinian/decode.js';
import { mmSnapshot } from '../../../2ship2harkinian/fixtures/snapshots.js';
import { decodeSohSnapshot } from '../../../ship-of-harkinian/decode.js';
import { sohSnapshot } from '../../../ship-of-harkinian/fixtures/snapshots.js';
import { MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import { ARCHIVES, closeArchives, openArchive } from './archive-files.js';
import { buildLocationMap } from './location.js';
import { readSceneData, standInRooms } from './scene-data.js';
import { getSceneNumber } from './scene-numbers.js';

afterAll(closeArchives);

/* the inverted Stone Tower Temple's rooms are kept as the upright one's */
const ROOMS_KEPT_AS = new Map([[0x18, 0x16]]);

const actorIn = (room: number | undefined): PlacedActor => ({
    id: `live_${room}`,
    label: 'Keese',
    x: 0,
    y: 0,
    z: 0,
    ...(room === undefined ? {} : { roomId: room }),
});

/** The game in a scene with an enemy and a person in each room given, these rooms entered. */
function playing(
    game: 'oot' | 'mm',
    scene: number,
    { rooms, entered = [] }: { rooms: readonly (number | undefined)[]; entered?: readonly number[] },
): GameState {
    /* a word a scene, a bit a room */
    const roomsEntered = new Array<number>(120).fill(0);
    roomsEntered[ROOMS_KEPT_AS.get(scene) ?? scene] = entered.reduce((word, r) => (word | (1 << r)) >>> 0, 0);
    const live = {
        roomsEntered,
        dungeonItems: new Array<number>(19).fill(0),
        enemies: rooms.map(actorIn),
        npcs: rooms.map(actorIn),
    };
    return game === 'oot'
        ? decodeSohSnapshot({ ...sohSnapshot(), ...live, sceneNum: scene })
        : decodeTwoShipSnapshot({ ...mmSnapshot(), ...live, sceneId: scene });
}

const cells = (actors: readonly EnemyActor[] | undefined) => actors?.map(a => a.cell);

describe('OOT-41, MM-38: a live enemy or person goes with the room it is in', () => {
    it.each([
        ['oot', 'the Deku Tree', 0],
        ['oot', 'the Ice Cavern', 9],
        ['mm', 'Woodfall Temple', 0x1b],
        ['mm', 'the inverted Stone Tower Temple', 0x18],
    ] as const)('%s: in %s it names its room, entered or not, and none when in no room', (game, _, scene) => {
        const state = playing(game, scene, { rooms: [0, 11, undefined], entered: [0] });
        expect(cells(state.enemies)).toEqual(['room-0', 'room-11', undefined]);
        expect(cells(state.npcs)).toEqual(['room-0', 'room-11', undefined]);
        expect(state.enemies?.[2]).not.toHaveProperty('cell');
    });

    it.each([
        ['oot', 'Ganon’s Tower', 10],
        ['oot', 'Kokiri Forest', 0x55],
        ['mm', 'the Pirates’ Fortress', 0x23],
        ['mm', 'South Clock Town', 0x6f],
    ] as const)('%s: in %s, whose rooms the game doesn’t keep, it names none', (game, _, scene) => {
        const state = playing(game, scene, { rooms: [0, 1] });
        expect(state.enemies?.map(e => e.roomId)).toEqual([0, 1]);
        expect(state.enemies).toEqual([actorIn(0), actorIn(1)]);
        expect(state.npcs).toEqual([actorIn(0), actorIn(1)]);
    });
});

describe.each(['oot', 'mm'] as const)('%s dungeon maps from the archive', game => {
    const file = ARCHIVES[game];

    it.skipIf(!file)('OOT-41, MM-38: every room’s actors name a cell of the scene’s map, hidden until it is entered', () => {
        if (!file) throw new Error('no archive');
        const base = openArchive(file);
        let dungeons = 0;
        for (const spec of game === 'oot' ? OOT_SCENES : MM_SCENES) {
            const scene = getSceneNumber(game, spec);
            const data = readSceneData(base, game, spec.scene);
            if (!data) throw new Error(`no ${spec.id}`);
            /* nobody can be in a room that only stands in for one (MM-122) */
            const standIns = standInRooms(spec.scene);
            const rooms = [...data.actors.keys()].filter(r => !standIns.has(r));
            const inAll = playing(game, scene, { rooms });
            const layers: MapLayer[] = buildLocationMap(game, spec, data)?.layers.map(l => l.layer) ?? [];
            const known = new Set(layers.flatMap(l => Object.keys(l.exploredWhen ?? {})));
            if (known.size === 0) {
                expect(cells(inAll.enemies)?.filter(c => c !== undefined), spec.id).toEqual([]);
                continue;
            }
            dungeons++;
            expect(inAll.enemies).toHaveLength(rooms.length);
            expect(cells(inAll.enemies)?.filter(c => c === undefined || !known.has(c)), spec.id).toEqual([]);
            const drawnWith = (entered: number[]) => {
                const state = playing(game, scene, { rooms, entered });
                return actorsInDrawnCells(state.enemies ?? [], layers, state, 'found').map(e => e.roomId);
            };
            expect(drawnWith([]), spec.id).toEqual([]);
            for (const room of rooms) expect(drawnWith([room]), `${spec.id} room ${room}`).toEqual([room]);
        }
        expect(dungeons).toBe(game === 'oot' ? 10 : 5);
    }, 120_000);
});
