/*
 * A small baseline JPEG writer for tests: no quantising to speak of and codes of one length, so a
 * picture comes back within a level or two of what went in. Only tests import this.
 */

const ZIGZAG = [
    0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28,
    35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
];
/* 8-bit codes, all ones left unused: every run and size in turn */
const SYMBOLS = Array.from({ length: 255 }, (_, i) => i).filter(s => (s & 15) <= 11 && ((s & 15) > 0 || s === 0 || s === 0xf0));

export type ColourAt = (x: number, y: number) => readonly [number, number, number];

class BitWriter {
    readonly out: number[] = [];
    private held = 0;
    private n = 0;

    put(value: number, bits: number): void {
        for (let i = bits - 1; i >= 0; i--) {
            this.held = (this.held << 1) | ((value >> i) & 1);
            if (++this.n < 8) continue;
            this.out.push(this.held);
            if (this.held === 0xff) this.out.push(0);
            [this.held, this.n] = [0, 0];
        }
    }

    symbol(s: number): void {
        const code = SYMBOLS.indexOf(s);
        if (code < 0) throw new Error(`no code for ${s}`);
        this.put(code, 8);
    }

    value(v: number, size: number): void {
        this.put(v < 0 ? v + (1 << size) - 1 : v, size);
    }

    /** padded with ones to a byte's edge */
    flush(): void {
        while (this.n > 0) this.put(1, 1);
    }
}

/** how many bits a number takes */
const sizeOf = (v: number): number => (v === 0 ? 0 : Math.floor(Math.log2(Math.abs(v))) + 1);

function transformed(at: (x: number, y: number) => number): number[] {
    const out: number[] = [];
    for (const k of ZIGZAG) {
        const [u, v] = [k % 8, Math.floor(k / 8)];
        let sum = 0;
        for (let y = 0; y < 8; y++) {
            for (let x = 0; x < 8; x++) {
                sum += (at(x, y) - 128) * Math.cos(((2 * x + 1) * u * Math.PI) / 16) * Math.cos(((2 * y + 1) * v * Math.PI) / 16);
            }
        }
        out.push(Math.round((sum * (u ? 1 : Math.SQRT1_2) * (v ? 1 : Math.SQRT1_2)) / 4));
    }
    return out;
}

/* one block; hands back its mean, which the next is told from */
function writeBlock(bits: BitWriter, coefficients: readonly number[], last: number): number {
    const [mean = 0] = coefficients;
    const size = sizeOf(mean - last);
    bits.symbol(size);
    bits.value(mean - last, size);
    let run = 0;
    for (const v of coefficients.slice(1)) {
        if (v === 0) {
            run++;
            continue;
        }
        for (; run > 15; run -= 16) bits.symbol(0xf0);
        const n = sizeOf(v);
        bits.symbol((run << 4) | n);
        bits.value(v, n);
        run = 0;
    }
    if (run > 0) bits.symbol(0);
    return mean;
}

const word = (v: number): number[] => [v >> 8, v & 0xff];
const segment = (marker: number, body: readonly number[]): number[] => [0xff, marker, ...word(body.length + 2), ...body];

/** A JPEG of a picture given by its colours, its two colour planes at half size, as the games' are. */
export function jpegOf(width: number, height: number, colourAt: ColourAt, restartEvery = 0): Uint8Array {
    const planes: Array<(x: number, y: number) => number> = [
        (x, y) => { const [r, g, b] = colourAt(x, y); return 0.299 * r + 0.587 * g + 0.114 * b; },
        (x, y) => { const [r, g, b] = colourAt(x, y); return 128 - 0.168736 * r - 0.331264 * g + 0.5 * b; },
        (x, y) => { const [r, g, b] = colourAt(x, y); return 128 + 0.5 * r - 0.418688 * g - 0.081312 * b; },
    ];
    const bits = new BitWriter();
    const last = [0, 0, 0];
    const [across, down] = [Math.ceil(width / 16), Math.ceil(height / 16)];
    for (let unit = 0; unit < across * down; unit++) {
        if (restartEvery && unit && unit % restartEvery === 0) {
            bits.flush();
            bits.out.push(0xff, 0xd0 + ((unit / restartEvery - 1) % 8));
            last.fill(0);
        }
        const [ux, uy] = [(unit % across) * 16, Math.floor(unit / across) * 16];
        planes.forEach((plane, c) => {
            for (const [bx, by] of c === 0 ? [[0, 0], [8, 0], [0, 8], [8, 8]] : [[0, 0]]) {
                const step = c === 0 ? 1 : 2;
                const block = transformed((x, y) => plane(ux + (bx ?? 0) + x * step, uy + (by ?? 0) + y * step));
                last[c] = writeBlock(bits, block, last[c] ?? 0);
            }
        });
    }
    bits.flush();
    const codes = [...Array.from({ length: 16 }, (_, i) => (i === 7 ? SYMBOLS.length : 0)), ...SYMBOLS];
    return Uint8Array.from([
        0xff, 0xd8,
        ...segment(0xfe, [1, 2, 3]),
        ...segment(0xdb, [0, ...new Array<number>(64).fill(1)]),
        ...segment(0xc0, [8, ...word(height), ...word(width), 3, 1, 0x22, 0, 2, 0x11, 0, 3, 0x11, 0]),
        ...segment(0xc4, [0x00, ...codes, 0x10, ...codes]),
        ...(restartEvery ? segment(0xdd, word(restartEvery)) : []),
        ...segment(0xda, [3, 1, 0, 2, 0, 3, 0, 0, 63, 0]),
        ...bits.out,
        0xff, 0xd9,
    ]);
}
