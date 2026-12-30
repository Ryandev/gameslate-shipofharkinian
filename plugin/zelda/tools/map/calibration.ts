import type { MapLandmark } from '@mabelguide/sdk';
import { inBounds, roundTo, toU, toV } from './affine.js';
import type { Affine } from './affine.js';
import type { RoomEntry } from './layers.js';
import { append } from '@mabelguide/sdk';

/*
 * Every layer carries three calibration landmarks spread as widely as possible over the canvas,
 * so the client can recover the world → map transform from the pins alone.
 */

export interface CalibrationPoint {
    x: number;
    y: number;
    z: number;
    label: string;
}

type Triple = [CalibrationPoint, CalibrationPoint, CalibrationPoint];

/** Below this triangle area (px²) a candidate set is too degenerate to calibrate from. */
const ROOM_CENTRE_MIN_AREA = 350;
const SECTOR_MIN_AREA = 250;
/** Below this u spread (px), pick the extremes along z instead of x. */
const MIN_U_SPREAD = 15;

function extreme(
    cands: readonly CalibrationPoint[],
    key: (p: CalibrationPoint) => number,
): CalibrationPoint {
    let best: CalibrationPoint | undefined;
    for (const c of cands) if (!best || key(c) < key(best)) best = c;
    if (!best) throw new Error('no calibration candidates');
    return best;
}

/**
 * The extremes along x (or z when x barely varies on screen) plus the candidate making the
 * largest triangle with them. Ties keep the first candidate.
 */
export function bestTriple(
    affine: Affine,
    cands: readonly CalibrationPoint[],
): { triple: Triple; area: number } | undefined {
    if (cands.length < 3) return undefined;
    let c0 = extreme(cands, p => p.x);
    let c1 = extreme(cands, p => -p.x);
    if (Math.abs(affine.scale * (c1.x - c0.x)) < MIN_U_SPREAD) {
        c0 = extreme(cands, p => p.z);
        c1 = extreme(cands, p => -p.z);
    }
    const [u0, v0] = [toU(affine, c0.x), toV(affine, c0.z)];
    const [u1, v1] = [toU(affine, c1.x), toV(affine, c1.z)];
    let best = c0;
    let bestArea = -1;
    for (const c of cands) {
        const uc = toU(affine, c.x);
        const vc = toV(affine, c.z);
        const area = 0.5 * Math.abs((u1 - u0) * (vc - v0) - (uc - u0) * (v1 - v0));
        if (area > bestArea) [best, bestArea] = [c, area];
    }
    return { triple: [c0, c1, best], area: bestArea };
}

function sectorPoints(affine: Affine, rooms: readonly RoomEntry[]): CalibrationPoint[] {
    const out: CalibrationPoint[] = [];
    for (const [r, room] of rooms) {
        for (const [vx, vz] of room.loops.flat()) {
            if (inBounds(affine, vx, vz)) out.push({ x: vx, y: room.medY, z: vz, label: `Sector R${r}` });
        }
    }
    return out;
}

function fixedTriple(affine: Affine, refY: number): Triple {
    const { scale, tx, ty } = affine;
    const point = (u: number, v: number, label: string): CalibrationPoint => ({
        x: (u - tx) / scale,
        y: refY,
        z: (v - ty) / scale,
        label,
    });
    return [
        point(350, 350, 'Sector A'),
        point(650, 350, 'Sector B'),
        point(500, 650, 'Sector C'),
    ];
}

export interface CalibrationInput {
    affine: Affine;
    layerRooms: readonly number[];
    /** every room of the scene with floors, in room order */
    rooms: readonly RoomEntry[];
    /** median height of the lowest room, if any */
    refY: number;
}

/** Room centres, then this layer's floor corners, then any room's, then a fixed triangle. */
export function pickCalibrationTriple({ affine, layerRooms, rooms, refY }: CalibrationInput): Triple {
    const byId = new Map(rooms);
    const layerEntries = layerRooms.flatMap((r): RoomEntry[] => {
        const room = byId.get(r);
        return room ? [[r, room]] : [];
    });
    const pts: CalibrationPoint[] = layerEntries
        .filter(([, room]) => inBounds(affine, room.cx, room.cz))
        .map(([r, room]) => ({ x: room.cx, y: room.medY, z: room.cz, label: `Room ${r}` }));
    let found = bestTriple(affine, pts);
    if (!found || found.area < ROOM_CENTRE_MIN_AREA) {
        append(pts, sectorPoints(affine, layerEntries));
        found = bestTriple(affine, pts);
    }
    if (!found || found.area < SECTOR_MIN_AREA) {
        append(pts, sectorPoints(affine, rooms));
        found = bestTriple(affine, pts);
    }
    if (!found || found.area < SECTOR_MIN_AREA) return fixedTriple(affine, refY);
    return found.triple;
}

export const calibrationLandmarks = (triple: Triple): MapLandmark[] =>
    triple.map((p, i) => ({
        id: `ref_${i}`,
        label: p.label,
        world: [roundTo(p.x, 1), roundTo(p.y, 1), roundTo(p.z, 1)],
        kind: 'calibration',
        spoilerFree: false,
    }));
