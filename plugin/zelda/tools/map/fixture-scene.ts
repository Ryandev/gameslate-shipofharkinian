import type { ZeldaGame } from '../icons.js';

/*
 * Hand-made scene resources for tests (no game data): a scene file, room files, room vertex lists
 * and a collision header, in the layouts map/ reads. Only tests import this.
 */

class Bytes {
    private readonly out: number[] = [];

    header(type: string): this {
        for (let i = 0; i < 64; i++) this.out.push(i >= 4 && i < 8 ? type.charCodeAt(i - 4) : 0);
        return this;
    }

    u8(v: number): this {
        this.out.push(v & 0xff);
        return this;
    }

    u16(v: number): this {
        return this.u8(v).u8(v >> 8);
    }

    u32(v: number): this {
        return this.u16(v & 0xffff).u16(v >>> 16);
    }

    str(s: string): this {
        this.u32(s.length);
        for (const c of s) this.u8(c.charCodeAt(0));
        return this;
    }

    zeros(n: number): this {
        for (let i = 0; i < n; i++) this.u8(0);
        return this;
    }

    done(): Uint8Array {
        return Uint8Array.from(this.out);
    }
}

export interface FixtureActor {
    id: number;
    pos: [number, number, number];
    rotX?: number;
    rotZ?: number;
    params: number;
}

const actorList = (b: Bytes, actors: readonly FixtureActor[]): Bytes => {
    b.u32(actors.length);
    for (const a of actors) {
        b.u16(a.id);
        for (const v of a.pos) b.u16(v);
        b.u16(a.rotX ?? 0).zeros(2).u16(a.rotZ ?? 0).u16(a.params);
    }
    return b;
};

/** What a room draws: its display lists, and the pictures it is painted as. */
export interface FixtureMesh {
    lists?: readonly string[];
    pictures?: readonly string[];
}

/* 0x0A: a room of shapes (type 0), or one painted as pictures (type 1), its lists named after it */
function mesh(b: Bytes, { lists = [], pictures = [] }: FixtureMesh): void {
    b.u32(0x0a).u8(0);
    if (pictures.length > 0) {
        b.u8(1).u8(2).str('opa').str('xlu').u32(pictures.length);
        for (const p of pictures) b.zeros(3).str(p).zeros(18);
        b.u8(0).str('opa').str('xlu');
    } else {
        b.u8(0).u8(1).u8(0).str('opa').str('xlu');
    }
    /* named in a path list: a room's lists are found by their names alone */
    for (const l of lists) b.u32(0x0d).u32(1).str(l);
}

/** A room file: an actor list, then a few commands the reader skips, and any alternate headers. */
export function roomFile(
    game: ZeldaGame,
    actors: readonly FixtureActor[],
    alternateHeaders: readonly string[] = [],
    drawn: FixtureMesh = {},
): Uint8Array {
    const b = new Bytes().header('ROOM').u32((alternateHeaders.length > 0 ? 5 : 4) + (drawn.lists?.length ?? 0));
    if (alternateHeaders.length > 0) {
        b.u32(0x18).u32(alternateHeaders.length);
        for (const h of alternateHeaders) b.str(h);
    }
    b.u32(0x08);
    b.zeros(game === 'mm' ? 6 : 5);
    actorList(b.u32(0x01), actors);
    mesh(b, drawn);
    b.u32(0x14);
    return b.done();
}

/** A transition actor: the front and back rooms (-1 for none), id, position, rotY and params. */
export interface FixtureDoor {
    front: number;
    back: number;
    id: number;
    pos: [number, number, number];
    rotY: number;
    params: number;
}

export interface FixtureSceneFile {
    collision: string;
    rooms: readonly string[];
    exits?: readonly number[];
    doors?: readonly FixtureDoor[];
    /** where the player enters */
    start?: [number, number, number] | undefined;
    /** each spawn's start position and room */
    spawns?: ReadonlyArray<[start: number, room: number]>;
    /** MM's map data: each room's picture, floor height and flags */
    mapRooms?: ReadonlyArray<{ picture: number; y: number; flags: number }>;
}

/** A scene file: its collision, room list, exit list and doors, among commands the reader skips. */
export function sceneFile(scene: FixtureSceneFile): Uint8Array {
    const b = new Bytes().header('ROOM');
    b.u32(5 + [scene.doors, scene.spawns, scene.mapRooms].filter(Boolean).length);
    if (scene.spawns) {
        b.u32(0x06).u32(scene.spawns.length);
        for (const [start, room] of scene.spawns) b.u8(start).u8(room);
    }
    if (scene.mapRooms) {
        b.u32(0x1c).u32(scene.mapRooms.length).u16(100);
        for (const r of scene.mapRooms) b.u16(r.picture).u16(1).u16(r.y).u16(2).u16(r.flags);
    }
    if (scene.doors) {
        b.u32(0x0e).u32(scene.doors.length);
        for (const d of scene.doors) {
            b.u8(d.front).u8(0).u8(d.back).u8(0).u16(d.id);
            for (const v of d.pos) b.u16(v);
            b.u16(d.rotY).u16(d.params);
        }
    }
    b.u32(0x03).str(scene.collision);
    b.u32(0x04).u32(scene.rooms.length);
    for (const r of scene.rooms) b.str(r).zeros(8);
    b.u32(0x13).u32(scene.exits?.length ?? 0);
    for (const e of scene.exits ?? []) b.u16(e);
    actorList(b.u32(0x00), [{ id: 0, pos: scene.start ?? [0, 0, 0], params: 0 }]);
    b.u32(0x0d).u32(1).str('path');
    return b.done();
}

/** A Vtx resource holding these positions. */
export function vtxFile(points: ReadonlyArray<[number, number, number]>): Uint8Array {
    const b = new Bytes().header('XTVO').u32(0).u32(points.length);
    for (const [x, y, z] of points) b.u16(x).u16(y).u16(z).zeros(10);
    return b.done();
}

export interface FixturePoly {
    surface: number;
    vertices: [number, number, number];
    /** the normal's y, -1 to 1 */
    normalY: number;
}

export interface FixtureCollision {
    vertices: ReadonlyArray<[number, number, number]>;
    polys: readonly FixturePoly[];
    /** each surface type's first word */
    surfaces: readonly number[];
    waterBoxes?: ReadonlyArray<{ x: number; y: number; z: number; xLength: number; zLength: number }>;
    /** each camera's setting, and where its words start */
    cameras?: ReadonlyArray<{ setting: number; at: number }> | undefined;
    cameraWords?: ReadonlyArray<[number, number, number]> | undefined;
}

export function collisionFile(col: FixtureCollision): Uint8Array {
    const b = new Bytes().header('LOCO').zeros(12);
    b.u32(col.vertices.length);
    for (const [x, y, z] of col.vertices) b.u16(x).u16(y).u16(z);
    b.u32(col.polys.length);
    for (const p of col.polys) {
        b.u16(p.surface);
        for (const v of p.vertices) b.u16(v);
        b.u16(0).u16(Math.round(p.normalY * 0x7fff)).u16(0).u16(0);
    }
    b.u32(col.surfaces.length);
    for (const w0 of col.surfaces) b.u32(0).u32(w0);
    const cameras = col.cameras ?? [{ setting: 0, at: 0 }];
    b.u32(cameras.length);
    for (const c of cameras) b.u16(c.setting).u16(0).u32(c.at);
    const words = col.cameraWords ?? [[0, 0, 0]];
    b.u32(words.length);
    for (const word of words) for (const v of word) b.u16(v);
    b.u32(col.waterBoxes?.length ?? 0);
    for (const w of col.waterBoxes ?? []) b.u16(w.x).u16(w.y).u16(w.z).u16(w.xLength).u16(w.zLength).zeros(4);
    return b.done();
}

/** A level square floor of two triangles, as collision vertices and polygons. */
export function squareFloor(
    x0: number,
    z0: number,
    size: number,
    y: number,
    first: number,
    surface = 0,
): { vertices: Array<[number, number, number]>; polys: FixturePoly[] } {
    return {
        vertices: [
            [x0, y, z0],
            [x0 + size, y, z0],
            [x0 + size, y, z0 + size],
            [x0, y, z0 + size],
        ],
        polys: [
            { surface, vertices: [first, first + 1, first + 2], normalY: 1 },
            { surface, vertices: [first, first + 2, first + 3], normalY: 1 },
        ],
    };
}

const ROOFTOP = 'scenes/nonmq/Z2_OKUJOU/';
/* MM's Door_Shutter, key-locked (type 4 in params bits 7-9), switch flag 0x3d; facing +x (90° in
 * rotY bits 7-15), at the gap between the rooms */
const ROOFTOP_LOCKED_DOOR: FixtureDoor = {
    front: 1,
    back: 0,
    id: 0x001e,
    pos: [1100, 0, 400],
    rotY: 90 << 7,
    params: (4 << 7) | 0x3d,
};
/** MM's entrance to South Clock Town, spawn 0 */
export const TO_SOUTH_CLOCK_TOWN = 0x6c << 9;

/**
 * A made-up Majora's Mask scene in the Clock Tower Rooftop's folder: two rooms side by side, a
 * pond in the second, an exit in the first's wall, an Owl Statue, a Piece of Heart and a Stray
 * Fairy, and between the rooms a key-locked shutter (Door_Shutter type 4, switch flag 0x3d) facing
 * +x, and a door out of the scene. Its files by archive path.
 */
export function rooftopScene(): Record<string, Uint8Array> {
    const room0 = squareFloor(0, 0, 1000, 0, 0);
    const room1 = squareFloor(1200, 0, 800, 0, 4);
    const pond = squareFloor(1300, 300, 200, -200, 8);
    const wall: Pick<FixtureCollision, 'vertices' | 'polys'> = {
        vertices: [
            [400, 0, 0],
            [600, 0, 0],
            [500, 150, 0],
        ],
        polys: [{ surface: 1, vertices: [12, 13, 14], normalY: 0 }],
    };
    const collision = collisionFile({
        vertices: [...room0.vertices, ...room1.vertices, ...pond.vertices, ...wall.vertices],
        polys: [...room0.polys, ...room1.polys, ...pond.polys, ...wall.polys],
        surfaces: [0, 1 << 8],
        waterBoxes: [{ x: 1250, y: 0, z: 250, xLength: 300, zLength: 300 }],
    });
    return {
        [`${ROOFTOP}Z2_OKUJOU`]: sceneFile({
            collision: `${ROOFTOP}Z2_OKUJOUCollisionHeader_000000`,
            rooms: [`${ROOFTOP}Z2_OKUJOU_room_00`, `${ROOFTOP}Z2_OKUJOU_room_01`],
            exits: [TO_SOUTH_CLOCK_TOWN],
            doors: [ROOFTOP_LOCKED_DOOR, { ...ROOFTOP_LOCKED_DOOR, front: 0, back: -1, pos: [500, 0, 0] }],
        }),
        [`${ROOFTOP}Z2_OKUJOUCollisionHeader_000000`]: collision,
        [`${ROOFTOP}Z2_OKUJOU_room_00`]: roomFile('mm', [
            { id: 0x0223, pos: [100, 0, 100], params: 0 },
            { id: 0x000e, pos: [300, 0, 300], params: 0x0506 },
        ]),
        [`${ROOFTOP}Z2_OKUJOU_room_00Vtx_000000`]: vtxFile([
            [0, 0, 0],
            [1000, 200, 1000],
        ]),
        [`${ROOFTOP}Z2_OKUJOU_room_01`]: roomFile('mm', [
            { id: 0x01b0, pos: [1700, 0, 700], params: 0 },
        ]),
        [`${ROOFTOP}Z2_OKUJOU_room_01Vtx_000000`]: vtxFile([
            [1200, -300, 0],
            [2000, 200, 800],
        ]),
    };
}
