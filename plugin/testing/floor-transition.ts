import type { MapLayer } from '@gameslate/sdk';

/*
 * How the app changes from one floor of a place to another: a copy of `floorTransition` in the core's
 * packages/web/src/map/floorTransition.ts (dbcd3b1e, 2026-12-27), which the sdk doesn't export, so that a test
 * asks the app's own rule and not a reading of it. `marry` keeps the spot and the scale, so from a place to a map of
 * the whole world it zooms all the way in; `apart` leaves the view as it is.
 */
type Affine = MapLayer['affine'];
type ViewBox = readonly [number, number];

const SAME_TOLERANCE = 1e-6;
const SCALE_TOLERANCE = 1e-4;
const MIN_OVERLAP_SHARE = 0.25;
const MIN_DETERMINANT = 1e-12;

const close = (a: number, b: number, tolerance = SAME_TOLERANCE) => Math.abs(a - b) <= tolerance * (1 + Math.abs(a) + Math.abs(b));
const detOf = ([a, b, , c, d]: Affine) => a * d - b * c;
const scaleOf = (affine: Affine) => Math.sqrt(Math.abs(detOf(affine)));

function footprint(affine: Affine, [w, h]: ViewBox) {
    const [a, b, tx, c, d, ty] = affine;
    const det = detOf(affine);
    const corners = [[0, 0], [w, 0], [0, h], [w, h]].map(([u = 0, v = 0]) => ({
        x: (d * (u - tx) - b * (v - ty)) / det,
        z: (-c * (u - tx) + a * (v - ty)) / det,
    }));
    const [xs, zs] = [corners.map(p => p.x), corners.map(p => p.z)];
    return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}

function overlaps(a: Affine, b: Affine, vb: ViewBox): boolean {
    const [fa, fb] = [footprint(a, vb), footprint(b, vb)];
    const w = Math.min(fa.x1, fb.x1) - Math.max(fa.x0, fb.x0);
    const h = Math.min(fa.z1, fb.z1) - Math.max(fa.z0, fb.z0);
    if (w <= 0 || h <= 0) return false;
    const area = (f: typeof fa) => (f.x1 - f.x0) * (f.z1 - f.z0);
    return (w * h) / Math.min(area(fa), area(fb)) >= MIN_OVERLAP_SHARE;
}

function sameWayUp(from: Affine, to: Affine): boolean {
    const k = scaleOf(to) / scaleOf(from);
    return [0, 1, 3, 4].every(i => close((from[i] ?? 0) * k, to[i] ?? 0, SCALE_TOLERANCE));
}

function stacked({ yRange: a }: MapLayer, { yRange: b }: MapLayer): boolean {
    return a !== undefined && b !== undefined && Math.min(a[1], b[1]) <= Math.max(a[0], b[0]);
}

export function floorTransition(from: MapLayer, to: MapLayer, vb: ViewBox): 'same' | 'marry' | 'apart' {
    if ([from, to].some(l => Math.abs(detOf(l.affine)) <= MIN_DETERMINANT)) return 'apart';
    if (from.affine.every((n, i) => close(n, to.affine[i] ?? Number.NaN))) return 'same';
    return sameWayUp(from.affine, to.affine) && overlaps(from.affine, to.affine, vb) && stacked(from, to) ? 'marry' : 'apart';
}

/** Every change between a place's own floors and its last, the Whole map, and back, that isn't `apart`. */
export function joinedToLast(layers: readonly MapLayer[], vb: ViewBox): string[] {
    const last = layers.at(-1);
    if (!last || layers.length < 2) throw new Error('no floor beside the last');
    return layers.slice(0, -1).flatMap(own =>
        [floorTransition(own, last, vb), floorTransition(last, own, vb)].flatMap(kind => (kind === 'apart' ? [] : [`${own.id}: ${kind}`])),
    );
}
