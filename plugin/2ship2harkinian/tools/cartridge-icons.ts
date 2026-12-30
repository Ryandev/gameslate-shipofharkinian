import type { InputFile } from '@mabelguide/sdk';
import { Gunzip } from 'fflate/browser';
import { TarReader } from '../../ship-of-harkinian/tools/tar.js';
import type { CartridgeGame } from '../../zelda/tools/cartridge/icons.js';
import { MM_ICON_RESOURCES, MM_TINTED_ICONS } from '../../zelda/tools/data/icon-tables.js';

/*
 * Majora's Mask's icons from the N64 cartridge (zelda/tools/cartridge/icons.ts), placed by 2 Ship
 * 2 Harkinian's layouts for the build: MM-03. 2Ship's source is CC0; its files are read on the
 * player's PC from the download the manifest pins, as SoH's are.
 */

/** The input the core hands 2Ship's source tarball in as (the manifest's `2s2h-source`). */
export const TWOSHIP_SOURCE_INPUT = 'downloads/2s2h-source';

const XMLS = 'mm/assets/xml/N64_US/';
export const MM_LAYOUT = {
    fileList: 'mm/assets/extractor/filelists/mm.txt',
    /* the layout files holding every icon MM_ICON_RESOURCES names */
    xmls: [
        'archives/icon_item_static.xml',
        'archives/icon_item_24_static.xml',
        'interface/icon_item_dungeon_static.xml',
        'interface/icon_item_field_static.xml',
        'objects/object_mag.xml',
    ].map(x => XMLS + x),
};
const NEEDED = [MM_LAYOUT.fileList, ...MM_LAYOUT.xmls];
/* each ranged read of the tarball, well under the sandbox's 64 MB read limit */
const READ_BYTES = 1024 * 1024;

/** The layout files of 2Ship's source tarball (`.tar.gz`), by their path in the repo. */
export function read2ShipTarball(file: InputFile): Map<string, Uint8Array> {
    /* the path inside the repo, without the tarball's "2ship2harkinian-<sha>/" folder */
    const rel = (name: string) => name.slice(name.indexOf('/') + 1);
    const files = new Map<string, Uint8Array>();
    const tar = new TarReader(
        name => NEEDED.includes(rel(name)),
        (name, data) => files.set(rel(name), data),
    );
    const gunzip = new Gunzip(chunk => tar.push(chunk));
    for (let at = 0; at < file.size; at += READ_BYTES) {
        const length = Math.min(READ_BYTES, file.size - at);
        gunzip.push(file.read(at, length), at + length >= file.size);
    }
    tar.end();
    const missing = NEEDED.filter(p => !files.has(p));
    if (missing.length) throw new Error(`${file.name} is not 2Ship's source: no ${missing.join(', ')}`);
    return files;
}

export const MM_CARTRIDGE: CartridgeGame = {
    game: 'mm',
    title: "Majora's Mask",
    /* the build offsets-n64.ts reads (NZSE.0, US) */
    layouts: new Map([['NZSE.0', MM_LAYOUT]]),
    /* NZSE (US), NZSJ (Japan), NZSP (Europe) */
    otherBuild: /^NZS[EJP]\./,
    sourceInput: TWOSHIP_SOURCE_INPUT,
    readSource: read2ShipTarball,
    icons: MM_ICON_RESOURCES,
    tints: MM_TINTED_ICONS,
};
