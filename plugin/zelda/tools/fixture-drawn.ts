import type { InputFile } from '@mabelguide/sdk';
import { zipSync } from 'fflate';
import type { ZeldaGame } from './icons.js';
import { lusCrc64Halves } from './lus-crc64.js';
import {
    collisionFile,
    roomFile,
    sceneFile,
    type FixtureActor,
    type FixtureCollision,
} from './map/fixture-scene.js';
import { ZeldaResources } from './resources.js';

/*
 * Hand-made scenes the game would draw (no game data): one room with its display lists, vertices,
 * textures and painted pictures, in an archive of the ports' layout. Only tests import this.
 */

export type Place = [number, number, number];
export type FixtureTriangle = [Place, Place, Place];

/** Triangles drawn alike: with a texture of one colour, or in a plain colour. */
export interface FixtureShape {
    tris: readonly FixtureTriangle[];
    texel?: [number, number, number];
    /** its texture's first texel, when another colour */
    corner?: [number, number, number];
    plain?: [number, number, number];
    /** the commands it is drawn by, before its colour: a render mode, a combiner */
    drawnBy?: readonly number[];
    /** its primitive colour's alpha */
    alpha?: number;
}

type Inputs = readonly [a: number, b: number, c: number, d: number];
/** The colour combiner's command (gDPSetCombineLERP): two cycles of the colour's inputs, and of the alpha's. */
export const combine = (colour: readonly [Inputs, Inputs], alpha: readonly [Inputs, Inputs]): number[] => {
    const [[a0, b0, c0, d0], [a1, b1, c1, d1]] = colour;
    const [[e0, f0, g0, h0], [e1, f1, g1, h1]] = alpha;
    return [
        (0xfc000000 | (a0 << 20) | (c0 << 15) | (e0 << 12) | (g0 << 9) | (a1 << 5) | c1) >>> 0,
        ((b0 << 28) | (b1 << 24) | (e1 << 21) | (g1 << 18) | (d0 << 15) | (f0 << 12) | (h0 << 9) | (d1 << 6) | (f1 << 3) | h1) >>> 0,
    ];
};
/** The render mode's command (gDPSetRenderMode) with these bits. */
export const renderMode = (bits: number): number[] => [0xe200001c, bits];

export interface FixtureFloor {
    tris: readonly FixtureTriangle[];
    /** the surface's first word: an exit, a void */
    surface?: number;
}

export interface DrawnScene {
    sceneKey: string;
    floors: readonly FixtureFloor[];
    shapes: readonly FixtureShape[];
    actors?: readonly FixtureActor[];
    start?: Place;
    exits?: readonly number[];
    cameras?: FixtureCollision['cameras'];
    cameraWords?: FixtureCollision['cameraWords'];
    waterBoxes?: FixtureCollision['waterBoxes'];
    /** the room's painted pictures, each a JPEG */
    pictures?: readonly Uint8Array[];
    /** more files, by archive path */
    more?: Record<string, Uint8Array>;
}

/** A level rectangle facing up. */
export function level([x0, x1]: [number, number], [z0, z1]: [number, number], y: number): FixtureTriangle[] {
    return [
        [[x0, y, z0], [x0, y, z1], [x1, y, z1]],
        [[x0, y, z0], [x1, y, z1], [x1, y, z0]],
    ];
}

function resource(magic: string, body: number): { raw: Uint8Array; view: DataView } {
    const raw = new Uint8Array(64 + body);
    raw.set(Buffer.from(magic, 'latin1'), 4);
    return { raw, view: new DataView(raw.buffer) };
}

const VERTEX_BYTES = 16;
function verticesFile(points: readonly Place[]): Uint8Array {
    const { raw, view } = resource('RRAO', 8 + points.length * VERTEX_BYTES);
    view.setUint32(68, points.length, true);
    points.forEach((p, i) => {
        const at = 72 + i * VERTEX_BYTES;
        p.forEach((v, k) => view.setInt16(at + k * 2, v, true));
        raw.fill(255, at + 12, at + 16);
    });
    return raw;
}

const TEXTURE_SIDE = 4;
/** An RGBA32 texture of one colour, but for its first texel. */
export function textureFile([r, g, b]: readonly [number, number, number], corner = [r, g, b]): Uint8Array {
    const texels = TEXTURE_SIDE * TEXTURE_SIDE;
    const { raw, view } = resource('XETO', 16 + texels * 4);
    [1, TEXTURE_SIDE, TEXTURE_SIDE, texels * 4].forEach((v, i) => view.setUint32(64 + i * 4, v, true));
    for (let i = 0; i < texels; i++) raw.set([r, g, b, 255], 80 + i * 4);
    raw.set(corner, 80);
    return raw;
}

/** A display list drawing whole triangles from one vertex file. */
export function listFile(vertices: string, triangles: number, look: { texture?: string } & Pick<FixtureShape, 'plain' | 'drawnBy' | 'alpha'>): Uint8Array {
    const words: number[] = [];
    if (look.texture) words.push(0x20000000, 0, ...lusCrc64Halves(look.texture), 0xf3000000, 0);
    const [r, g, b] = look.plain ?? [255, 255, 255];
    words.push(...(look.drawnBy ?? []));
    words.push(0xfa000000, ((r << 24) | (g << 16) | (b << 8) | (look.alpha ?? 255)) >>> 0);
    for (let i = 0; i < triangles; i++) {
        words.push(0x32000000 | (3 << 12) | 6, i * 3 * VERTEX_BYTES, ...lusCrc64Halves(vertices));
        words.push(0x05000204, 0);
    }
    words.push(0xdf000000, 0);
    const { raw, view } = resource('TLDO', 8 + words.length * 4);
    words.forEach((w, i) => view.setUint32(72 + i * 4, w >>> 0, true));
    return raw;
}

/** Shapes as files: `name` gives each its display list's path. */
export function shapeFiles(shapes: readonly FixtureShape[], name: (i: number) => string): Record<string, Uint8Array> {
    const files: Record<string, Uint8Array> = {};
    shapes.forEach(({ tris, texel, corner, plain, drawnBy, alpha }, i) => {
        const [list, vertices, texture] = [name(i), name(i).replace(/DL(?=_|$)/, 'Vtx'), `${name(i)}_texture`];
        files[vertices] = verticesFile(tris.flat());
        if (texel) files[texture] = textureFile(texel, corner);
        files[list] = listFile(vertices, tris.length, { plain, drawnBy, alpha, ...(texel ? { texture } : {}) });
    });
    return files;
}

/** The up part of a triangle's normal, as its collision keeps it. */
function normalYOf([a, b, c]: FixtureTriangle): number {
    const [u, v] = [b.map((p, k) => p - (a[k] ?? 0)), c.map((p, k) => p - (a[k] ?? 0))];
    const [ux = 0, uy = 0, uz = 0] = u;
    const [vx = 0, vy = 0, vz = 0] = v;
    const ny = uz * vx - ux * vz;
    return ny / Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx);
}

/** The scene's files, by archive path. */
function filesOf(game: ZeldaGame, scene: DrawnScene): Record<string, Uint8Array> {
    const dir = `scenes/${game === 'mm' ? 'nonmq' : 'shared'}/${scene.sceneKey}/`;
    const room = `${dir}${scene.sceneKey.replace(/_scene$/, '')}_room_0`;
    const listOf = (i: number) => `${room}DL_00${String(i).padStart(4, '0')}`;
    const vertices: Place[] = [];
    const polys = scene.floors.flatMap(({ tris }, surface) =>
        tris.map(t => {
            const at = vertices.push(...t) - 3;
            const corners: Place = [at, at + 1, at + 2];
            return { surface, vertices: corners, normalY: normalYOf(t) };
        }),
    );
    return {
        [`${dir}${scene.sceneKey}`]: sceneFile({
            collision: `${dir}collision`,
            rooms: [room],
            exits: scene.exits ?? [],
            start: scene.start,
        }),
        [`${dir}collision`]: collisionFile({
            vertices,
            polys,
            surfaces: scene.floors.map(f => f.surface ?? 0),
            cameras: scene.cameras,
            cameraWords: scene.cameraWords,
            ...(scene.waterBoxes ? { waterBoxes: scene.waterBoxes } : {}),
        }),
        [room]: roomFile(game, scene.actors ?? [], [], {
            lists: scene.shapes.map((_, i) => listOf(i)),
            pictures: (scene.pictures ?? []).map((_, i) => `${dir}picture_${i}`),
        }),
        ...Object.fromEntries((scene.pictures ?? []).map((jpeg, i) => {
            const { raw } = resource('GEBO', 4 + jpeg.length);
            raw.set(jpeg, 68);
            return [`${dir}picture_${i}`, raw];
        })),
        ...shapeFiles(scene.shapes, listOf),
        ...scene.more,
    };
}

export function drawnArchive(game: ZeldaGame, scene: DrawnScene): InputFile {
    const bytes = zipSync(filesOf(game, scene));
    return { name: `${game}.o2r`, size: bytes.length, read: (o, n) => bytes.slice(o, o + n) };
}

export function drawnResources(game: ZeldaGame, scene: DrawnScene): ZeldaResources {
    const file = drawnArchive(game, scene);
    return ZeldaResources.open([file], game, file);
}
