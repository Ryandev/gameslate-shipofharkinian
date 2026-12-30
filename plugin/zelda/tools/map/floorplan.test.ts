import { FloorplanDrawingSchema, floorplanToSvg } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { layerDrawing, loopPath, mix } from './floorplan.js';

const affine = { scale: 0.5, tx: 100, ty: 50 };
const square = (x: number): Array<[number, number]> => [
    [x, 0],
    [x + 100, 0],
    [x + 100, 100],
    [x, 100],
];

describe('mix', () => {
    it('lays a colour at an opacity over another', () => {
        expect(mix('#ffffff', 0.5, '#000000')).toBe('#808080');
        expect(mix('#0a192f', 0.55, '#090d16')).toBe('#0a1424');
        expect(mix('#123456', 1, '#000000')).toBe('#123456');
    });
});

describe('loopPath', () => {
    it('draws a loop in map units, to a tenth', () => {
        expect(loopPath(affine, [[0, 0], [10.13, 0], [0, -3]])).toBe('M100,50L105.1,50L100,48.5Z');
    });
});

describe('layerDrawing', () => {
    const drawing = layerDrawing({
        affine,
        waterLoops: [square(500)],
        ghostRooms: [[square(200)], []],
        rooms: [[square(0), square(25).map(([x, z]) => [x / 2, z / 2])]],
    });

    it('is a valid floorplan: grid, then water, ghosts and rooms, each filled then outlined', () => {
        expect(FloorplanDrawingSchema.parse(drawing)).toEqual(drawing);
        expect(drawing.layers.map(l => [l.fill ?? null, l.stroke ?? null, l.paths.length])).toEqual([
            [null, '#131c2e', 25],
            ['#0a1424', null, 1],
            [null, '#1e3a5f', 1],
            ['#0c121d', null, 1],
            [null, '#1c2a42', 1],
            ['#13263e', null, 1],
            [null, '#38bdf8', 1],
        ]);
    });

    it("draws a room's loops as one even-odd shape, so its holes stay open", () => {
        const rooms = drawing.layers[5];
        expect(rooms?.fillRule).toBe('evenodd');
        expect(rooms?.paths[0]?.match(/M/g)).toHaveLength(2);
        expect(floorplanToSvg(FloorplanDrawingSchema.parse(drawing))).toContain('fill-rule="evenodd"');
    });

    it('leaves out water and ghosts when there are none', () => {
        const bare = layerDrawing({ affine, waterLoops: [], ghostRooms: [], rooms: [[square(0)]] });
        expect(bare.layers).toHaveLength(3);
    });
});
