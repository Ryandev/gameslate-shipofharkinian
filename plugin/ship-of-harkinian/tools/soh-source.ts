/*
 * The few Ship of Harkinian source files the check notes are parsed from, read out of SoH's
 * source tarball at SOH_SHA. The core downloads the tarball (the manifest's `soh-source`
 * download, pinned by its sha256) and hands it in as an input; this runs in the sandbox. SoH has
 * no licence, so the files and what's built from them stay on the player's PC
 * (data-licensing.md).
 */
import type { InputFile } from '@mabelguide/sdk';
import { Gunzip } from 'fflate/browser';
import { TarReader } from './tar.js';

/** The input the core hands the tarball in as (`downloads/<id>` of the manifest's download). */
export const SOH_SOURCE_INPUT = 'downloads/soh-source';

export const NEEDED_PREFIXES = [
    'soh/include/tables/scene_table.h',
    'soh/soh/Enhancements/randomizer/location_list.cpp',
    'soh/soh/Enhancements/randomizer/location_access/',
    /* where the cartridge keeps its textures, for icons from the N64 ROM (cartridge-icons.ts) */
    'soh/assets/extractor/filelists/ntsc_12_oot.txt',
    'soh/assets/xml/N64_NTSC_12/textures/icon_item_static.xml',
    'soh/assets/xml/N64_NTSC_12/textures/icon_item_24_static.xml',
    'soh/assets/xml/N64_NTSC_12/textures/icon_item_dungeon_static.xml',
    'soh/assets/xml/N64_NTSC_12/textures/parameter_static.xml',
    'soh/assets/xml/N64_NTSC_12/objects/object_mag.xml',
];
const MIN_FILES = 3;
/* each ranged read of the tarball, well under the sandbox's 64 MB read limit */
const READ_BYTES = 1024 * 1024;

/** The path inside the repo for a tarball member, or undefined if it isn't needed. */
export function neededPath(memberName: string): string | undefined {
    /* strip the "Shipwright-<sha>/" top-level folder */
    const slash = memberName.indexOf('/');
    const rel = slash < 0 ? '' : memberName.slice(slash + 1);
    if (!NEEDED_PREFIXES.some(p => rel.startsWith(p)) || rel.split('/').includes('..')) {
        return undefined;
    }
    return rel;
}

/** The needed files of a SoH source tarball (`.tar.gz`), by their path in the repo. */
export function readSohTarball(file: InputFile): Map<string, Uint8Array> {
    const files = new Map<string, Uint8Array>();
    const tar = new TarReader(
        name => neededPath(name) !== undefined,
        (name, data) => files.set(neededPath(name) ?? name, data),
    );
    const gunzip = new Gunzip(chunk => tar.push(chunk));
    for (let at = 0; at < file.size; at += READ_BYTES) {
        const length = Math.min(READ_BYTES, file.size - at);
        gunzip.push(file.read(at, length), at + length >= file.size);
    }
    tar.end();
    if (files.size < MIN_FILES)
        throw new Error(`${file.name} is not SoH's source: only ${files.size} of its files`);
    return files;
}
