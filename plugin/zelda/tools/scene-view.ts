import { prepare, shadeAt, type Canvas } from './map-pixel.js';
import { lookOf, normalOf } from './map-render.js';
import type { Vec3 } from './map/collision.js';
import type { Triangle } from './model.js';
import type { RgbaImage } from './otex.js';
import { axesOf, eachPixel, type Camera } from './painted-view.js';
import type { Texture, ZeldaResources } from './resources.js';
import type { TextureSide } from './pack/pack-texture.js';
import type { Batch } from './scene.js';
import { shadeOf, texel } from './token.js';

/*
 * A place as it looks to someone standing in it: a scene's own surfaces, coloured as its map colours them
 * (map-pixel.ts), and a figure lit as its token is, from a camera of ours.
 */

type Weights = [number, number, number];
type Rgb = readonly [number, number, number];

/** A corner seen from the camera, and what it is made of: the triangle's own corners' shares. */
interface Seen {
    x: number;
    y: number;
    ahead: number;
    of: Weights;
}

const NEAR = 10;
/* a texture is fitted to this before it is drawn, a pack's too */
const FIGURE_TEXTURE_PX = 256;
const SEEN_ALPHA = 32;
const BLACK: Rgb = [0, 0, 0];
/* the console's own textures are this at most; a pack's are fine enough as they are */
const SMALL_TEXELS = 64 * 64;

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const between = (a: number, b: number, k: number) => a + (b - a) * k;

/* a texture is seen from close by here, where one drawn a texel a square reads as tiles */
const SMOOTHER = 4;

/** A small texture drawn larger, each texel running into the next. */
function smoothed(tex: Texture): Texture {
    const { width: tw, height: th, pixels: from } = tex.image;
    if (tw > tex.width || tw * th > SMALL_TEXELS) return tex;
    const [width, height] = [tw * SMOOTHER, th * SMOOTHER];
    const pixels = new Uint8Array(width * height * 4);
    const near = (i: number, size: number) => {
        const at = Math.min(size - 1, Math.max(0, (i + 0.5) / SMOOTHER - 0.5));
        const low = Math.floor(at);
        return [low, Math.min(size - 1, low + 1), at - low] as const;
    };
    for (let y = 0; y < height; y++) {
        const [y0, y1, ky] = near(y, th);
        for (let x = 0; x < width; x++) {
            const [x0, x1, kx] = near(x, tw);
            for (let k = 0; k < 4; k++) {
                const texel = (tx: number, ty: number) => from[(ty * tw + tx) * 4 + k] ?? 0;
                pixels[(y * width + x) * 4 + k] = between(between(texel(x0, y0), texel(x1, y0), kx), between(texel(x0, y1), texel(x1, y1), kx), ky);
            }
        }
    }
    return { ...tex, image: { width, height, pixels } };
}

/** What of a triangle lies ahead of the near plane, as a fan. */
function ahead(corners: readonly Seen[]): Seen[] {
    return corners.flatMap((a, i) => {
        const b = corners[(i + 1) % corners.length] ?? a;
        const kept = a.ahead >= NEAR ? [a] : [];
        if (a.ahead >= NEAR === b.ahead >= NEAR) return kept;
        const k = (NEAR - a.ahead) / (b.ahead - a.ahead);
        const of: Weights = [between(a.of[0], b.of[0], k), between(a.of[1], b.of[1], k), between(a.of[2], b.of[2], k)];
        return [...kept, { x: between(a.x, b.x, k), y: between(a.y, b.y, k), ahead: NEAR, of }];
    });
}

/** Where a figure stands, which way it faces (as a camera's yaw), and how big its model is drawn. */
export interface Standing {
    at: Vec3;
    yaw: number;
    scale: number;
}

export class SceneView {
    private readonly canvas: Canvas;
    private readonly axes;
    private readonly focal: number;
    private readonly smooth = new Map<Texture, Texture>();

    constructor(
        private readonly res: ZeldaResources,
        private readonly camera: Camera,
        { width: w, height: h }: { width: number; height: number },
    ) {
        this.canvas = {
            w,
            h,
            z: new Float32Array(w * h).fill(-Infinity),
            rgb: new Uint8Array(w * h * 3),
            cov: new Uint8Array(w * h),
        };
        this.axes = axesOf(camera);
        this.focal = h / 2 / Math.tan((camera.fovDeg * Math.PI) / 360);
    }

    /* a texture as the resources give it, smoothed once */
    texture(path: string | null, tlut: string | null, maxSide: TextureSide): Texture | null {
        const tex = this.res.texture(path, tlut, maxSide);
        if (!tex) return null;
        const made = this.smooth.get(tex) ?? smoothed(tex);
        this.smooth.set(tex, made);
        return made;
    }

    /** The scene's surfaces, see-through ones over the rest. */
    drawScene(batches: readonly Batch[]): void {
        for (const { translucent, tris } of batches) {
            for (const t of tris) {
                const n = normalOf(t);
                if (n.len < 1e-4) continue;
                const px = { c: this.canvas, t, look: lookOf(this, t, translucent, n), pre: prepare(t) };
                this.eachSeen(t.v, (at, weights, far) => shadeAt(px, at, weights, -far));
            }
        }
    }

    drawFigure(tris: readonly Triangle[], { at: feet, yaw, scale }: Standing): void {
        const [c, s] = [Math.cos(yaw) * scale, Math.sin(yaw) * scale];
        const placed = (v: Vec3): Vec3 => ({ x: feet.x + v.x * c + v.z * s, y: feet.y + v.y * scale, z: feet.z - v.x * s + v.z * c });
        const { z, rgb, cov } = this.canvas;
        for (const t of tris) {
            const corners = [placed(t.v[0]), placed(t.v[1]), placed(t.v[2])] as const;
            const shade = shadeOf(corners.map((p): Weights => {
                const { x, y, ahead: far } = this.see(p);
                return [x, y, -far];
            }));
            const tex = this.texture(t.tex, t.tlut, FIGURE_TEXTURE_PX);
            /* where a list colours a white texture itself (Majora's Link: his tunic) */
            const coloured = t.ramp || t.tint ? t : { ...t, ramp: { dark: BLACK, bright: [t.prim[0], t.prim[1], t.prim[2]] as const } };
            this.eachSeen(corners, (at, weights, far) => {
                if (-far < (z[at] ?? 0)) return;
                const [r, g, b, a] = texel(coloured, tex, weights, shade);
                if (a <= SEEN_ALPHA) return;
                z[at] = -far;
                cov[at] = 255;
                rgb.set([r, g, b], at * 3);
            });
        }
    }

    /** The picture, with a sky from `top` to `low` where nothing was drawn. */
    picture({ top, low }: { top: Rgb; low: Rgb }): RgbaImage {
        const { w, h, rgb, cov } = this.canvas;
        const pixels = new Uint8Array(w * h * 4);
        for (let i = 0; i < w * h; i++) {
            const [down, share] = [Math.floor(i / w) / h, (cov[i] ?? 0) / 255];
            for (const k of [0, 1, 2] as const) pixels[i * 4 + k] = between(between(top[k], low[k], down), rgb[i * 3 + k] ?? 0, share);
            pixels[i * 4 + 3] = 255;
        }
        return { width: w, height: h, pixels };
    }

    private see(p: Vec3): Omit<Seen, 'of'> {
        const { eye } = this.camera;
        const d = { x: p.x - eye.x, y: p.y - eye.y, z: p.z - eye.z };
        return { x: dot(d, this.axes.right), y: dot(d, this.axes.up), ahead: dot(d, this.axes.ahead) };
    }

    /* every pixel a triangle covers, with its corners' weights there and how far off it is */
    private eachSeen([a, b, c]: readonly [Vec3, Vec3, Vec3], draw: (at: number, weights: Weights, far: number) => void): void {
        const fan = ahead([
            { ...this.see(a), of: [1, 0, 0] },
            { ...this.see(b), of: [0, 1, 0] },
            { ...this.see(c), of: [0, 0, 1] },
        ]);
        const { w, h } = this.canvas;
        const place = (p: Seen) => [w / 2 + (p.x / p.ahead) * this.focal, h / 2 - (p.y / p.ahead) * this.focal] as const;
        const [first] = fan;
        for (let i = 1; first && i + 1 < fan.length; i++) {
            const [p, q] = [fan[i], fan[i + 1]];
            if (!p || !q) continue;
            eachPixel([place(first), place(p), place(q)], { w, h }, (at, wf, wp, wq) => {
                /* 1 / distance is what runs evenly across a picture */
                const [kf, kp, kq] = [wf / first.ahead, wp / p.ahead, wq / q.ahead];
                const far = 1 / (kf + kp + kq);
                const share = (k: 0 | 1 | 2) => (kf * first.of[k] + kp * p.of[k] + kq * q.of[k]) * far;
                draw(at, [share(0), share(1), share(2)], far);
            });
        }
    }
}
