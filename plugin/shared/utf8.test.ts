import { describe, expect, it } from 'vitest';
import { decodeUtf8 } from './utf8.js';

/* The sandbox's decoder must agree with the strict TextDecoder Node has (and QuickJS doesn't).
 * Both read 'error' when they refuse the bytes. */
const strict = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const reference = (bytes: Uint8Array): string => {
    try {
        return strict.decode(bytes);
    } catch {
        return 'error';
    }
};
const ours = (bytes: Uint8Array): string => {
    try {
        return decodeUtf8(bytes);
    } catch {
        return 'error';
    }
};

describe('decodeUtf8', () => {
    it.each([
        ['ASCII', [0x61, 0x62]],
        ['a BOM, kept', [0xef, 0xbb, 0xbf, 0x61]],
        ['two, three and four bytes', [0xc3, 0xa9, 0xe2, 0x82, 0xac, 0xf0, 0x9f, 0x98, 0x80]],
        ['the last code point', [0xf4, 0x8f, 0xbf, 0xbf]],
        ['an overlong two-byte form', [0xc0, 0xaf]],
        ['an overlong three-byte form', [0xe0, 0x80, 0xaf]],
        ['an overlong four-byte form', [0xf0, 0x80, 0x80, 0xaf]],
        ['a surrogate', [0xed, 0xa0, 0x80]],
        ['past U+10FFFF', [0xf4, 0x90, 0x80, 0x80]],
        ['a lone continuation byte', [0x80]],
        ['a truncated sequence', [0xe2, 0x82]],
        ['a lead byte then ASCII', [0xc3, 0x41]],
        ['0xFF', [0xff]],
    ])('agrees with TextDecoder on %s', (_what, bytes) => {
        const b = Uint8Array.from(bytes);
        expect(ours(b)).toBe(reference(b));
    });

    it('agrees with TextDecoder on random bytes and on long text', () => {
        let seed = 7;
        const next = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) % 256;
        for (let n = 0; n < 2000; n++) {
            const b = Uint8Array.from({ length: 1 + (n % 9) }, () => next());
            expect(ours(b)).toBe(reference(b));
        }
        /* past fromCharCode's argument limit, so the decoder must build the string in chunks */
        const long = new TextEncoder().encode('é€😀a'.repeat(200_000));
        expect(decodeUtf8(long)).toBe(reference(long));
    });
});
