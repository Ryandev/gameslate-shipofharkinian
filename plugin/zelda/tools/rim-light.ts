import type { RgbaImage } from './otex.js';

/*
 * A model that is nearly all black is lost on the app's dark tiles and on a dark Map (Dark Link, the Bad Bat). Which
 * are is measured on the picture drawn, never named here: where too little of it is light enough to be told from the
 * dark, a pale edge is drawn round its outline, as a light behind it would. The model's own pixels stay as they are.
 */

/** Relative luminance (WCAG's, 0 to 1) from which a pixel is told from the dark behind it. */
const TOLD_FROM_DARK = 0.03;
/** Below this share of such pixels the picture is lost. The next darkest models keep well above it. */
const LOST_BELOW_SHARE = 0.25;
const EDGE_PX = 3;
const EDGE_COLOUR = [120, 138, 165] as const;

const linear = (v: number): number => (v <= 10 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);

/** The share of a picture's drawn pixels light enough to be told from a dark tile. */
export function lightShare({ pixels }: RgbaImage): number {
    let [drawn, light] = [0, 0];
    for (let at = 0; at < pixels.length; at += 4) {
        if (!pixels[at + 3]) continue;
        drawn++;
        const [r = 0, g = 0, b = 0] = pixels.subarray(at, at + 3);
        if (0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b) >= TOLD_FROM_DARK) light++;
    }
    return drawn === 0 ? 1 : light / drawn;
}

/** The distance in pixels from (x, y) to the nearest drawn one, or Infinity past the edge's reach. */
function toDrawn({ width, height, pixels }: RgbaImage, x: number, y: number): number {
    let nearest = Infinity;
    for (let dy = -EDGE_PX; dy <= EDGE_PX; dy++)
        for (let dx = -EDGE_PX; dx <= EDGE_PX; dx++) {
            const [nx, ny] = [x + dx, y + dy];
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            if (pixels[(ny * width + nx) * 4 + 3]) nearest = Math.min(nearest, Math.hypot(dx, dy));
        }
    return nearest;
}

/** The picture as it is, or with a pale edge round it when it would be lost on a dark tile. */
export function withRimLight(image: RgbaImage): RgbaImage {
    if (lightShare(image) >= LOST_BELOW_SHARE) return image;
    const pixels = image.pixels.slice();
    for (let y = 0; y < image.height; y++)
        for (let x = 0; x < image.width; x++) {
            const at = (y * image.width + x) * 4;
            if (image.pixels[at + 3]) continue;
            /* whole beside the model, half gone at the last pixel, so the line isn't stepped */
            const strength = Math.min(1, EDGE_PX + 0.5 - toDrawn(image, x, y));
            if (strength > 0) pixels.set([...EDGE_COLOUR, Math.round(255 * strength)], at);
        }
    return { ...image, pixels };
}
