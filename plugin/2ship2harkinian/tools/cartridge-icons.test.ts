import { gzipSync } from 'fflate';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AssetOutput, InputFile } from '@mabelguide/sdk';
import { tarMember } from '../../ship-of-harkinian/fixtures/tarball.js';
import { buildCartridgeIcons, scanCartridges } from '../../zelda/tools/cartridge/icons.js';
import { MM_CARTRIDGE, MM_LAYOUT, read2ShipTarball, TWOSHIP_SOURCE_INPUT } from './cartridge-icons.js';

const input = (bytes: Uint8Array, name: string): InputFile => ({
    name,
    size: bytes.length,
    read: (o, l) => bytes.slice(o, o + l),
});
const word = (x: number) => [(x >>> 24) & 0xff, (x >>> 16) & 0xff, (x >>> 8) & 0xff, x & 0xff];

/* a Yaz0 block holding `bytes` as literals */
function yaz0(bytes: number[]): number[] {
    const out = [0x59, 0x61, 0x7a, 0x30, ...word(bytes.length), 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < bytes.length; i += 8) {
        const k = Math.min(8, bytes.length - i);
        out.push((0xff << (8 - k)) & 0xff, ...bytes.slice(i, i + 8));
    }
    return out;
}

/*
 * A hand-made NZSE.0 cartridge: file 1, "icon_item_static_yar", is a yar archive of two blocks,
 * each one 2×2 RGBA32 texture, coloured (10, 20, 30) and (40, 50, 60).
 */
function cartridge(): Uint8Array {
    const texel = (rgb: number[]) => [...rgb, 255, ...rgb, 255, ...rgb, 255, ...rgb, 255];
    const a = yaz0(texel([10, 20, 30]));
    const b = yaz0(texel([40, 50, 60]));
    const yar = [...word(12), ...word(a.length), ...word(a.length + b.length), ...a, ...b];
    const at = 0x2000;
    const rom = new Uint8Array(at + yar.length);
    const v = new DataView(rom.buffer);
    v.setUint32(0, 0x80371240);
    rom.set([...'NZSE'].map(c => c.charCodeAt(0)), 0x3b);
    [0, 0x1060, 0, 0].forEach((x, k) => v.setUint32(0x1000 + k * 4, x));
    [0x1060, 0x1060 + yar.length, at, 0].forEach((x, k) => v.setUint32(0x1010 + k * 4, x));
    rom.set(yar, at);
    return rom;
}

const enc = (s: string) => new TextEncoder().encode(s);
const tex = (name: string, offset: number) =>
    `<Texture Name="${name}" OutName="x" Format="rgba32" Width="2" Height="2" Offset="0x${offset.toString(16)}"/>`;
function sources(): Map<string, Uint8Array> {
    const files = new Map<string, Uint8Array>([[MM_LAYOUT.fileList, enc('makerom\nicon_item_static_yar\n')]]);
    MM_LAYOUT.xmls.forEach((x, i) =>
        files.set(
            x,
            enc(
                i === 0
                    ? `<Root><File Name="icon_item_static_yar" Segment="8">\n${tex('gA', 0)}\n${tex('gB', 16)}\n</File></Root>`
                    : '<Root></Root>',
            ),
        ),
    );
    return files;
}
const centre = (o: AssetOutput | undefined) =>
    o?.kind === 'image' ? [...o.pixels.subarray((64 * 128 + 64) * 4, (64 * 128 + 64) * 4 + 4)] : [];

describe("Majora's Mask icons from the N64 cartridge (MM-03)", () => {
    afterEach(() => vi.unstubAllGlobals());

    /* the asset sandbox (QuickJS) has no TextDecoder: a real job failed on it, 2026-12-10 */
    it('builds without TextDecoder, as in the sandbox', () => {
        vi.stubGlobal('TextDecoder', undefined);
        const cart = scanCartridges([input(cartridge(), 'mm.z64')], MM_CARTRIDGE).cart;
        if (!cart) throw new Error('no cartridge');
        const g = { ...MM_CARTRIDGE, icons: { first: 'icon_item_static_yar/gA' }, tints: {} };
        expect(buildCartridgeIcons(cart, g, sources()).map(o => o.id)).toEqual(['first']);
    });

    it('reads an icon from inside a yar archive, at its place in the joined blocks', () => {
        const cart = scanCartridges([input(cartridge(), 'mm.z64')], MM_CARTRIDGE).cart;
        expect(cart?.buildId).toBe('NZSE.0');
        if (!cart) return;
        const g = { ...MM_CARTRIDGE, icons: { first: 'icon_item_static_yar/gA', second: 'icon_item_static_yar/gB' }, tints: {} };
        const out = buildCartridgeIcons(cart, g, sources());
        expect(out.map(o => o.id)).toEqual(['first', 'second']);
        expect(centre(out[0])).toEqual([10, 20, 30, 255]);
        expect(centre(out[1])).toEqual([40, 50, 60, 255]);
    });

    it('has a layout file for every file an icon names (else the build stops on the PC)', () => {
        /* a layout XML is named for its file, less the _yar of an archive */
        const xmlNames = new Set(MM_LAYOUT.xmls.map(x => x.slice(x.lastIndexOf('/') + 1, -'.xml'.length)));
        for (const ref of Object.values(MM_CARTRIDGE.icons)) {
            const file = ref.split('/').slice(-2)[0] ?? '';
            expect(xmlNames, ref).toContain(file.replace(/_yar$/, ''));
        }
    });

    it('refuses an icon whose named file differs from where the layouts place it', () => {
        const cart = scanCartridges([input(cartridge(), 'mm.z64')], MM_CARTRIDGE).cart;
        if (!cart) throw new Error('no cartridge');
        const g = { ...MM_CARTRIDGE, icons: { first: 'icon_item_24_static_yar/gA' }, tints: {} };
        expect(() => buildCartridgeIcons(cart, g, sources())).toThrow(/names icon_item_24_static_yar/);
    });

    it("reads only the layout files out of 2Ship's source tarball", () => {
        const members = [MM_LAYOUT.fileList, ...MM_LAYOUT.xmls].flatMap(p =>
            tarMember(`2ship2harkinian-99a989d/${p}`, '0', `<!-- ${p} -->`),
        );
        const tarball = gzipSync(
            Buffer.concat([...tarMember('2ship2harkinian-99a989d/README.md', '0', 'other'), ...members, Buffer.alloc(1024)]),
        );
        const files = read2ShipTarball(input(tarball, TWOSHIP_SOURCE_INPUT));
        expect([...files.keys()].sort()).toEqual([MM_LAYOUT.fileList, ...MM_LAYOUT.xmls].sort());
        const lonely = gzipSync(Buffer.concat([...members.slice(0, 2), Buffer.alloc(1024)]));
        expect(() => read2ShipTarball(input(lonely, TWOSHIP_SOURCE_INPUT))).toThrow(/not 2Ship's source/);
    });

    it("names another Majora's Mask build rather than skipping it silently", () => {
        const jp = cartridge();
        jp[0x3e] = 'J'.charCodeAt(0);
        expect(scanCartridges([input(jp, 'mm-jp.z64')], MM_CARTRIDGE)).toEqual({ otherBuilds: ['NZSJ.0'] });
    });
});
