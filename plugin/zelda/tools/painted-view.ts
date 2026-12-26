import type { Vec3 } from './map/collision.js';
import type { RgbaImage } from './otex.js';

/*
 * A picture the game paints a room as, and the fixed camera it was painted from: where a place in the
 * room lies on the picture, and whether something nearer the camera hides it there.
 */

export interface Camera {
    eye: Vec3;
    /** which way it looks: turned from +z towards +x, and up from level, in radians */
    yaw: number;
    pitch: number;
    /** its field of view from top to bottom, in degrees */
    fovDeg: number;
}

export interface PaintedView extends Camera {
    picture: RgbaImage;
}

export type Corners = readonly [Vec3, Vec3, Vec3];

/** A place seen from a camera: right of, above and ahead of it. */
interface Seen {
    x: number;
    y: number;
    ahead: number;
}

const NEAR = 4;
/* a place this much farther than what the picture shows there is behind it */
const HIDDEN_SHARE = 1.02;
const HIDDEN_SLACK = 4;

const between = (a: number, b: number, k: number): number => a + (b - a) * k;

/** The camera's three axes. */
export function axesOf({ yaw, pitch }: Camera) {
    const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
    return {
        right: { x: -cy, y: 0, z: sy },
        up: { x: -sy * sp, y: cp, z: -cy * sp },
        ahead: { x: sy * cp, y: sp, z: cy * cp },
    };
}

const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;

/** Whether a triangle shows its front (its corners run anticlockwise) to a place. */
function facing(eye: Vec3, [a, b, c]: Corners): boolean {
    const [u, v] = [
        { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z },
        { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z },
    ];
    const normal = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x };
    return dot(normal, { x: eye.x - a.x, y: eye.y - a.y, z: eye.z - a.z }) > 0;
}

/* what of a triangle lies ahead of the near plane, as a fan */
function clipped(corners: readonly Seen[]): Seen[] {
    const out: Seen[] = [];
    corners.forEach((a, i) => {
        const b = corners[(i + 1) % corners.length] ?? a;
        if (a.ahead >= NEAR) out.push(a);
        if (a.ahead >= NEAR === b.ahead >= NEAR) return;
        const k = (NEAR - a.ahead) / (b.ahead - a.ahead);
        out.push({ x: between(a.x, b.x, k), y: between(a.y, b.y, k), ahead: NEAR });
    });
    return out;
}

/** Calls `at` for each pixel centre inside a triangle on a w × h grid, with its three weights. */
export function eachPixel(
    [a, b, c]: ReadonlyArray<readonly [number, number]>,
    { w, h }: { w: number; h: number },
    at: (index: number, wa: number, wb: number, wc: number) => void,
): void {
    if (!a || !b || !c) return;
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-9) return;
    const [x0, x1] = [Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0])))];
    const [y0, y1] = [Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1])))];
    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            const [px, py] = [x + 0.5 - a[0], y + 0.5 - a[1]];
            const wb = (px * (c[1] - a[1]) - (c[0] - a[0]) * py) / area;
            const wc = ((b[0] - a[0]) * py - px * (b[1] - a[1])) / area;
            if (wb >= -1e-6 && wc >= -1e-6 && wb + wc <= 1 + 1e-6) at(y * w + x, 1 - wb - wc, wb, wc);
        }
    }
}

/** One view ready to be asked where a place in its room shows. */
export class ViewFinder {
    private readonly axes;
    /** the picture's pixels per unit at a distance of one unit */
    private readonly focal: number;
    /** how far each pixel's first surface lies */
    private readonly depth: Float64Array;

    constructor(
        readonly view: PaintedView,
        surfaces: readonly Corners[],
    ) {
        const { width, height } = view.picture;
        this.axes = axesOf(view);
        this.focal = height / 2 / Math.tan((view.fovDeg * Math.PI) / 360);
        this.depth = new Float64Array(width * height).fill(Infinity);
        /* a surface facing away hides nothing: a camera may stand outside the wall it looks through */
        for (const corners of surfaces) if (facing(view.eye, corners)) this.hide(clipped(corners.map(p => this.see(p))));
    }

    private see(p: Vec3): Seen {
        const d = { x: p.x - this.view.eye.x, y: p.y - this.view.eye.y, z: p.z - this.view.eye.z };
        return { x: dot(d, this.axes.right), y: dot(d, this.axes.up), ahead: dot(d, this.axes.ahead) };
    }

    private onPicture({ x, y, ahead }: Seen): [number, number] {
        const { width, height } = this.view.picture;
        return [width / 2 + (x / ahead) * this.focal, height / 2 - (y / ahead) * this.focal];
    }

    private hide(fan: readonly Seen[]): void {
        const { width: w, height: h } = this.view.picture;
        const [a] = fan;
        for (let i = 1; a && i + 1 < fan.length; i++) {
            const [b, c] = [fan[i], fan[i + 1]];
            if (!b || !c) continue;
            /* 1 / distance is what runs evenly across a picture */
            eachPixel([a, b, c].map(p => this.onPicture(p)), { w, h }, (at, wa, wb, wc) => {
                const far = 1 / (wa / a.ahead + wb / b.ahead + wc / c.ahead);
                if (far < (this.depth[at] ?? Infinity)) this.depth[at] = far;
            });
        }
    }

    /**
     * Where a place on level ground shows: its pixel's offset, and how finely the picture draws it
     * (its pixels per unit along the ground, the way it is most foreshortened). Undefined off the
     * picture or behind something.
     */
    find(p: Vec3): { pixel: number; fineness: number } | undefined {
        const seen = this.see(p);
        if (seen.ahead < NEAR) return undefined;
        const { width, height } = this.view.picture;
        const [u, v] = this.onPicture(seen);
        if (u < 0 || v < 0 || u >= width || v >= height) return undefined;
        const at = Math.floor(v) * width + Math.floor(u);
        if (seen.ahead > (this.depth[at] ?? 0) * HIDDEN_SHARE + HIDDEN_SLACK) return undefined;
        const drop = this.view.eye.y - p.y;
        const far = Math.hypot(this.view.eye.x - p.x, drop, this.view.eye.z - p.z);
        return { pixel: at * 4, fineness: ((this.focal / seen.ahead) * drop) / far };
    }
}
