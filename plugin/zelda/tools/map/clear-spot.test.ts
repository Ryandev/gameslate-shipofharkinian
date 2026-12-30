import type { MapLandmark } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { MARK_GAP, onClearSpot } from './clear-spot.js';

/* MM-160: a mark set beside one that is there already. */

const affine = { scale: 0.5, tx: 500, ty: 475 };
const pin = (x: number, z: number): MapLandmark => ({ id: 'p', label: 'P', world: [x, 3, z], kind: 'poi' });
const mark = (x: number, z: number, kind: MapLandmark['kind'] = 'npc') => ({ kind, world: [x, 0, z] as MapLandmark['world'] });
const put = (at: MapLandmark, marks: ReturnType<typeof mark>[], hasFloor: (w: MapLandmark['world']) => boolean = () => true) =>
    onClearSpot(at, { affine, marks, margin: 22, hasFloor }).world;
const STEP = MARK_GAP / affine.scale;

describe('onClearSpot', () => {
    it('leaves a mark with room round it alone, and one only a hidden reference point is under', () => {
        expect(put(pin(0, 0), [mark(STEP, 0)])).toEqual([0, 3, 0]);
        expect(put(pin(0, 0), [mark(0, 0, 'calibration')])).toEqual([0, 3, 0]);
    });

    it('goes to the first free side, then further out, at its own height', () => {
        expect(put(pin(0, 0), [mark(0, 0)])).toEqual([STEP, 3, 0]);
        expect(put(pin(0, 0), [mark(0, 0), mark(STEP, 0)])).toEqual([-STEP, 3, 0]);
    });

    it('keeps to its own floor where that is as near, and is never further off for it', () => {
        const westOnly = ([x, y]: MapLandmark['world']) => x < 0 && y === 3;
        expect(put(pin(0, 0), [mark(0, 0)], westOnly)).toEqual([-STEP, 3, 0]);
        const farWest = ([x]: MapLandmark['world']) => x === -2 * STEP;
        expect(put(pin(0, 0), [mark(0, 0)], farWest)).toEqual([STEP, 3, 0]);
        expect(put(pin(0, 0), [mark(0, 0)], () => false)).toEqual([STEP, 3, 0]);
    });

    it('never leaves the canvas', () => {
        const edge = (1000 - 30 - affine.tx) / affine.scale;
        expect(put(pin(edge, 0), [mark(edge, 0)])).toEqual([edge - STEP, 3, 0]);
    });

    it('stays where it is in a crowd that leaves no spot free', () => {
        const crowd = [-3, -2, -1, 0, 1, 2, 3].flatMap(x => [-3, -2, -1, 0, 1, 2, 3].map(z => mark(x * STEP, z * STEP)));
        expect(put(pin(0, 0), crowd)).toEqual([0, 3, 0]);
    });
});
