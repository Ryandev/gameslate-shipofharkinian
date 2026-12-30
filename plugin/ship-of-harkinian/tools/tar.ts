/*
 * A minimal tar reader (ustar, pax and GNU long names) fed in chunks, enough for GitHub's source
 * tarballs. It runs in the core's sandbox, so it keeps only the members asked for and skips the
 * rest without holding them. Member naming follows Python's tarfile, which the original
 * downloader used.
 */
import { decodeUtf8 } from '../../shared/utf8.js';
import { Bytes } from '@mabelguide/sdk';

const BLOCK_BYTES = 512;
const PAX_HEADER = 'x';
const PAX_GLOBAL = 'g';
const GNU_LONGNAME = 'L';
/* tarfile's REGULAR_TYPES; '\0' is the old-style regular file */
const FILE_TYPES = new Set(['0', '\0', '7']);
const GNU_TYPES = new Set(['L', 'K', 'S']);
const META_TYPES = new Set([PAX_HEADER, PAX_GLOBAL, GNU_LONGNAME]);

const padded = (size: number): number => Math.ceil(size / BLOCK_BYTES) * BLOCK_BYTES;

function cString(buf: Uint8Array, start: number, length: number): string {
    const field = buf.subarray(start, start + length);
    const nul = field.indexOf(0);
    return decodeUtf8(field.subarray(0, nul < 0 ? field.length : nul));
}

/* Numeric fields are octal text, or big-endian base-256 when the high bit is set (GNU). */
function numeric(buf: Uint8Array, start: number, length: number): number {
    const first = buf[start] ?? 0;
    if (first & 0x80) {
        let value = first & 0x7f;
        for (let i = 1; i < length; i++) value = value * 256 + (buf[start + i] ?? 0);
        return value;
    }
    const text = cString(buf, start, length).trim();
    return text === '' ? 0 : parseInt(text, 8);
}

function checksumOk(header: Uint8Array): boolean {
    const stored = numeric(header, 148, 8);
    let sum = 0;
    for (let i = 0; i < BLOCK_BYTES; i++) sum += i >= 148 && i < 156 ? 0x20 : (header[i] ?? 0);
    return sum === stored;
}

/* Pax records are "<length> <key>=<value>\n", with length counting the whole record in bytes. */
function parsePax(data: Uint8Array, into: Map<string, string>): void {
    let pos = 0;
    while (pos < data.length) {
        const space = data.indexOf(0x20, pos);
        const length = space < 0 ? NaN : parseInt(new Bytes(data).toString('latin1', pos, space), 10);
        if (!(length > 0)) throw new Error('malformed pax header');
        const record = decodeUtf8(data.subarray(space + 1, pos + length - 1));
        const eq = record.indexOf('=');
        into.set(record.slice(0, eq), record.slice(eq + 1));
        pos += length;
    }
}

interface Header {
    name: string;
    type: string;
    size: number;
}

function parseHeader(block: Uint8Array): Header {
    if (!checksumOk(block)) throw new Error('tar header checksum mismatch');
    const type = String.fromCharCode(block[156] ?? 0);
    const prefix = cString(block, 345, 155);
    let name = cString(block, 0, 100);
    if (prefix !== '' && !GNU_TYPES.has(type)) name = `${prefix}/${name}`;
    return { name, type, size: numeric(block, 124, 12) };
}

/* Pax and GNU long-name headers describe the member that follows them. */
class PendingMeta {
    private readonly globalPax = new Map<string, string>();
    private pax: Map<string, string> | undefined;
    private longName: string | undefined;

    size(h: Header): number {
        const paxSize = this.pax?.get('size');
        return paxSize === undefined ? h.size : Number(paxSize);
    }

    absorb(h: Header, data: Uint8Array): void {
        if (h.type === PAX_GLOBAL) parsePax(data, this.globalPax);
        else if (h.type === PAX_HEADER) parsePax(data, (this.pax = new Map(this.globalPax)));
        else this.longName = cString(data, 0, data.length);
    }

    /** The member's name and kind; clears the pending headers. */
    take(h: Header): { name: string; isFile: boolean } {
        const name = this.pax?.get('path') ?? this.longName ?? h.name;
        this.pax = undefined;
        this.longName = undefined;
        const isDir = h.type === '5' || (h.type === '\0' && name.endsWith('/'));
        return {
            name: isDir ? name.replace(/\/+$/, '') : name,
            isFile: FILE_TYPES.has(h.type) && !isDir,
        };
    }
}

/* What the reader is waiting for: a header block, the data of a member it keeps (or of a pax or
 * long-name header), the end of a member it skips, or nothing (after the end-of-archive block). */
type Step =
    | { kind: 'header' }
    | { kind: 'keep'; size: number; done: (data: Uint8Array) => void }
    | { kind: 'skip' }
    | { kind: 'end' };

/** Reads a tar stream given in chunks, handing `onFile` each regular file whose name `want`
 * accepts, with its data; everything else is skipped without being held. */
export class TarReader {
    private readonly meta = new PendingMeta();
    private step: Step = { kind: 'header' };
    /* the block or member being collected */
    private held = new Uint8Array(BLOCK_BYTES);
    private heldBytes = 0;
    /* bytes still to collect (or skip) in this step */
    private left = BLOCK_BYTES;

    constructor(
        private readonly want: (name: string) => boolean,
        private readonly onFile: (name: string, data: Uint8Array) => void,
    ) {}

    push(chunk: Uint8Array): void {
        let at = 0;
        while (at < chunk.length && this.step.kind !== 'end') {
            const take = Math.min(this.left, chunk.length - at);
            if (this.step.kind !== 'skip')
                this.held.set(chunk.subarray(at, at + take), this.heldBytes);
            this.heldBytes += take;
            this.left -= take;
            at += take;
            if (this.left === 0) this.finishStep();
        }
    }

    /** The stream ended: throws unless it ended between members. */
    end(): void {
        if (this.step.kind === 'end') return;
        if (this.step.kind !== 'header' || this.heldBytes !== 0)
            throw new Error('tar stream truncated');
    }

    private expect(step: Step, bytes: number): void {
        this.step = step;
        this.left = bytes;
        this.heldBytes = 0;
        if (step.kind !== 'skip' && this.held.length < bytes) this.held = new Uint8Array(bytes);
        if (bytes === 0) this.finishStep();
    }

    private finishStep(): void {
        const step = this.step;
        if (step.kind === 'keep') {
            step.done(this.held.slice(0, step.size));
            this.expect({ kind: 'header' }, BLOCK_BYTES);
        } else if (step.kind === 'skip') this.expect({ kind: 'header' }, BLOCK_BYTES);
        else if (step.kind === 'header') this.header(this.held.subarray(0, BLOCK_BYTES));
    }

    private header(block: Uint8Array): void {
        if (block.every(b => b === 0)) {
            this.step = { kind: 'end' };
            return;
        }
        const h = parseHeader(block);
        const size = this.meta.size(h);
        if (META_TYPES.has(h.type)) {
            const done = (data: Uint8Array) => this.meta.absorb(h, data);
            this.expect({ kind: 'keep', size, done }, padded(size));
            return;
        }
        const { name, isFile } = this.meta.take(h);
        if (isFile && this.want(name)) {
            const done = (data: Uint8Array) => this.onFile(name, data);
            this.expect({ kind: 'keep', size, done }, padded(size));
        } else this.expect({ kind: 'skip' }, padded(size));
    }
}
