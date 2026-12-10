import { describe, expect, it } from 'vitest';
import { yarDecode } from './yar.js';

/* a Yaz0 block of `n` literal bytes `v` */
const block = (n: number, v: number) => {
    const body: number[] = [];
    for (let i = 0; i < n; i += 8) {
        const k = Math.min(8, n - i);
        body.push((0xff << (8 - k)) & 0xff, ...Array<number>(k).fill(v));
    }
    return [0x59, 0x61, 0x7a, 0x30, 0, 0, 0, n, 0, 0, 0, 0, 0, 0, 0, 0, ...body];
};
const word = (x: number) => [(x >>> 24) & 0xff, (x >>> 16) & 0xff, (x >>> 8) & 0xff, x & 0xff];

describe('yarDecode (MM-03)', () => {
    it('joins the blocks in table order, each at the table end plus its word', () => {
        const a = block(3, 7);
        const b = block(2, 9);
        /* three words: the table's size, block 1's start, and where block 1 ends */
        const yar = new Uint8Array([...word(12), ...word(a.length), ...word(a.length + b.length), ...a, ...b]);
        expect([...yarDecode(yar)]).toEqual([7, 7, 7, 9, 9]);
    });

    it('refuses a table that does not fit, and a block past the end', () => {
        expect(() => yarDecode(new Uint8Array(word(64)))).toThrow(/not a yar archive/);
        expect(() => yarDecode(new Uint8Array([...word(12), ...word(500), ...word(520), ...block(1, 1)]))).toThrow(
            /block 1 starts past the end/,
        );
    });
});
