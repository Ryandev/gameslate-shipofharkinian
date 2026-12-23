import { describe, expect, it } from 'vitest';
import { computeAffine, inBounds } from './affine.js';
import { bestTriple, calibrationLandmarks, pickCalibrationTriple } from './calibration.js';
import type { CalibrationPoint } from './calibration.js';
import type { RoomGeom } from './geometry.js';

const IDENTITY_ISH = computeAffine({ xMin: -100, xMax: 100, zMin: -50, zMax: 50 });

describe('computeAffine', () => {
    it('fits the wider axis into the 840×790 drawing area, centred', () => {
        expect(IDENTITY_ISH).toEqual({ scale: 4.2, tx: 500, ty: 495 });
    });

    it('clamps tiny spans to 40 world units', () => {
        expect(computeAffine({ xMin: 0, xMax: 10, zMin: 0, zMax: 10 })).toEqual({
            scale: 19.75,
            tx: 401.25,
            ty: 396.25,
        });
    });

    it('keeps points strictly inside the margin', () => {
        expect(inBounds(IDENTITY_ISH, 0, 0)).toBe(true);
        expect(inBounds(IDENTITY_ISH, (972 - 500) / 4.2, 0)).toBe(false);
    });
});

const pt = (x: number, z: number, label = `${x},${z}`): CalibrationPoint => ({ x, y: 0, z, label });

describe('bestTriple', () => {
    it('needs three candidates', () => {
        expect(bestTriple(IDENTITY_ISH, [pt(0, 0), pt(1, 1)])).toBeUndefined();
    });

    it('takes the x extremes and the point making the largest triangle', () => {
        const found = bestTriple(IDENTITY_ISH, [
            pt(0, 0),
            pt(-50, 0),
            pt(50, 0),
            pt(0, 40),
            pt(0, -10),
        ]);
        expect(found?.triple.map(p => p.label)).toEqual(['-50,0', '50,0', '0,40']);
    });

    it('breaks ties by keeping the first candidate', () => {
        const found = bestTriple(IDENTITY_ISH, [
            pt(-50, 0, 'a'),
            pt(-50, 5, 'b'),
            pt(50, 0, 'c'),
            pt(50, 5, 'd'),
            pt(0, 20, 'e'),
            pt(0, -20, 'f'),
        ]);
        expect(found?.triple.map(p => p.label)).toEqual(['a', 'c', 'e']);
    });

    it('switches to z extremes when x barely spreads on screen', () => {
        const found = bestTriple(IDENTITY_ISH, [pt(0, -40), pt(1, 40), pt(2, 0)]);
        expect(found?.triple.map(p => p.label)).toEqual(['0,-40', '1,40', '2,0']);
    });
});

describe('pickCalibrationTriple', () => {
    const room = (cx: number, cz: number, loops: RoomGeom['loops'] = []): RoomGeom => ({
        cells: new Set(),
        loops,
        medY: 10,
        ownMedY: 10,
        minY: 0,
        maxY: 20,
        cx,
        cz,
        extent: { xMin: cx, xMax: cx, zMin: cz, zMax: cz },
    });

    it('falls back to a fixed on-screen triangle when nothing spreads far enough', () => {
        const triple = pickCalibrationTriple({
            affine: IDENTITY_ISH,
            layerRooms: [0],
            rooms: [[0, room(0, 0)]],
            refY: 10,
        });
        const landmarks = calibrationLandmarks(triple);
        expect(landmarks.map(l => l.label)).toEqual(['Sector A', 'Sector B', 'Sector C']);
        expect(landmarks[0]?.world).toEqual([-35.7, 10, -34.5]);
    });

    it('uses room centres when they span a big enough triangle', () => {
        const triple = pickCalibrationTriple({
            affine: IDENTITY_ISH,
            layerRooms: [0, 1, 2],
            rooms: [
                /* corners spread wider than the centres, which still win */
                [0, room(-50, 0, [[[-90, -45], [90, -45], [0, 45]]])],
                [1, room(50, 0)],
                [2, room(0, 40)],
            ],
            refY: 10,
        });
        expect(triple.map(p => p.label)).toEqual(['Room 0', 'Room 1', 'Room 2']);
    });

    it('passes over room centres spanning too thin a triangle', () => {
        const triple = pickCalibrationTriple({
            affine: IDENTITY_ISH,
            layerRooms: [0, 1, 2],
            rooms: [
                [0, room(-50, 0, [[[-60, -40], [60, -40], [0, 45]]])],
                [1, room(50, 0)],
                [2, room(0, 0.3)],
            ],
            refY: 10,
        });
        expect(triple.map(p => p.label)).toEqual(['Sector R0', 'Sector R0', 'Sector R0']);
    });

    it("then the layer's floor corners", () => {
        const triple = pickCalibrationTriple({
            affine: IDENTITY_ISH,
            layerRooms: [0],
            rooms: [[0, room(0, 0, [[[-50, 0], [50, 0], [0, 40]]])]],
            refY: 10,
        });
        expect(triple.map(p => [p.label, p.x, p.z])).toEqual([
            ['Sector R0', -50, 0],
            ['Sector R0', 50, 0],
            ['Sector R0', 0, 40],
        ]);
    });

    it('takes floor corners past the sandbox call-argument limit (65535)', () => {
        /* 300,000 corners, all but the last three on the room's centre */
        const corners: Array<[number, number]> = Array.from({ length: 300_000 }, () => [0, 0]);
        corners.push([-50, 0], [50, 0], [0, 40]);
        const triple = pickCalibrationTriple({
            affine: IDENTITY_ISH,
            layerRooms: [0],
            rooms: [[0, room(0, 0, [corners])]],
            refY: 10,
        });
        expect(triple.map(p => [p.x, p.z])).toEqual([
            [-50, 0],
            [50, 0],
            [0, 40],
        ]);
    });
});
