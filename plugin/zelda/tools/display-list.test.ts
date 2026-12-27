import { describe, expect, it } from 'vitest';
import { modelTriangles } from './display-list.js';
import { identity, type ActorModel, type Triangle } from './model.js';
import type { O2rArchive } from './o2r.js';
import type { ZeldaResources } from './resources.js';
import { renderToken, texel } from './token.js';

/* A made-up object's display lists, vertices and textures (no game data): what the walk hands the
 * token renderer, and the colours, opacity and framing a pick asks of it (#4). */

const [VTX, TEX, DL_A, DL_B] = ['objects/o/gVtx', 'objects/o/gTex', 'objects/o/gADL', 'objects/o/gBDL'];
const [EYES, MOUTH, OTHER] = ['objects/o/gEyeTex', 'objects/o/gMouthTex', 'objects/o/gOtherTex'];
const PATHS = [VTX, TEX];

function resource(magic: string, words: readonly number[]): Uint8Array {
    const raw = new Uint8Array(72 + words.length * 4);
    raw.set(Buffer.from(magic, 'latin1'), 4);
    const view = new DataView(raw.buffer);
    words.forEach((w, i) => view.setUint32(72 + i * 4, w >>> 0, true));
    return raw;
}

/* xyz, then s and t, 16 bytes a vertex */
function vertices(...points: ReadonlyArray<readonly [number, number, number]>): Uint8Array {
    const raw = resource('RRAO', new Array<number>(points.length * 4).fill(0));
    const view = new DataView(raw.buffer);
    view.setUint32(68, points.length, true);
    points.forEach((p, i) => p.forEach((v, k) => view.setInt16(72 + i * 16 + k * 2, v, true)));
    return raw;
}

const LOAD_3 = [0x32000000 | (3 << 12) | 6, 0, 0, 0];
const TRIANGLE = [0x05000204, 0];
const END = [0xdf000000, 0];
/* point the image at a segment, then load it to tile 0 */
const fromSegment = (segment: number) => [0xfd000000, (segment << 24) | 1, 0xf3000000, 0];
const namedTexture = [0x20000000, 0, 0, 1, 0xf3000000, 0];

const POINTS = [[0, 0, 0], [100, 0, 0], [0, 100, 0]] as const;

function resources(lists: Record<string, number[]>, points: ReadonlyArray<readonly [number, number, number]> = POINTS) {
    const files: Record<string, Uint8Array> = { [VTX]: vertices(...points) };
    for (const [path, words] of Object.entries(lists)) files[path] = resource('TLDO', words);
    const base = { has: (p: string) => p in files, read: (p: string) => files[p] } as unknown as O2rArchive;
    return (texel: readonly number[]) =>
        ({
            base,
            pathOf: (_: number, lo: number) => PATHS[lo],
            texture: (path: string | null) =>
                path === null
                    ? null
                    : { width: 1, height: 1, image: { width: 1, height: 1, pixels: Uint8Array.from(texel) } },
        }) as unknown as ZeldaResources;
}

const model = (over: Partial<ActorModel>): ActorModel => ({
    calls: [{ dl: DL_A, matrix: identity() }],
    flex: [],
    eyeTex: EYES,
    mouthTex: MOUTH,
    anyTex: null,
    tlut: null,
    ...over,
});
const GREY = [128, 128, 128, 255];

describe('modelTriangles', () => {
    const drawnFrom = (segment: number, over: Partial<ActorModel> = {}) =>
        modelTriangles(
            resources({ [DL_A]: [...LOAD_3, ...fromSegment(segment), ...TRIANGLE, ...END] })(GREY),
            model(over),
        ).map(t => t.tex);

    it('OOT-24: draws a segment with the texture a pick puts there, over the eyes and the mouth', () => {
        expect([drawnFrom(8), drawnFrom(9), drawnFrom(10)]).toEqual([[EYES], [MOUTH], [EYES]]);
        const segments = { 0x09: EYES, 0x0a: OTHER };
        expect([drawnFrom(8, { segments }), drawnFrom(9, { segments }), drawnFrom(10, { segments })]).toEqual([
            [EYES],
            [EYES],
            [OTHER],
        ]);
    });

    it('OOT-176: draws the texture a pick names in place of the one a list does', () => {
        expect([drawnFrom(8, { instead: { [EYES]: OTHER } }), drawnFrom(9, { instead: { [EYES]: OTHER } })]).toEqual([[OTHER], [MOUTH]]);
    });

    it("MM-22: runs a pick's lists on from each other (a material, then its model), and limbs apart", () => {
        const res = resources({ [DL_A]: [...namedTexture, ...END], [DL_B]: [...LOAD_3, ...TRIANGLE, ...END] })(GREY);
        const calls = [DL_A, DL_B].map(dl => ({ dl, matrix: identity() }));
        expect(modelTriangles(res, model({ calls })).map(t => t.tex)).toEqual([null]);
        expect(modelTriangles(res, model({ calls, oneRun: true })).map(t => t.tex)).toEqual([TEX]);
    });

    it.each([0x0c, 0x0d])('OOT-24: places vertices with the matrix a list loads from segment %i', segment => {
        const res = resources({
            [DL_A]: [0xda380003, ((segment << 24) | 64) >>> 0, ...LOAD_3, ...TRIANGLE, ...END],
        })(GREY);
        const half = identity().map(v => v * 0.5);
        const [t] = modelTriangles(res, model({ flex: [identity(), half] }));
        expect(t?.v[1].x).toBe(50);
    });
});

describe("a pick's colours and framing", () => {
    const tris = (over: Partial<ActorModel['calls'][number]>): Triangle[] =>
        modelTriangles(
            resources({ [DL_A]: [...LOAD_3, ...fromSegment(8), ...TRIANGLE, ...END] })(GREY),
            model({ calls: [{ dl: DL_A, matrix: identity(), ...over }] }),
        );
    const colourOf = (texel: readonly number[], tint?: ActorModel['calls'][number]['tint']) => {
        const px = renderToken(resources({})(texel), tris(tint ? { tint } : {}))?.pixels;
        if (!px) return null;
        /* a pixel well inside: the outermost may be the pale edge of a black one (OOT-146) */
        const drawn = [...px.keys()].filter(i => i % 4 === 3 && px[i]);
        const at = (drawn[drawn.length >> 1] ?? 3) - 3;
        return [...px.slice(at, at + 3)];
    };
    /* what the flat shade makes of white, so the colours below are ratios of it */
    const [shaded = 0] = colourOf([200, 200, 200, 255]) ?? [];

    it("MM-22, OOT-24: mixes an actor's two colours by the texel's brightness", () => {
        const tint = { dark: [200, 0, 0], bright: [0, 0, 200] } as const;
        expect(colourOf([0, 0, 0, 255], tint)).toEqual([shaded, 0, 0]);
        expect(colourOf([255, 255, 255, 255], tint)).toEqual([0, 0, shaded]);
        const [r = 0, g, b = 0] = colourOf([128, 128, 128, 255], tint) ?? [];
        expect(g).toBe(0);
        expect(Math.abs(r - b)).toBeLessThan(4);
    });

    it("MM-22: takes a puff's opacity from its brightness, so a Boe is no triangle", () => {
        const black = { dark: [0, 0, 0], bright: [0, 0, 0] } as const;
        expect(colourOf([0, 0, 0, 255], { ...black, puff: true })).toBeNull();
        expect(colourOf([255, 255, 255, 255], { ...black, puff: true })).toEqual([0, 0, 0]);
        expect(colourOf([0, 0, 0, 255], black)).toEqual([0, 0, 0]);
    });

    it('MM-22: frames a puff by what is drawn of it, not by the flat triangle it lies on', () => {
        /* the small triangle's texture is bright, so drawn; the large one's black, so clear */
        const res = {
            texture: (path: string) => resources({})(path === EYES ? [255, 255, 255, 255] : [0, 0, 0, 255]).texture(path, null, 128),
        } as unknown as ZeldaResources;
        const tint = { dark: [0, 0, 0], bright: [0, 0, 0], puff: true } as const;
        const [small] = tris({ tint });
        if (!small) throw new Error('no triangle');
        const [p0, p1, p2] = small.v;
        const large: Triangle = {
            ...small,
            tex: MOUTH,
            v: [p0, { ...p1, x: p1.x * 4 }, { ...p2, y: p2.y * 4 }],
        };
        const px = renderToken(res, [small, large])?.pixels ?? [];
        const rows = [...px].flatMap((v, i) => (i % 4 === 3 && v > 0 ? [Math.floor(i / 512)] : []));
        expect(Math.max(...rows) - Math.min(...rows)).toBeGreaterThan(100);
    });

    it('OOT-24: frames a tall figure from its head, and one that hangs from its lower end', () => {
        /* two triangles, one at each end of a tall figure: the framing keeps one */
        const [low, high] = [0, 1000].map(y => tris({}).map(t => shifted(t, y)));
        const both = [...(low ?? []), ...(high ?? [])];
        const res = resources({})([200, 200, 200, 255]);
        const rowsOf = (hangs: boolean) => {
            const px = renderToken(res, both, { hangs })?.pixels ?? [];
            const rows = [...px].flatMap((v, i) => (i % 4 === 3 && v > 0 ? [Math.floor(i / 4 / 128)] : []));
            return { first: Math.min(...rows), last: Math.max(...rows) };
        };
        const [upright, hanging] = [rowsOf(false), rowsOf(true)];
        expect(upright.first).toBeLessThan(hanging.first);
        expect(upright.last).toBeLessThan(hanging.last);
    });

    it('OOT-24, MM-22: draws a figure whole where told to, both ends of it in the picture', () => {
        const ends = [0, 1000].flatMap(y => tris({}).map(t => shifted(t, y)));
        const rowsDrawn = (seen?: 'whole' | 'from_below') => {
            const px = renderToken(resources({})([200, 200, 200, 255]), ends, { seen })?.pixels ?? [];
            const rows = [...px].flatMap((v, i) => (i % 4 === 3 && v > 0 ? [Math.floor(i / 4 / 128)] : []));
            return { top: rows.some(r => r < 40), bottom: rows.some(r => r > 88), middle: rows.some(r => r > 55 && r < 72) };
        };
        expect(rowsDrawn('whole')).toEqual({ top: true, bottom: true, middle: false });
        expect(rowsDrawn('from_below')).toEqual({ top: true, bottom: true, middle: false });
        /* its head alone otherwise, filling the picture */
        expect(rowsDrawn().middle).toBe(true);
    });

    it('OOT-24: sees one from below, so what faces the ground is nearest', () => {
        /* a plate level with the ground: seen from below its far edge is the lower one on the picture, not the higher */
        const [t] = tris({});
        if (!t) throw new Error('no triangle');
        const plate: Triangle = { ...t, v: [{ ...t.v[0], x: -100, y: 0, z: 100 }, { ...t.v[1], x: 100, y: 0, z: 100 }, { ...t.v[2], x: 0, y: 0, z: -100 }] };
        const widthAt = (seen: 'whole' | 'from_below') => {
            const px = renderToken(resources({})([200, 200, 200, 255]), [plate], { seen })?.pixels ?? [];
            const rows = [...px].flatMap((v, i) => (i % 4 === 3 && v > 0 ? [Math.floor(i / 4 / 128)] : []));
            const [first, last] = [Math.min(...rows), Math.max(...rows)];
            const upper = rows.filter(r => r < (first + last) / 2).length;
            return upper * 2 > rows.length ? 'wide above' : 'wide below';
        };
        expect([widthAt('whole'), widthAt('from_below')]).toEqual(['wide below', 'wide above']);
    });
});

/* The colours an actor's code sets, and its lists' own, through the combiner that uses them (#5) */
describe('the environment colour', () => {
    const [COMBINED, TEXEL, PRIM, SHADE, ENV, ZERO] = [0, 1, 3, 4, 5, 15];
    type Cycle = readonly [a: number, b: number, c: number, d: number];
    const setCombine = ([a0, b0, c0, d0]: Cycle, [a1, b1, c1, d1]: Cycle) => [
        (0xfc000000 | (a0 << 20) | (c0 << 15) | (a1 << 5) | c1) >>> 0,
        ((b0 << 28) | (b1 << 24) | (d0 << 15) | (d1 << 6)) >>> 0,
    ];
    /* clothes: texture x shade, then x the environment's; armour: from it to the primitive's */
    const CLOTHES = setCombine([TEXEL, ZERO, SHADE, 7], [ENV, ZERO, COMBINED, 7]);
    const GLASS = setCombine([TEXEL, ZERO, ENV, 7], [COMBINED, ZERO, PRIM, 7]);
    const ARMOUR = setCombine([PRIM, ENV, TEXEL, ENV], [COMBINED, ZERO, SHADE, 7]);
    const PLAIN = setCombine([TEXEL, ZERO, SHADE, 7], [COMBINED, ZERO, PRIM, 7]);
    /* one of the two cycles only hands on: the texture (Dark Link), the product (a Gohma Larva) */
    const TEXTURE_FIRST = setCombine([ZERO, ZERO, 31, TEXEL], [ENV, ZERO, COMBINED, 7]);
    const PRODUCT_LAST = setCombine([TEXEL, ZERO, ENV, 7], [ZERO, ZERO, 31, COMBINED]);
    const SECOND_TEXTURE = setCombine([2, TEXEL, ENV, TEXEL], [COMBINED, ZERO, SHADE, 7]);
    /* the Mask Salesman's: (texture - primitive) x the environment's + shade */
    const DIFFERENCE = setCombine([TEXEL, PRIM, ENV, SHADE], [COMBINED, ZERO, SHADE, 7]);
    const setEnv = (r: number, g: number, b: number) => [0xfb000000, ((r << 24) | (g << 16) | (b << 8) | 255) >>> 0];
    const setPrim = (r: number, g: number, b: number) => [0xfa000000, ((r << 24) | (g << 16) | (b << 8) | 255) >>> 0];
    const call = (segment: number) => [0xde000000, (segment << 24) >>> 0];
    const drawing = (...before: number[][]) => [...before.flat(), ...LOAD_3, ...fromSegment(8), ...TRIANGLE, ...END];
    const ramps = (lists: Record<string, number[]>, over: Partial<ActorModel> = {}) =>
        modelTriangles(resources(lists)(GREY), model(over)).map(t => t.ramp);
    const black = [0, 0, 0];

    it('OOT-24, MM-22: colours a texture by the combiner the list sets', () => {
        const ramp = (combine: number[]) => ramps({ [DL_A]: drawing(combine, setPrim(255, 0, 51), setEnv(10, 20, 100)) });
        expect(ramp(CLOTHES)).toEqual([{ dark: black, bright: [10, 20, 100] }]);
        expect(ramp(GLASS)).toEqual([{ dark: black, bright: [10, 0, 20] }]);
        expect(ramp(ARMOUR)).toEqual([{ dark: [10, 20, 100], bright: [255, 0, 51] }]);
        expect(ramp(TEXTURE_FIRST)).toEqual([{ dark: black, bright: [10, 20, 100] }]);
        expect(ramp(PRODUCT_LAST)).toEqual([{ dark: black, bright: [10, 20, 100] }]);
        expect(ramp(PLAIN)).toEqual([{ dark: black, bright: [255, 0, 51] }]);
        expect([SECOND_TEXTURE, DIFFERENCE].map(ramp)).toEqual([[null], [null]]);
        /* and as it was before, until something sets the colour */
        expect(ramps({ [DL_A]: drawing(CLOTHES) })).toEqual([null]);
    });

    it("MM-22: colours a texture by the primitive colour, whether the list or the actor's code sets it", () => {
        const given = { prim: [132, 0, 0] } as const;
        const capThen = (...after: number[][]) =>
            ramps({ [DL_A]: drawing(PLAIN, setPrim(255, 0, 0), call(10), ...after) }, { materials: { 10: given } });
        expect(capThen()).toEqual([{ dark: black, bright: given.prim }]);
        /* the list's own, set after the code's or alone (a ReDead's skin); neither leaves the texture as it is */
        expect(capThen(setPrim(1, 2, 3))).toEqual([{ dark: black, bright: [1, 2, 3] }]);
        expect(ramps({ [DL_A]: drawing(PLAIN, setPrim(255, 0, 0)) })).toEqual([{ dark: black, bright: [255, 0, 0] }]);
        expect(ramps({ [DL_A]: drawing(PLAIN) })).toEqual([null]);
        /* the code's leaves the environment's as it was set */
        const lists = { [DL_A]: drawing(CLOTHES, setEnv(1, 2, 3), call(10)) };
        expect(ramps(lists, { materials: { 10: given } })).toEqual([{ dark: black, bright: [1, 2, 3] }]);
    });

    it('OOT-24, MM-22: says why a list that asks for the colour is drawn without it', () => {
        const missed = (...before: number[][]) =>
            modelTriangles(resources({ [DL_A]: drawing(...before) })(GREY), model({})).map(t => t.missed);
        const set = setEnv(1, 2, 3);
        expect([missed(CLOTHES), missed(CLOTHES, set)]).toEqual([['colour'], [null]]);
        expect([missed(SECOND_TEXTURE, set), missed(DIFFERENCE, set)]).toEqual([['combiner'], ['combiner']]);
        expect([missed(PLAIN), missed()]).toEqual([[null], [null]]);
    });

    it('OOT-24, MM-22: starts each limb without the last one\'s combiner, and runs a pick\'s lists on', () => {
        const lists = { [DL_A]: drawing(CLOTHES, setEnv(1, 2, 3)), [DL_B]: drawing() };
        const calls = [DL_A, DL_B].map(dl => ({ dl, matrix: identity() }));
        const blue = { dark: black, bright: [1, 2, 3] };
        expect(ramps(lists, { calls })).toEqual([blue, null]);
        expect(ramps(lists, { calls, oneRun: true })).toEqual([blue, blue]);
    });

    it('OOT-24, MM-22: takes the colours its code puts on a segment, given or in a list of its object', () => {
        const lists = { [DL_A]: drawing(ARMOUR, call(9)), [DL_B]: [...setPrim(9, 8, 7), ...setEnv(1, 2, 3), ...END] };
        const given = { env: [30, 35, 0], prim: [245, 255, 205] } as const;
        expect(ramps(lists, { materials: { 9: given } })).toEqual([{ dark: given.env, bright: given.prim }]);
        expect(ramps(lists, { materials: { 9: DL_B } })).toEqual([{ dark: [1, 2, 3], bright: [9, 8, 7] }]);
        expect(ramps(lists, { materials: { 8: given } })).toEqual([null]);
    });

    it("OOT-24: keeps the colour from limb to limb (a Kokiri's cap is his tunic's), and takes a limb's own", () => {
        const lists = { [DL_A]: drawing(CLOTHES, call(8)), [DL_B]: drawing(CLOTHES) };
        const [tunic, head] = [{ env: [0, 130, 70] }, { env: [80, 60, 10] }] as const;
        const calls = [DL_A, DL_B].map(dl => ({ dl, matrix: identity() }));
        const drawn = (last: Partial<ActorModel['calls'][number]>) =>
            ramps(lists, { calls: [...calls, { dl: DL_B, matrix: identity(), ...last }], materials: { 8: tunic } });
        const green = { dark: black, bright: tunic.env };
        expect(drawn({})).toEqual([green, green, green]);
        expect(drawn({ colour: head })).toEqual([green, green, { dark: black, bright: head.env }]);
    });

    it('OOT-24, MM-22: draws the texture in it, channel by channel', () => {
        const drawn = (texel: number[]) => {
            const lists = { [DL_A]: drawing(ARMOUR, setPrim(200, 0, 100), setEnv(0, 200, 0)) };
            const res = resources(lists)(texel);
            const px = renderToken(res, modelTriangles(res, model({})))?.pixels ?? [];
            const at = px.findIndex((v, i) => i % 4 === 3 && v > 0) - 3;
            return [...px.slice(at, at + 3)];
        };
        const [r = 0, g, b = 0] = drawn([255, 255, 255, 255]);
        expect(g).toBe(0);
        expect(r).toBeGreaterThan(0);
        expect(Math.abs(r / 2 - b)).toBeLessThan(2);
        expect(drawn([0, 0, 0, 255])).toEqual([0, r, 0]);
        /* a red texel takes the primitive's red and the environment's green */
        expect(drawn([255, 0, 0, 255])).toEqual([r, r, 0]);
    });
});

function shifted(t: Triangle, y: number): Triangle {
    const [a, b, c] = t.v;
    return { ...t, v: [{ ...a, y: a.y + y }, { ...b, y: b.y + y }, { ...c, y: c.y + y }] };
}

describe('OOT-163: a texture mirrored over a tile wider or taller than itself', () => {
    const [CLAMPED, MIRRORED_CLAMPED] = [2, 3];
    /* tile 0's corners, from `from`, its size in texels */
    const tile = ([width, height]: [number, number], from: [number, number] = [0, 0]) => {
        const corner = (s: number, t: number) => ((s * 4) << 12) | (t * 4);
        return [(0xf2000000 | corner(from[0], from[1])) >>> 0, corner(from[0] + width - 1, from[1] + height - 1)];
    };
    const drawn = (words: readonly number[], mode = MIRRORED_CLAMPED): Triangle => {
        const set = [0xf5000000, (mode << 18) | (mode << 8)];
        const list = [...set, ...fromSegment(8), ...words, ...LOAD_3, ...TRIANGLE, ...END];
        const [only] = modelTriangles(resources({ [DL_A]: list })(GREY), model({}));
        if (!only) throw new Error('nothing drawn');
        return only;
    };
    /* what is read at -1, 0, 1, 2, 3, 4, 5 and 9 texels from the tile's own corner, along s or t, of a
     * texture 10 | 200 both ways (or twice as fine): red tells the column, green the row */
    const along = (axis: 's' | 't', t: Triangle, finer = 1): (number | undefined)[] => {
        const size = 2 * finer;
        const shade = (i: number) => (i < finer ? 10 : 200);
        const pixels = Uint8Array.from(
            Array.from({ length: size * size }, (_, i) => [shade(i % size), shade(Math.floor(i / size)), 0, 255]).flat(),
        );
        const tex = { width: 2, height: 2, image: { width: size, height: size, pixels } };
        return [-1, 0, 1, 2, 3, 4, 5, 9].map(n => {
            const texels = { s: t.uls, t: t.ult, [axis]: (axis === 's' ? t.uls : t.ult) + n };
            const at = { x: 0, y: 0, z: 0, s: texels.s * 32 + 16, t: texels.t * 32 + 16 };
            return texel({ ...t, v: [at, at, at] }, tex, [1, 0, 0], 1)[axis === 's' ? 0 : 1];
        });
    };
    const WHOLE = [10, 10, 200, 200, 10, 10, 10, 10];
    const ITS_OWN = [10, 10, 200, 200, 200, 200, 200, 200];

    it('shows its other half, then its edge: a face drawn as half of one', () => {
        for (const finer of [1, 2]) {
            const wide = drawn(tile([4, 2]));
            expect([along('s', wide, finer), along('t', wide, finer)]).toEqual([WHOLE, ITS_OWN]);
        }
    });

    it('does so upwards too, by the tile’s height', () => {
        for (const finer of [1, 2]) {
            const tall = drawn(tile([2, 4]));
            expect([along('s', tall, finer), along('t', tall, finer)]).toEqual([ITS_OWN, WHOLE]);
        }
    });

    it('goes by the tile’s size where it does not start at the texture’s corner', () => {
        const both = drawn(tile([4, 4], [6, 3]));
        expect([both.uls, both.ult]).toEqual([6, 3]);
        expect([along('s', both), along('t', both)]).toEqual([WHOLE, WHOLE]);
    });

    it('is held to its own edge where the tile is no wider, or no list sets one', () => {
        for (const words of [tile([2, 2]), []]) expect(along('s', drawn(words))).toEqual(ITS_OWN);
    });

    it('is held to its own edge where it is clamped and not mirrored, however wide the tile', () => {
        const clamped = drawn(tile([4, 4]), CLAMPED);
        expect([along('s', clamped), along('t', clamped)]).toEqual([ITS_OWN, ITS_OWN]);
    });
});
