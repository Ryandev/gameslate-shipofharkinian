import { describe, expect, it } from 'vitest';
import { Reader } from './reader.js';

/* an i32 length, then that many bytes */
function lengthPrefixed(text: string): Uint8Array {
    const bytes = new Uint8Array(4 + text.length);
    new DataView(bytes.buffer).setInt32(0, text.length, true);
    bytes.set(Buffer.from(text, 'latin1'), 4);
    return bytes;
}

describe('Reader.str', () => {
    it('reads a length-prefixed name and moves past it', () => {
        const reader = new Reader(lengthPrefixed('scenes/x'));
        expect(reader.str()).toBe('scenes/x');
        expect(reader.at).toBe(12);
    });

    it('reads a string past the sandbox call-argument limit (65535)', () => {
        const text = 'a'.repeat(300_000);
        expect(new Reader(lengthPrefixed(text)).str()).toBe(text);
    });

    it('refuses a length past the end', () => {
        const bytes = lengthPrefixed('ab');
        new DataView(bytes.buffer).setInt32(0, 3, true);
        expect(() => new Reader(bytes).str()).toThrow(RangeError);
    });
});
