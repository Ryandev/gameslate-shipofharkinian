import type { InputFile } from '@mabelguide/sdk';
import { yaz0Decode } from '@mabelguide/sdk';

/*
 * A Zelda cartridge dump, read by range. Dumps come in three byte orders, told apart by the first
 * word (0x80371240 in the console's order): .z64 is big-endian, .v64 swaps each 16-bit half, .n64
 * each 32-bit word; reads here are always big-endian. The byte-order and header reading follow
 * mabelguide-n64's plugin/rom.ts (same author, MIT), which reads whole ROMs; this one reads
 * only the ranges it needs, since a cartridge's icons sit in a few of its 1500 files.
 */

type Order = 'z64' | 'v64' | 'n64';
const ORDERS: ReadonlyMap<number, Order> = new Map([
    [0x80371240, 'z64'],
    [0x37804012, 'v64'],
    [0x40123780, 'n64'],
]);
/** A dump's file types, one per byte order (the manifest's ROM locations declare them). */
export const ROM_FILE_TYPES: readonly Order[] = [...new Set(ORDERS.values())];
/* the header's 4-character game code (CZLE) and version byte, as the live plugin's build ids */
const GAME_CODE = 0x3b;
const VERSION = 0x3f;
const HEADER_BYTES = 0x40;
/* no N64 cartridge is bigger than 64 MB */
const MAX_ROM_BYTES = 64 * 1024 * 1024;
/* the file table's first entry, makerom (vrom 0-0x1060, uncompressed): found by search, so no
 * per-build address is kept; it sits in the first 256 KB (OoT's near 0x7960, Majora's Mask's
 * further in) */
const TABLE_FIRST = [0, 0x1060, 0, 0];
const TABLE_SEARCH_BYTES = 0x40000;
const ENTRY_BYTES = 16;
const MISSING = 0xffffffff;

const u32 = (b: Uint8Array, at: number) =>
    (((b[at] ?? 0) << 24) | ((b[at + 1] ?? 0) << 16) | ((b[at + 2] ?? 0) << 8) | (b[at + 3] ?? 0)) >>> 0;

const orderOf = (head: Uint8Array): Order | null => ORDERS.get(u32(head, 0)) ?? null;

export interface Cartridge {
    /** `CZLE.2`: the header's game code and version */
    buildId: string;
    /** the dump's size in bytes */
    size: number;
    /** `length` big-endian bytes from `offset`; throws on a range past the end of the dump */
    read(offset: number, length: number): Uint8Array;
}

/** The dump as a cartridge, or null when the file isn't an N64 ROM. */
export function openCartridge(file: InputFile): Cartridge | null {
    if (file.size < HEADER_BYTES || file.size > MAX_ROM_BYTES) return null;
    const order = orderOf(file.read(0, 4));
    if (!order) return null;
    const step = order === 'z64' ? 1 : order === 'v64' ? 2 : 4;
    const read = (offset: number, length: number) => {
        if (offset < 0 || length < 0 || offset + length > file.size)
            throw new Error(`${file.name} ends at ${file.size}: can't read ${length} bytes at ${offset}`);
        /* a swapped dump is read in whole swap units, then cut to the range */
        const start = offset - (offset % step);
        const end = Math.min(file.size, Math.ceil((offset + length) / step) * step);
        const raw = file.read(start, end - start);
        if (step > 1) {
            for (let i = 0; i + step <= raw.length; i += step) raw.subarray(i, i + step).reverse();
        }
        return raw.subarray(offset - start, offset - start + length);
    };
    const head = read(0, HEADER_BYTES);
    /* spread-ok: four header bytes */
    const code = String.fromCharCode(...head.subarray(GAME_CODE, GAME_CODE + 4));
    return { buildId: `${code}.${head[VERSION] ?? 0}`, size: file.size, read };
}

/** Where the file table starts, found by its first entry; throws when it isn't there. */
export function findFileTable(cart: Cartridge): number {
    const area = cart.read(0, Math.min(TABLE_SEARCH_BYTES, cart.size));
    for (let at = 0; at + ENTRY_BYTES * 2 <= area.length; at += ENTRY_BYTES) {
        if (TABLE_FIRST.every((v, i) => u32(area, at + i * 4) === v) && u32(area, at + 16) === 0x1060)
            return at;
    }
    throw new Error(`no file table in the first ${TABLE_SEARCH_BYTES} bytes of ${cart.buildId}`);
}

/** File `index` of the table at `tableAt`, decompressed; throws on one the dump lacks. */
export function cartridgeFile(cart: Cartridge, tableAt: number, index: number): Uint8Array {
    const e = cart.read(tableAt + index * ENTRY_BYTES, ENTRY_BYTES);
    const [vromStart, vromEnd, romStart, romEnd] = [0, 4, 8, 12].map(o => u32(e, o));
    const size = (vromEnd ?? 0) - (vromStart ?? 0);
    if (romStart === MISSING || size <= 0) throw new Error(`file ${index} isn't in ${cart.buildId}`);
    if (romEnd === 0) return cart.read(romStart ?? 0, size);
    const out = yaz0Decode(cart.read(romStart ?? 0, (romEnd ?? 0) - (romStart ?? 0)));
    if (out.length !== size)
        throw new Error(`file ${index} of ${cart.buildId}: ${out.length} bytes, its entry says ${size}`);
    return out;
}
