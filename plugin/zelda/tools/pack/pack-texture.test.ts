import { randomBytes } from 'node:crypto';
import { constants, crc32, deflateRawSync } from 'node:zlib';
import { ASSET_LIMITS, inputReadBudget } from '@mabelguide/sdk/host';
import { wasmModule } from '@mabelguide/sdk/plugin';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { packInputs } from '../../../testing/pack-inputs.js';
import { otex, packZip, plainOtex, type Member } from '../../../testing/pack-zip.js';
import { emptyFixedBlocks, emptyOwnBlocks } from '../../../testing/slow-streams.js';
import { O2rArchive } from '../o2r.js';
import { decodeOtex, isIntensity, type RgbaImage } from '../otex.js';
import { fitWithin } from '../resample.js';
import { ZeldaResources } from '../resources.js';
import {
    counted,
    MAX_PACK_DIRECTORY_BYTES,
    MAX_PACKS_DIRECTORY_BYTES,
    MAX_PICTURE_BYTES,
    PACK_BUDGET_MS,
    PackPictures,
    READ_PASSES,
    READ_SPARE_BYTES,
    TEXTURE_SIDES,
} from './pack-texture.js';

/* A pack's pictures through the WebAssembly module (OOT-149, MM-152): the same pixels the interpreter
 * makes, and the game's own picture for any that can't be had. */

const BASE_GREY = 10;
const PACK_GREY = 200;

/* a picture with hard edges, every alpha there is, and colours under the clear ones */
function busy(width: number, height: number): Uint8Array {
    const pixels = new Uint8Array(width * height * 4);
    let seed = width * 7919 + height;
    for (let i = 0; i < pixels.length; i++) {
        seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
        const noise = (seed >>> 16) & 255;
        const block = ((i >> 5) + Math.floor(i / (width * 32))) % 3;
        pixels[i] = block === 0 ? noise : block === 1 ? 255 : (i >> 2) % 5 === 0 ? 0 : 128;
    }
    return pixels;
}

async function onePack(members: readonly Member[], zip = packZip(members)) {
    const files = await packInputs({
        'oot.o2r': packZip([
            { path: 'tex', data: plainOtex(8, BASE_GREY) },
            { path: 'good', data: plainOtex(8, BASE_GREY) },
        ]),
        'mods/hd.o2r': zip,
    });
    const resources = ZeldaResources.open(files.inputs, 'oot', files.named('oot.o2r'));
    const grey = (path: string) => resources.texture(path, null, 256)?.image.pixels[0];
    return { ...files, resources, grey };
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe("a pack's picture", () => {
    it.each([
        [1024, 1024],
        [512, 256],
        [257, 256],
        [300, 77],
        [8192, 3],
        [1, 4096],
        [2, 700],
        [129, 129],
        [64, 64],
        [5, 3],
        [1, 1],
    ])('%i x %i has the pixels the interpreter makes, at every size', async (width, height) => {
        const image: RgbaImage = { width, height, pixels: busy(width, height) };
        for (const raw of [true, false]) {
            const { resources } = await onePack([{ path: 'tex', data: otex(width, height, image.pixels, { raw }) }]);
            for (const side of TEXTURE_SIDES) {
                const drawn = resources.texture('tex', null, side);
                /* its UVs stay the vanilla texture's */
                expect([drawn?.width, drawn?.height]).toEqual([8, 8]);
                const expected = fitWithin(image, side);
                expect([drawn?.image.width, drawn?.image.height]).toEqual([expected.width, expected.height]);
                expect(Buffer.compare(drawn?.image.pixels ?? new Uint8Array(), expected.pixels)).toBe(0);
            }
        }
    });

    it('keeps its own size where the base archive has no such picture', async () => {
        const { resources } = await onePack([{ path: 'new', data: otex(40, 20, busy(40, 20)) }]);
        expect(resources.texture('new', null, 32)).toMatchObject({ width: 40, height: 20, image: { width: 32, height: 16 } });
    });

    const noise = new Uint8Array(randomBytes(64 * 64 * 4));
    it.each<[string, Uint8Array | 'stored', Uint8Array]>([
        ['stored in the archive', 'stored', noise],
        ['in blocks that are not packed', deflateRawSync(otex(64, 64, noise), { level: 0 }), noise],
        ['with the fixed codes', deflateRawSync(otex(64, 64, busy(64, 64)), { strategy: constants.Z_FIXED }), busy(64, 64)],
        ['with codes alone', deflateRawSync(otex(64, 64, busy(64, 64)), { strategy: constants.Z_HUFFMAN_ONLY }), busy(64, 64)],
        [
            'after blocks with other codes',
            Buffer.concat([emptyFixedBlocks(10), emptyOwnBlocks(92), deflateRawSync(otex(64, 64, busy(64, 64)), { strategy: constants.Z_FIXED })]),
            busy(64, 64),
        ],
        ['packed the most', deflateRawSync(otex(64, 64, busy(64, 64)), { level: 9 }), busy(64, 64)],
    ])('%s', async (_, packed, pixels) => {
        const { resources } = await onePack([{ path: 'tex', data: otex(64, 64, pixels), packed }]);
        const drawn = resources.texture('tex', null, 64)?.image.pixels ?? new Uint8Array();
        expect(Buffer.compare(drawn, pixels)).toBe(0);
    });

    const KINDS: [name: string, type: number, bits: number][] = [
        ['RGBA16', 2, 16],
        ['CI4', 3, 4],
        ['CI8', 4, 8],
        ['I4', 5, 4],
        ['I8', 6, 8],
        ['IA4', 7, 4],
        ['IA8', 8, 8],
        ['IA16', 9, 16],
    ];
    it.each(KINDS)('of kind %s is decoded and scaled as the interpreter does', async (_, type, bits) => {
        for (const [width, height] of [
            [300, 77],
            [37, 5],
            [256, 256],
        ] as const) {
            const raw = otex(width, height, busy(width, height).subarray(0, (width * height * bits + 7) >> 3), { type });
            for (const entries of [0, 5, 16, 256]) {
                const colours = entries ? otex(entries, 1, busy(entries, 1)) : null;
                const { resources } = await onePack([{ path: 'tex', data: raw }, ...(colours ? [{ path: 'pal', data: colours }] : [])]);
                const image = decodeOtex(raw, colours && decodeOtex(colours)?.pixels);
                if (!image) throw new Error('no such picture');
                for (const seeThrough of [false, true]) {
                    const whole = { ...image, pixels: image.pixels.slice() };
                    if (seeThrough && isIntensity(raw)) whole.pixels.forEach((v, i) => i % 4 === 0 && (whole.pixels[i + 3] = v));
                    for (const side of TEXTURE_SIDES) {
                        const drawn = resources.texture('tex', colours && 'pal', side, seeThrough)?.image.pixels ?? new Uint8Array();
                        expect(Buffer.compare(drawn, fitWithin(whole, side).pixels)).toBe(0);
                    }
                }
            }
        }
    });

    it('of more texels than the interpreter could take, and of another kind, is drawn', async () => {
        const { grey } = await onePack([{ path: 'tex', data: otex(4096, 4096, new Uint8Array(8 * 1024 * 1024).fill(0xcc), { type: 5 }) }]);
        expect(grey('tex')).toBe(0xcc);
        expect(wasmModule('pack-texture.wasm').memoryBytes()).toBeLessThanOrEqual(150 * 1024 * 1024);
    });

    it('of another kind has the palette the pack gives it', async () => {
        const palette = otex(2, 1, Uint8Array.from([1, 2, 3, 255, 40, 50, 60, 255]));
        const { resources } = await onePack([
            { path: 'ci', data: otex(2, 1, Uint8Array.from([1, 0]), { type: 4 }) },
            { path: 'pal', data: palette },
        ]);
        expect([...(resources.texture('ci', 'pal', 256)?.image.pixels ?? [])]).toEqual([40, 50, 60, 255, 1, 2, 3, 255]);
    });
});

/* a stream that unpacks to `size` zeros, whatever the directory says */
const zeros = (size: number) => deflateRawSync(new Uint8Array(size), { level: 9 });
const GOOD: Member = { path: 'good', data: plainOtex(300, PACK_GREY) };

describe('a damaged or lying picture is the plain game one, and the rest of the pack is used', () => {
    const picture = otex(300, 300, busy(300, 300));
    const whole = deflateRawSync(picture);
    const cut = whole.subarray(0, whole.length - 200);
    const flipped = new Uint8Array(whole);
    flipped[whole.length >> 1] = (flipped[whole.length >> 1] ?? 0) ^ 0x10;
    const header = (width: number, height: number) => otex(width, height, new Uint8Array(64));

    /* what the pack's directory shows: said in the build's report */
    const told: [string, Partial<Member>][] = [
        ['a size of nothing', { claims: { size: 0 } }],
        ['no packed bytes', { claims: { packed: 0 } }],
        ['a size over the largest picture', { claims: { size: MAX_PICTURE_BYTES + 1, packed: 1024 * 1024 } }],
        ['a size of 4 GB', { claims: { size: 0xffffffff } }],
        ['a ratio no packing reaches', { claims: { size: 60_000_000, packed: 1000 } }],
        ['more packed than unpacked', { claims: { packed: picture.length * 2 } }],
        ['an unknown packing', { claims: { method: 93 } }],
        ['two sizes for stored bytes', { packed: 'stored', claims: { packed: picture.length - 1 } }],
    ];
    /* only its bytes show it */
    const untold: [string, Partial<Member>][] = [
        ['a wrong checksum', { claims: { crc: 1 } }],
        ['a size too small', { claims: { size: picture.length - 1 } }],
        ['a size too big', { claims: { size: picture.length + 1 } }],
        ['a size too big, with the checksum of what is not there', { claims: { size: picture.length + 9, crc: crc32(new Uint8Array(9), crc32(picture)) } }],
        ['a truncated stream', { packed: cut }],
        ['a flipped bit', { packed: flipped }],
        ['a wrong checksum on stored bytes', { packed: 'stored', claims: { crc: 1 } }],
        ['a zip bomb: 64 MB from what claims 1 MB', { packed: zeros(64_000_000), claims: { size: 1_000_000, packed: 62_000 } }],
        ['64 MiB of blocks that hold nothing', { packed: emptyFixedBlocks(64 << 20), claims: { size: 64 << 20 } }],
        ['64 MiB of blocks that hold nothing but codes', { packed: emptyOwnBlocks(64 << 20), claims: { size: 64 << 20 } }],
        ['a whole picture after more empty blocks than any packer makes', { packed: Buffer.concat([emptyOwnBlocks(92_000), whole]) }],
        ['bytes that are no stream', { packed: new Uint8Array(500).fill(0xff) }],
        ['a place past the end of the file', { claims: { at: 0x7fffffff } }],
        ['a place that is no entry', { claims: { at: 7 } }],
        ['packed bytes that run past the end', { claims: { packed: picture.length } }],
        ['no width', { data: header(0, 300) }],
        ['no height', { data: header(300, 0) }],
        ['a huge width', { data: header(0xffffffff, 1) }],
        ['a side over 8192', { data: header(8193, 1) }],
        ['more texels than bytes', { data: header(8192, 8192) }],
        ['a data length past its end', { data: Uint8Array.from(picture, (b, i) => (i === 79 ? 0x7f : b)) }],
        ['a cut header', { data: picture.subarray(0, 40) }],
        ['something that is no picture', { data: new Uint8Array(5000).fill(65) }],
        ['a picture of a kind there is not', { data: otex(4, 4, new Uint8Array(64), { type: 77 }) }],
        ['more texels of another kind than 4096 x 4096', { data: otex(8192, 4096, new Uint8Array(16 * 1024 * 1024), { type: 5 }) }],
        ['a kind that only looks right in 32 bits', { data: otex(4, 4, new Uint8Array(64), { type: 0xffffff01 }) }],
        ['too few bytes for its kind', { data: otex(9, 9, new Uint8Array(40), { type: 5 }) }],
    ];

    it.each([...told.map(t => [...t, true] as const), ...untold.map(t => [...t, false] as const)])('%s', async (_, lie, isTold) => {
        const { grey, resources, overBudget } = await onePack([{ path: 'tex', data: picture, ...lie }, GOOD]);
        expect(grey('tex')).toBe(BASE_GREY);
        expect(grey('good')).toBe(PACK_GREY);
        expect(resources.icon('tex', 128)).toMatchObject({ fromMod: false, image: { width: 8 } });
        expect(overBudget()).toBeNull();
        expect(resources.notes()).toEqual(
            isTold ? ["hd.o2r: 1 of its pictures can't be used (damaged, or bigger than 4096 x 4096), so the game's own are drawn for them."] : [],
        );
    });

    it('a damaged palette is the game’s own', async () => {
        const { inputs, named } = await packInputs({
            'oot.o2r': packZip([
                { path: 'ci', data: otex(1, 1, Uint8Array.from([0]), { type: 4 }) },
                { path: 'pal', data: otex(1, 1, Uint8Array.from([1, 2, 3, 255])) },
            ]),
            'mods/hd.o2r': packZip([{ path: 'pal', data: otex(1, 1, Uint8Array.from([9, 9, 9, 255])), claims: { crc: 1 } }]),
        });
        const resources = ZeldaResources.open(inputs, 'oot', named('oot.o2r'));
        expect([...(resources.texture('ci', 'pal', 32)?.image.pixels ?? [])]).toEqual([1, 2, 3, 255]);
    });

    it.each<[string, { count?: number; offset?: number }]>([
        ['starts past its end', { offset: 0x7ffffff0 }],
        ['has more entries than bytes for them', { count: 60_000 }],
        ['starts among the pictures', { offset: 3 }],
    ])('a pack whose directory %s is left out, and said so', async (_, end) => {
        const { grey, resources } = await onePack([], packZip([GOOD], end));
        expect(grey('good')).toBe(BASE_GREY);
        expect(resources.notes()).toEqual(["hd.o2r can't be read as a texture pack, so none of its pictures are used."]);
    });

    it('damage in the game’s own archive still stops the part', async () => {
        const { inputs, named } = await packInputs({ 'oot.o2r': packZip([{ path: 'tex', data: picture, claims: { crc: 1 } }]) });
        const resources = ZeldaResources.open(inputs, 'oot', named('oot.o2r'));
        expect(() => resources.texture('tex', null, 32)).toThrow(/damaged/);
    });

    it('any byte of a packed picture changed never gets other pixels drawn', async () => {
        const small = otex(20, 20, busy(20, 20));
        const packed = deflateRawSync(small);
        for (let i = 0; i < packed.length; i += 3) {
            const bad = new Uint8Array(packed);
            bad[i] = (bad[i] ?? 0) ^ (1 << (i % 8));
            const { grey } = await onePack([{ path: 'tex', data: small, packed: bad }]);
            expect([BASE_GREY, busy(20, 20)[0]]).toContain(grey('tex'));
        }
    }, 120_000);
});

describe('what a pack may cost', () => {
    it('is held to the module’s and the core’s own limits', async () => {
        await packInputs({});
        const module = wasmModule('pack-texture.wasm');
        expect(module.call('maxRawBytes')).toBe(MAX_PICTURE_BYTES);
        expect(READ_PASSES * 1000 + READ_SPARE_BYTES).toBe(inputReadBudget(1000));
        expect(PACK_BUDGET_MS).toBeLessThan(ASSET_LIMITS.callMs / 2);
    });

    it('takes a 4096 x 4096 picture, in no more memory than the module may have', async () => {
        const { grey } = await onePack([{ path: 'tex', data: plainOtex(4096, PACK_GREY, true), packed: 'stored' }]);
        expect(grey('tex')).toBe(PACK_GREY);
        expect(wasmModule('pack-texture.wasm').memoryBytes()).toBeLessThanOrEqual(150 * 1024 * 1024);
    }, 120_000);

    it('past its time, a part draws the rest plain; the next has its own', async () => {
        const { inputs, named } = await onePack([{ path: 'tex', data: plainOtex(8, PACK_GREY) }, GOOD]);
        let at = 0;
        const now = () => (at += PACK_BUDGET_MS);
        const resources = ZeldaResources.open(inputs, 'oot', named('oot.o2r'), now);
        const greys = () => ['tex', 'good'].map(p => resources.texture(p, null, 32)?.image.pixels[0]);
        /* the first part's time went on opening the pack */
        resources.startPart();
        resources.startPart();
        /* one picture takes a whole budget here: that is not past it, two are */
        expect(greys()).toEqual([PACK_GREY, PACK_GREY]);
        resources.startPart();
        const spent = ZeldaResources.open(inputs, 'oot', named('oot.o2r'), () => (at += PACK_BUDGET_MS + 1));
        /* the first part's went on opening */
        spent.startPart();
        spent.startPart();
        const drawn = ['tex', 'good'].map(p => spent.texture(p, null, 32)?.image.pixels[0]);
        expect(drawn).toEqual([PACK_GREY, BASE_GREY]);
        spent.startPart();
        expect(spent.texture('good', null, 32)?.image.pixels[0]).toBe(PACK_GREY);
    });

    /* Every step a hostile file can lengthen moves the clock: the first budget was tried with raw RGBA
     * alone, and decoding was found uncounted (the review of 83eceea). */
    it.each(['unpack', 'decode', 'resize', 'the palette', 'opening the pack'])('the time %s takes is counted', async step => {
        const { inputs, named } = await onePack([
            { path: 'tex', data: otex(64, 64, new Uint8Array(4096).fill(0xcc), { type: 6 }) },
            { path: 'pal', data: otex(1, 1, new Uint8Array(4)) },
            GOOD,
        ]);
        let at = 0;
        const slow = () => void (at += PACK_BUDGET_MS + 1);
        const host: unknown = Reflect.get(globalThis, '__gsWasm');
        if (typeof host !== 'object' || host === null) throw new Error('no module');
        const call: unknown = Reflect.get(host, 'call');
        if (typeof call !== 'function') throw new Error('no call');
        let unpacked = 0;
        Reflect.set(host, 'call', (file: string, fn: string, ...args: number[]): unknown => {
            if (fn === 'unpack') unpacked++;
            if (fn === step || (step === 'the palette' && fn === 'unpack' && unpacked === 1)) slow();
            const answer: unknown = Reflect.apply(call, host, [file, fn, ...args]);
            return answer;
        });
        let opening = true;
        const files = inputs.map(f => ({
            ...f,
            read: (offset: number, length: number) => {
                if (opening && step === 'opening the pack' && f.name === 'mods/hd.o2r') slow();
                return f.read(offset, length);
            },
        }));
        const resources = ZeldaResources.open(files, 'oot', named('oot.o2r'), () => at);
        opening = false;
        resources.startPart();
        const grey = (path: string, palette: string | null = null) => resources.texture(path, palette, 32)?.image.pixels[0];
        grey('tex', step === 'the palette' ? 'pal' : null);
        expect(grey('good')).toBe(BASE_GREY);
        resources.startPart();
        if (step === 'opening the pack') expect(grey('good')).toBe(PACK_GREY);
    });

    it('opens no pack with a longer directory than any has, and only so many of the longest', async () => {
        /* entries of one long name each: a directory's length without a slow one's count */
        const pack = (bytes: number) => {
            const path = 'n'.repeat(60_000);
            const count = Math.floor(bytes / (46 + path.length));
            const many = Array.from({ length: count - 1 }, () => ({ path, data: new Uint8Array(1), packed: 'stored' as const }));
            return packZip([...many, GOOD]);
        };
        const names = async (packs: Record<string, Uint8Array>) => {
            const { inputs, named } = await packInputs({ 'oot.o2r': packZip([{ path: 'good', data: plainOtex(8, BASE_GREY) }]), ...packs });
            return ZeldaResources.open(inputs, 'oot', named('oot.o2r')).notes().map(n => n.split(' ')[0]);
        };
        expect(MAX_PACKS_DIRECTORY_BYTES).toBe(3 * MAX_PACK_DIRECTORY_BYTES);
        const long = pack(MAX_PACK_DIRECTORY_BYTES);
        expect(await names({ 'mods/a.o2r': pack(MAX_PACK_DIRECTORY_BYTES + 200_000), 'mods/b.o2r': long })).toEqual(['a.o2r']);
        /* the ones the game loads last win, so they are opened first */
        expect(await names({ 'mods/a.o2r': long, 'mods/b.o2r': long, 'mods/c.o2r': long, 'mods/d.o2r': long })).toEqual(['a.o2r']);
    }, 120_000);

    it('stops reading a pack before the core would switch the build off', async () => {
        const size = 1024;
        const picture = otex(size, size, new Uint8Array(randomBytes(size * size * 4)));
        const { inputs, named, overBudget } = await onePack([{ path: 'tex', data: picture, packed: 'stored' }]);
        const file = counted(named('mods/hd.o2r'));
        const pack = { file, archive: O2rArchive.open(file.input) };
        const pictures = new PackPictures(() => 0);
        expect(inputs).toHaveLength(2);
        let made = 0;
        while (made < 100 && pictures.sides(pack, 'tex')) made++;
        /* three times over and 64 MiB: 19 of its 4 MiB */
        expect(made).toBeGreaterThan(15);
        expect(made).toBeLessThan(20);
        expect(overBudget()).toBeNull();
        /* a later part would be plain for good: it fails instead, and the core opens the files anew */
        pictures.startPart();
        expect(pictures.sides(pack, 'tex')).toBeNull();
        pictures.startPart();
        expect(() => pictures.sides(pack, 'tex')).toThrow(/read more than 3 times over/);
        expect(overBudget()).not.toBeNull();
    }, 120_000);
});
