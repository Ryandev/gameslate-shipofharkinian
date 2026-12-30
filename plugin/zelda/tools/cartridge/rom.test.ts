import { describe, expect, it } from 'vitest';
import type { InputFile } from '@mabelguide/sdk';
import { cartridgeFile, findFileTable, openCartridge } from './rom.js';

/* A hand-made cartridge (big-endian): the header's build id, a file table at 0x1000 whose first
 * entry is makerom's, file 1 stored plain at 0x2000 and file 2 Yaz0-compressed at 0x3000. */
const TABLE_AT = 0x1000;
function cartridge(): Uint8Array {
    const rom = new Uint8Array(0x4000);
    const v = new DataView(rom.buffer);
    v.setUint32(0, 0x80371240);
    rom.set([...'CZLE'].map(c => c.charCodeAt(0)), 0x3b);
    rom[0x3f] = 2;
    const entry = (i: number, vs: number, ve: number, rs: number, re: number) =>
        [vs, ve, rs, re].forEach((x, k) => v.setUint32(TABLE_AT + i * 16 + k * 4, x));
    entry(0, 0, 0x1060, 0, 0);
    entry(1, 0x1060, 0x1064, 0x2000, 0);
    rom.set([1, 2, 3, 4], 0x2000);
    /* Yaz0: 5 bytes, a literal 9 then distance 1 × 4 */
    const yaz = [0x59, 0x61, 0x7a, 0x30, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0b1000_0000, 9, 0x20, 0x00];
    entry(2, 0x1064, 0x1069, 0x3000, 0x3000 + yaz.length);
    rom.set(yaz, 0x3000);
    entry(3, 0, 0, 0xffffffff, 0xffffffff);
    return rom;
}

/* the dump in another byte order: .v64 swaps 16-bit halves, .n64 32-bit words */
function reorder(rom: Uint8Array, step: number): Uint8Array {
    const out = rom.slice();
    for (let i = 0; i < out.length; i += step) out.subarray(i, i + step).reverse();
    return out;
}

const input = (bytes: Uint8Array, name = 'oot.z64'): InputFile => ({
    name,
    size: bytes.length,
    read: (o, l) => bytes.slice(o, o + l),
});

describe('a Zelda cartridge (OOT-06)', () => {
    it.each([
        ['z64', 1],
        ['v64', 2],
        ['n64', 4],
    ])('reads a .%s dump big-endian: build id, file table, plain and Yaz0 files', (_, step) => {
        const bytes = step === 1 ? cartridge() : reorder(cartridge(), step);
        const cart = openCartridge(input(bytes));
        expect(cart?.buildId).toBe('CZLE.2');
        if (!cart) return;
        const table = findFileTable(cart);
        expect(table).toBe(TABLE_AT);
        expect([...cartridgeFile(cart, table, 1)]).toEqual([1, 2, 3, 4]);
        expect([...cartridgeFile(cart, table, 2)]).toEqual([9, 9, 9, 9, 9]);
    });

    it('reads a range that starts and ends inside a swapped unit', () => {
        const cart = openCartridge(input(reorder(cartridge(), 4)));
        expect([...(cart?.read(0x2001, 2) ?? [])]).toEqual([2, 3]);
    });

    it("isn't fooled by a file that isn't a ROM", () => {
        expect(openCartridge(input(new Uint8Array(0x100)))).toBeNull();
        expect(openCartridge(input(new Uint8Array(0x10)))).toBeNull();
    });

    it('refuses a file the dump lacks, and a table that is not there', () => {
        const cart = openCartridge(input(cartridge()));
        if (!cart) throw new Error('no cartridge');
        expect(() => cartridgeFile(cart, TABLE_AT, 3)).toThrow(/file 3 isn't in CZLE.2/);
        const blank = cartridge();
        blank.fill(0, TABLE_AT, TABLE_AT + 32);
        const noTable = openCartridge(input(blank));
        if (!noTable) throw new Error('no cartridge');
        expect(() => findFileTable(noTable)).toThrow(/no file table/);
    });
});
