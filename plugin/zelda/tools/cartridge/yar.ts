import { yaz0Decode } from '@mabelguide/sdk';

/*
 * A yar archive, how Majora's Mask stores its icon files on the cartridge: a table of big-endian
 * words, then Yaz0 blocks. The first word is the table's size; each later word is where a block
 * starts, counted from the table's end (block 0 starts there), and the last word is where the
 * last block ends, so n words hold n - 1 blocks. The file the layouts describe is the blocks
 * decompressed, end to end. (Checked on the US cartridge: 191 words for icon_item_static's 190
 * textures.)
 */

const u32 = (b: Uint8Array, at: number) =>
    (((b[at] ?? 0) << 24) | ((b[at + 1] ?? 0) << 16) | ((b[at + 2] ?? 0) << 8) | (b[at + 3] ?? 0)) >>> 0;

/** The archive's blocks decompressed and joined; throws on a table that doesn't fit the bytes. */
export function yarDecode(bytes: Uint8Array): Uint8Array {
    const tableBytes = u32(bytes, 0);
    if (tableBytes < 8 || tableBytes % 4 !== 0 || tableBytes > bytes.length)
        throw new Error(`not a yar archive (a ${tableBytes}-byte table in ${bytes.length} bytes)`);
    const blocks: Uint8Array[] = [];
    for (let i = 0; i + 4 < tableBytes; i += 4) {
        const at = tableBytes + (i === 0 ? 0 : u32(bytes, i));
        if (at >= bytes.length) throw new Error(`yar block ${i / 4} starts past the end, at ${at}`);
        blocks.push(yaz0Decode(bytes.subarray(at)));
    }
    const out = new Uint8Array(blocks.reduce((n, b) => n + b.length, 0));
    let o = 0;
    for (const b of blocks) {
        out.set(b, o);
        o += b.length;
    }
    return out;
}
