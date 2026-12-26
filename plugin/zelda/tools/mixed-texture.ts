import { run, SECOND_AT, SHADE_AT, TEXEL_AT, type Combiner } from './combiner.js';
import { texelAt } from './map-pixel.js';
import type { RgbaImage } from './otex.js';
import type { Texture } from './resources.js';
import type { SceneTriangle } from './scene.js';

/*
 * A see-through surface in the tilted map: the app's shader only multiplies a texture by a vertex's colour,
 * so a surface that is more than that brings its texture already mixed.
 */

const OUT = new Float64Array(4);
const PROBE = [0.5, 0.25, 0.75, 0.375];
const CLOSE = 0.01;

/** Whether its colour and alpha are its texture's times something, all the shader can do. */
export function isProduct(c: Combiner, hasSecond: boolean): boolean {
    if (c.second && hasSecond) return false;
    const { inputs } = c;
    inputs.fill(1, TEXEL_AT, SECOND_AT + 4);
    inputs.fill(0.7, SHADE_AT, SHADE_AT + 4);
    run(c, OUT);
    const white = [...OUT];
    inputs.set(PROBE, TEXEL_AT);
    inputs.set(PROBE, SECOND_AT);
    run(c, OUT);
    return PROBE.every((p, i) => (i < 3 && !c.ownColour) || Math.abs((OUT[i] ?? 0) - (white[i] ?? 0) * p) < CLOSE);
}

/** A texture's mean texel, each channel from 0 to 1. */
export function meanTexel({ pixels }: RgbaImage): number[] {
    const sum = [0, 0, 0, 0];
    for (let i = 0; i < pixels.length; i++) sum[i % 4] = (sum[i % 4] ?? 0) + (pixels[i] ?? 0);
    return sum.map(s => s / (pixels.length / 4) / 255);
}

/** The texture as the surface's combiner turns it out, unshaded. The second texture repeats with the first. */
export function mixedTexture(c: Combiner, t: SceneTriangle, first: Texture, second: Texture | null): RgbaImage {
    const { width, height, pixels } = first.image;
    const out = pixels.slice();
    const { inputs } = c;
    inputs.fill(1, SHADE_AT, SHADE_AT + 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const at = (y * width + x) * 4;
            for (let i = 0; i < 4; i++) inputs[TEXEL_AT + i] = (pixels[at + i] ?? 0) / 255;
            const base = { s: ((x + 0.5) / width) * first.width + t.uls, t: ((y + 0.5) / height) * first.height + t.ult };
            const at1 = second ? texelAt(second, base, { s: t.uls1, t: t.ult1 }, [t.cms1, t.cmt1]) : at;
            const from = second ? second.image.pixels : pixels;
            for (let i = 0; i < 4; i++) inputs[SECOND_AT + i] = (from[at1 + i] ?? 0) / 255;
            run(c, OUT);
            for (let i = c.ownColour ? 0 : 3; i < 4; i++) out[at + i] = Math.round((OUT[i] ?? 0) * 255);
        }
    }
    return { width, height, pixels: out };
}
