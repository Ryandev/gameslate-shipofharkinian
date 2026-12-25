import type { RgbaImage } from './otex.js';
import { eachPixel, ViewFinder, type Corners, type PaintedView } from './painted-view.js';

/*
 * A room the game shows as a painted picture, drawn from above. The game keeps only plain shapes for
 * it, which hide what walks behind the furniture; this lays the picture back over those shapes
 * through the camera it was painted from. What the camera never saw (behind a counter, under the
 * eaves) takes the look of the same surface where it did, or the room's own mean colour, and every
 * step in height gets a dark edge. A room with no picture is drawn in the map's neutral colours.
 */

/** The longest side of the picture made, in texels. */
const LONG_SIDE = 400;
const MARGIN = 3;
/** a step in height that is another surface, and gets an edge */
const STEP = 8;
/** the picture must draw a texel of floor with this much of a pixel, or it smears */
const LEAST_PIXELS = 0.3;
/** a surface the pictures show less of than this is drawn from one patch of it */
const MOSTLY_SEEN = 0.6;
/** the mean light a painted room is lifted to, and how far at most */
const LEAST_LIGHT = 84;
const MOST_LIFT = 1.4;
const EDGE_SHADE = 0.38;
const NEUTRAL = { floor: [126, 118, 104], raised: [156, 147, 130] } as const;
/** squares of a surface that may stand for the rest of it, in texels, largest first */
const LEAST_PATCH = 12;
const PATCHES = [72, 48, 32, 20, LEAST_PATCH];
const OPEN = -1e9;

type Rgb = readonly [number, number, number];

/** The picture and where it lies: texel (i, j) covers (x0 + i · unit, z0 + j · unit). */
export interface PaintedRoom {
    picture: RgbaImage;
    x0: number;
    z0: number;
    unit: number;
    /** its mean colour, for its walls */
    mean: Rgb;
}

interface Plan {
    w: number;
    h: number;
    x0: number;
    z0: number;
    unit: number;
    /** each texel's highest surface; OPEN where there is none */
    height: Float32Array;
}

function planOf(tops: readonly Corners[]): Plan {
    const xs = tops.flatMap(t => t.map(p => p.x));
    const zs = tops.flatMap(t => t.map(p => p.z));
    const [xMin, zMin] = [xs.reduce((a, b) => Math.min(a, b)), zs.reduce((a, b) => Math.min(a, b))];
    const [spanX, spanZ] = [xs.reduce((a, b) => Math.max(a, b)) - xMin, zs.reduce((a, b) => Math.max(a, b)) - zMin];
    const unit = Math.max(spanX, spanZ, 1) / (LONG_SIDE - 2 * MARGIN);
    const texels = (span: number): number => Math.ceil(span / unit - 1e-6) + 2 * MARGIN;
    const [w, h] = [texels(spanX), texels(spanZ)];
    const [x0, z0] = [xMin - MARGIN * unit, zMin - MARGIN * unit];
    const height = new Float32Array(w * h).fill(OPEN);
    for (const [a, b, c] of tops) {
        const at = [a, b, c].map(p => [(p.x - x0) / unit, (p.z - z0) / unit] as const);
        eachPixel(at, { w, h }, (i, wa, wb, wc) => {
            const y = a.y * wa + b.y * wb + c.y * wc;
            if (y > (height[i] ?? OPEN)) height[i] = y;
        });
    }
    return { w, h, x0, z0, unit, height };
}

/** Texels joined with no step between them. */
function surfacesOf({ w, height }: Plan): number[][] {
    const seen = new Uint8Array(height.length);
    const out: number[][] = [];
    for (let start = 0; start < height.length; start++) {
        if (seen[start] || height[start] === OPEN) continue;
        const surface = [start];
        seen[start] = 1;
        for (const i of surface) {
            for (const n of [i - 1, i + 1, i - w, i + w]) {
                if (seen[n] !== 0 || Math.abs((height[n] ?? OPEN) - (height[i] ?? 0)) > STEP) continue;
                seen[n] = 1;
                surface.push(n);
            }
        }
        out.push(surface);
    }
    return out;
}

/* every texel some view shows finely enough, from the view that shows it finest */
function project(plan: Plan, finders: readonly ViewFinder[], rgb: Uint8Array): Uint8Array {
    const known = new Uint8Array(plan.height.length);
    plan.height.forEach((y, i) => {
        if (y === OPEN) return;
        const p = { x: plan.x0 + ((i % plan.w) + 0.5) * plan.unit, y, z: plan.z0 + (Math.floor(i / plan.w) + 0.5) * plan.unit };
        let best = LEAST_PIXELS / plan.unit;
        for (const { view, find } of finders.map(f => ({ view: f.view, find: f.find(p) }))) {
            if (!find || find.fineness < best) continue;
            best = find.fineness;
            rgb.set(view.picture.pixels.subarray(find.pixel, find.pixel + 3), i * 4);
            known[i] = 1;
        }
    });
    return known;
}

const lightOf = (rgb: Uint8Array, i: number): number => (rgb[i * 4] ?? 0) + (rgb[i * 4 + 1] ?? 0) + (rgb[i * 4 + 2] ?? 0);

function meanOf(rgb: Uint8Array, texels: readonly number[]): Rgb | undefined {
    if (!texels.length) return undefined;
    const sum = [0, 0, 0];
    for (const i of texels) for (const k of [0, 1, 2]) sum[k] = (sum[k] ?? 0) + (rgb[i * 4 + k] ?? 0);
    const [r = 0, g = 0, b = 0] = sum.map(s => Math.round(s / texels.length));
    return [r, g, b];
}

/** A square of one surface's own texels: its first, and its side. */
interface Patch {
    at: number;
    side: number;
}

/* the largest square the views show whole on one surface; of several, the one nearest its usual light */
function patchOf({ w, h }: Plan, rgb: Uint8Array, shown: readonly number[]): Patch | undefined {
    if (shown.length < LEAST_PATCH ** 2) return undefined;
    const inside = new Uint8Array(w * h);
    for (const i of shown) inside[i] = 1;
    /* counts[j][i]: the shown texels, and their light, above and left of (i, j) */
    const counts = new Float64Array((w + 1) * (h + 1));
    const light = new Float64Array((w + 1) * (h + 1));
    for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
            const [at, to] = [j * w + i, (j + 1) * (w + 1) + i + 1];
            for (const [table, v] of [[counts, inside[at] ?? 0], [light, inside[at] ? lightOf(rgb, at) : 0]] as const) {
                table[to] = v + (table[to - 1] ?? 0) + (table[to - w - 1] ?? 0) - (table[to - w - 2] ?? 0);
            }
        }
    }
    const usual = shown.map(i => lightOf(rgb, i)).sort((a, b) => a - b)[Math.floor(shown.length / 2)] ?? 0;
    const sum = (t: Float64Array, at: number, side: number) => {
        const a = at + Math.floor(at / w);
        const down = side * (w + 1);
        return (t[a + down + side] ?? 0) - (t[a + side] ?? 0) - (t[a + down] ?? 0) + (t[a] ?? 0);
    };
    for (const side of PATCHES) {
        let best: Patch | undefined;
        let off = Infinity;
        for (const at of shown) {
            if ((at % w) + side > w || Math.floor(at / w) + side > h || sum(counts, at, side) < side * side) continue;
            const here = Math.abs(sum(light, at, side) / (side * side) - usual);
            if (here < off) [best, off] = [{ at, side }, here];
        }
        if (best) return best;
    }
    return undefined;
}

/* a whole number below `under`, scattered, that is always the same for the same place */
function scatter(i: number, j: number, under: number): number {
    let v = Math.imul(i + 71, 0x9e3779b1) ^ Math.imul(j + 37, 0x85ebca77);
    v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d);
    return ((v ^ (v >>> 13)) >>> 0) % under;
}

const eased = (k: number): number => k * k * (3 - 2 * k);

/**
 * The patch's look at (x, y), without its pattern coming round: a grid of points each lays the patch
 * down from a place of its own, and a texel is the blend of the four round it.
 */
function lookAt(texels: Uint8Array, side: number, x: number, y: number): Rgb {
    const grid = side / 4;
    const [gx, gy] = [Math.floor(x / grid), Math.floor(y / grid)];
    const [kx, ky] = [eased(x / grid - gx), eased(y / grid - gy)];
    const sum: [number, number, number] = [0, 0, 0];
    for (const [i, j, weight] of [
        [gx, gy, (1 - kx) * (1 - ky)],
        [gx + 1, gy, kx * (1 - ky)],
        [gx, gy + 1, (1 - kx) * ky],
        [gx + 1, gy + 1, kx * ky],
    ] as const) {
        /* the point's own half of the patch, centred on it */
        const px = scatter(i, j, side / 2 + 1) + x - (i - 1) * grid;
        const py = scatter(j, -i, side / 2 + 1) + y - (j - 1) * grid;
        const from = (Math.min(side - 1, py) * side + Math.min(side - 1, px)) * 3;
        for (const k of [0, 1, 2] as const) sum[k] += (texels[from + k] ?? 0) * weight;
    }
    return sum;
}

/*
 * The patch's texels with their light evened out: each row's and column's own lean from the patch's mean
 * is taken off, or a lamp's glow and a wall's shadow would come round again with every copy.
 */
function evened({ w }: Plan, rgb: Uint8Array, { at, side }: Patch): Uint8Array {
    const out = new Uint8Array(side * side * 3);
    for (const k of [0, 1, 2]) {
        const [rows, columns] = [new Float64Array(side), new Float64Array(side)];
        const texel = (x: number, y: number) => rgb[(at + y * w + x) * 4 + k] ?? 0;
        for (let y = 0; y < side; y++) {
            for (let x = 0; x < side; x++) {
                rows[y] = (rows[y] ?? 0) + texel(x, y) / side;
                columns[x] = (columns[x] ?? 0) + texel(x, y) / side;
            }
        }
        const mean = rows.reduce((a, b) => a + b, 0) / side;
        for (let n = 0; n < side * side; n++) {
            const [x, y] = [n % side, Math.floor(n / side)];
            const v = texel(x, y) - (rows[y] ?? 0) - (columns[x] ?? 0) + 2 * mean;
            out[n * 3 + k] = Math.max(0, Math.min(255, Math.round(v)));
        }
    }
    return out;
}

/*
 * What no view shows of a surface: the best patch of it, else its mean colour, else the room's. One
 * mostly unseen is the patch throughout: a wedge of the picture on it reads as a stain.
 */
function complete(plan: Plan, rgb: Uint8Array, known: Uint8Array, room: Rgb): void {
    for (const surface of surfacesOf(plan)) {
        const shown = surface.filter(i => known[i]);
        if (shown.length === surface.length) continue;
        const patch = patchOf(plan, rgb, shown);
        const plain = meanOf(rgb, shown) ?? room;
        const texels = patch && evened(plan, rgb, patch);
        const throughout = shown.length < surface.length * MOSTLY_SEEN;
        for (const i of surface) {
            if (known[i] && !throughout) continue;
            rgb.set(texels && patch ? lookAt(texels, patch.side, i % plan.w, Math.floor(i / plan.w)) : plain, i * 4);
        }
    }
}

/* the pictures are lit like a cellar: a dark one is lifted as a whole, its colours kept */
function lift({ height }: Plan, rgb: Uint8Array): void {
    const drawn = [...height.keys()].filter(i => height[i] !== OPEN);
    const mean = drawn.reduce((sum, i) => sum + lightOf(rgb, i), 0) / (3 * drawn.length);
    const gain = Math.max(1, Math.min(MOST_LIFT, LEAST_LIGHT / Math.max(1, mean)));
    for (const i of drawn) for (const k of [0, 1, 2]) rgb[i * 4 + k] = Math.min(255, Math.round((rgb[i * 4 + k] ?? 0) * gain));
}

/* a room with no picture: its floor and what stands on it, by the height most of it lies at */
function neutral({ height }: Plan, rgb: Uint8Array): void {
    const levels = [...height].filter(y => y !== OPEN).sort((a, b) => a - b);
    const floor = levels[Math.floor(levels.length * 0.4)] ?? 0;
    height.forEach((y, i) => {
        if (y !== OPEN) rgb.set(y > floor + STEP ? NEUTRAL.raised : NEUTRAL.floor, i * 4);
    });
}

function drawEdges({ w, height }: Plan, rgb: Uint8Array): void {
    const edge = new Uint8Array(height.length);
    height.forEach((y, i) => {
        if (y === OPEN) return;
        for (const n of [i + 1, i + w]) {
            const other = height[n] ?? OPEN;
            if (other !== OPEN && Math.abs(other - y) > STEP) edge[i] = edge[n] = 1;
        }
    });
    edge.forEach((on, i) => {
        if (on) for (const k of [0, 1, 2]) rgb[i * 4 + k] = Math.round((rgb[i * 4 + k] ?? 0) * EDGE_SHADE);
    });
}

/**
 * The room from above: `tops` are its surfaces that face up, `solids` all that may hide one from a
 * camera. Undefined for a room with no surface to draw.
 */
export function paintRoom(
    tops: readonly Corners[],
    solids: readonly Corners[],
    views: readonly PaintedView[],
): PaintedRoom | undefined {
    if (!tops.length) return undefined;
    const plan = planOf(tops);
    const rgb = new Uint8Array(plan.w * plan.h * 4);
    const known = project(plan, views.map(v => new ViewFinder(v, solids)), rgb);
    const shown = [...known.keys()].filter(i => known[i]);
    const room = meanOf(rgb, shown);
    if (room) {
        complete(plan, rgb, known, room);
        lift(plan, rgb);
    } else neutral(plan, rgb);
    const drawn = [...plan.height.keys()].filter(i => plan.height[i] !== OPEN);
    const mean = meanOf(rgb, drawn) ?? NEUTRAL.floor;
    drawEdges(plan, rgb);
    for (let i = 3; i < rgb.length; i += 4) rgb[i] = 255;
    const { w: width, h: height, x0, z0, unit } = plan;
    return { picture: { width, height, pixels: rgb }, x0, z0, unit, mean };
}
