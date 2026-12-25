import { describe, expect, it } from 'vitest';
import { jpegOf, type ColourAt } from './fixture-jpeg.js';
import { decodeJpeg } from './jpeg.js';

/* smooth, and different along each axis and in each colour, so a swapped row, column or plane shows */
const slopes: ColourAt = (x, y) => [40 + x * 3, 200 - y * 3, 60 + x + y];

/* the farthest any colour of the picture lies from what went in */
function farthest(jpeg: Uint8Array, width: number, height: number, colourAt: ColourAt): number {
    const { pixels, ...size } = decodeJpeg(jpeg);
    expect(size).toEqual({ width, height });
    let far = 0;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            colourAt(x, y).forEach((v, k) => (far = Math.max(far, Math.abs(v - (pixels[(y * width + x) * 4 + k] ?? -999)))));
        }
    }
    return far;
}

describe('decodeJpeg (OOT-43)', () => {
    it('gives back the picture, one not a whole number of blocks wide too', () => {
        expect(farthest(jpegOf(48, 32, slopes), 48, 32, slopes)).toBeLessThan(9);
        expect(farthest(jpegOf(43, 21, slopes), 43, 21, slopes)).toBeLessThan(9);
    });

    it('reads one with restart markers, and one with bytes after its end', () => {
        const jpeg = jpegOf(48, 32, slopes, 2);
        expect(farthest(jpeg, 48, 32, slopes)).toBeLessThan(9);
        expect(decodeJpeg(Uint8Array.from([...jpeg, 7, 7, 7]))).toEqual(decodeJpeg(jpeg));
    });

    it('keeps a hard edge, whose codes run over long gaps', () => {
        const edge: ColourAt = x => (x % 16 < 5 ? [20, 20, 20] : [230, 230, 230]);
        expect(farthest(jpegOf(32, 16, edge), 32, 16, edge)).toBeLessThan(6);
    });

    it('refuses what is no baseline JPEG, and one cut short', () => {
        const jpeg = jpegOf(48, 32, slopes);
        expect(() => decodeJpeg(new Uint8Array(20))).toThrow(/not a JPEG/);
        expect(() => decodeJpeg(jpeg.subarray(0, jpeg.length - 60))).toThrow(/ends inside/);
        const progressive = jpeg.slice();
        progressive[progressive.findIndex((b, i) => b === 0xff && progressive[i + 1] === 0xc0) + 1] = 0xc2;
        expect(() => decodeJpeg(progressive)).toThrow(/kind c2/);
    });
});
