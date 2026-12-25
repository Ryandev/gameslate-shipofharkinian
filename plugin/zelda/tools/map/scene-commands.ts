import { append } from '@gameslate/sdk';
import type { ZeldaGame } from '../icons.js';
import { Reader } from './reader.js';

/*
 * A scene or room resource (O2R "scene" commands): after the 64-byte resource header, a u32
 * count, then each command as an i32 id and its fields. The layouts are the ports' resource
 * factories' (2 Ship 2 Harkinian's are CC0; the file format itself is a fact). Only the room list,
 * actor list, transition actors, start positions, painted pictures, exit list and alternate headers are kept; every other command is read past, so an unknown one or a
 * length that doesn't end the file means the format isn't what this expects, and it throws.
 */

const RESOURCE_HEADER_BYTES = 64;

/** MM's actor entries carry rotation flags above the id. */
export const MM_ACTOR_ID_MASK = 0x1fff;

/** One actor spawn: its id (MM's with flag bits), position, raw x and z rotation words and params. */
export interface ActorSpawn {
    id: number;
    x: number;
    y: number;
    z: number;
    /** a few MM actors take a setting from these (a pot's contents, a chest's lasting flag) */
    rotX: number;
    rotZ: number;
    params: number;
}

/**
 * One transition actor (a door between rooms, TransitionActorEntry in both decomps' z64scene.h):
 * the rooms on its front and back (null for none: a door out of the scene), its actor id, where
 * it stands, its raw rotation word and params.
 */
export interface TransitionActor {
    front: number | null;
    back: number | null;
    id: number;
    x: number;
    y: number;
    z: number;
    rotY: number;
    params: number;
}

export interface SceneCommands {
    /** 0x04: the room resource paths, in room order */
    rooms: string[];
    /** 0x01: the actors spawned (in a room file) */
    actors: ActorSpawn[];
    /** 0x0E: the transition actors (in a scene file) */
    transitionActors: TransitionActor[];
    /** 0x13: the entrance each collision exit index leads to (exit n is entry n - 1) */
    exits: number[];
    /** 0x00: where the player may enter (in a scene file) */
    starts: ActorSpawn[];
    /** 0x0A: the pictures a room is painted as, for each of its fixed cameras (in a room file) */
    pictures: string[];
    /** 0x03: the collision header's resource path (in a scene file) */
    collision?: string;
    /** 0x18: the alternate headers' resource paths, by setup from 1 ('' for a setup without one) */
    alternateHeaders: string[];
}

type Skip = (r: Reader, game: ZeldaGame) => void;

const fixed =
    (n: number): Skip =>
    r =>
        r.skip(n);
const counted =
    (each: number): Skip =>
    r =>
        r.skip(r.u32() * each);
const strings: Skip = r => {
    for (let n = r.u32(); n > 0; n--) r.str();
};

/* 0x0A mesh header: polygon type 0 (opa/xlu lists), 1 (prerendered backgrounds), 2 (culled); the
 * backgrounds' resource paths */
function readMesh(r: Reader): string[] {
    const pictures: string[] = [];
    r.i8();
    const type = r.i8();
    const parts = type === 1 ? 1 : r.i8();
    for (let p = 0; p < parts; p++) {
        if (type === 0) r.i8();
        else if (type === 1) append(pictures, readBackgrounds(r));
        else if (type === 2) r.skip(9);
        else throw new Error(`mesh type ${type}`);
        r.str();
        r.str();
    }
    return pictures;
}

function readBackgrounds(r: Reader): string[] {
    const paths: string[] = [];
    r.u8();
    r.str();
    r.str();
    for (let n = r.u32(); n > 0; n--) {
        r.skip(3);
        paths.push(r.str());
        r.skip(18);
    }
    r.i8();
    return paths;
}

/* 0x1F (MM): a list of cutscene scripts, each a resource name and four bytes of settings */
function skipCutsceneList(r: Reader): void {
    for (let n = r.u8(); n > 0; n--) {
        r.str();
        r.skip(4);
    }
}

const SKIPS: Readonly<Record<number, Skip | Readonly<Record<ZeldaGame, Skip>>>> = {
    0x02: {
        mm: r => {
            for (let n = r.u32(); n > 0; n--) {
                r.u16();
                r.skip(r.u16() * 6);
            }
        },
        oot: fixed(5),
    },
    0x05: fixed(4),
    0x06: counted(2),
    0x07: fixed(3),
    0x08: { mm: fixed(6), oot: fixed(5) },
    0x0b: counted(2),
    0x0c: counted(13),
    0x0d: strings,
    0x0f: r => r.skip(r.i32() * 22),
    0x10: fixed(3),
    0x11: fixed(4),
    0x12: fixed(2),
    0x14: fixed(0),
    0x15: fixed(3),
    0x16: fixed(1),
    0x17: {
        oot: r => void r.str(),
        mm: () => {
            throw new Error('command 0x17 in an MM scene');
        },
    },
    0x19: { oot: fixed(5), mm: fixed(0) },
    0x1a: r => void r.str(),
    0x1b: counted(16),
    0x1c: r => {
        const n = r.u32();
        r.skip(2 + n * 10);
    },
    0x1e: counted(10),
    0x1f: skipCutsceneList,
};

const CMD_START_POSITIONS = 0x00;
const CMD_ACTORS = 0x01;
const CMD_COLLISION = 0x03;
const CMD_ROOMS = 0x04;
const CMD_MESH = 0x0a;
const CMD_TRANSITION_ACTORS = 0x0e;
const CMD_EXITS = 0x13;
const CMD_ALTERNATE_HEADERS = 0x18;

function readActors(r: Reader): ActorSpawn[] {
    const out: ActorSpawn[] = [];
    for (let n = r.u32(); n > 0; n--) {
        const id = r.u16();
        const x = r.i16();
        const y = r.i16();
        const z = r.i16();
        const rotX = r.u16();
        r.skip(2);
        out.push({ id, x, y, z, rotX, rotZ: r.u16(), params: r.u16() });
    }
    return out;
}

/* a side's room is an s8 in the game (the factories read it as a byte): -1 is no room */
const sideRoom = (b: number): number | null => (b === 0xff ? null : b);

/* the ports' SetTransitionActorListFactory: per entry the two sides (room, camera), then id,
 * position, rotY and params */
function readTransitionActors(r: Reader): TransitionActor[] {
    const out: TransitionActor[] = [];
    for (let n = r.u32(); n > 0; n--) {
        const front = sideRoom(r.u8());
        r.u8();
        const back = sideRoom(r.u8());
        r.u8();
        out.push({ front, back, id: r.i16(), x: r.i16(), y: r.i16(), z: r.i16(), rotY: r.i16(), params: r.u16() });
    }
    return out;
}

function readRooms(r: Reader): string[] {
    const out: string[] = [];
    for (let n = r.i32(); n > 0; n--) {
        out.push(r.str());
        r.skip(8);
    }
    return out;
}

/** The commands of one scene or room resource. Throws on anything it can't read to the end. */
export function readSceneCommands(bytes: Uint8Array, game: ZeldaGame): SceneCommands {
    const r = new Reader(bytes, RESOURCE_HEADER_BYTES);
    const out: SceneCommands = {
        rooms: [],
        actors: [],
        transitionActors: [],
        exits: [],
        starts: [],
        pictures: [],
        alternateHeaders: [],
    };
    for (let n = r.u32(); n > 0; n--) {
        const id = r.i32();
        if (id === CMD_ACTORS) out.actors = readActors(r);
        else if (id === CMD_START_POSITIONS) out.starts = readActors(r);
        else if (id === CMD_MESH) out.pictures = readMesh(r);
        else if (id === CMD_ROOMS) out.rooms = readRooms(r);
        else if (id === CMD_COLLISION) out.collision = r.str();
        else if (id === CMD_TRANSITION_ACTORS) out.transitionActors = readTransitionActors(r);
        else if (id === CMD_EXITS) out.exits = Array.from({ length: r.u32() }, () => r.u16());
        else if (id === CMD_ALTERNATE_HEADERS)
            out.alternateHeaders = Array.from({ length: r.u32() }, () => r.str());
        else {
            const skip = SKIPS[id];
            if (!skip) throw new Error(`unknown scene command 0x${id.toString(16)}`);
            if (typeof skip === 'function') skip(r, game);
            else skip[game](r, game);
        }
    }
    if (!r.done) throw new Error(`scene commands end at ${r.at} of ${bytes.length} bytes`);
    return out;
}
