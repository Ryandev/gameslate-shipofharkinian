import fs from 'node:fs';
import path from 'node:path';
import type { InputFile } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { O2rArchive, readChunked } from './o2r.js';

/* Archives written by Python's zipfile (the library this replaces); synthetic, no game data. */

function inputFrom(file: string): InputFile {
    const bytes = fs.readFileSync(file);
    return {
        name: path.basename(file),
        size: bytes.length,
        read: (o, l) => {
            if (o < 0 || o + l > bytes.length) throw new Error('a read past the end');
            return bytes.subarray(o, o + l);
        },
    };
}
const fixture = (name: string) => inputFrom(path.join(__dirname, '../fixtures', name));

/* a zip of one central-directory entry (no data) named by `name`, with general-purpose `flags` */
function oneEntryZip(name: Uint8Array, flags: number): InputFile {
    const central = new Uint8Array(46 + name.length);
    const c = new DataView(central.buffer);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(8, flags, true);
    c.setUint16(28, name.length, true);
    central.set(name, 46);
    const eocd = new DataView(new ArrayBuffer(22));
    eocd.setUint32(0, 0x06054b50, true);
    eocd.setUint16(8, 1, true);
    eocd.setUint16(10, 1, true);
    eocd.setUint32(12, central.length, true);
    const bytes = Buffer.concat([central, new Uint8Array(eocd.buffer)]);
    return { name: 'names.o2r', size: bytes.length, read: (o, l) => bytes.subarray(o, o + l) };
}

const UTF8_FLAG = 0x0800;

describe('O2rArchive entry names', () => {
    it.each<[string, number[], number, string | RegExp]>([
        ['ASCII, no flag', [...Buffer.from('textures/a')], 0, 'textures/a'],
        ['non-ASCII, no flag', [...Buffer.from('bad'), 0xff], 0, /neither ASCII nor flagged UTF-8/],
        ['UTF-8, flagged', [0xc3, 0xa9], UTF8_FLAG, '\u00e9'],
    ])('%s', (_, name, flags, expected) => {
        const open = () => [...O2rArchive.open(oneEntryZip(Uint8Array.from(name), flags)).paths()];
        if (expected instanceof RegExp) expect(open).toThrow(expected);
        else expect(open()).toEqual([expected]);
    });
});

describe('O2rArchive', () => {
    it('lists and reads stored and deflated resources, past an archive comment', () => {
        const archive = O2rArchive.open(fixture('o2r-small.zip'));
        expect([...archive.paths()].sort()).toEqual([
            'alt/textures/stored',
            'textures/deflated',
            'textures/stored',
        ]);
        expect(new TextDecoder().decode(archive.read('textures/stored'))).toBe(
            'plain bytes '.repeat(3),
        );
        expect(new TextDecoder().decode(archive.read('textures/deflated'))).toBe(
            'GameSlate synthetic resource '.repeat(40),
        );
        expect(archive.read('missing')).toBeUndefined();
        expect(archive.has('alt/textures/stored')).toBe(true);
    });

    it('reads an entry whose sizes are in a ZIP64 extra field', () => {
        const archive = O2rArchive.open(fixture('o2r-zip64-entry.zip'));
        expect(new TextDecoder().decode(archive.read('big/entry'))).toBe(
            'forced zip64 entry '.repeat(10),
        );
    });

    /* Review fix: Python's zipfile caught damage with CRC-32; so must this. */
    it('refuses a damaged resource instead of returning wrong bytes', () => {
        const bytes = Buffer.from(
            fs.readFileSync(path.join(__dirname, '../fixtures/o2r-small.zip')),
        );
        const at = bytes.indexOf('plain bytes');
        bytes[at] = 0x50; // 'p' -> 'P'
        const damaged: InputFile = {
            name: 'bad.o2r',
            size: bytes.length,
            read: (o, l) => bytes.subarray(o, o + l),
        };
        const archive = O2rArchive.open(damaged);
        expect(() => archive.read('textures/stored')).toThrow(/damaged/);
        /* a flipped bit inside a deflated entry */
        const deflated = Buffer.from(
            fs.readFileSync(path.join(__dirname, '../fixtures/o2r-small.zip')),
        );
        const local = deflated.indexOf('textures/deflated') + 'textures/deflated'.length;
        deflated[local + 4] = (deflated[local + 4] ?? 0) ^ 0x01;
        const archive2 = O2rArchive.open({
            name: 'bad2.o2r',
            size: deflated.length,
            read: (o, l) => deflated.subarray(o, o + l),
        });
        expect(() => archive2.read('textures/deflated')).toThrow();
    });

    it('refuses a file that is not a zip', () => {
        const bytes = new Uint8Array(100);
        const notZip: InputFile = {
            name: 'x.o2r',
            size: 100,
            read: (o, l) => bytes.subarray(o, o + l),
        };
        expect(() => O2rArchive.open(notZip)).toThrow(/not a zip archive/);
    });

    it.each([
        ['a directory longer than any archive has', 0, 1],
        ['a directory of more entries than any archive has', 5_000_000_000 - 22 - 60_000_000, 300_000],
    ])('refuses %s before reading it', (_, offset, count) => {
        const size = 5_000_000_000;
        /* the archive's last bytes; ZIP64's directory record is read from them too */
        const tail = new DataView(new ArrayBuffer(56 + 20 + 22));
        const big = (at: number, v: number) => tail.setBigUint64(at, BigInt(v), true);
        tail.setUint32(0, 0x06064b50, true);
        big(32, count);
        big(48, offset);
        tail.setUint32(56, 0x07064b50, true);
        big(56 + 8, size - 98);
        tail.setUint32(76, 0x06054b50, true);
        tail.setUint16(76 + 10, 0xffff, true);
        tail.setUint32(76 + 16, 0xffffffff, true);
        let read = 0;
        const file: InputFile = {
            name: 'huge.o2r',
            size,
            read: (o, l) => {
                read += l;
                const out = new Uint8Array(Math.min(l, 100_000));
                const from = o - (size - 98);
                for (let i = 0; i < out.length; i++) if (from + i >= 0 && from + i < 98) out[i] = tail.getUint8(from + i);
                return out;
            },
        };
        expect(() => O2rArchive.open(file)).toThrow(/its directory of \d+ entries can't be/);
        expect(read).toBeLessThan(100_000);
    });

    /* > 65535 entries needs the ZIP64 end of directory; that archive is too big to commit. */
    it.skipIf(!process.env.O2R_MANY_ZIP)('reads an archive with more than 65535 entries', () => {
        const archive = O2rArchive.open(inputFrom(process.env.O2R_MANY_ZIP ?? ''));
        expect([...archive.paths()].length).toBe(70000);
        expect(new TextDecoder().decode(archive.read('r/69999'))).toBe('69999');
    });
});

/* MM Reloaded's 4K pack holds 64 MiB textures, over the sandbox's single-read cap (2026-11-30) */
describe('readChunked', () => {
    const bytes = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
    const capped = (cap: number): InputFile => ({
        name: 'pack.o2r',
        size: bytes.length,
        read: (o, l) => {
            if (l > cap) throw new Error(`an input read of ${l} bytes is over the limit`);
            return bytes.slice(o, o + l);
        },
    });

    it('reads a range bigger than one read may be, in pieces, byte for byte', () => {
        expect(readChunked(capped(64), 10, 900, 64)).toEqual(bytes.slice(10, 910));
    });

    it('reads a small range in one go', () => {
        expect(readChunked(capped(64), 0, 64, 64)).toEqual(bytes.slice(0, 64));
    });
});
