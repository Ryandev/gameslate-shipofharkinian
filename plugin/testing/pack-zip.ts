import { crc32, deflateRawSync } from 'node:zlib';

/* Made-up texture packs, whose directories can lie. */

/** An OTEX picture: raw RGBA pixels as an HD pack holds them (version 1), or another type's bytes. */
export function otex(width: number, height: number, data: Uint8Array, { type = 1, raw = false } = {}): Uint8Array {
    const start = raw ? 92 : 80;
    const out = new Uint8Array(start + data.length);
    const v = new DataView(out.buffer);
    out.set([0x58, 0x45, 0x54, 0x4f], 4);
    if (raw) v.setUint32(8, 1, true);
    v.setUint32(64, type, true);
    v.setUint32(68, width, true);
    v.setUint32(72, height, true);
    v.setUint32(76, raw ? 1 : data.length, true);
    if (raw) v.setUint32(88, data.length, true);
    out.set(data, start);
    return out;
}

/** A picture of one colour. */
export const plainOtex = (side: number, grey: number, raw = false) =>
    otex(side, side, new Uint8Array(side * side * 4).fill(grey), { raw });

/** What an entry's directory line says, where it isn't the truth. */
interface Claims {
    size: number;
    packed: number;
    crc: number;
    method: number;
    at: number;
}
export interface Member {
    path: string;
    data: Uint8Array;
    /** the packed bytes, where they aren't `data` deflated (`stored`: not packed) */
    packed?: Uint8Array | 'stored';
    claims?: Partial<Claims>;
}

/** A zip of `members`, each described as it claims to be; `end`: what the directory says of itself. */
export function packZip(members: readonly Member[], end: { count?: number; offset?: number } = {}): Uint8Array {
    const parts: Uint8Array[] = [];
    const lines: Uint8Array[] = [];
    let at = 0;
    for (const { path, data, packed, claims = {} } of members) {
        const name = new TextEncoder().encode(path);
        const body = packed === 'stored' ? data : (packed ?? deflateRawSync(data));
        const local = new Uint8Array(30 + name.length);
        const l = new DataView(local.buffer);
        l.setUint32(0, 0x04034b50, true);
        l.setUint16(26, name.length, true);
        local.set(name, 30);
        const line = new Uint8Array(46 + name.length);
        const c = new DataView(line.buffer);
        c.setUint32(0, 0x02014b50, true);
        c.setUint16(10, claims.method ?? (packed === 'stored' ? 0 : 8), true);
        c.setUint32(16, claims.crc ?? crc32(data), true);
        c.setUint32(20, claims.packed ?? body.length, true);
        c.setUint32(24, claims.size ?? data.length, true);
        c.setUint16(28, name.length, true);
        c.setUint32(42, claims.at ?? at, true);
        line.set(name, 46);
        parts.push(local, body);
        lines.push(line);
        at += local.length + body.length;
    }
    const directory = Buffer.concat(lines);
    const tail = new DataView(new ArrayBuffer(22));
    tail.setUint32(0, 0x06054b50, true);
    tail.setUint16(10, end.count ?? members.length, true);
    tail.setUint32(12, directory.length, true);
    tail.setUint32(16, end.offset ?? at, true);
    return new Uint8Array(Buffer.concat([...parts, directory, new Uint8Array(tail.buffer)]));
}
