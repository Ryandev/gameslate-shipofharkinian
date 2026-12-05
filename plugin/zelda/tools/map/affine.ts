import { pyRound } from '../../../shared/py.js';
import type { Extent } from './geometry.js';

/* World (x, z) → map (u, v) on the 1000×950 canvas: u = scale·x + tx, v = scale·z + ty. */

export const VIEW_W = 1000;
export const VIEW_H = 950;

const AVAIL_W = 840;
const AVAIL_H = 790;
/** A scene narrower than this (world units) is framed as if it were this wide. */
const MIN_SPAN = 40;
const CENTER_U = 500;
const CENTER_V = 495;
const DEFAULT_MARGIN = 28;

export interface Affine {
    scale: number;
    tx: number;
    ty: number;
}

/** x rounded to n decimal places, half to even on its exact value (as the published maps were). */
export const roundTo = (x: number, n: number): number => pyRound(x, n).value;

/** The largest scale at which the extent fits the canvas, centred. */
export function computeAffine({ xMin, xMax, zMin, zMax }: Extent): Affine {
    const spanX = Math.max(xMax - xMin, MIN_SPAN);
    const spanZ = Math.max(zMax - zMin, MIN_SPAN);
    const scale = roundTo(Math.min(AVAIL_W / spanX, AVAIL_H / spanZ), 5);
    return {
        scale,
        tx: roundTo(CENTER_U - scale * 0.5 * (xMax + xMin), 2),
        ty: roundTo(CENTER_V - scale * 0.5 * (zMax + zMin), 2),
    };
}

/** [scale, 0, tx, 0, scale, ty], as a map layer carries it. */
export const affineMatrix = (a: Affine): [number, number, number, number, number, number] => [
    a.scale,
    0,
    a.tx,
    0,
    a.scale,
    a.ty,
];

export const toU = (a: Affine, wx: number): number => a.scale * wx + a.tx;
export const toV = (a: Affine, wz: number): number => a.scale * wz + a.ty;

export function inBounds(a: Affine, wx: number, wz: number, margin = DEFAULT_MARGIN): boolean {
    const u = toU(a, wx);
    const v = toV(a, wz);
    return margin < u && u < VIEW_W - margin && margin < v && v < VIEW_H - margin;
}
