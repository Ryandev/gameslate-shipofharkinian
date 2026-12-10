import type { AssetList, AssetOutput, InputFile, InputPick } from '@gameslate/sdk';
import type { AssetExtractor } from '@gameslate/sdk/plugin';
import { cartridgeFile, findFileTable, openCartridge, type Cartridge } from '../../zelda/tools/cartridge/rom.js';
import { OOT_ICON_SYMBOLS, OOT_TINTED_ICONS } from '../../zelda/tools/data/icon-tables.js';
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
            if (!name || !format || !width || !height || !offset) continue;
            out.set(name, { file, offset: Number(offset), format, width: Number(width), height: Number(height) });
        }
    }
    return out;
}

/** The cartridge build's ROM, among the inputs: one SoH has layouts for, or undefined. */
export function findCartridge(inputs: readonly InputFile[]): Cartridge | undefined {
    for (const f of inputs) {
        if (f.name.startsWith('downloads/')) continue;
        const cart = openCartridge(f);
        if (cart && CARTRIDGE_LAYOUTS.has(cart.buildId)) return cart;
    }
    return undefined;
}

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
        if (!files.has(name)) files.set(name, cartridgeFile(cart, table, index));
        return files.get(name) ?? new Uint8Array();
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
            if (list.assets.length > 0 || !fromCartridge(inputs)) return list;
            return {
                assets: [{ id: CARTRIDGE_ICONS, label: 'Item icons (from the N64 cartridge)' }],
                notes: [...list.notes, "maps need Ship of Harkinian's oot.o2r: from the cartridge, only the icons are built"],
            };
        },
        buildAsset(id: string, inputs: readonly InputFile[]): AssetOutput[] {
            const archive = extractor.listAssets(inputs, 'folder').assets.length > 0;
            if (id !== CARTRIDGE_ICONS || archive) return extractor.buildAsset(id, inputs);
            const cart = findCartridge(inputs);
            const tarball = source(inputs);
            if (!cart || !tarball) throw new Error('no oot.o2r, and no N64 cartridge with SoH’s source');
            return buildCartridgeIcons(cart, readSohTarball(tarball));
        },
    };
}
