import { describe, expect, it } from 'vitest';
import { buildLayer, layerBatches, layerTask, locationMap, wholeBatches } from './assets.js';
import { combinerOf, run, SECOND_AT, SHADE_AT, TEXEL_AT, type Mix } from './combiner.js';
import { combine, drawnResources, level, renderMode, type DrawnScene, type FixtureShape } from './fixture-drawn.js';
import { lusCrc64Halves } from './lus-crc64.js';
import { buildMesh } from './mesh.js';
import { walkEntry } from './scene-walk.js';

/*
 * A made-up room (no game data) with a brown floor under a sheet of white mist, as a boss's room has
 * one: how the map draws a surface the game draws see-through.
 */

type Rgb = [number, number, number];
const BROWN: Rgb = [120, 80, 40];
const WHITE: Rgb = [255, 255, 255];
const FLOOR = level([-1000, 1000], [-1000, 1000], 0);
const SHEET = level([-1000, 0], [-1000, 1000], 20);

/* whole render modes, as gbi.h makes them, both cycles */
const MODES = {
    G_RM_AA_ZB_XLU_SURF2: 0x005049d8,
    G_RM_ZB_CLD_SURF2: 0x00504b50,
    G_RM_AA_ZB_XLU_DECAL2: 0x00504dd8,
    G_RM_AA_ZB_OPA_DECAL2: 0x00112d58,
    G_RM_OPA_SURF: 0x0f0a4000,
    G_RM_TEX_EDGE: 0x0f0a7008,
} as const;
const SEE_THROUGH = renderMode(MODES.G_RM_AA_ZB_XLU_SURF2);
/* the combiner's inputs: the texel, the primitive colour, the shade, the environment, nothing */
const [TEXEL, PRIM, SHADE, ENV] = [1, 3, 4, 5];
const PASS = [15, 15, 31, 0] as const;
const PASS_ALPHA = [7, 7, 7, 0] as const;
/* the texel shaded, as see-through as the texel and the primitive colour are */
const MIST = combine([[TEXEL, 15, SHADE, 7], PASS], [[TEXEL, 7, PRIM, 7], PASS_ALPHA]);

const floor: FixtureShape = { tris: FLOOR, texel: BROWN };
const mist: FixtureShape = {
    tris: SHEET,
    texel: WHITE,
    drawnBy: [...SEE_THROUGH, ...MIST],
    alpha: 128,
};

function built(shapes: readonly FixtureShape[], floors = FLOOR, more: Record<string, Uint8Array> = {}, waterBoxes: DrawnScene['waterBoxes'] = []) {
    const res = drawnResources('oot', {
        sceneKey: 'spot01_scene',
        floors: [{ tris: floors }],
        shapes,
        actors: [{ id: 0x10, pos: [500, 0, 0], params: 0 }],
        more,
        waterBoxes,
    });
    const { spec, map, whole, data } = locationMap(res, 'oot', 'kakariko_village');
    if (!map || !whole) throw new Error('the room has a floor');
    const task = layerTask(spec.scene, map, 0);
    const batches = wholeBatches(res, spec.scene, whole);
    const picture = buildLayer(res, task, batches, data.collision).find(o => o.kind === 'image' && o.purpose === 'map');
    if (picture?.kind !== 'image') throw new Error('the room has a picture');
    const [a, , tx, , d, ty] = task.affine;
    const scale = picture.width / task.viewBox[0];
    const at = (x: number, z: number): number[] => {
        const [u, v] = [Math.round((a * x + tx) * scale), Math.round((d * z + ty) * scale)];
        return [...picture.pixels.subarray((v * picture.width + u) * 4, (v * picture.width + u) * 4 + 4)];
    };
    return { res, task, batches, collision: data.collision, at, under: at(-500, 0), bare: at(500, 0) };
}

const mean = ([r = 0, g = 0, b = 0]: readonly number[]) => (r + g + b) / 3;

describe('OOT-122, MM-124: a surface the game draws see-through', () => {
    it('lies over the floor as faint as the game has it, never as a slab', () => {
        const { batches, under, bare } = built([floor, mist]);
        expect(batches.map(b => [b.translucent, b.tris.length])).toEqual([[false, 2], [true, 2]]);
        expect(mean(bare)).toBeLessThan(100);
        /* half the mist's white and half the floor's brown */
        const slab = mean(built([floor, { ...mist, drawnBy: [], alpha: 255 }]).under);
        expect(slab).toBeGreaterThan(240);
        expect(Math.abs(mean(under) - (slab + mean(bare)) / 2)).toBeLessThan(4);
        expect(under[3]).toBe(255);
    });

    it('shows the map behind it where there is no floor', () => {
        const half = level([0, 1000], [-1000, 1000], 0);
        const { under } = built([{ ...floor, tris: half }, mist], half);
        expect(Math.abs((under[3] ?? 0) - 128)).toBeLessThan(4);
    });

    it.each([
        ['G_RM_AA_ZB_XLU_SURF2', true],
        ['G_RM_ZB_CLD_SURF2', true],
        ['G_RM_AA_ZB_XLU_DECAL2', true],
        ['G_RM_AA_ZB_OPA_DECAL2', false],
        /* these force the blender too, but blend with nothing of the picture */
        ['G_RM_OPA_SURF', false],
        ['G_RM_TEX_EDGE', false],
    ] as const)('goes by whether it blends over the picture: %s', (mode, translucent) => {
        const { batches } = built([floor, { ...mist, drawnBy: [...renderMode(MODES[mode]), ...MIST] }]);
        expect(batches.some(b => b.translucent)).toBe(translucent);
    });

    it('is told surface by surface within one list', () => {
        const { res } = built([floor, mist]);
        const lists = [...res.base.paths()].filter(p => /DL_\d+$/.test(p)).sort();
        const ctx = { res, sceneAnyTex: null, words: new Map<string, Uint32Array | null>(), vertices: new Map() };
        const words = lists.map(p => {
            walkEntry(ctx, p);
            return [...(ctx.words.get(p) ?? [])];
        });
        /* the mist's list, without its end, and then the floor's under a solid mode */
        const [ground = [], sheet = []] = words;
        ctx.words.set('both', Uint32Array.from([...sheet.slice(0, -2), ...renderMode(0), ...ground]));
        expect(walkEntry(ctx, 'both').map(b => [b.translucent, b.tris.length])).toEqual([[false, 2], [true, 2]]);
    });

    it('takes a texture of brightness alone for its own alpha', () => {
        const I8 = 6;
        const raw = new Uint8Array(84);
        raw.set(Buffer.from('XETO', 'latin1'), 4);
        const view = new DataView(raw.buffer);
        [I8, 2, 2, 4].forEach((v, i) => view.setUint32(64 + i * 4, v, true));
        raw.set([0, 80, 160, 255], 80);
        const res = drawnResources('oot', { sceneKey: 'spot01_scene', floors: [{ tris: FLOOR }], shapes: [floor], more: { glow: raw } });
        const alphas = (seeThrough: boolean) => [...(res.texture('glow', null, 256, seeThrough)?.image.pixels ?? [])].filter((_, i) => i % 4 === 3);
        expect(alphas(true)).toEqual([0, 80, 160, 255]);
        expect(alphas(false)).toEqual([255, 255, 255, 255]);
    });
});

/* a 4x4 texture: its type, its texels' size, and their bytes over and over */
const [RGBA32, I8, IA16] = [1, 6, 9];
function textureOf(type: number, size: number, bytes: readonly number[]): Uint8Array {
    const raw = new Uint8Array(80 + 16 * size);
    raw.set(Buffer.from('XETO', 'latin1'), 4);
    const view = new DataView(raw.buffer);
    [type, 4, 4, 16 * size].forEach((v, i) => view.setUint32(64 + i * 4, v, true));
    for (let i = 80; i < raw.length; i++) raw[i] = bytes[(i - 80) % bytes.length] ?? 0;
    return raw;
}
/* a brightness texture, all its texels alike */
const glow = (brightness: number): Uint8Array => textureOf(I8, 1, [brightness]);
/* loads a texture by its name */
const load = (name: string): number[] => [0x20000000, 0, ...lusCrc64Halves(name), 0xf3000000, 0];
/* loads 'glow' as the second texture */
const SECOND = [0xf5000100, 0x07000000, 0x20000000, 0, ...lusCrc64Halves('glow'), 0xf3000000, 0x07000000, 0xf5000100, 0x01000000];

/** What the app's shader draws of a sheet's first corner: its atlas texel by its vertex's colour, each 0 to 1. */
function tilted({ res, batches }: ReturnType<typeof built>): number[] {
    const m = buildMesh(res, batches.filter(b => b.translucent), null);
    if (!m) throw new Error('the sheet has a mesh');
    const view = new DataView(m.mesh.buffer);
    const at = (view.getUint16(32 + 22, true) * m.atlas.width + view.getUint16(32 + 20, true)) * 4;
    return [0, 1, 2, 3].map(i => ((m.atlas.pixels[at + i] ?? 0) / 255) * ((m.mesh[32 + 28 + i] ?? 0) / 255));
}

describe('OOT-122, MM-124: the top of water stays painted, by the scene\'s own water boxes', () => {
    const POND_Y = -10;
    const BLUE: Rgb = [40, 90, 200];
    const BOX = { x: 250, y: POND_Y, z: -500, xLength: 300, zLength: 300 };
    /* a bed under the pond, a hole's depth below the floor beside it */
    const FLOORS = [...level([-1000, 0], [-1000, 1000], 0), ...level([0, 1000], [-1000, 1000], -100)];
    const pond: FixtureShape = { ...mist, tris: level([200, 800], [-600, 600], POND_Y), texel: BLUE };
    const room = (how: { pond?: FixtureShape; boxes?: DrawnScene['waterBoxes'] }) =>
        built([{ ...floor, tris: FLOORS }, how.pond ?? pond, mist], FLOORS, {}, how.boxes ?? [BOX]);
    /* each corner's height and alpha, the solid ones first */
    const corners = ({ res, batches }: ReturnType<typeof built>) => {
        const mesh = buildMesh(res, batches, null)?.mesh ?? new Uint8Array(32);
        const view = new DataView(mesh.buffer);
        const solid = view.getUint32(8, true);
        return Array.from({ length: (mesh.length - 32) / 36 }, (_, i) => ({
            solid: i < solid, y: view.getFloat32(32 + i * 36 + 4, true), alpha: mesh[32 + i * 36 + 31],
        }));
    };

    it('in Render, over the whole pond, beside a mist that is see-through', () => {
        const { at, under, bare } = room({});
        const painted = room({ pond: { ...pond, drawnBy: [], alpha: 255 }, boxes: [] });
        expect(at(500, -400)).toEqual(painted.at(500, -400));
        /* and where the sheet reaches past its box */
        expect(bare).toEqual(painted.bare);
        expect(room({ boxes: [] }).bare).not.toEqual(painted.bare);
        expect(mean(under)).toBeGreaterThan(140);
        expect(mean(under)).toBeLessThan(200);
    });

    it('in Tilt', () => {
        const [water, haze] = [POND_Y, 20].map(y => corners(room({})).filter(c => c.y === y));
        expect(water).toEqual(Array.from({ length: 6 }, () => ({ solid: true, y: POND_Y, alpha: 255 })));
        expect(haze).toHaveLength(6);
        expect(haze?.every(c => !c.solid && c.alpha === 128)).toBe(true);
    });

    it('and on a map drawn floor by floor', () => {
        const { res, task, collision } = room({});
        const drawn = layerBatches(res, task, collision);
        expect(drawn.filter(b => b.translucent).flatMap(b => b.tris.map(t => t.v[0].y))).toEqual([20, 20]);
    });

    it('but not a sheet high over the water, nor one beside it', () => {
        const over = room({ boxes: [{ ...BOX, y: POND_Y - 21 }] });
        const beside = room({ boxes: [{ ...BOX, z: 700 }] });
        for (const { batches } of [over, beside]) expect(batches.filter(b => b.translucent).flatMap(b => b.tris)).toHaveLength(4);
    });

    /* a decal at the pond's height, reaching into its box: a path's end, say */
    const beside = (texture: Uint8Array, mode: number = MODES.G_RM_AA_ZB_XLU_DECAL2) => {
        const decal: FixtureShape = {
            tris: level([100, 400], [-900, -300], POND_Y),
            drawnBy: [...load('decal'), ...renderMode(mode), ...MIST],
            alpha: 128,
        };
        const { batches } = built([{ ...floor, tris: FLOORS }, pond, decal], FLOORS, { decal: texture }, [BOX]);
        const seeThrough = batches.flatMap(b => b.tris.filter(t => t.mix)).length;
        const solid = batches.filter(b => !b.translucent).flatMap(b => b.tris).filter(t => t.v[0].y === POND_Y).length;
        return { seeThrough, solid };
    };
    /* all white but for one texel of the sixteen */
    const holed = textureOf(RGBA32, 4, [...new Array<number>(63).fill(255), 0]);

    it.each([
        ['a texture of brightness alone', glow(200)],
        ['a texture with a clear texel', holed],
    ])('but not a decal by the pond at its height: %s; the pond stays painted', (_, texture) => {
        expect(beside(texture)).toEqual({ seeThrough: 2, solid: 2 });
        expect(beside(texture, MODES.G_RM_AA_ZB_XLU_SURF2)).toEqual({ seeThrough: 2, solid: 2 });
    });

    it('and water whose texture is a little see-through itself', () => {
        const ripples = textureOf(IA16, 2, [200, 154]);
        expect(beside(ripples, MODES.G_RM_AA_ZB_XLU_SURF2)).toEqual({ seeThrough: 0, solid: 4 });
    });

    it("goes by the game's own texture, not a pack's", () => {
        const { res } = built([floor], FLOOR, { ripple: textureOf(RGBA32, 4, [9, 9, 9, 255]), 'alt/ripple': holed });
        expect(res.isSheet('ripple', null)).toBe(true);
        expect(res.isSheet('alt/ripple', null)).toBe(false);
    });

    it('a decal of water stays a veil over its bed, as it was', () => {
        const veil = room({ pond: { ...pond, drawnBy: [...renderMode(MODES.G_RM_AA_ZB_XLU_DECAL2), ...MIST] } });
        const tris = veil.batches.filter(b => b.translucent).flatMap(b => b.tris).filter(t => t.v[0].y === POND_Y);
        expect(tris.map(t => t.mix)).toEqual([undefined, undefined]);
    });
});

describe('OOT-122, MM-124: Render and Tilt draw a see-through surface alike', () => {
    const DARK: Rgb = [60, 60, 60];
    const FAINT = [[7, 7, 7, PRIM], PASS_ALPHA] as const;
    const TEXEL1 = 2;
    it.each([
        ['its texture by a colour', DARK, combine([[TEXEL, 15, PRIM, 7], PASS], FAINT), [0.24, 0.12, 0, 0.5]],
        ['from blue to its colour by its texture', DARK, combine([[PRIM, ENV, TEXEL, ENV], PASS], FAINT), [0.24, 0.12, 0.76, 0.5]],
        ['its colour where its texture is dark', DARK, combine([[6, TEXEL, PRIM, 7], PASS], FAINT), [0.76, 0.38, 0, 0.5]],
        ['an alpha of its own over a glow', null, combine([[TEXEL, 15, PRIM, 7], PASS], FAINT), [0.2, 0.1, 0, 0.5]],
        ['masked by a second texture', WHITE, combine([[TEXEL, 15, PRIM, 7], PASS], [[TEXEL1, 7, PRIM, 7], PASS_ALPHA]), [1, 0.5, 0, 0.1]],
    ] as const)('%s', (_, texel, how, expected) => {
        const blue = [0xfb000000, 0x0000ffff];
        const sheet: FixtureShape = {
            tris: SHEET,
            ...(texel ? { texel } : { plain: [255, 128, 0] }),
            plain: [255, 128, 0],
            alpha: 128,
            drawnBy: [
                ...(texel ? SECOND : [0x20000000, 0, ...lusCrc64Halves('glow'), 0xf3000000, 0]),
                ...SEE_THROUGH,
                ...blue,
                ...how,
            ],
        };
        const half = level([0, 1000], [-1000, 1000], 0);
        const both = built([{ ...floor, tris: half }, sheet], half, { glow: glow(51) });
        const [r = 0, g = 0, b = 0, a = 0] = both.under;
        const render = [r, g, b, a].map(v => v / 255);
        const tilt = tilted(both);
        expected.forEach((v, i) => {
            expect(render[i]).toBeCloseTo(v, 1);
            expect(tilt[i]).toBeCloseTo(v, 1);
        });
    });
});

describe('the colour combiner', () => {
    const cycle = combine([[PRIM, ENV, TEXEL, ENV], PASS], [[TEXEL, 7, PRIM, 7], [0, 7, SHADE, 7]]);
    const cyclesOf = (words: readonly number[]): Mix['cycles'] => {
        const w = walked(words);
        if (!w) throw new Error('the list draws a see-through triangle');
        return w.cycles;
    };
    function walked(words: readonly number[]): Mix | undefined {
        const { batches } = built([floor, { ...mist, drawnBy: [...SEE_THROUGH, ...words] }]);
        return batches.find(b => b.translucent)?.tris[0]?.mix;
    }
    const mixed = (mix: Mix, texel: number[], shade: number[]): number[] => {
        const out = new Float64Array(4);
        const c = combinerOf(mix);
        c.inputs.set(texel, TEXEL_AT);
        c.inputs.set(texel, SECOND_AT);
        c.inputs.set(shade, SHADE_AT);
        run(c, out);
        return [...out].map(v => Math.round(v * 1000) / 1000);
    };

    it('runs both cycles, for the colour and the alpha', () => {
        const mix: Mix = { cycles: cyclesOf(cycle), prim: [1, 0.5, 0, 0.5], lod: 0, env: [0, 0.5, 1, 1] };
        /* between the environment's colour and the primitive's by the texel; alpha: texel x primitive x shade */
        expect(mixed(mix, [0.25, 0.25, 0.25, 0.8], [1, 1, 1, 0.5])).toEqual([0.25, 0.5, 0.75, 0.2]);
        expect(mixed(mix, [1, 1, 1, 1], [1, 1, 1, 1])).toEqual([1, 0.5, 0, 0.5]);
    });

    it("draws a colour only the game's code sets as the texture, shaded", () => {
        /* no list sets this one's environment colour: were it black, the mist would be */
        const words = combine([[TEXEL, 15, ENV, 7], PASS], [[TEXEL, 7, PRIM, 7], PASS_ALPHA]);
        const { under, bare } = built([floor, { ...mist, drawnBy: [...SEE_THROUGH, ...words] }]);
        expect(mean(under)).toBeGreaterThan(mean(bare) + 50);
    });
});
