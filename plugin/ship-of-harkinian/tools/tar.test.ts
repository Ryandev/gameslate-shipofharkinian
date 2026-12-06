import { describe, expect, it } from 'vitest';
import { paxRecord, tarHeader, tarMember } from '../fixtures/tarball.js';
import { neededPath } from './soh-source.js';
import { TarReader } from './tar.js';

/* every member the reader hands over, with the stream fed `chunk` bytes at a time */
function read(tar: Buffer, chunk: number, want: (name: string) => boolean = () => true) {
    const seen: Array<[string, string]> = [];
    const reader = new TarReader(want, (name, data) =>
        seen.push([name, Buffer.from(data).toString()]),
    );
    for (let i = 0; i < tar.length; i += chunk) reader.push(tar.subarray(i, i + chunk));
    reader.end();
    return seen;
}

const longName = `top/${'d/'.repeat(80)}long.cpp`;
const archive = Buffer.concat([
    ...tarMember('pax_global_header', 'g', paxRecord('comment', 'abc')),
    ...tarMember('top/', '5', ''),
    ...tarMember('a.txt', '0', 'alpha', 'top/dir'),
    ...tarMember('ignored', 'x', paxRecord('path', 'top/from-pax.h')),
    ...tarMember('short', '0', 'pax data'),
    ...tarMember('././@LongLink', 'L', `${longName}\u0000`),
    ...tarMember('trunc', '0', 'x'.repeat(700)),
    ...tarMember('link', '2', ''),
    ...tarMember('empty', '0', ''),
    Buffer.alloc(1024),
    Buffer.from('after the end'),
]);

describe('TarReader', () => {
    it.each([1, 7, 300, 512, 1 << 20])(
        'reads ustar prefixes, pax paths and GNU long names, %i bytes at a time',
        chunk => {
            expect(read(archive, chunk)).toEqual([
                ['top/dir/a.txt', 'alpha'],
                ['top/from-pax.h', 'pax data'],
                [longName, 'x'.repeat(700)],
                ['empty', ''],
            ]);
        },
    );

    it('hands over only the files it is asked for', () => {
        expect(read(archive, 100, name => name.endsWith('.h'))).toEqual([
            ['top/from-pax.h', 'pax data'],
        ]);
    });

    it('fails loud on a corrupt header', () => {
        const bad = tarHeader('a', '0', 0);
        bad[0] = 0x62;
        expect(() => read(bad, 512)).toThrow(/checksum/);
    });

    it.each([
        /* block 2 is the folder's header; blocks 12 and 13 are "trunc"'s data */
        ['a header', 512 * 2 + 100],
        ['a member it keeps', 512 * 12 + 100],
        ['a member it skips', 512 * 12 + 100],
    ])('fails loud on a stream that ends inside %s', (what, length) => {
        const want = () => what !== 'a member it skips';
        expect(() => read(archive.subarray(0, length), 64, want)).toThrow(/truncated/);
    });

    it('fails loud on a pax header with no record length, however long', () => {
        /* 300,000 bytes: past the sandbox's 65535 call arguments */
        const tar = Buffer.concat([...tarMember('pax', 'x', '1'.repeat(300_000)), Buffer.alloc(1024)]);
        expect(() => read(tar, 1 << 20)).toThrow('malformed pax header');
    });

    it('fails loud on a name that is not UTF-8', () => {
        const name = Buffer.concat([Buffer.from('bad'), Buffer.from([0xff])]).toString('latin1');
        const tar = Buffer.concat([...tarMember(name, '0', 'x'), Buffer.alloc(1024)]);
        tar.writeUInt8(0xff, 3);
        let sum = 0;
        tar.fill(0x20, 148, 156);
        for (const b of tar.subarray(0, 512)) sum += b;
        tar.write(`${sum.toString(8).padStart(6, '0')}\u0000 `, 148, 'ascii');
        expect(() => read(tar, 512)).toThrow(/invalid UTF-8/);
    });
});

describe('neededPath', () => {
    it.each<[string, string | undefined]>([
        ['Shipwright-abc/soh/include/tables/scene_table.h', 'soh/include/tables/scene_table.h'],
        [
            'Shipwright-abc/soh/soh/Enhancements/randomizer/location_access/dungeons/x.cpp',
            'soh/soh/Enhancements/randomizer/location_access/dungeons/x.cpp',
        ],
        ['Shipwright-abc/soh/soh/Enhancements/randomizer/location_access/../../evil', undefined],
        ['Shipwright-abc/README.md', undefined],
        ['soh/include/tables/scene_table.h', undefined],
    ])('%s', (name, expected) => {
        expect(neededPath(name)).toBe(expected);
    });
});
