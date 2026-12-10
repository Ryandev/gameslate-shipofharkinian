import { describe, expect, it } from 'vitest';
import { yaz0Decode } from './yaz0.js';

/* hand-made blocks: a header for `size` bytes, then the encoded groups */
const block = (size: number, body: number[]) =>
    new Uint8Array([0x59, 0x61, 0x7a, 0x30, 0, 0, 0, size, 0, 0, 0, 0, 0, 0, 0, 0, ...body]);

describe('yaz0Decode', () => {
    it('copies literals', () => {
        expect([...yaz0Decode(block(3, [0b1110_0000, 1, 2, 3]))]).toEqual([1, 2, 3]);
    });

    it('repeats a back-reference, overlapping its own output', () => {
        /* "AB", then distance 2, length 4 (N=2): ABABAB */
        expect([...yaz0Decode(block(6, [0b1100_0000, 0x41, 0x42, 0x20, 0x01]))]).toEqual([
            0x41, 0x42, 0x41, 0x42, 0x41, 0x42,
        ]);
    });

    it('reads a long back-reference from its third byte (N=0: length + 0x12)', () => {
        /* one literal, then distance 1, length 0x12 + 2 = 20 */
        const out = yaz0Decode(block(21, [0b1000_0000, 7, 0x00, 0x00, 0x02]));
        expect(out).toHaveLength(21);
        expect(out.every(b => b === 7)).toBe(true);
    });

    it('refuses what is not a Yaz0 block, and one that runs short', () => {
        expect(() => yaz0Decode(new Uint8Array(16))).toThrow(/not a Yaz0 block/);
        expect(() => yaz0Decode(block(4, [0b1110_0000, 1, 2, 3]))).toThrow(/ends at 3 of 4/);
    });
});
