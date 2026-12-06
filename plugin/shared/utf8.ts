/*
 * Strict UTF-8 decoding, for the sandbox (QuickJS has no TextDecoder): what
 * `new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })` gives, so a malformed byte fails
 * instead of turning into U+FFFD. Python's strict "utf-8" codec refuses the same sequences.
 */

/* the code units are turned into a string this many at a time (fromCharCode's argument limit) */
const CHUNK_UNITS = 8192;

/** The second byte's range for each lead byte of a multi-byte sequence (Unicode table 3-7). */
function secondByteRange(lead: number): [number, number] {
    if (lead === 0xe0) return [0xa0, 0xbf];
    if (lead === 0xed) return [0x80, 0x9f];
    if (lead === 0xf0) return [0x90, 0xbf];
    if (lead === 0xf4) return [0x80, 0x8f];
    return [0x80, 0xbf];
}

/* how many bytes follow a lead byte; 0 for a byte that can't start a sequence */
function continuationCount(lead: number): number {
    if (lead >= 0xc2 && lead <= 0xdf) return 1;
    if (lead >= 0xe0 && lead <= 0xef) return 2;
    if (lead >= 0xf0 && lead <= 0xf4) return 3;
    return 0;
}

/** `bytes` as UTF-8; throws at the first malformed sequence (a BOM is kept as U+FEFF). */
export function decodeUtf8(bytes: Uint8Array): string {
    const parts: string[] = [];
    const units: number[] = [];
    const flush = () => {
        /* spread-ok: flushed at CHUNK_UNITS (8192), so at most 8193 code units */
        parts.push(String.fromCharCode(...units));
        units.length = 0;
    };
    for (let i = 0; i < bytes.length; ) {
        const lead = bytes[i] ?? 0;
        if (lead < 0x80) {
            units.push(lead);
            i++;
        } else {
            const extra = continuationCount(lead);
            if (extra === 0) throw new Error(`invalid UTF-8 at byte ${i}`);
            let cp = lead & (0x3f >> extra);
            const [lo, hi] = secondByteRange(lead);
            for (let k = 1; k <= extra; k++) {
                const b = bytes[i + k];
                const [min, max] = k === 1 ? [lo, hi] : [0x80, 0xbf];
                if (b === undefined || b < min || b > max)
                    throw new Error(`invalid UTF-8 at byte ${i}`);
                cp = (cp << 6) | (b & 0x3f);
            }
            if (cp >= 0x10000) units.push(0xd800 + ((cp - 0x10000) >> 10), 0xdc00 + (cp & 0x3ff));
            else units.push(cp);
            i += extra + 1;
        }
        if (units.length >= CHUNK_UNITS) flush();
    }
    flush();
    return parts.join('');
}
