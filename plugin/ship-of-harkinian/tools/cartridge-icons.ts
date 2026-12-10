import type { AssetList, AssetOutput, InputFile, InputPick } from '@gameslate/sdk';
import type { AssetExtractor } from '@gameslate/sdk/plugin';
import { cartridgeFile, findFileTable, openCartridge, type Cartridge } from '../../zelda/tools/cartridge/rom.js';
import { OOT_ICON_SYMBOLS, OOT_TINTED_ICONS } from '../../zelda/tools/data/icon-tables.js';
import { findArchive } from '../../zelda/tools/assets.js';
import { fitIcon, tintIcon } from '../../zelda/tools/icons.js';
import { decodeN64Texture } from '../../zelda/tools/otex.js';
import { readSohTarball, SOH_SOURCE_INPUT } from './soh-source.js';

/*
 * Ocarina of Time's icons from the N64 cartridge, for a player who has the ROM but not Ship of
 * Harkinian's oot.o2r: the same icons, logo and tab icons, read out of the cartridge's own files.
 * Where each texture sits comes from SoH's layouts for that build (its extractor's file list and
 * texture XMLs, in the source tarball the core downloads), so no offset is copied here. Maps
 * still need the archive: the cartridge path builds icons only.
 */

export const CARTRIDGE_ICONS = 'icons';

/* the builds whose layouts SoH carries, by the header's build id (offsets-n64.ts supports CZLE.2) */
export const CARTRIDGE_LAYOUTS: ReadonlyMap<string, { fileList: string; xmlDir: string }> = new Map([
    [
        'CZLE.2',
        {
            fileList: 'soh/assets/extractor/filelists/ntsc_12_oot.txt',
            xmlDir: 'soh/assets/xml/N64_NTSC_12/',
        },
    ],
]);
/* the layout files holding every icon OOT_ICON_SYMBOLS names */
export const LAYOUT_XMLS = [
    'textures/icon_item_static.xml',
    'textures/icon_item_24_static.xml',
    'textures/icon_item_dungeon_static.xml',
    'objects/object_mag.xml',
];

export interface TextureLayout {
    file: string;
    offset: number;
    format: string;
    width: number;
    height: number;
}

/** Each texture's place in a layout XML, by its symbol (`gItemIconHookshotTex`). */
export function parseTextureLayouts(xml: string): Map<string, TextureLayout> {
    const out = new Map<string, TextureLayout>();
    for (const block of xml.split('<File ').slice(1)) {
        const file = /^Name="([^"]+)"/.exec(block)?.[1];
        if (!file) continue;
        for (const tex of block.matchAll(/<Texture ([^>]*)\/>/g)) {
            const attr = (name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tex[1] ?? '')?.[1];
            const [name, format, width, height, offset] = ['Name', 'Format', 'Width', 'Height', 'Offset'].map(attr);
            if (!name || !format) throw new Error(`a texture in ${file} without a Name or Format`);
            /* a number Number() can't read would decode another texture's bytes: refuse it */
            const whole = (label: string, v: string | undefined) => {
                const n = Number(v);
                if (!v || !Number.isInteger(n) || n < 0) throw new Error(`${name} in ${file}: ${label} "${v ?? ''}"`);
                return n;
            };
            out.set(name, {
                file,
                offset: whole('Offset', offset),
                format,
                width: whole('Width', width),
                height: whole('Height', height),
            });
        }
    }
    return out;
}

/* Ocarina of Time's game codes on the cartridge: CZLE (US), CZLJ (Japan), NZLP (Europe) */
const OOT_CODE = /^(CZL[EJ]|NZLP)\./;

/**
 * The ROMs among the inputs: the cartridge SoH has layouts for, and the build ids of any other
 * Ocarina of Time dumps, so a player with another build is told why it isn't used.
 */
export function scanCartridges(inputs: readonly InputFile[]): { cart?: Cartridge; otherBuilds: string[] } {
    const otherBuilds: string[] = [];
    for (const f of inputs) {
        if (f.name.startsWith('downloads/')) continue;
        const cart = openCartridge(f);
        if (cart && CARTRIDGE_LAYOUTS.has(cart.buildId)) return { cart, otherBuilds };
        if (cart && OOT_CODE.test(cart.buildId)) otherBuilds.push(cart.buildId);
    }
    return { otherBuilds };
}

/** The cartridge SoH has layouts for, among the inputs, or undefined. */
export const findCartridge = (inputs: readonly InputFile[]) => scanCartridges(inputs).cart;

const text = (files: ReadonlyMap<string, Uint8Array>, path: string) => {
    const bytes = files.get(path);
    if (!bytes) throw new Error(`SoH's source has no ${path}`);
    return new TextDecoder().decode(bytes);
};

/** Every icon OOT_ICON_SYMBOLS names, and its tinted copies, from the cartridge. */
export function buildCartridgeIcons(cart: Cartridge, sohFiles: ReadonlyMap<string, Uint8Array>): AssetOutput[] {
    const layout = CARTRIDGE_LAYOUTS.get(cart.buildId);
    if (!layout) throw new Error(`no SoH layouts for ${cart.buildId}`);
    const order = text(sohFiles, layout.fileList).split(/\r?\n/).map(l => l.trim());
    const places = new Map<string, TextureLayout>();
    for (const xml of LAYOUT_XMLS)
        for (const [k, v] of parseTextureLayouts(text(sohFiles, layout.xmlDir + xml))) places.set(k, v);
    const table = findFileTable(cart);
    const files = new Map<string, Uint8Array>();
    const fileBytes = (name: string) => {
        const index = order.indexOf(name);
        if (index < 0) throw new Error(`${name} isn't in ${layout.fileList}`);
        const bytes = files.get(name) ?? cartridgeFile(cart, table, index);
        files.set(name, bytes);
        return bytes;
    };
    const outputs: AssetOutput[] = [];
    for (const [item, symbol] of Object.entries(OOT_ICON_SYMBOLS)) {
        const place = places.get(symbol);
        if (!place) throw new Error(`SoH's layouts don't place ${symbol}`);
        const bytes = fileBytes(place.file).subarray(place.offset);
        const icon = fitIcon(decodeN64Texture(place.format, place.width, place.height, bytes));
        outputs.push(iconOutput(item, icon));
        for (const [id, tint] of Object.entries(OOT_TINTED_ICONS))
            if (tint.from === item) outputs.push(iconOutput(id, tintIcon(icon, tint.rgb)));
    }
    return outputs;
}

const iconOutput = (id: string, icon: { width: number; height: number; pixels: Uint8Array }): AssetOutput => ({
    kind: 'image',
    id,
    purpose: 'icon',
    encoding: { format: 'webp', lossless: true },
    ...icon,
});

/**
 * `extractor`'s assets; when it finds no archive but the run has the cartridge and SoH's source,
 * the icons from the cartridge instead.
 */
export function withCartridgeIcons(extractor: AssetExtractor): AssetExtractor {
    const source = (inputs: readonly InputFile[]) => inputs.find(f => f.name === SOH_SOURCE_INPUT);
    const fromCartridge = (inputs: readonly InputFile[]) =>
        source(inputs) !== undefined && findCartridge(inputs) !== undefined;
    return {
        listAssets(inputs: readonly InputFile[], pick: InputPick): AssetList {
            const list = extractor.listAssets(inputs, pick);
            if (findArchive(inputs, 'oot')) return list;
            const { otherBuilds } = scanCartridges(inputs);
            if (!fromCartridge(inputs)) {
                const builds = otherBuilds.map(
                    b => `found Ocarina of Time ${b}: icons from the cartridge need the US 1.2 dump (${[...CARTRIDGE_LAYOUTS.keys()].join(', ')})`,
                );
                return { ...list, notes: [...list.notes, ...builds] };
            }
            return {
                assets: [{ id: CARTRIDGE_ICONS, label: 'Item icons (from the N64 cartridge)' }],
                notes: [...list.notes, "maps need Ship of Harkinian's oot.o2r: from the cartridge, only the icons are built"],
            };
        },
        buildAsset(id: string, inputs: readonly InputFile[]): AssetOutput[] {
            /* the same test listAssets makes, by the archive's name, not by listing again */
            const archive = findArchive(inputs, 'oot') !== undefined;
            if (id !== CARTRIDGE_ICONS || archive) return extractor.buildAsset(id, inputs);
            const cart = findCartridge(inputs);
            const tarball = source(inputs);
            if (!cart || !tarball) throw new Error('no oot.o2r, and no N64 cartridge with SoH’s source');
            return buildCartridgeIcons(cart, readSohTarball(tarball));
        },
    };
}
