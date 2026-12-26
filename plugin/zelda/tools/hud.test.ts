import { describe, expect, it } from 'vitest';
import { drawHud, type HudPiece } from './hud.js';
import type { RgbaImage } from './otex.js';

/* a texture of the same texels, given row by row as [red, green, blue, alpha] */
const image = (width: number, ...texels: ReadonlyArray<readonly number[]>): RgbaImage => ({
    width,
    height: texels.length / width,
    pixels: Uint8Array.from(texels.flat()),
});
const WHITE = [255, 255, 255, 255];
const BLACK = [0, 0, 0, 255];
const whole = image(1, WHITE);
const SCREEN = { width: 20, height: 10 };

/* the pieces on a grey picture twice the screen's size, and the colour at a place on that screen */
function drawn(...pieces: HudPiece[]) {
    const picture = { width: 40, height: 20, pixels: new Uint8Array(40 * 20 * 4).fill(100) };
    drawHud({ texture: () => null }, picture, SCREEN, pieces);
    return (x: number, y: number) => {
        const at = (Math.floor(y * 2) * 40 + Math.floor(x * 2)) * 4;
        return [...picture.pixels.subarray(at, at + 3)];
    };
}
const GREY = [100, 100, 100];

describe('OOT-143, MM-143: a piece of what the game draws over play', () => {
    it('fills its box, on the screen it is placed by, and nothing past it', () => {
        const at = drawn({ texture: whole, box: [4, 2, 6, 4], bright: [200, 40, 20] });
        for (const [x, y] of [[4, 2], [9.5, 5.5]] as const) expect(at(x, y)).toEqual([200, 40, 20]);
        for (const [x, y] of [[3.5, 3], [10, 3], [5, 1.5], [5, 6]] as const) expect(at(x, y)).toEqual(GREY);
    });

    it('takes one colour where its texture is white and the other where it is black', () => {
        const at = drawn({ texture: image(2, WHITE, BLACK), box: [0, 0, 8, 4], bright: [200, 40, 20], dark: [10, 20, 30] });
        expect(at(1, 1)).toEqual([200, 40, 20]);
        expect(at(7, 1)).toEqual([10, 20, 30]);
    });

    it('is a shape in one colour where its texture is brightness alone', () => {
        const at = drawn({ texture: image(2, WHITE, BLACK), box: [0, 0, 8, 4], bright: [200, 40, 20], shape: true });
        expect(at(1, 1)).toEqual([200, 40, 20]);
        expect(at(7, 1)).toEqual(GREY);
    });

    it('lets the picture through as far as it is see-through', () => {
        expect(drawn({ texture: whole, box: [0, 0, 4, 4], bright: [200, 0, 100], alpha: 0.5 })(1, 1)).toEqual([150, 50, 100]);
        expect(drawn({ texture: image(1, [255, 255, 255, 0]), box: [0, 0, 4, 4], bright: [200, 0, 100] })(1, 1)).toEqual(GREY);
    });

    it('is drawn again the other way round where only its left half is kept', () => {
        const at = drawn({ texture: image(2, WHITE, BLACK), box: [0, 0, 16, 4], bright: [255, 255, 255], mirrored: true });
        expect([at(0.5, 1), at(8, 1), at(15.5, 1)]).toEqual([[255, 255, 255], [0, 0, 0], [255, 255, 255]]);
    });

    it('turns clockwise about its place, and stops where it is cut', () => {
        /* above the middle, a quarter turn puts it on the right */
        const halves = drawn({ texture: image(2, WHITE, BLACK), box: [9, 0, 2, 2], bright: [255, 255, 255], turned: { by: Math.PI / 2, about: [10, 5] } });
        expect([halves(14, 4), halves(14, 5.5)]).toEqual([[255, 255, 255], [0, 0, 0]]);
        const piece: HudPiece = { texture: whole, box: [9, 0, 2, 2], bright: [255, 0, 0], turned: { by: Math.PI / 2, about: [10, 5] } };
        expect(drawn(piece)(14, 5)).toEqual([255, 0, 0]);
        expect(drawn(piece)(10, 1)).toEqual(GREY);
        const cut = drawn({ ...piece, bottom: 5 });
        expect([cut(14, 4.5), cut(14, 5)]).toEqual([[255, 0, 0], GREY]);
    });

    it('is refused by name when the archive has no such texture', () => {
        expect(() => drawn({ texture: 'a/gHeart', box: [0, 0, 1, 1], bright: [0, 0, 0] })).toThrow('a/gHeart is no texture in this archive');
    });
});
