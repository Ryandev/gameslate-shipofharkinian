import { append, guardNotNull, type AssetOutput } from '@gameslate/sdk';
import { VIEW_H, VIEW_W } from './map/affine.js';
import type { RgbaImage } from './otex.js';
import { LANCZOS, resample } from './resample.js';
import type { Texture, ZeldaResources } from './resources.js';
import { outlinesOf } from './world-map-outline.js';
import type { Cloud, PictureBox, Spot, WorldMapSpec } from './world-map-spec.js';

/*
 * The Whole map's drawing: the picture the game's pause menu has of its world, from the player's own archive or
 * texture pack, and the ground under each of the game's clouds as a cell the app fogs until the save lifts it.
 */

export const WHOLE_MAP = 'whole_map';
/* the picture is a small one (216 by 128): drawn five times its size, smoothly */
const ENLARGED = 5;
const LARGEST_TEXTURE = 256;
/* a cloud's texel this strong hides what is under it */
const COVERS = 100;
const NONE = -1;
const START = -2;
const START_CELL = 'start';

export type Archive = Pick<ZeldaResources, 'texture'>;

/** The picture's place on the canvas every map of the game shares: as wide as it, and halfway down. */
export function frameOf([width, height]: readonly [number, number]) {
    const scale = Math.min(VIEW_W / width, VIEW_H / height);
    const [left, top] = [(VIEW_W - width * scale) / 2, (VIEW_H - height * scale) / 2];
    return { scale, u: (x: number) => left + x * scale, v: (y: number) => top + y * scale };
}

const pictureOf = (res: Archive, { picture }: WorldMapSpec) => res.texture(picture.texture, picture.palette, LARGEST_TEXTURE);
const cloudOf = (res: Archive, [texture]: Cloud) => res.texture(texture, null, LARGEST_TEXTURE);

/** Whether these files have the picture and every cloud: without one the map would be wrong, so there is none. */
export const hasWorldMap = (res: Archive, spec: WorldMapSpec): boolean =>
    pictureOf(res, spec) !== null && spec.fog.every(f => f.clouds.every(c => cloudOf(res, c) !== null));

/* paper is as bright as this in every colour but the blue a warm sheet lacks */
const PAPER = { red: 205, green: 180, blue: 140 };
/* a pixel beside the paper is its blurred edge, and goes too, when the sum of its colours is this */
const EDGE_OF_PAPER = 420;
/* a scrap of land smaller than this share of the picture, by itself, is a mark on the paper */
const SCRAP = 1 / 1000;

/** The picture without the paper round its land: what is bright all the way in from the picture's edge. */
export function withoutPaper(picture: RgbaImage): RgbaImage {
    const { width, height } = picture;
    const pixels = picture.pixels.slice();
    const colour = (i: number, part: number) => picture.pixels[i * 4 + part] ?? 0;
    const isPaper = (i: number) => colour(i, 0) >= PAPER.red && colour(i, 1) >= PAPER.green && colour(i, 2) >= PAPER.blue;
    const paper = new Uint8Array(width * height);
    const beside = (i: number) =>
        [i % width > 0 ? i - 1 : NONE, i % width < width - 1 ? i + 1 : NONE, i - width, i + width].filter(j => j >= 0 && j < paper.length);
    const reach = [...paper.keys()].filter(i => beside(i).length < 4);
    for (let i = reach.pop(); i !== undefined; i = reach.pop()) {
        if (paper[i] || !isPaper(i)) continue;
        paper[i] = 1;
        append(reach, beside(i));
    }
    const isEdge = (i: number) => beside(i).some(j => paper[j] === 1) && colour(i, 0) + colour(i, 1) + colour(i, 2) >= EDGE_OF_PAPER;
    const away = Uint8Array.from(paper.keys(), i => (paper[i] || isEdge(i) ? 1 : 0));
    for (const piece of piecesOf(away, beside)) if (piece.length < width * height * SCRAP) for (const i of piece) away[i] = 1;
    for (const i of away.keys()) if (away[i]) pixels[i * 4 + 3] = 0;
    return { width, height, pixels };
}

/* the pixels not taken away, a list for each piece of land */
function piecesOf(away: Uint8Array, beside: (i: number) => number[]): number[][] {
    const seen = away.slice();
    const pieces: number[][] = [];
    for (const from of seen.keys()) {
        if (seen[from]) continue;
        seen[from] = 1;
        const piece = [from];
        /* an array read to its end as it grows */
        for (const i of piece) {
            for (const j of beside(i).filter(n => !seen[n])) {
                seen[j] = 1;
                piece.push(j);
            }
        }
        pieces.push(piece);
    }
    return pieces;
}

/* the land the map draws: the whole picture, but for the paper a game draws it on */
function landOf(res: Archive, spec: WorldMapSpec): RgbaImage {
    const tex = pictureOf(res, spec);
    guardNotNull(tex, `no ${spec.picture.texture} in these files`);
    return spec.start ? withoutPaper(tex.image) : tex.image;
}

function onCanvas(land: RgbaImage, [width, height]: readonly [number, number]): RgbaImage {
    const [w, h] = [width * ENLARGED, height * ENLARGED];
    const drawn = resample(land, w, h, LANCZOS);
    const canvas = Math.round((w * VIEW_H) / VIEW_W);
    const pixels = new Uint8Array(w * canvas * 4);
    pixels.set(drawn.pixels, Math.round((canvas - h) / 2) * w * 4);
    return { width: w, height: canvas, pixels };
}

/* a texture's texel under a pixel of the size the game draws it at, one of its colours */
function texelAt({ image, width, height }: Texture, [x, y]: Spot, part: number): number {
    const row = Math.floor((y * image.height) / height);
    return image.pixels[(row * image.width + Math.floor((x * image.width) / width)) * 4 + part] ?? 0;
}

const isIn = ([left, top, w, h]: PictureBox, [x, y]: Spot) => x >= left && x < left + w && y >= top && y < top + h;

/* the fog that covers each pixel of the picture most, by its number; NONE where none does */
function fogByPixel(res: Archive, spec: WorldMapSpec, land: RgbaImage): Int16Array {
    const [width, height] = spec.picture.size;
    const most = new Uint8Array(width * height);
    const by = new Int16Array(width * height).fill(NONE);
    const part = spec.cloudsBy === 'alpha' ? 3 : 0;
    const cover = (tex: Texture, [, left, top]: Cloud, n: number) => {
        for (let y = Math.max(0, top); y < Math.min(height, top + tex.height); y++) {
            for (let x = Math.max(0, left); x < Math.min(width, left + tex.width); x++) {
                const strength = texelAt(tex, [x - left, y - top], part);
                const at = y * width + x;
                if (strength < COVERS || strength <= (most[at] ?? 0)) continue;
                most[at] = strength;
                by[at] = n;
            }
        }
    };
    spec.fog.forEach(({ clouds }, n) => {
        for (const cloud of clouds) {
            const tex = cloudOf(res, cloud);
            guardNotNull(tex, `no ${cloud[0]} in these files`);
            cover(tex, cloud, n);
        }
    });
    /* land under no cloud is where the game starts, or goes with the cloud nearest it */
    const spotOf = (at: number): Spot => [at % width, Math.floor(at / width)];
    const { start } = spec;
    if (start) for (const at of by.keys()) if (by[at] === NONE && isIn(start, spotOf(at))) by[at] = START;
    const picture = { image: land, width, height };
    growInto(by, width, at => texelAt(picture, spotOf(at), 3) > 0);
    return by;
}

function growInto(by: Int16Array, width: number, isLand: (at: number) => boolean): void {
    let edge = [...by.keys()].filter(i => (by[i] ?? NONE) >= 0);
    while (edge.length > 0) {
        const next: number[] = [];
        for (const i of edge) {
            const x = i % width;
            for (const j of [x > 0 ? i - 1 : NONE, x < width - 1 ? i + 1 : NONE, i - width, i + width]) {
                if (j < 0 || j >= by.length || by[j] !== NONE || !isLand(j)) continue;
                by[j] = by[i] ?? NONE;
                next.push(j);
            }
        }
        edge = next;
    }
}

/** The ground's cells in the drawing, by the fog and the part of it. Their ids are numbers: the page is sent them,
 * and a name in one would say what is under the fog. */
export const cellId = (fog: number, part: number): string => `g${fog}_${part}`;

const nearest = (spots: readonly Spot[], x: number, y: number): number => {
    const far = (at: number) => Math.hypot((spots[at]?.[0] ?? 0) - x, (spots[at]?.[1] ?? 0) - y);
    return spots.reduce((best, _, at) => (far(at) < far(best) ? at : best), 0);
};

function cellsOf(res: Archive, spec: WorldMapSpec, land: RgbaImage): Array<{ id: string; path: string }> {
    const [width, height] = spec.picture.size;
    const frame = frameOf(spec.picture.size);
    const by = fogByPixel(res, spec, land);
    const pathOf = (has: (x: number, y: number) => boolean): string =>
        outlinesOf({ width, height, has })
            .map(loop => `M${loop.map(([x, y]) => `${frame.u(x).toFixed(1)},${frame.v(y).toFixed(1)}`).join('L')}Z`)
            .join('');
    const fogged = spec.fog.flatMap(({ ground }, n) => {
        const spots = ground.map(g => g.at);
        return spots.map((_, part) => ({
            id: cellId(n, part),
            path: pathOf((x, y) => by[y * width + x] === n && nearest(spots, x + 0.5, y + 0.5) === part),
        }));
    });
    return [{ id: START_CELL, path: pathOf((x, y) => by[y * width + x] === START) }, ...fogged].filter(c => c.path !== '');
}

/** The picture (`maps/whole_map.webp`) and the drawing that says which ground each cloud covers. */
export function buildWorldMap(res: Archive, spec: WorldMapSpec): AssetOutput[] {
    const land = landOf(res, spec);
    const cells = cellsOf(res, spec, land);
    return [
        { kind: 'image', id: WHOLE_MAP, purpose: 'map', encoding: { format: 'webp', quality: 88 }, ...onCanvas(land, spec.picture.size) },
        {
            kind: 'floorplan',
            id: WHOLE_MAP,
            drawing: { width: VIEW_W, height: VIEW_H, layers: [{ fill: '#59636b', paths: cells.map(c => c.path), cells: cells.map(c => c.id) }] },
        },
    ];
}
