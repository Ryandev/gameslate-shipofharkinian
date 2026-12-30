import { Reader } from './reader.js';
import { Bytes } from '@mabelguide/sdk';

/*
 * A scene's collision header (O2R "LOCO"), as the ports' resource factories read it: after the
 * 64-byte resource header, the bounds (6 × s16), then counted tables of vertices (3 × s16),
 * polygons (16 bytes), surface types (two u32, stored data[1] first), camera data, camera
 * positions and water boxes.
 */

const RESOURCE_HEADER_BYTES = 64;
const LOCO = 'LOCO';
const VERTEX_INDEX_MASK = 0x1fff;
/* polygon normals are s16 fixed point, 1.0 = 0x7FFF */
const NORMAL_ONE = 0x7fff;

export interface Vec3 {
    x: number;
    y: number;
    z: number;
}

export interface CollisionPoly {
    /** index into the surface types */
    type: number;
    vertices: [number, number, number];
    /** the normal's y, -1 to 1 */
    normalY: number;
}

export interface WaterBox {
    xMin: number;
    ySurface: number;
    zMin: number;
    xLength: number;
    zLength: number;
}

/** A camera the scene sets: its kind, and where its settings start in the camera positions. */
export interface SceneCamera {
    setting: number;
    at: number;
}

export interface Collision {
    vertices: Vec3[];
    polys: CollisionPoly[];
    /** each surface type's first word (data[0]: exit index, wall type, floor property, …) */
    surfaces: number[];
    waterBoxes: WaterBox[];
}

/** A scene's whole collision file: its shapes, and the cameras kept with them. */
export interface SceneCollision extends Collision {
    cameras: SceneCamera[];
    /** the cameras' settings, three words at a time: a place, a turn or a list of numbers */
    cameraWords: Vec3[];
}

/** The polygon's exit index into the scene's exit list (0: none). */
export const exitIndexOf = (surface: number): number => (surface >>> 8) & 0x1f;
/** What kind of wall the polygon is, to Link (2: a ladder, 4: one he climbs; 0: plain). */
export const wallTypeOf = (surface: number): number => (surface >>> 21) & 0x1f;
/** The floor property (12: a void-out floor). */
export const floorPropertyOf = (surface: number): number => (surface >>> 26) & 0xf;
export const FLOOR_PROPERTY_VOID = 12;

function readVertex(r: Reader): Vec3 {
    const x = r.i16();
    const y = r.i16();
    return { x, y, z: r.i16() };
}

function readPoly(r: Reader, vertexCount: number): CollisionPoly {
    const type = r.u16();
    const vertices: [number, number, number] = [
        r.u16() & VERTEX_INDEX_MASK,
        r.u16() & VERTEX_INDEX_MASK,
        r.u16() & VERTEX_INDEX_MASK,
    ];
    r.skip(2);
    const normalY = r.i16() / NORMAL_ONE;
    r.skip(4);
    if (vertices.some(v => v >= vertexCount)) throw new Error('a polygon names a missing vertex');
    return { type, vertices, normalY };
}

function readSurfaces(r: Reader): number[] {
    const out: number[] = [];
    for (let n = r.u32(); n > 0; n--) {
        r.u32();
        out.push(r.u32());
    }
    return out;
}

function readWaterBox(r: Reader): WaterBox {
    const xMin = r.i16();
    const ySurface = r.i16();
    const zMin = r.i16();
    const xLength = r.i16();
    const zLength = r.i16();
    r.skip(4);
    return { xMin, ySurface, zMin, xLength, zLength };
}

function readCamera(r: Reader): SceneCamera {
    const setting = r.u16();
    r.skip(2);
    return { setting, at: r.i32() };
}

export function readCollision(bytes: Uint8Array): SceneCollision {
    if (new Bytes(bytes).toString('latin1', 4, 8) !== LOCO) {
        throw new Error('not a collision header (LOCO)');
    }
    const r = new Reader(bytes, RESOURCE_HEADER_BYTES);
    r.skip(12);
    const vertices = Array.from({ length: r.u32() }, () => readVertex(r));
    const polys = Array.from({ length: r.u32() }, () => readPoly(r, vertices.length));
    const surfaces = readSurfaces(r);
    const cameras = Array.from({ length: r.u32() }, () => readCamera(r));
    const cameraWords = Array.from({ length: r.i32() }, () => readVertex(r));
    const waterBoxes = Array.from({ length: r.i32() }, () => readWaterBox(r));
    if (!r.done) throw new Error(`collision ends at ${r.at} of ${bytes.length} bytes`);
    if (polys.some(p => p.type >= surfaces.length)) {
        throw new Error('a polygon names a missing surface type');
    }
    return { vertices, polys, surfaces, waterBoxes, cameras, cameraWords };
}
