import { describe, expect, it } from 'vitest';
import { latin1 } from './latin1.js';

describe('latin1', () => {
    it('reads one char per byte', () => {
        expect(latin1(Uint8Array.of(0x4f, 0x54, 0x45, 0x58, 0xe9))).toBe('OTEXé');
        expect(latin1(new Uint8Array())).toBe('');
    });

    it('reads input past the call-argument limit', () => {
        const bytes = new Uint8Array(300_000).fill(0x41);
        bytes[299_999] = 0x42;
        const text = latin1(bytes);
        expect(text).toHaveLength(300_000);
        expect(text.endsWith('AB')).toBe(true);
    });
});
