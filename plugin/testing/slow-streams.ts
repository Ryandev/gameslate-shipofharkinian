/* Deflate streams that say next to nothing and cost the most to unpack: blocks that hold no symbol
 * but their end, over and over, never the last. */

/* bits in the order deflate sends them, as text; a code's own bits come first to last */
const lowFirst = (value: number, length: number) => Array.from({ length }, (_, i) => (value >> i) & 1).join('');

const FIXED = `0${lowFirst(1, 2)}0000000`;

/* its own codes each time: the code lengths 0, 1 and 18 as 10, 11 and 0; 256 literals with no code, the
 * end's of one bit, no distance */
const CODE_LENGTHS = [0, 0, 1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2];
const OWN = [
    `0${lowFirst(2, 2)}`,
    lowFirst(0, 5) + lowFirst(0, 5) + lowFirst(CODE_LENGTHS.length - 4, 4),
    ...CODE_LENGTHS.map(l => lowFirst(l, 3)),
    `0${lowFirst(138 - 11, 7)}`,
    `0${lowFirst(118 - 11, 7)}`,
    '11',
    '10',
    '0',
].join('');

function repeated(block: string, bytes: number): Uint8Array {
    /* eight of them end on a whole byte */
    const unit = block.repeat(8);
    const one = Uint8Array.from({ length: block.length }, (_, i) => parseInt([...unit.slice(i * 8, i * 8 + 8)].reverse().join(''), 2));
    return new Uint8Array(Buffer.alloc(bytes, one));
}

export const emptyFixedBlocks = (bytes: number) => repeated(FIXED, bytes);
export const emptyOwnBlocks = (bytes: number) => repeated(OWN, bytes);
