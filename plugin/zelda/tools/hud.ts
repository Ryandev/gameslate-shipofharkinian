import type { RgbaImage } from './otex.js';
import type { ZeldaResources } from './resources.js';

/*
 * What a game draws over play, laid on a picture: each piece the player's own texture (a pack's, where they
 * have one), where the game's code puts it and in the colours it gives it.
 */

type Rgb = readonly [number, number, number];

export interface HudPiece {
    /** by its path in the archive, or a shape of our own */
    texture: string | RgbaImage;
    /** left, top, width and height on the game's own screen (`HudScreen`) */
    box: readonly [number, number, number, number];
    /** the colour a white texel takes, and a black one (black, unless given) */
    bright: Rgb;
    dark?: Rgb;
    /** how much of it shows through, from 0 to 1 */
    alpha?: number;
    /** a texture of brightness alone, drawn as a shape in `bright` */
    shape?: true;
    /** its left half, drawn again the other way round */
    mirrored?: true;
    /** turned clockwise by this many radians about a place on the screen */
    turned?: { by: number; about: readonly [number, number] };
    /** nothing of it is drawn below this */
    bottom?: number;
}

/** The game's screen, in the units its code places things in. */
export interface HudScreen {
    width: number;
    height: number;
}

/* a pack's texture is fitted to this first: the largest piece is under half of it on the picture */
const TEXTURE_PX = 256;

interface Texel {
    colour: [number, number, number];
    alpha: number;
}

/** The texture's colour at a place in it (0 to 1 each way), between its four nearest texels; its edges run on. */
function between({ width: w, height: h, pixels }: RgbaImage, across: number, down: number, shape: boolean): Texel {
    const [x, y] = [across * w - 0.5, down * h - 0.5];
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const out: Texel = { colour: [0, 0, 0], alpha: 0 };
    for (const [tx, ty, share] of [
        [x0, y0, (1 - x + x0) * (1 - y + y0)],
        [x0 + 1, y0, (x - x0) * (1 - y + y0)],
        [x0, y0 + 1, (1 - x + x0) * (y - y0)],
        [x0 + 1, y0 + 1, (x - x0) * (y - y0)],
    ] as const) {
        const at = (Math.min(h - 1, Math.max(0, ty)) * w + Math.min(w - 1, Math.max(0, tx))) * 4;
        for (const k of [0, 1, 2] as const) out.colour[k] += share * (shape ? 255 : (pixels[at + k] ?? 0));
        out.alpha += (share * (pixels[at + (shape ? 0 : 3)] ?? 0)) / 255;
    }
    return out;
}

function pieceTexture(res: Pick<ZeldaResources, 'texture'>, path: string): RgbaImage {
    const tex = res.texture(path, null, TEXTURE_PX);
    if (!tex) throw new Error(`${path} is no texture in this archive`);
    return tex.image;
}

/** Lays the pieces on the picture in their order. One the archive has no texture for is an error. */
export function drawHud(res: Pick<ZeldaResources, 'texture'>, picture: RgbaImage, screen: HudScreen, pieces: readonly HudPiece[]): void {
    for (const piece of pieces) {
        const image = typeof piece.texture === 'string' ? pieceTexture(res, piece.texture) : piece.texture;
        drawPiece(image, picture, screen, piece);
    }
}

function drawPiece(tex: RgbaImage, { width, height, pixels }: RgbaImage, screen: HudScreen, piece: HudPiece): void {
    const [left, top, w, h] = piece.box;
    const [sx, sy] = [width / screen.width, height / screen.height];
    const { by, about: [cx, cy] } = piece.turned ?? { by: 0, about: [0, 0] };
    const [cos, sin] = [Math.cos(by), Math.sin(by)];
    /* the box's corners as they land on the screen, and back from there into the box */
    const corners = [[left, top], [left + w, top], [left, top + h], [left + w, top + h]].map(([x = 0, y = 0]) =>
        [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos] as const);
    const [xs, ys] = [corners.map(c => c[0]), corners.map(c => c[1])];
    /* spread-ok: a box's four corners */
    const [x0, x1] = [Math.max(0, Math.floor(Math.min(...xs) * sx)), Math.min(width, Math.ceil(Math.max(...xs) * sx))];
    /* spread-ok: a box's four corners */
    const [y0, y1] = [Math.max(0, Math.floor(Math.min(...ys) * sy)), Math.min(height, Math.ceil(Math.min(Math.max(...ys), piece.bottom ?? Infinity) * sy))];
    const dark = piece.dark ?? [0, 0, 0];
    for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
            const [dx, dy] = [(x + 0.5) / sx - cx, (y + 0.5) / sy - cy];
            const across = (cx + dx * cos + dy * sin - left) / w;
            const down = (cy - dx * sin + dy * cos - top) / h;
            if (across < 0 || across >= 1 || down < 0 || down >= 1) continue;
            const texel = between(tex, piece.mirrored ? 1 - Math.abs(across * 2 - 1) : across, down, piece.shape ?? false);
            const alpha = texel.alpha * (piece.alpha ?? 1);
            const at = (y * width + x) * 4;
            for (const k of [0, 1, 2] as const) {
                const own = dark[k] + ((piece.bright[k] - dark[k]) * texel.colour[k]) / 255;
                pixels[at + k] = Math.round((pixels[at + k] ?? 0) * (1 - alpha) + own * alpha);
            }
        }
    }
}
