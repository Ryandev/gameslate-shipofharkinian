import { append } from '@mabelguide/sdk';
import type { ZeldaGame } from '../icons.js';
import type { O2rArchive } from '../o2r.js';
import { readCollision } from './collision.js';
import type { SceneCollision, Vec3 } from './collision.js';
import { boxOf, verticesByPlace } from './floors.js';
import type { Box } from './floors.js';
import { Reader } from './reader.js';
import { readSceneCommands } from './scene-commands.js';
import { readWalks, type Walk } from './walks.js';
import type { ActorSpawn, MapRoom, SpawnPoint, TransitionActor } from './scene-commands.js';

/* What a map needs from one scene's files in the archive. */

export interface SceneData {
    collision: SceneCollision;
    /** room number → its actor list (the room file's main header) */
    actors: Map<number, ActorSpawn[]>;
    /** room number → its actors in the other setups the player walks in (`PLAYED_SETUPS`) */
    otherSetupActors: Map<number, ActorSpawn[]>;
    /** room number → its actors once the place's temple is won, where that brings somebody (`ONCE_WON`) */
    wonActors?: Map<number, ActorSpawn[]>;
    /** the walks its people take by the clock, read when asked: MM's inn alone needs them */
    walks?: () => Walk[];
    /** the scene's doors between rooms (its transition actors) */
    transitionActors: TransitionActor[];
    /** where the player may enter the scene */
    starts: ActorSpawn[];
    /** the start and room each entrance's spawn number puts the player in */
    spawns: SpawnPoint[];
    /** room number → how MM's own map has it (null: left out); none in OoT, whose code holds its map */
    mapRooms: Array<MapRoom | null>;
    /** the pictures its rooms are painted as, by camera (none for a room built of shapes) */
    pictures: string[];
    /** the scene's exit list */
    exits: number[];
    /** room number → the extent of the room's drawn vertices (rooms with none are left out) */
    roomBoxes: Map<number, Box>;
    /** room number → its drawn vertices, by place */
    roomVertices: Map<number, ReadonlyMap<string, Vec3>>;
}

/* a Vtx resource: after the 64-byte header a u32 version word, the count, then 16-byte vertices
 * (s16 x, y, z first) */
const VTX_COUNT_AT = 68;
const VTX_BYTES = 16;

export function readVertexPositions(bytes: Uint8Array): Vec3[] {
    const r = new Reader(bytes, VTX_COUNT_AT);
    const n = r.u32();
    if (VTX_COUNT_AT + 4 + n * VTX_BYTES !== bytes.length) {
        throw new Error(`a vertex list of ${n} doesn't fill ${bytes.length} bytes`);
    }
    return Array.from({ length: n }, () => {
        const x = r.i16();
        const y = r.i16();
        const z = r.i16();
        r.skip(VTX_BYTES - 6);
        return { x, y, z };
    });
}

/* the archive's files by folder, built once per archive: scanning every path per scene is slow */
const folders = new WeakMap<O2rArchive, Map<string, string[]>>();

function filesIn(base: O2rArchive, dir: string): string[] {
    let index = folders.get(base);
    if (!index) {
        index = new Map();
        for (const p of base.paths()) {
            const at = p.lastIndexOf('/') + 1;
            const list = index.get(p.slice(0, at));
            if (list) list.push(p);
            else index.set(p.slice(0, at), [p]);
        }
        folders.set(base, index);
    }
    return index.get(dir) ?? [];
}

/* the scene's folder: dungeons with Master Quest variants under `nonmq/`, the rest of OoT under
 * `shared/` (as sceneDir finds it, from the index) */
function sceneFolder(base: O2rArchive, sceneKey: string): string | undefined {
    return ['nonmq', 'shared']
        .map(v => `scenes/${v}/${sceneKey}/`)
        .find(dir => filesIn(base, dir).length > 0);
}

export const hasScene = (base: O2rArchive, sceneKey: string): boolean =>
    sceneFolder(base, sceneKey) !== undefined;

/*
 * The alternate headers a room is played in, besides its main one. OoT's setups 1-3 are child
 * night, adult day and adult night (night Gold Skulltulas, adult-only chests); later ones are
 * cutscenes. MM keeps to its main headers: its alternate ones haven't been surveyed for what
 * they hold.
 */
const PLAYED_SETUPS: Record<ZeldaGame, number> = { oot: 3, mm: 0 };

function otherSetupsOf(base: O2rArchive, game: ZeldaGame, headers: readonly string[]): ActorSpawn[] {
    return headers
        .slice(0, PLAYED_SETUPS[game])
        .filter(h => h !== '')
        .flatMap(h => readSceneCommands(mustRead(base, h), game).actors);
}

function mustRead(base: O2rArchive, path: string): Uint8Array {
    const bytes = base.read(path);
    if (!bytes) throw new Error(`${base.name} has no ${path}`);
    return bytes;
}

/**
 * Rooms a scene lists that no one can be in: Stone Tower Temple's two scenes each keep a flat scrap where
 * the other way up has a room, behind no door, with that room's chests still listed.
 */
const STAND_IN_ROOMS: Readonly<Record<string, readonly number[]>> = { Z2_INISIE_N: [5, 6, 11], Z2_INISIE_R: [7, 9] };
export const standInRooms = (sceneKey: string): ReadonlySet<number> => new Set(STAND_IN_ROOMS[sceneKey]);

/** Every actor of a scene's rooms, in each setup the player walks in, and nothing else of it; none when the
 * archive has no such scene. */
export function readActorLists(base: O2rArchive, game: ZeldaGame, sceneKey: string): ActorSpawn[] {
    const dir = sceneFolder(base, sceneKey);
    if (!dir) return [];
    const nobodyIn = standInRooms(sceneKey);
    return readSceneCommands(mustRead(base, `${dir}${sceneKey}`), game).rooms.flatMap((room, n) => {
        if (nobodyIn.has(n)) return [];
        const main = readSceneCommands(mustRead(base, room), game);
        return [...main.actors, ...otherSetupsOf(base, game, main.alternateHeaders)];
    });
}

/*
 * What a place becomes once its temple is won, where somebody is in it only then: the same ground, in a scene of
 * its own (the winter village's spring) or in the setup Play_Init takes from then on (the coast's), by its number.
 */
const ONCE_WON: Readonly<Record<string, { scene: string } | { setup: number }>> = {
    Z2_10YUKIYAMANOMURA: { scene: 'Z2_10YUKIYAMANOMURA2' },
    Z2_30GYOSON: { setup: 1 },
};

function wonActorsOf(base: O2rArchive, game: ZeldaGame, sceneKey: string, roomsDrawn: number): Map<number, ActorSpawn[]> | undefined {
    const won = game === 'mm' ? ONCE_WON[sceneKey] : undefined;
    if (!won) return undefined;
    const key = 'scene' in won ? won.scene : sceneKey;
    const dir = sceneFolder(base, key);
    if (!dir) return undefined;
    const { rooms } = readSceneCommands(mustRead(base, `${dir}${key}`), game);
    const actorsIn = (room: string): ActorSpawn[] => {
        const main = readSceneCommands(mustRead(base, room), game);
        if ('scene' in won) return main.actors;
        const setup = main.alternateHeaders[won.setup - 1];
        /* a room without that setup is played in its main one */
        return setup ? readSceneCommands(mustRead(base, setup), game).actors : main.actors;
    };
    /* spring opens a room the winter's map has no ground for: a mark there would float beside the map */
    return new Map(rooms.slice(0, roomsDrawn).map((room, n) => [n, actorsIn(room)]));
}

/** Undefined when the archive has no such scene. */
export function readSceneData(
    base: O2rArchive,
    game: ZeldaGame,
    sceneKey: string,
): SceneData | undefined {
    const dir = sceneFolder(base, sceneKey);
    if (!dir) return undefined;
    const scene = readSceneCommands(mustRead(base, `${dir}${sceneKey}`), game);
    if (!scene.collision) throw new Error(`${sceneKey} names no collision`);
    const files = filesIn(base, dir);
    const actors = new Map<number, ActorSpawn[]>();
    const otherSetupActors = new Map<number, ActorSpawn[]>();
    const pictures: string[] = [];
    const roomBoxes = new Map<number, Box>();
    const roomVertices = new Map<number, ReadonlyMap<string, Vec3>>();
    scene.rooms.forEach((room, n) => {
        const main = readSceneCommands(mustRead(base, room), game);
        actors.set(n, main.actors);
        append(pictures, main.pictures);
        otherSetupActors.set(n, otherSetupsOf(base, game, main.alternateHeaders));
        const vertices = files
            .filter(f => f.startsWith(`${room}Vtx_`))
            .flatMap(f => readVertexPositions(mustRead(base, f)));
        const box = boxOf(vertices);
        if (!box) return;
        roomBoxes.set(n, box);
        roomVertices.set(n, verticesByPlace(vertices));
    });
    const wonActors = wonActorsOf(base, game, sceneKey, scene.rooms.length);
    const [walkList] = game === 'mm' ? (scene.walkLists ?? []) : [];
    return {
        collision: readCollision(mustRead(base, scene.collision)),
        actors,
        otherSetupActors,
        ...(wonActors ? { wonActors } : {}),
        ...(walkList ? { walks: () => readWalks(mustRead(base, walkList)) } : {}),
        transitionActors: scene.transitionActors,
        starts: scene.starts,
        spawns: scene.spawns,
        mapRooms: scene.mapRooms,
        pictures,
        exits: scene.exits,
        roomBoxes,
        roomVertices,
    };
}
