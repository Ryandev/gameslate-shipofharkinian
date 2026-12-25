import type { RgbaImage } from './otex.js';

/*
 * A baseline JPEG (ITU-T T.81: sequential DCT, Huffman, 8 bits a sample, three components,
 * no restart markers needed but honoured), written from the standard. Ocarina of Time paints some
 * rooms as such pictures. Anything else (progressive, arithmetic, 12 bits) throws.
 */

const BLOCK = 8;
const BLOCK_SIZE = 64;

/* the standard's zig-zag order: coefficient k of the stream sits at ZIGZAG[k] of the block */
const ZIGZAG = zigzag();
function zigzag(): Uint8Array {
    const order = Array.from({ length: BLOCK_SIZE }, (_, i) => ({ i, x: i % BLOCK, y: Math.floor(i / BLOCK) }));
    /* by diagonal; odd diagonals run down, even ones up */
    order.sort((p, q) => p.x + p.y - (q.x + q.y) || ((p.x + p.y) % 2 ? p.y - q.y : p.x - q.x));
    return Uint8Array.from(order, o => o.i);
}

/* cosines of the inverse transform, with the first row's 1/√2, halved for each dimension */
const COSINES = Float64Array.from({ length: BLOCK_SIZE }, (_, i) => {
    const [x, u] = [Math.floor(i / BLOCK), i % BLOCK];
    return ((u === 0 ? Math.SQRT1_2 : 1) / 2) * Math.cos(((2 * x + 1) * u * Math.PI) / (2 * BLOCK));
});

/** Canonical codes: for each length, the first code, the first value's index and how many. */
interface Huffman {
    first: Int32Array;
    index: Int32Array;
    count: Uint8Array;
    values: Uint8Array;
}

interface Component {
    id: number;
    h: number;
    v: number;
    quant: number;
    dc: Huffman;
    ac: Huffman;
    /** the last DC value, which the next is told from */
    last: number;
    width: number;
    samples: Uint8Array;
}

interface Frame {
    width: number;
    height: number;
    components: Component[];
    hMax: number;
    vMax: number;
}

const M = { sof0: 0xc0, dht: 0xc4, rst0: 0xd0, rst7: 0xd7, soi: 0xd8, eoi: 0xd9, sos: 0xda, dqt: 0xdb, dri: 0xdd };

function huffman(counts: Uint8Array, values: Uint8Array): Huffman {
    const first = new Int32Array(17);
    const index = new Int32Array(17);
    let code = 0;
    let at = 0;
    for (let len = 1; len <= 16; len++) {
        first[len] = code;
        index[len] = at;
        const n = counts[len - 1] ?? 0;
        code = (code + n) << 1;
        at += n;
    }
    const count = new Uint8Array(17);
    count.set(counts, 1);
    return { first, index, count, values };
}

/* the entropy-coded bits: FF 00 is a data byte FF; any other marker ends them */
class Bits {
    private held = 0;
    private left = 0;
    constructor(
        private readonly bytes: Uint8Array,
        public at: number,
    ) {}

    bit(): number {
        if (this.left === 0) {
            const b = this.bytes[this.at];
            if (b === undefined) throw new Error('a JPEG ends inside its picture');
            if (b === 0xff) {
                /* past the last coded bit the standard pads with 1s: a marker here is read as those */
                if (this.bytes[this.at + 1] !== 0) return 1;
                this.at++;
            }
            this.at++;
            this.held = b;
            this.left = 8;
        }
        this.left--;
        return (this.held >> this.left) & 1;
    }

    /** `n` bits as the standard's signed value (EXTEND). */
    signed(n: number): number {
        let v = 0;
        for (let i = 0; i < n; i++) v = (v << 1) | this.bit();
        return n > 0 && v < 1 << (n - 1) ? v - (1 << n) + 1 : v;
    }

    symbol(t: Huffman): number {
        let code = 0;
        for (let len = 1; len <= 16; len++) {
            code = (code << 1) | this.bit();
            const off = code - (t.first[len] ?? 0);
            if (off >= 0 && off < (t.count[len] ?? 0)) return t.values[(t.index[len] ?? 0) + off] ?? 0;
        }
        throw new Error('a JPEG code no table holds');
    }

    /** Past a restart marker, on a byte's edge. */
    restart(): void {
        this.left = 0;
        const [a, b] = [this.bytes[this.at], this.bytes[this.at + 1] ?? 0];
        if (a !== 0xff || b < M.rst0 || b > M.rst7) throw new Error('a JPEG lacks a restart marker');
        this.at += 2;
    }
}

const WORK = new Float64Array(BLOCK_SIZE);
const COEFFICIENTS = new Float64Array(BLOCK_SIZE);

/* one block's coefficients, unquantised, into COEFFICIENTS */
function readBlock(bits: Bits, c: Component, quant: Uint16Array): void {
    COEFFICIENTS.fill(0);
    c.last += bits.signed(bits.symbol(c.dc));
    COEFFICIENTS[0] = c.last * (quant[0] ?? 1);
    for (let k = 1; k < BLOCK_SIZE; k++) {
        const rs = bits.symbol(c.ac);
        const size = rs & 15;
        if (size === 0) {
            if (rs !== 0xf0) return;
            k += 15;
            continue;
        }
        k += rs >> 4;
        COEFFICIENTS[ZIGZAG[k] ?? 0] = bits.signed(size) * (quant[k] ?? 1);
    }
}

/* COEFFICIENTS through the inverse transform, rows then columns, into the component's samples */
function writeBlock(c: Component, x0: number, y0: number): void {
    for (let v = 0; v < BLOCK; v++) {
        for (let x = 0; x < BLOCK; x++) {
            let sum = 0;
            for (let u = 0; u < BLOCK; u++) sum += (COEFFICIENTS[v * BLOCK + u] ?? 0) * (COSINES[x * BLOCK + u] ?? 0);
            WORK[v * BLOCK + x] = sum;
        }
    }
    for (let x = 0; x < BLOCK; x++) {
        for (let y = 0; y < BLOCK; y++) {
            let sum = 128;
            for (let v = 0; v < BLOCK; v++) sum += (WORK[v * BLOCK + x] ?? 0) * (COSINES[y * BLOCK + v] ?? 0);
            c.samples[(y0 + y) * c.width + x0 + x] = Math.max(0, Math.min(255, Math.round(sum)));
        }
    }
}

const u16 = (b: Uint8Array, at: number): number => ((b[at] ?? 0) << 8) | (b[at + 1] ?? 0);

const NO_CODES = huffman(new Uint8Array(16), new Uint8Array(0));

function readFrame(seg: Uint8Array): Frame {
    if (seg[0] !== 8) throw new Error(`a JPEG of ${seg[0]} bits a sample`);
    const [height, width] = [u16(seg, 1), u16(seg, 3)];
    const parts = Array.from({ length: seg[5] ?? 0 }, (_, i) => seg.subarray(6 + i * 3, 9 + i * 3));
    if (!width || !height || parts.length !== 3) throw new Error('a JPEG of no colour picture');
    /* spread-ok: three parts */
    const hMax = Math.max(...parts.map(p => (p[1] ?? 0) >> 4));
    /* spread-ok: three parts */
    const vMax = Math.max(...parts.map(p => (p[1] ?? 0) & 15));
    const [across, down] = [Math.ceil(width / (BLOCK * hMax)), Math.ceil(height / (BLOCK * vMax))];
    const components = parts.map(([id = 0, hv = 0, quant = 0]): Component => {
        const [h, v] = [hv >> 4, hv & 15];
        if (!h || !v) throw new Error('a JPEG component of no size');
        const w = across * h * BLOCK;
        const samples = new Uint8Array(w * down * v * BLOCK);
        return { id, h, v, quant, dc: NO_CODES, ac: NO_CODES, last: 0, width: w, samples };
    });
    return { width, height, components, hMax, vMax };
}

/** What the segments before the picture's own have set. */
interface Tables {
    quants: Map<number, Uint16Array>;
    codes: Map<number, Huffman>;
    restartEvery: number;
}

function readQuants(seg: Uint8Array, { quants }: Tables): void {
    for (let at = 0; at < seg.length; ) {
        const [wide, id] = [(seg[at] ?? 0) >> 4, (seg[at] ?? 0) & 15];
        at++;
        const from = at;
        quants.set(id, Uint16Array.from({ length: BLOCK_SIZE }, (_, k) => (wide ? u16(seg, from + k * 2) : (seg[from + k] ?? 0))));
        at += BLOCK_SIZE * (wide ? 2 : 1);
    }
}

function readCodes(seg: Uint8Array, { codes }: Tables): void {
    for (let at = 0; at < seg.length; ) {
        const id = seg[at] ?? 0;
        const counts = seg.slice(at + 1, at + 17);
        const n = counts.reduce((a, b) => a + b, 0);
        codes.set(id, huffman(counts, seg.slice(at + 17, at + 17 + n)));
        at += 17 + n;
    }
}

function readScan(bytes: Uint8Array, at: number, frame: Frame, tables: Tables): void {
    const seg = bytes.subarray(at + 2, at + u16(bytes, at));
    if (seg[0] !== frame.components.length) throw new Error('a JPEG in more than one scan');
    frame.components.forEach((c, i) => {
        const [id, tables2] = [seg[1 + i * 2], seg[2 + i * 2] ?? 0];
        const [dc, ac] = [tables.codes.get(tables2 >> 4), tables.codes.get(0x10 | (tables2 & 15))];
        if (id !== c.id || !dc || !ac) throw new Error('a JPEG names a missing code table');
        [c.dc, c.ac] = [dc, ac];
    });
    const bits = new Bits(bytes, at + u16(bytes, at));
    const across = Math.ceil(frame.width / (BLOCK * frame.hMax));
    const down = Math.ceil(frame.height / (BLOCK * frame.vMax));
    for (let unit = 0; unit < across * down; unit++) {
        if (tables.restartEvery && unit && unit % tables.restartEvery === 0) {
            bits.restart();
            for (const c of frame.components) c.last = 0;
        }
        readUnit(bits, frame, tables, [unit % across, Math.floor(unit / across)]);
    }
}

/* one interleaved unit: each component's h × v blocks */
function readUnit(bits: Bits, frame: Frame, { quants }: Tables, [ux, uy]: [number, number]): void {
    for (const c of frame.components) {
        const quant = quants.get(c.quant);
        if (!quant) throw new Error('a JPEG names a missing quantiser');
        for (let b = 0; b < c.h * c.v; b++) {
            readBlock(bits, c, quant);
            writeBlock(c, (ux * c.h + (b % c.h)) * BLOCK, (uy * c.v + Math.floor(b / c.h)) * BLOCK);
        }
    }
}

const clamp = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));

function toRgba({ width, height, components, hMax, vMax }: Frame): RgbaImage {
    const pixels = new Uint8Array(width * height * 4);
    const [luma, blue, red] = components;
    const at = (c: Component | undefined, x: number, y: number): number =>
        c === undefined ? 128 : (c.samples[Math.floor((y * c.v) / vMax) * c.width + Math.floor((x * c.h) / hMax)] ?? 0);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const [Y, cb, cr] = [at(luma, x, y), at(blue, x, y) - 128, at(red, x, y) - 128];
            /* JFIF's colours */
            pixels.set(
                [clamp(Y + 1.402 * cr), clamp(Y - 0.344136 * cb - 0.714136 * cr), clamp(Y + 1.772 * cb), 255],
                (y * width + x) * 4,
            );
        }
    }
    return { width, height, pixels };
}

/** The picture a baseline JPEG holds; bytes after its end are left alone. */
export function decodeJpeg(bytes: Uint8Array): RgbaImage {
    if (u16(bytes, 0) !== 0xffd8) throw new Error('not a JPEG');
    const tables: Tables = { quants: new Map(), codes: new Map(), restartEvery: 0 };
    let frame: Frame | undefined;
    for (let at = 2; at + 3 < bytes.length; ) {
        if (bytes[at] !== 0xff) throw new Error('a JPEG segment starts with no marker');
        const marker = bytes[at + 1] ?? 0;
        at += 2;
        if (marker === M.sos) {
            if (!frame) throw new Error('a JPEG scan before its frame');
            readScan(bytes, at, frame, tables);
            return toRgba(frame);
        }
        const seg = bytes.subarray(at + 2, at + u16(bytes, at));
        if (marker === M.sof0) frame = readFrame(seg);
        else if (marker === M.dqt) readQuants(seg, tables);
        else if (marker === M.dht) readCodes(seg, tables);
        else if (marker === M.dri) tables.restartEvery = u16(seg, 0);
        else if (marker > M.sof0 && marker < 0xd0 && marker !== 0xc8) throw new Error(`a JPEG of kind ${marker.toString(16)}`);
        /* any other segment (JFIF's own, a comment) says nothing about the pixels */
        at += u16(bytes, at);
    }
    throw new Error('a JPEG with no picture');
}
