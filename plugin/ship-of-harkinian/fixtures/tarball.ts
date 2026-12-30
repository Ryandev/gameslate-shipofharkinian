import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { InputFile } from '@mabelguide/sdk';
import { gzipSync } from 'fflate';
import type { CheckPlaces } from '../tools/build.js';

/* Test helpers: tar members as GitHub writes them, and soh-tiny as SoH's source tarball. */

export const SOH_TINY = fileURLToPath(new URL('./soh-tiny', import.meta.url));

/** A ustar header block. */
export function tarHeader(name: string, type: string, size: number, prefix = ''): Buffer {
    const h = Buffer.alloc(512);
    h.write(name, 0, 'utf8');
    h.write(size.toString(8).padStart(11, '0'), 124, 'ascii');
    h.write(type, 156, 'ascii');
    h.write('ustar\u000000', 257, 'ascii');
    h.write(prefix, 345, 'utf8');
    h.fill(0x20, 148, 156);
    let sum = 0;
    for (const b of h) sum += b;
    h.write(`${sum.toString(8).padStart(6, '0')}\u0000 `, 148, 'ascii');
    return h;
}

/** A member: its header, its data and the padding to a whole block. */
export function tarMember(name: string, type: string, data: string | Buffer, prefix = ''): Buffer[] {
    const body = typeof data === 'string' ? Buffer.from(data) : data;
    const pad = Buffer.alloc((512 - (body.length % 512)) % 512);
    return [tarHeader(name, type, body.length, prefix), body, pad];
}

/** A pax record, "<length> <key>=<value>\n". */
export function paxRecord(key: string, value: string): string {
    const rest = ` ${key}=${value}\n`;
    let len = rest.length + 1;
    while (`${len}${rest}`.length !== len) len++;
    return `${len}${rest}`;
}

/** `dir`'s files as a GitHub source tarball (`<top>/` before every path, a pax global header). */
export function sourceTarGz(dir: string, top: string): Uint8Array {
    const members: Buffer[] = [...tarMember('pax_global_header', 'g', paxRecord('comment', 'abc'))];
    const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter(d => d.isFile())
        .map(d => path.relative(dir, path.join(d.parentPath, d.name)))
        .sort();
    for (const rel of files) {
        const name = `${top}/${rel}`;
        /* a name past ustar's 100 bytes goes in a pax header, as GitHub's tarballs do */
        if (name.length > 100) members.push(...tarMember('pax', 'x', paxRecord('path', name)));
        members.push(...tarMember(name.slice(0, 100), '0', readFileSync(path.join(dir, rel))));
    }
    return gzipSync(Buffer.concat([...members, Buffer.alloc(1024)]));
}

/** Bytes as an input the asset code reads. */
export const inputOf = (name: string, bytes: Uint8Array): InputFile => ({
    name,
    size: bytes.length,
    read: (o, n) => bytes.slice(o, o + n),
});

/* the made-up scenes' own names; the real game's are held by check-names.test.ts */
export const TINY_PLACES: CheckPlaces = {
    chests: new Map([
        ['0_10', 'By the door'],
        ['1_3', 'Up the stairs'],
    ]),
    tokens: new Map([
        ['1_4', 'On the wall'],
        ['19_1', 'In the tree'],
    ]),
    hearts: new Map([
        ['collect_1_30', 'On the ledge'],
        ['collect_2_2', 'In a grotto'],
        ['itemGetInf_19', 'From someone kind'],
        ['scene_0', 'Not read'],
    ]),
};
