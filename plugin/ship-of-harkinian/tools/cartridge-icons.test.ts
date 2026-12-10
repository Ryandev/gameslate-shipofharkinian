import { describe, expect, it } from 'vitest';
import type { AssetExtractor } from '@gameslate/sdk/plugin';
import type { AssetOutput, InputFile } from '@gameslate/sdk';
import { OOT_ICON_SYMBOLS, OOT_TINTED_ICONS } from '../../zelda/tools/data/icon-tables.js';
import { openCartridge } from '../../zelda/tools/cartridge/rom.js';
import {
    buildCartridgeIcons,
    CARTRIDGE_ICONS,
    CARTRIDGE_LAYOUTS,
    LAYOUT_XMLS,
    parseTextureLayouts,
    withCartridgeIcons,
} from './cartridge-icons.js';
import { NEEDED_PREFIXES, SOH_SOURCE_INPUT } from './soh-source.js';

/*
 * A hand-made CZLE.2 cartridge whose file 1, "icon_item_static", holds one 2×2 RGBA32 texture
 * per icon symbol, texture i coloured (i, 7, 9); and SoH's layouts placing each at i × 16.
 */
const SYMBOLS = [...new Set(Object.values(OOT_ICON_SYMBOLS))];
const TABLE_AT = 0x1000;
const FILE_AT = 0x2000;
const layout = CARTRIDGE_LAYOUTS.get('CZLE.2');
if (!layout) throw new Error('no CZLE.2 layout');

function cartridgeBytes(): Uint8Array {
    const size = SYMBOLS.length * 16;
    const rom = new Uint8Array(FILE_AT + size);
    const v = new DataView(rom.buffer);
    v.setUint32(0, 0x80371240);
    rom.set([...'CZLE'].map(c => c.charCodeAt(0)), 0x3b);
    rom[0x3f] = 2;
    [0, 0x1060, 0, 0].forEach((x, k) => v.setUint32(TABLE_AT + k * 4, x));
    [0x1060, 0x1060 + size, FILE_AT, 0].forEach((x, k) => v.setUint32(TABLE_AT + 16 + k * 4, x));
    SYMBOLS.forEach((_, i) => {
        for (let p = 0; p < 4; p++) rom.set([i, 7, 9, 255], FILE_AT + i * 16 + p * 4);
    });
    return rom;
}

const textures = SYMBOLS.map(
    (s, i) => `<Texture Name="${s}" OutName="x" Format="rgba32" Width="2" Height="2" Offset="0x${(i * 16).toString(16)}"/>`,
).join('\n');
const enc = (s: string) => new TextEncoder().encode(s);
function sohFiles(xml = `<Root>\n<File Name="icon_item_static" Segment="8">\n${textures}\n</File>\n</Root>`) {
    const files = new Map<string, Uint8Array>([[layout?.fileList ?? '', enc('makerom\nicon_item_static\n')]]);
    LAYOUT_XMLS.forEach((x, i) => files.set((layout?.xmlDir ?? '') + x, enc(i === 0 ? xml : '<Root></Root>')));
    return files;
}
const input = (bytes: Uint8Array, name: string): InputFile => ({
    name,
    size: bytes.length,
    read: (o, l) => bytes.slice(o, o + l),
});
const cart = () => {
    const c = openCartridge(input(cartridgeBytes(), 'oot.v64'));
    if (!c) throw new Error('no cartridge');
    return c;
};
const centre = (o: AssetOutput | undefined) =>
    o?.kind === 'image' ? [...o.pixels.subarray((64 * 128 + 64) * 4, (64 * 128 + 64) * 4 + 4)] : [];

describe('icons from the N64 cartridge (OOT-06)', () => {
    it('reads where each texture sits from a layout XML', () => {
        const xml = '<Root><File Name="object_mag" Segment="6">\n<Texture Name="gTitleZeldaShieldLogoTex" OutName="l" Format="rgba32" Width="160" Height="160" Offset="0x300"/>\n</File></Root>';
        expect(parseTextureLayouts(xml).get('gTitleZeldaShieldLogoTex')).toEqual({
            file: 'object_mag',
            offset: 0x300,
            format: 'rgba32',
            width: 160,
            height: 160,
        });
    });

    it('builds every icon and its tinted copies, each from its own texture', () => {
        const out = buildCartridgeIcons(cart(), sohFiles());
        const tints = Object.values(OOT_TINTED_ICONS).length;
        expect(out).toHaveLength(Object.keys(OOT_ICON_SYMBOLS).length + tints);
        const hook = SYMBOLS.indexOf(OOT_ICON_SYMBOLS.hookshot ?? '');
        expect(centre(out.find(o => o.id === 'hookshot'))).toEqual([hook, 7, 9, 255]);
        const note = SYMBOLS.indexOf(OOT_ICON_SYMBOLS.song_note ?? '');
        const forest = OOT_TINTED_ICONS.song_note_forest?.rgb ?? [0, 0, 0];
        expect(centre(out.find(o => o.id === 'song_note_forest'))).toEqual([
            Math.round((note * forest[0]) / 255),
            Math.round((7 * forest[1]) / 255),
            Math.round((9 * forest[2]) / 255),
            255,
        ]);
    });

    it('refuses an icon the layouts do not place, rather than leave a gap', () => {
        expect(() => buildCartridgeIcons(cart(), sohFiles('<Root></Root>'))).toThrow(/don't place/);
    });

    it('asks SoH’s source for every layout file it reads', () => {
        const wanted = [layout.fileList, ...LAYOUT_XMLS.map(x => layout.xmlDir + x)];
        expect(wanted.filter(w => !NEEDED_PREFIXES.some(p => w.startsWith(p)))).toEqual([]);
    });
});

describe('withCartridgeIcons', () => {
    const inner = (assets: { id: string; label: string }[]): AssetExtractor => ({
        listAssets: () => ({ assets, notes: assets.length ? [] : ['no oot.o2r in these files'] }),
        buildAsset: id => [{ kind: 'notes', id, json: 'archive' }],
    });
    const rom = input(cartridgeBytes(), 'oot.v64');
    const source = input(new Uint8Array(1), SOH_SOURCE_INPUT);

    it('keeps the archive’s assets when there is an archive', () => {
        const x = withCartridgeIcons(inner([{ id: 'icons', label: 'Item icons' }]));
        const o2r = input(new Uint8Array(1), 'oot.o2r');
        expect(x.listAssets([o2r, rom, source], 'folder').assets.map(a => a.id)).toEqual(['icons']);
        expect(x.buildAsset('icons', [o2r, rom, source])).toEqual([
            { kind: 'notes', id: 'icons', json: 'archive' },
        ]);
    });

    it('offers the icons from the cartridge when there is no archive', () => {
        const list = withCartridgeIcons(inner([])).listAssets([rom, source], 'folder');
        expect(list.assets.map(a => a.id)).toEqual([CARTRIDGE_ICONS]);
        expect(list.notes.join(' ')).toMatch(/maps need/);
    });

    it('offers nothing new without the cartridge, or without SoH’s source', () => {
        const x = withCartridgeIcons(inner([]));
        expect(x.listAssets([source], 'folder').assets).toEqual([]);
        expect(x.listAssets([rom], 'folder').assets).toEqual([]);
        const other = new Uint8Array(0x40);
        new DataView(other.buffer).setUint32(0, 0x80371240);
        other.set([...'NKTE'].map(c => c.charCodeAt(0)), 0x3b);
        expect(x.listAssets([input(other, 'mk64.z64'), source], 'folder').assets).toEqual([]);
    });
});

describe('fails loud on what it cannot use (OOT-06)', () => {
    const source = input(new Uint8Array(1), SOH_SOURCE_INPUT);
    const empty: AssetExtractor = {
        listAssets: () => ({ assets: [], notes: ['no oot.o2r in these files'] }),
        buildAsset: () => [],
    };

    it('says why another Ocarina of Time build is not used', () => {
        const us10 = cartridgeBytes();
        us10[0x3f] = 0;
        const list = withCartridgeIcons(empty).listAssets([input(us10, 'oot10.z64'), source], 'folder');
        expect(list.assets).toEqual([]);
        expect(list.notes.join(' ')).toMatch(/found Ocarina of Time CZLE\.0: .*CZLE\.2/);
    });

    it('refuses a texture whose place it cannot read, naming it', () => {
        const bad = '<Root><File Name="f" Segment="8">\n<Texture Name="gX" Format="rgba32" Width="2" Height="2" Offset="oops"/>\n</File></Root>';
        expect(() => parseTextureLayouts(bad)).toThrow(/gX in f: Offset "oops"/);
        const unnamed = '<Root><File Name="f" Segment="8">\n<Texture Format="rgba32" Width="2" Height="2" Offset="0x0"/>\n</File></Root>';
        expect(() => parseTextureLayouts(unnamed)).toThrow(/without a Name/);
    });

    it('refuses to read past the end of a cut-short dump', () => {
        const c = cart();
        expect(() => c.read(c.size - 2, 4)).toThrow(/ends at .*can't read 4 bytes/);
    });
});
