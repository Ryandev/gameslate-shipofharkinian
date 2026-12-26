import { describe, expect, it } from 'vitest';
import type { Triangle } from './model.js';
import type { RgbaImage } from './otex.js';
import type { ZeldaResources } from './resources.js';
import { lightShare, withRimLight } from './rim-light.js';
import { renderToken } from './token.js';

type Rgb = readonly [number, number, number];
const SIZE = 32;
const [FROM, TO] = [10, 22];
const BLACK: Rgb = [0, 0, 0];
const RED: Rgb = [255, 0, 0];

/* a square on a clear ground, `rows` of its twelve rows in red */
function square(body: Rgb, rows = 0): RgbaImage {
    const pixels = new Uint8Array(SIZE * SIZE * 4);
    for (let y = FROM; y < TO; y++)
        for (let x = FROM; x < TO; x++) pixels.set([...(y < FROM + rows ? RED : body), 255], (y * SIZE + x) * 4);
    return { width: SIZE, height: SIZE, pixels };
}
const at = ({ pixels }: RgbaImage, x: number, y: number) => [...pixels.subarray((y * SIZE + x) * 4, (y * SIZE + x) * 4 + 4)];

describe('OOT-146, MM-149: a picture nearly all black has a pale edge', () => {
    it('round its outline, fading out, with the model itself as it was', () => {
        const black = square(BLACK, 1);
        const lit = withRimLight(black);
        for (let y = FROM; y < TO; y++) for (let x = FROM; x < TO; x++) expect(at(lit, x, y)).toEqual(at(black, x, y));
        expect([1, 2, 3, 4].map(d => at(lit, FROM - d, 16)[3])).toEqual([255, 255, 128, 0]);
        /* every side alike, and light enough to be told from the dark by the same measure */
        const beside = [at(lit, FROM - 1, 16), at(lit, TO, 16), at(lit, 16, FROM - 1), at(lit, 16, TO)];
        expect(new Set(beside.map(String)).size).toBe(1);
        const [r = 0, g = 0, b = 0] = beside[0] ?? [];
        expect(lightShare(square([r, g, b]))).toBe(1);
    });

    it('and none has it with a quarter of it light, nor one with nothing drawn', () => {
        const quarter = square(BLACK, 3);
        expect(lightShare(quarter)).toBe(0.25);
        expect(withRimLight(quarter)).toBe(quarter);
        expect(withRimLight(square(BLACK, 2))).not.toEqual(square(BLACK, 2));
        const clear = { width: SIZE, height: SIZE, pixels: new Uint8Array(SIZE * SIZE * 4) };
        expect(withRimLight(clear)).toBe(clear);
    });

    it('as every token drawn from a model does', () => {
        const flat = (v: number): Triangle => {
            const corner = (x: number, y: number) => ({ x, y, z: 0, s: 0, t: 0 });
            const v3 = [corner(0, 0), corner(100, 0), corner(0, 100)];
            return { v: v3, tex: null, tlut: null, prim: [v, v, v, 255] } as unknown as Triangle;
        };
        const res = { texture: () => null } as unknown as ZeldaResources;
        const colours = (v: number) => {
            const px = renderToken(res, [flat(v)])?.pixels ?? new Uint8Array();
            const found = new Set<string>();
            for (let i = 0; i < px.length; i += 4) if (px[i + 3]) found.add(String(px.subarray(i, i + 3)));
            return found.size;
        };
        /* black and its edge; grey alone */
        expect([colours(0), colours(200)]).toEqual([2, 1]);
    });
});
