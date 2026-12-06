/*
 * Bytes as Latin-1 text (one char per byte), for the sandbox, which has no TextDecoder. Resource
 * names, magics and the keys read from JSON are ASCII, so this is their text.
 */

/* the bytes turned into a string at a time: well under the sandbox's 65535-argument limit */
const CHUNK_BYTES = 0x2000;

export function latin1(bytes: Uint8Array): string {
    let out = '';
    for (let i = 0; i < bytes.length; i += CHUNK_BYTES) {
        /* spread-ok: a subarray of at most CHUNK_BYTES (8192) bytes */
        out += String.fromCharCode(...bytes.subarray(i, i + CHUNK_BYTES));
    }
    return out;
}
