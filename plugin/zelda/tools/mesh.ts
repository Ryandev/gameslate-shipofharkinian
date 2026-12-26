import { combinerOf, run, SECOND_AT, SHADE_AT, TEXEL_AT, type Combiner } from './combiner.js';
import { isProduct, meanTexel, mixedTexture } from './mixed-texture.js';
import type { RgbaImage } from './otex.js';
import { BILINEAR, resample, roundHalfEven } from './resample.js';
import type { Texture, ZeldaResources } from './resources.js';
import type { TextureSide } from './pack/pack-texture.js';
import { TILT_ABOVE, TILT_BELOW, type Batch, type SceneTriangle } from './scene.js';

/*
 * A map layer as WebGL geometry (`meshes/<id>.bin`, GS3D) and its texture atlas: the Python's
 * _export_webgl_mesh_and_atlas. Textures are packed on shelves into a 1024 px atlas with a 1 px
 * extruded border (no seams when the shader wraps); each vertex is 36 bytes: position, texture
 * coordinates normalised to the texture, its atlas rectangle, a lit colour and the wrap modes.
 */

const ATLAS = 1024;
/* a texture's longest side in the atlas: smaller when a map's don't all fit, as a texture pack's may not */
const ATLAS_SIDES = [128, 64, 32] as const;
const VERTEX_BYTES = 36;
const HEADER_BYTES = 32;
const NO_TEXTURE: Rect = [1, 1, 2, 2, 1, 1];

/** A see-through surface as the shader gets it: its combiner, and its texels' means when its texture was mixed. */
interface Mixing {
    c: Combiner;
    means: { first: number[]; second: number[] } | null;
}

/** Where a texture sits in the atlas: u, v, width, height, and the size its UVs are authored for. */
type Rect = [number, number, number, number, number, number];

class Atlas {
    readonly pixels = new Uint8Array(ATLAS * ATLAS * 4);
    private shelfX = 6;
    private shelfY = 0;
    private shelfH = 4;
    private readonly rects = new Map<string, Rect>();

    /** Whether a texture found no room: its surfaces are plain. */
    full = false;

    constructor(
        private readonly res: ZeldaResources,
        private readonly side: TextureSide,
    ) {
        /* the top-left 4×4 is solid white, for untextured faces */
        for (let y = 0; y < 4; y++) this.pixels.fill(255, y * ATLAS * 4, (y * ATLAS + 4) * 4);
    }

    /** Rows the packed textures use (the image is cropped to them, in 16 px steps). */
    usedHeight(): number {
        return Math.min(
            ATLAS,
            Math.max(16, Math.floor((this.shelfY + this.shelfH + 2 + 15) / 16) * 16),
        );
    }

    /** Its texture's place, and how to colour its vertices when its list says how it is see-through. */
    paint(t: SceneTriangle): { rect: Rect; mixing: Mixing | null } {
        if (!t.mix) return { rect: this.rect(`${t.tex}|${t.tlut ?? ''}`, () => this.res.texture(t.tex, t.tlut, this.side)), mixing: null };
        const c = combinerOf(t.mix);
        const secTex = c.second ? t.secTex : null;
        const name = `${t.tex}|${t.tlut ?? ''}|see-through`;
        const first = this.res.texture(t.tex, t.tlut, this.side, true);
        if (!first || isProduct(c, secTex !== null)) return { rect: this.rect(name, () => first), mixing: { c, means: null } };
        const second = this.res.texture(secTex, t.tlut, this.side, true);
        const key = `${name}|${secTex ?? ''}|${JSON.stringify([t.mix, t.uls - t.uls1, t.ult - t.ult1])}`;
        const rect = this.rect(key, () => ({ ...first, image: mixedTexture(c, t, first, second) }));
        const mean = this.meanOf(`${t.tex}|${t.tlut ?? ''}`, first);
        const means = { first: mean, second: second ? this.meanOf(`${secTex}|${t.tlut ?? ''}`, second) : mean };
        return { rect, mixing: { c, means } };
    }

    private readonly means = new Map<string, number[]>();
    private meanOf(key: string, tex: Texture): number[] {
        const known = this.means.get(key) ?? meanTexel(tex.image);
        this.means.set(key, known);
        return known;
    }

    private rect(key: string, texture: () => Texture | null): Rect {
        const known = this.rects.get(key);
        if (known) return known;
        const info = texture();
        const rect = info ? this.place(info) : NO_TEXTURE;
        this.rects.set(key, rect);
        return rect;
    }

    private place(info: Texture): Rect {
        let img = info.image;
        /* a filling atlas takes big textures at 64 px */
        if (this.shelfY + img.height + 2 > ATLAS && Math.max(img.width, img.height) > 64) {
            img = resample(img, Math.min(64, img.width), Math.min(64, img.height), BILINEAR);
        }
        if (this.shelfX + img.width + 2 > ATLAS) {
            this.shelfX = 0;
            this.shelfY += this.shelfH + 2;
            this.shelfH = 0;
        }
        const uv = [Math.max(1, info.width), Math.max(1, info.height)] as const;
        if (this.shelfY + img.height + 2 > ATLAS) {
            this.full = true;
            return [1, 1, 2, 2, uv[0], uv[1]];
        }
        const u0 = this.shelfX + 1;
        const v0 = this.shelfY + 1;
        this.blit(img, u0, v0);
        this.shelfX += img.width + 2;
        this.shelfH = Math.max(this.shelfH, img.height);
        return [u0, v0, img.width, img.height, uv[0], uv[1]];
    }

    /* the texture at (u0, v0), its edge rows and columns repeated one pixel outward */
    private blit(img: RgbaImage, u0: number, v0: number): void {
        const { width: w, height: h, pixels } = img;
        const row = (y: number) => pixels.subarray(y * w * 4, (y + 1) * w * 4);
        for (let y = 0; y < h; y++) this.pixels.set(row(y), ((v0 + y) * ATLAS + u0) * 4);
        this.pixels.set(row(0), ((v0 - 1) * ATLAS + u0) * 4);
        this.pixels.set(row(h - 1), ((v0 + h) * ATLAS + u0) * 4);
        for (let y = v0 - 1; y <= v0 + h; y++) {
            const left = (y * ATLAS + u0) * 4;
            this.pixels.copyWithin(left - 4, left, left + 4);
            const right = (y * ATLAS + u0 + w - 1) * 4;
            this.pixels.copyWithin(right + 4, right, right + 4);
        }
    }
}

/* one triangle's sun on walls and floors (crisper than the map's, for depth when tilted) */
function sunOf(t: SceneTriangle): number | null {
    const [p, q, r] = t.v;
    const [ux, uy, uz] = [q.x - p.x, q.y - p.y, q.z - p.z];
    const [vx, vy, vz] = [r.x - p.x, r.y - p.y, r.z - p.z];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (len < 1e-4) return null;
    const up = ny / len;
    /* roof undersides would hide a tilted interior */
    if (up < -0.68) return null;
    return Math.max(
        0.52,
        Math.min(1.08, 0.66 + 0.28 * Math.max(0, up) + 0.18 * ((nx * 0.55 + nz * 0.35) / len)),
    );
}

const byte = (v: number) => Math.max(0, Math.min(255, roundHalfEven(v)));

interface Bounds {
    min: [number, number, number];
    max: [number, number, number];
}

/** The mesh and its atlas; null when no triangle survives the layer's height band. */
/** The vertices gathered so far: opaque, translucent, and their extent. */
interface Gathered {
    atlas: Atlas;
    opaque: number[][];
    xlu: number[][];
    bounds: Bounds;
}

export function buildMesh(
    res: ZeldaResources,
    batches: readonly Batch[],
    band: [number, number] | null,
): { mesh: Uint8Array; atlas: RgbaImage } | null {
    let g = gather(new Atlas(res, ATLAS_SIDES[0]), batches, band);
    for (const side of ATLAS_SIDES.slice(1)) if (g.atlas.full) g = gather(new Atlas(res, side), batches, band);
    if (!g.opaque.length && !g.xlu.length) return null;
    return { mesh: pack(g.opaque, g.xlu, g.bounds), atlas: cropAtlas(g.atlas) };
}

function gather(atlas: Atlas, batches: readonly Batch[], band: [number, number] | null): Gathered {
    const g: Gathered = {
        atlas,
        opaque: [],
        xlu: [],
        bounds: { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] },
    };
    /* a looser band than the map's, so the floor's walls rise when tilted */
    const slice: [number, number] | null = band ? [band[0] - TILT_BELOW, band[1] + TILT_ABOVE] : null;
    for (const batch of batches) {
        for (const t of batch.tris) addTriangle(g, t, batch.translucent, slice);
    }
    return g;
}

function addTriangle(
    g: Gathered,
    t: SceneTriangle,
    translucent: boolean,
    slice: [number, number] | null,
): void {
    const [a, b, c] = t.v;
    if (slice && (Math.max(a.y, b.y, c.y) < slice[0] || Math.min(a.y, b.y, c.y) > slice[1])) return;
    const sun = sunOf(t);
    if (sun === null) return;
    const { rect, mixing } = g.atlas.paint(t);
    for (const v of t.v) {
        const pos = [v.x, v.y, v.z];
        for (const k of [0, 1, 2] as const) {
            g.bounds.min[k] = Math.min(g.bounds.min[k], pos[k] ?? 0);
            g.bounds.max[k] = Math.max(g.bounds.max[k], pos[k] ?? 0);
        }
        (translucent ? g.xlu : g.opaque).push(vertexFields(t, v, rect, { sun, translucent, mixing }));
    }
}

/* a lit vertex colour: textured faces light white, untextured ones their primitive colour */
function litColour(
    t: SceneTriangle,
    v: SceneTriangle['v'][number],
    hasTex: boolean,
    sun: number,
): number[] {
    const [pr, pg, pb] = t.prim;
    const base = hasTex ? [255, 255, 255] : [pr, pg, pb];
    return t.lighting
        ? base.map(c => byte(c * sun))
        : [v.r, v.g, v.b].map((c, i) => byte((base[i] ?? 0) * (0.44 + 0.62 * (c / 255)) * sun));
}

const OUT = new Float64Array(4);
const UNSHADED = [1, 1, 1, 1];

function shadeOf(v: SceneTriangle['v'][number], sun: number, lighting: boolean): number[] {
    const shade = (c: number) => (lighting ? sun : (0.44 + 0.62 * (c / 255)) * sun);
    return [shade(v.r), shade(v.g), shade(v.b), v.a / 255];
}

/* a see-through surface's vertex: its colour into `lit`, for the shader to multiply by its texel, and its
 * alpha returned. Over a texture already mixed that is only what the shade takes off it. */
function mixedVertex({ c, means }: Mixing, lit: number[], shade: readonly number[], hasTex: boolean): number {
    const turnedOut = (by: readonly number[]): number[] => {
        c.inputs.set(means?.first ?? UNSHADED, TEXEL_AT);
        c.inputs.set(means?.second ?? UNSHADED, SECOND_AT);
        c.inputs.set(by, SHADE_AT);
        run(c, OUT);
        return [...OUT];
    };
    const shaded = turnedOut(shade);
    const whole = means && hasTex ? turnedOut(UNSHADED) : UNSHADED;
    const [r = 0, g = 0, b = 0, alpha = 0] = shaded.map((v, i) => {
        const of = whole[i] ?? 0;
        return byte((of > 0 ? v / of : 1) * 255);
    });
    if (c.ownColour) lit.splice(0, 3, r, g, b);
    return alpha;
}

function vertexFields(
    t: SceneTriangle,
    v: SceneTriangle['v'][number],
    rect: Rect,
    light: { sun: number; translucent: boolean; mixing: Mixing | null },
): number[] {
    const [u0, v0, tw, th, otw, oth] = rect;
    const hasTex = Boolean(t.tex && tw > 2);
    const s = hasTex ? ((v.s * t.scaleS) / 32 - t.uls) / otw : 0.5;
    const tt = hasTex ? ((v.t * t.scaleT) / 32 - t.ult) / oth : 0.5;
    const lit = litColour(t, v, hasTex, light.sun);
    let alpha = 255;
    if (light.mixing) alpha = mixedVertex(light.mixing, lit, shadeOf(v, light.sun, t.lighting), hasTex);
    else if (light.translucent) {
        const pa = t.prim[3];
        const raw = t.v.every(w => w.a === 0) ? (pa > 16 ? pa : 185) : v.a;
        alpha = Math.max(48, Math.min(215, roundHalfEven(raw * 0.78)));
    }
    return [
        v.x,
        v.y,
        v.z,
        s,
        tt,
        u0,
        v0,
        tw,
        th,
        lit[0] ?? 0,
        lit[1] ?? 0,
        lit[2] ?? 0,
        alpha,
        t.cms & 3,
        t.cmt & 3,
    ];
}

function pack(opaque: number[][], xlu: number[][], b: Bounds): Uint8Array {
    const all = [...opaque, ...xlu];
    const out = new Uint8Array(HEADER_BYTES + all.length * VERTEX_BYTES);
    const view = new DataView(out.buffer);
    out.set([0x47, 0x53, 0x33, 0x44]);
    view.setUint32(4, 1, true);
    view.setUint32(8, opaque.length, true);
    view.setUint32(12, xlu.length, true);
    const mid = (k: 0 | 1 | 2) => 0.5 * (b.min[k] + b.max[k]);
    view.setFloat32(16, mid(0), true);
    view.setFloat32(20, mid(1), true);
    view.setFloat32(24, mid(2), true);
    const radius = Math.max(50, 0.5 * Math.hypot(b.max[0] - b.min[0], b.max[2] - b.min[2]));
    view.setFloat32(28, radius, true);
    all.forEach((v, i) => {
        const at = HEADER_BYTES + i * VERTEX_BYTES;
        for (let k = 0; k < 5; k++) view.setFloat32(at + k * 4, v[k] ?? 0, true);
        for (let k = 0; k < 4; k++) view.setUint16(at + 20 + k * 2, v[5 + k] ?? 0, true);
        for (let k = 0; k < 6; k++) out[at + 28 + k] = v[9 + k] ?? 0;
    });
    return out;
}

function cropAtlas(atlas: Atlas): RgbaImage {
    const h = atlas.usedHeight();
    return { width: ATLAS, height: h, pixels: atlas.pixels.slice(0, ATLAS * h * 4) };
}
