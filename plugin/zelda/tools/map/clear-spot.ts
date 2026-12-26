import type { MapLandmark } from '@gameslate/sdk';
import { inBounds, roundTo, toU, toV } from './affine.js';
import type { Affine } from './affine.js';

/* A mark put beside the one that is already where it belongs: a person's own, and what they give. */

/** Two marks nearer than this (canvas px) are drawn one over the other. */
export const MARK_GAP = 36;
const RINGS = 3;
/* right, left, below, above, then the corners between */
const WAYS: readonly (readonly [number, number])[] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
];

interface Canvas {
    affine: Affine;
    /** the marks already on it */
    marks: readonly Pick<MapLandmark, 'kind' | 'world'>[];
    /** how far from the canvas's edge a mark stays */
    margin: number;
}

/**
 * The pin where it is, or as near as leaves every other mark clear; where it is when no spot near it is free
 * (a crowd): a mark over another still says more than none.
 */
export function onClearSpot(pin: MapLandmark, { affine, marks, margin }: Canvas): MapLandmark {
    const [x, y, z] = pin.world;
    const drawn = marks.filter(m => m.kind !== 'calibration').map(m => m.world);
    const isClear = (cx: number, cz: number) =>
        drawn.every(([mx, , mz]) => Math.hypot(toU(affine, mx) - toU(affine, cx), toV(affine, mz) - toV(affine, cz)) >= MARK_GAP - 1);
    if (isClear(x, z)) return pin;
    const step = MARK_GAP / affine.scale;
    const spots = Array.from({ length: RINGS }, (_, ring) =>
        WAYS.map(([dx, dz]) => [roundTo(x + dx * step * (ring + 1), 1), roundTo(z + dz * step * (ring + 1), 1)] as const),
    ).flat();
    const free = spots.find(([cx, cz]) => inBounds(affine, cx, cz, margin) && isClear(cx, cz));
    return free ? { ...pin, world: [free[0], y, free[1]] } : pin;
}
