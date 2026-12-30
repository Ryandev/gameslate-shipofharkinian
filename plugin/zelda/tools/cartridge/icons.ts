import type { AssetList, AssetOutput, InputFile, InputPick } from '@mabelguide/sdk';
import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import { decodeUtf8 } from '../../../shared/utf8.js';
import { findArchive } from '../assets.js';
import { fitIcon, tintIcon, type ZeldaGame } from '../icons.js';
import { decodeN64Texture } from '../otex.js';
import { cartridgeFile, findFileTable, openCartridge, type Cartridge } from './rom.js';
import { yarDecode } from './yar.js';

/*
 * A Zelda game's icons from its N64 cartridge, for a player who has the ROM but not the port's
 * archive: the same icons, logo and tab icons, read out of the cartridge's own files. Where each
 * texture sits comes from the port's layouts for that build (its extractor's file list and
 * texture XMLs, in the port's source, which the core downloads), so no offset is copied here.
 * Maps still need the archive: the cartridge path builds icons only.
 */

export const CARTRIDGE_ICONS = 'icons';

/** Where one build's layouts sit in the port's source: its file list and texture XMLs. */
export interface CartridgeLayout {
    fileList: string;
    xmls: readonly string[];
}

/** One game's cartridge icons: its builds, its source, and the icons its packs name. */
export interface CartridgeGame {
    game: ZeldaGame;
    /** the game's name, for notes ("Ocarina of Time") */
    title: string;
    /** the builds the port has layouts for, by the header's build id */
    layouts: ReadonlyMap<string, CartridgeLayout>;
    /** the game's other builds' ids (another region or version), named in a note when found */
    otherBuild: RegExp;
    /** the port's source, as the core hands the download in (`downloads/<id>`) */
    sourceInput: string;
    readSource(file: InputFile): ReadonlyMap<string, Uint8Array>;
    /** icon id → its texture's symbol (`gItemIconHookshotTex`), or `<file>/<symbol>` */
    icons: Readonly<Record<string, string>>;
    tints: Readonly<Record<string, { from: string; rgb: readonly [number, number, number] }>>;
}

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

/**
 * The ROMs among the inputs: the cartridge the port has layouts for, and the build ids of the
 * game's other dumps, so a player with another build is told why it isn't used.
 */
export function scanCartridges(
    inputs: readonly InputFile[],
    g: CartridgeGame,
): { cart?: Cartridge; otherBuilds: string[] } {
    const otherBuilds: string[] = [];
    for (const f of inputs) {
        if (f.name.startsWith('downloads/')) continue;
        const cart = openCartridge(f);
        if (cart && g.layouts.has(cart.buildId)) return { cart, otherBuilds };
        if (cart && g.otherBuild.test(cart.buildId)) otherBuilds.push(cart.buildId);
    }
    return { otherBuilds };
}

const text = (files: ReadonlyMap<string, Uint8Array>, path: string) => {
    const bytes = files.get(path);
    if (!bytes) throw new Error(`the port's source has no ${path}`);
    return decodeUtf8(bytes);
};

/** Every icon the game names, and its tinted copies, from the cartridge. */
export function buildCartridgeIcons(
    cart: Cartridge,
    g: CartridgeGame,
    sourceFiles: ReadonlyMap<string, Uint8Array>,
): AssetOutput[] {
    const layout = g.layouts.get(cart.buildId);
    if (!layout) throw new Error(`no layouts for ${cart.buildId}`);
    const order = text(sourceFiles, layout.fileList)
        .split(/\r?\n/)
        .map(l => l.trim());
    const places = new Map<string, TextureLayout>();
    for (const xml of layout.xmls)
        for (const [k, v] of parseTextureLayouts(text(sourceFiles, xml))) places.set(k, v);
    const table = findFileTable(cart);
    const files = new Map<string, Uint8Array>();
    const fileBytes = (name: string) => {
        const index = order.indexOf(name);
        if (index < 0) throw new Error(`${name} isn't in ${layout.fileList}`);
        /* a _yar file is an archive of blocks (Majora's Mask's icon files) */
        const read = () => {
            const raw = cartridgeFile(cart, table, index);
            return name.endsWith('_yar') ? yarDecode(raw) : raw;
        };
        const bytes = files.get(name) ?? read();
        files.set(name, bytes);
        return bytes;
    };
    const outputs: AssetOutput[] = [];
    for (const [item, ref] of Object.entries(g.icons)) {
        const symbol = ref.split('/').pop() ?? ref;
        const place = places.get(symbol);
        if (!place) throw new Error(`the port's layouts don't place ${symbol}`);
        /* a ref that names its file (`objects/object_mag/gX`) must get that file's texture,
         * not a same-named one from another layout */
        const file = ref.includes('/') ? ref.split('/').slice(-2)[0] : undefined;
        if (file !== undefined && file !== place.file)
            throw new Error(`${item} names ${file}, but the layouts place ${symbol} in ${place.file}`);
        const bytes = fileBytes(place.file).subarray(place.offset);
        const icon = fitIcon(decodeN64Texture(place.format, place.width, place.height, bytes));
        outputs.push(iconOutput(item, icon));
        for (const [id, tint] of Object.entries(g.tints))
            if (tint.from === item) outputs.push(iconOutput(id, tintIcon(icon, tint.rgb)));
    }
    return outputs;
}

const iconOutput = (
    id: string,
    icon: { width: number; height: number; pixels: Uint8Array },
): AssetOutput => ({
    kind: 'image',
    id,
    purpose: 'icon',
    encoding: { format: 'webp', lossless: true },
    ...icon,
});

/**
 * `extractor`'s assets; when the run has no archive but has the cartridge and the port's
 * source, the icons from the cartridge instead.
 */
export function withCartridgeIcons(extractor: AssetExtractor, g: CartridgeGame): AssetExtractor {
    const source = (inputs: readonly InputFile[]) => inputs.find(f => f.name === g.sourceInput);
    return {
        listAssets(inputs: readonly InputFile[], pick: InputPick): AssetList {
            const list = extractor.listAssets(inputs, pick);
            if (findArchive(inputs, g.game)) return list;
            const { cart, otherBuilds } = scanCartridges(inputs, g);
            if (!cart || !source(inputs)) {
                const want = [...g.layouts.keys()].join(', ');
                const builds = otherBuilds.map(
                    b => `found ${g.title} ${b}: icons from the cartridge need ${want}`,
                );
                return { ...list, notes: [...list.notes, ...builds] };
            }
            return {
                assets: [{ id: CARTRIDGE_ICONS, label: 'Item icons (from the N64 cartridge)' }],
                notes: [...list.notes, "maps need the port's archive: from the cartridge, only the icons are built"],
            };
        },
        buildAsset(id: string, inputs: readonly InputFile[]): AssetOutput[] {
            /* the same test listAssets makes, by the archive's name, not by listing again */
            if (id !== CARTRIDGE_ICONS || findArchive(inputs, g.game))
                return extractor.buildAsset(id, inputs);
            const cart = scanCartridges(inputs, g).cart;
            const tarball = source(inputs);
            if (!cart || !tarball) throw new Error(`no archive, and no N64 cartridge with the port's source`);
            return buildCartridgeIcons(cart, g, g.readSource(tarball));
        },
    };
}
