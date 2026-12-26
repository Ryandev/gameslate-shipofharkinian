/*! Derived from python-pillow/Pillow (MIT-CMU, Copyright (c) 1997-2011 Secret Labs AB, 1995-2011 Fredrik Lundh and contributors, 2010 Jeffrey A. Clark and contributors); see THIRD_PARTY_NOTICES.md */
/*
 * A texture pack's picture, taken from the pack to the sizes the maps draw it at without passing
 * through the interpreter (AssemblyScript, built by tools/build-wasm.mjs): read, unpack (RFC 1951),
 * checksum (CRC-32), each kind of OTEX texel to RGBA as plugin/zelda/tools/otex.ts reads it, then
 * Pillow's resize as plugin/zelda/tools/resample.ts does it, bit for bit.
 *
 * A pack comes from the internet. The module keeps its own buffers at fixed places and is handed
 * sizes, never where to write: each size is checked against its buffer before anything is read,
 * unpacking stops at the size the pack declares, and the imported memory can't grow past
 * MEMORY_PAGES (build-wasm.mjs).
 */

@external("gameslate", "input_read")
declare function input_read(handle: i32, offset: i64, length: i32, ptr: i32): void;

/* unpack()'s answers (PACK_FAULTS in pack-texture.ts) */
const OK = 0;
const TOO_BIG = 1;
const NO_MEMORY = 2;
const DAMAGED = 3;
const WRONG_LENGTH = 4;
const WRONG_CHECKSUM = 5;

const MAX_SIDE = 8192;
const MAX_OUT = 256;
const TABLE_BYTES = 256 * 1024;
const OUT_BYTES = MAX_OUT * MAX_OUT * 4;
const MID_BYTES = MAX_OUT * MAX_SIDE * 4;
/* a 4096 x 4096 RGBA picture and its header */
const MAX_RAW = 64 * 1024 * 1024 + 256;
/* what deflate can add to bytes that don't pack */
const MAX_PACKED = MAX_RAW + (MAX_RAW >> 8) + 1024;
/* the core refuses a longer single read */
const READ_CHUNK = 32 * 1024 * 1024;

const BUFFERS: usize = (__heap_base + 15) & ~15;
const ACROSS: usize = BUFFERS;
const DOWN: usize = ACROSS + TABLE_BYTES;
const OUT: usize = DOWN + TABLE_BYTES;
const MID: usize = OUT + OUT_BYTES;
const RAW: usize = MID + MID_BYTES;

export function acrossPtr(): usize { return ACROSS; }
export function downPtr(): usize { return DOWN; }
export function outPtr(): usize { return OUT; }
export function rawPtr(): usize { return RAW; }
export function palettePtr(): usize { return COLOURS; }
export function tableBytes(): i32 { return TABLE_BYTES; }
export function maxRawBytes(): i32 { return MAX_RAW; }

/* the bytes unpack() left at RAW; 0 when it failed */
let rawBytes: i32 = 0;
let premultiplied: bool = false;

/** Reads `packed` bytes at `offset` of an input, and leaves the `size` bytes they hold at RAW. */
export function unpack(handle: i32, offset: f64, packed: i32, size: i32, deflated: i32, crc: i32): i32 {
  rawBytes = 0;
  premultiplied = false;
  if (size <= 0 || size > MAX_RAW || packed <= 0 || packed > MAX_PACKED || !(offset >= 0)) return TOO_BIG;
  if (!deflated && packed != size) return WRONG_LENGTH;
  const at = deflated ? (RAW + size + 15) & ~15 : RAW;
  if (!room(at + packed)) return NO_MEMORY;
  for (let done = 0; done < packed; done += READ_CHUNK)
    input_read(handle, <i64>offset + done, min(READ_CHUNK, packed - done), <i32>(at + done));
  if (deflated) {
    const made = inflate(at, packed, RAW, size);
    if (made < 0) return DAMAGED;
    if (made != size) return WRONG_LENGTH;
  }
  if (crc32(RAW, size) != <u32>crc) return WRONG_CHECKSUM;
  rawBytes = size;
  return OK;
}

function room(end: usize): bool {
  const want = <i32>((end + 65535) >>> 16);
  const have = memory.size();
  return want <= have || memory.grow(want - have) >= 0;
}

// ---- CRC-32 (IEEE 802.3), eight bytes a step ----

const CRC = memory.data(8 * 1024);
let crcReady: bool = false;

function crcTables(): void {
  for (let n = 0; n < 256; n++) {
    let c = <u32>n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    store<u32>(CRC + (n << 2), c);
  }
  for (let t = 1; t < 8; t++)
    for (let n = 0; n < 256; n++) {
      const before = load<u32>(CRC + ((((t - 1) << 8) + n) << 2));
      store<u32>(CRC + (((t << 8) + n) << 2), step(0, before) ^ (before >>> 8));
    }
  crcReady = true;
}

@inline
function step(table: i32, v: u32): u32 {
  return load<u32>(CRC + (((table << 8) + <i32>(v & 255)) << 2));
}

function crc32(ptr: usize, length: i32): u32 {
  if (!crcReady) crcTables();
  let c: u32 = 0xffffffff;
  const end = ptr + length;
  for (; ptr + 8 <= end; ptr += 8) {
    const a = load<u32>(ptr) ^ c;
    const b = load<u32>(ptr, 4);
    c = step(7, a) ^ step(6, a >>> 8) ^ step(5, a >>> 16) ^ step(4, a >>> 24) ^ step(3, b) ^ step(2, b >>> 8) ^ step(1, b >>> 16) ^ step(0, b >>> 24);
  }
  for (; ptr < end; ptr++) c = step(0, c ^ load<u8>(ptr)) ^ (c >>> 8);
  return ~c;
}

// ---- inflate (RFC 1951) ----

const LENGTH_BASE = memory.data<u16>([3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258]);
const LENGTH_BITS = memory.data<u8>([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0]);
const DISTANCE_BASE = memory.data<u16>([1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577]);
const DISTANCE_BITS = memory.data<u8>([0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13]);
const LENGTHS_ORDER = memory.data<u8>([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
/* hlit (at most 288) and hdist (at most 32) code lengths */
const LENGTHS = memory.data(320);

/* A code: codes per length (16 u16), the symbols in code order (288 u16), then every code of at
 * most FAST bits looked up directly (symbol << 4 | length; 0: a longer code, or none). */
const FAST = 10;
const SYMBOLS_AT = 32;
const FAST_AT = SYMBOLS_AT + 288 * 2;
const CODE_BYTES = 32 + 288 * 2 + 2048;
const LITERALS = memory.data(CODE_BYTES);
const DISTANCES = memory.data(CODE_BYTES);
const NEXT = memory.data(32);

/* false when the lengths ask for more codes than there are */
function makeCode(code: usize, lengths: usize, n: i32): bool {
  memory.fill(code, 0, 32);
  memory.fill(code + FAST_AT, 0, 2048);
  for (let s = 0; s < n; s++) {
    const count = code + (<usize>load<u8>(lengths + s) << 1);
    store<u16>(count, load<u16>(count) + 1);
  }
  store<u16>(code, 0);
  let left = 1;
  let first = 0;
  let index = 0;
  memory.fill(NEXT, 0, 32);
  for (let l = 1; l < 16; l++) {
    const count = <i32>load<u16>(code + (l << 1));
    left = (left << 1) - count;
    if (left < 0) return false;
    store<u16>(NEXT + (l << 1), <u16>index);
    index += count;
  }
  for (let s = 0; s < n; s++) {
    const l = <i32>load<u8>(lengths + s);
    if (!l) continue;
    const at = <i32>load<u16>(NEXT + (l << 1));
    store<u16>(NEXT + (l << 1), <u16>(at + 1));
    store<u16>(code + SYMBOLS_AT + (at << 1), <u16>s);
  }
  index = 0;
  for (let l = 1; l <= FAST; l++) {
    const count = <i32>load<u16>(code + (l << 1));
    for (let i = 0; i < count; i++) {
      const entry = <u16>((<i32>load<u16>(code + SYMBOLS_AT + ((index + i) << 1)) << 4) | l);
      for (let k = reversed(first + i, l); k < 1 << FAST; k += 1 << l) store<u16>(code + FAST_AT + (k << 1), entry);
    }
    index += count;
    first = (first + count) << 1;
  }
  return true;
}

function reversed(v: i32, n: i32): i32 {
  let r = 0;
  for (; n > 0; n--) {
    r = (r << 1) | (v & 1);
    v >>= 1;
  }
  return r;
}

let bits: u64 = 0;
let bitCount: i32 = 0;
let inAt: usize = 0;
let inEnd: usize = 0;

/* at least 56 bits, zeros once the input is over (inflate counts those as damage) */
@inline
function fill(): void {
  if (inAt + 8 <= inEnd) {
    bits |= load<u64>(inAt) << bitCount;
    inAt += (63 - bitCount) >> 3;
    bitCount |= 56;
  } else
    while (bitCount <= 56) {
      if (inAt < inEnd) bits |= <u64>load<u8>(inAt) << bitCount;
      inAt++;
      bitCount += 8;
    }
}

@inline
function take(n: i32): i32 {
  const v = <i32>(bits & ((<u64>1 << n) - 1));
  bits >>= n;
  bitCount -= n;
  return v;
}

/* the next symbol of a code, or -1 for bits that are none of its codes */
@inline
function symbol(code: usize): i32 {
  const entry = <i32>load<u16>(code + FAST_AT + (<usize>(bits & ((1 << FAST) - 1)) << 1));
  if (entry) {
    take(entry & 15);
    return entry >> 4;
  }
  return longSymbol(code);
}

function longSymbol(code: usize): i32 {
  let at = 0;
  let first = 0;
  let index = 0;
  for (let l = 1; l < 16; l++) {
    at |= <i32>((bits >> (l - 1)) & 1);
    const count = <i32>load<u16>(code + (l << 1));
    if (at - first < count) {
      take(l);
      return load<u16>(code + SYMBOLS_AT + ((index + at - first) << 1));
    }
    index += count;
    first = (first + count) << 1;
    at <<= 1;
  }
  return -1;
}

/* whether LITERALS and DISTANCES hold them: making them costs more than a block without symbols */
let fixedReady: bool = false;

function fixedCodes(): bool {
  if (fixedReady) return true;
  memory.fill(LENGTHS, 8, 144);
  memory.fill(LENGTHS + 144, 9, 112);
  memory.fill(LENGTHS + 256, 7, 24);
  memory.fill(LENGTHS + 280, 8, 8);
  if (!makeCode(LITERALS, LENGTHS, 288)) return false;
  memory.fill(LENGTHS, 5, 30);
  fixedReady = makeCode(DISTANCES, LENGTHS, 30);
  return fixedReady;
}

function ownCodes(): bool {
  fixedReady = false;
  fill();
  const literals = take(5) + 257;
  const distances = take(5) + 1;
  const given = take(4) + 4;
  if (literals > 286) return false;
  memory.fill(LENGTHS, 0, 19);
  for (let i = 0; i < given; i++) {
    fill();
    store<u8>(LENGTHS + load<u8>(LENGTHS_ORDER + i), <u8>take(3));
  }
  if (!makeCode(LITERALS, LENGTHS, 19)) return false;
  const all = literals + distances;
  for (let i = 0; i < all; ) {
    fill();
    const s = symbol(LITERALS);
    if (s < 0) return false;
    if (s < 16) {
      store<u8>(LENGTHS + i++, <u8>s);
      continue;
    }
    if (s == 16 && i == 0) return false;
    const value: u8 = s == 16 ? load<u8>(LENGTHS + i - 1) : 0;
    const times = s == 16 ? 3 + take(2) : s == 17 ? 3 + take(3) : 11 + take(7);
    if (i + times > all) return false;
    memory.fill(LENGTHS + i, value, times);
    i += times;
  }
  return makeCode(LITERALS, LENGTHS, literals) && makeCode(DISTANCES, LENGTHS + literals, distances);
}

/* A block's codes take far longer to make than to send, so a stream of blocks that hold next to
 * nothing could take minutes. Packers put 128 symbols or more in each. */
const BLOCK_BYTES = 64;

/* The bytes unpacked into `dst`, at most `capacity`; -1 for a stream that is damaged, ends early
 * or holds more. */
function inflate(src: usize, length: i32, dst: usize, capacity: i32): i32 {
  bits = 0;
  bitCount = 0;
  inAt = src;
  inEnd = src + length;
  const end = dst + capacity;
  let to = dst;
  let last = 0;
  let blocks = 64 + capacity / BLOCK_BYTES;
  while (!last) {
    if (--blocks < 0) return -1;
    fill();
    last = take(1);
    const type = take(2);
    if (type == 0) {
      take(bitCount & 7);
      fill();
      const count = take(16);
      if ((count ^ 0xffff) != take(16)) return -1;
      /* the whole bytes still held go back */
      inAt -= bitCount >> 3;
      bits = 0;
      bitCount = 0;
      if (inAt + count > inEnd || to + count > end) return -1;
      memory.copy(to, inAt, count);
      inAt += count;
      to += count;
      continue;
    }
    if (type == 3 || !(type == 1 ? fixedCodes() : ownCodes())) return -1;
    to = codedBlock(to, dst, end);
    if (!to || inAt - (bitCount >> 3) > inEnd) return -1;
  }
  return <i32>(to - dst);
}

/* one block's symbols: where its output ends, or 0 for damage */
function codedBlock(to: usize, start: usize, end: usize): usize {
  while (true) {
    fill();
    let s = symbol(LITERALS);
    /* two more literals fit in the bits held: 3 x 15 of at least 56 */
    for (let more = 0; s >= 0 && s < 256; more++) {
      if (to >= end) return 0;
      store<u8>(to++, <u8>s);
      if (more == 2) break;
      s = symbol(LITERALS);
    }
    if (s < 0) return 0;
    if (s < 256) continue;
    if (s == 256) return to;
    s -= 257;
    if (s > 28) return 0;
    fill();
    const count = <i32>load<u16>(LENGTH_BASE + (s << 1)) + take(load<u8>(LENGTH_BITS + s));
    const d = symbol(DISTANCES);
    if (d < 0 || d > 29) return 0;
    const back = <usize>load<u16>(DISTANCE_BASE + (d << 1)) + take(load<u8>(DISTANCE_BITS + d));
    if (back > to - start || to + count > end) return 0;
    copyBack(to, back, count);
    to += count;
  }
}

@inline
function copyBack(to: usize, back: usize, count: i32): void {
  const stop = to + count;
  if (back >= 8) for (; to + 8 <= stop; to += 8) store<u64>(to, load<u64>(to - back));
  for (; to < stop; to++) store<u8>(to, load<u8>(to - back));
}

// ---- texels to RGBA (otex.ts READERS) ----

/* LUS TextureType values */
const RGBA32 = 1;
const RGBA16 = 2;
const CI4 = 3;
const CI8 = 4;
const I4 = 5;
const I8 = 6;
const IA4 = 7;
const IA8 = 8;
const IA16 = 9;

/* the colour of each 4 or 8 bit texel; the caller leaves a palette here */
const COLOURS = memory.data(256 * 4);

@inline
function grey(v: u32, a: u32): u32 {
  return v | (v << 8) | (v << 16) | (a << 24);
}

@inline
function scale5(v: u32): u32 {
  return ((v & 31) * 255 + 15) / 31;
}

/* COLOURS for a kind of texel; a palette with too few entries is grey, but that CI8 stays on its
 * last one */
function makeColours(type: i32, entries: i32): void {
  if (type == CI4 && entries >= 16) return;
  if (type == CI8 && entries > 0) {
    for (let i = entries; i < 256; i++) store<u32>(COLOURS + (i << 2), load<u32>(COLOURS + ((entries - 1) << 2)));
    return;
  }
  for (let i: u32 = 0; i < 256; i++) {
    let colour = grey(i, 255);
    if (type == CI4 || type == I4) colour = grey((i & 15) * 17, 255);
    else if (type == IA4) colour = grey((((i >> 1) & 7) * 255 + 3) / 7, (i & 1) * 255);
    else if (type == IA8) colour = grey((i >> 4) * 17, (i & 15) * 17);
    store<u32>(COLOURS + (i << 2), colour);
  }
}

/** The `bytes` of texels `start` bytes into what unpack() left, as RGBA in the same place, with the
 * palette's `entries` colours at palettePtr(); `brightness`: a texture of brightness alone has it for
 * its alpha. 0 when it doesn't fit, or is no kind there is. */
export function decode(start: i32, bytes: i32, type: i32, width: i32, height: i32, entries: i32, brightness: i32): i32 {
  if (width < 1 || height < 1 || width > MAX_SIDE || height > MAX_SIDE || type < RGBA32 || type > IA16) return 0;
  if (start < 0 || bytes < 0 || <i64>start + bytes > rawBytes || entries < 0 || entries > 256) return 0;
  const texels = width * height;
  const end = <i64>start + <i64>texels * 4;
  const bits = type == RGBA32 ? 32 : type == RGBA16 || type == IA16 ? 16 : type == CI4 || type == I4 || type == IA4 ? 4 : 8;
  if ((<i64>texels * bits + 7) >> 3 > bytes || end > MAX_RAW || !room(RAW + <usize>end)) return 0;
  rawBytes = <i32>end;
  premultiplied = false;
  if (type == RGBA32) return 1;
  /* from the last texel back: each is written past the bytes still to be read */
  const from = RAW + start;
  if (bits == 16) {
    for (let i = texels - 1; i >= 0; i--) {
      const high = <u32>load<u8>(from + (i << 1));
      const low = <u32>load<u8>(from + (i << 1), 1);
      const v = (high << 8) | low;
      store<u32>(from + (i << 2), type == IA16 ? grey(high, low) : scale5(v >> 11) | (scale5(v >> 6) << 8) | (scale5(v >> 1) << 16) | (((v & 1) * 255) << 24));
    }
    return 1;
  }
  makeColours(type, entries);
  if (brightness && (type == I4 || type == I8))
    for (let i = 0; i < 256; i++) store<u8>(COLOURS + (i << 2), load<u8>(COLOURS + (i << 2)), 3);
  for (let i = texels - 1; i >= 0; i--) {
    const at = bits == 8 ? <u32>load<u8>(from + i) : (<u32>load<u8>(from + (i >> 1)) >> (i & 1 ? 0 : 4)) & 15;
    store<u32>(from + (i << 2), load<u32>(COLOURS + (at << 2)));
  }
  return 1;
}

// ---- Pillow's resize (Resample.c, Convert.c) ----

const PRECISION_BITS = 22;
const ROUNDING = 1 << (PRECISION_BITS - 1);

/* Convert.c rgbA2rgba (MULDIV255), in place; a clear pixel's colour goes, a solid one's stays */
function premultiply(p: usize, texels: i32): void {
  for (const end = p + (<usize>texels << 2); p < end; p += 4) {
    const a = <u32>load<u8>(p, 3);
    if (a == 255) continue;
    for (let c = 0; c < 3; c++) {
      const t = <u32>load<u8>(p + c) * a + 128;
      store<u8>(p + c, <u8>(((t >>> 8) + t) >>> 8));
    }
  }
}

/* Convert.c rgba2rgbA, in place */
function unpremultiply(p: usize, texels: i32): void {
  for (const end = p + (<usize>texels << 2); p < end; p += 4) {
    const a = <u32>load<u8>(p, 3);
    if (a == 0 || a == 255) continue;
    for (let c = 0; c < 3; c++) store<u8>(p + c, <u8>min<u32>(255, (255 * <u32>load<u8>(p + c)) / a));
  }
}

@inline
function clip8(v: i32): u8 {
  return v >= 1 << (PRECISION_BITS + 8) ? 255 : v <= 0 ? 0 : <u8>(v >> PRECISION_BITS);
}

/* A table is: taps, then per output pixel its first source pixel, how many it reads, and `taps`
 * weights (i32s, written by the caller). True when it stays inside `inSize` pixels and its buffer. */
function tableFits(table: usize, outSize: i32, inSize: i32): bool {
  const taps = load<i32>(table);
  if (taps < 1 || taps > 2 * MAX_SIDE + 3) return false;
  if ((<i64>1 + 2 * outSize + <i64>outSize * taps) * 4 > TABLE_BYTES) return false;
  for (let i = 0; i < outSize; i++) {
    const first = load<i32>(table + 4 + (i << 2));
    const count = load<i32>(table + 4 + ((outSize + i) << 2));
    if (first < 0 || count < 0 || count > taps || first > inSize - count) return false;
  }
  return true;
}

/* one axis: rows of `width` pixels, each a weighted sum of `src`'s, `stride` bytes a source row */
function pass(src: usize, stride: usize, dst: usize, width: i32, height: i32, table: usize, across: bool): void {
  const taps = load<i32>(table);
  const outSize = across ? width : height;
  const counts = table + 4 + (outSize << 2);
  const weights = counts + (outSize << 2);
  const next: usize = across ? 4 : stride;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++, dst += 4) {
      const o = across ? x : y;
      const first = <usize>load<i32>(table + 4 + (o << 2));
      let from = across ? src + <usize>y * stride + (first << 2) : src + first * stride + (x << 2);
      let k = weights + ((o * taps) << 2);
      let r = ROUNDING;
      let g = ROUNDING;
      let b = ROUNDING;
      let a = ROUNDING;
      for (let left = load<i32>(counts + (o << 2)); left > 0; left--, from += next, k += 4) {
        const w = load<i32>(k);
        r += <i32>load<u8>(from) * w;
        g += <i32>load<u8>(from, 1) * w;
        b += <i32>load<u8>(from, 2) * w;
        a += <i32>load<u8>(from, 3) * w;
      }
      store<u8>(dst, clip8(r));
      store<u8>(dst, clip8(g), 1);
      store<u8>(dst, clip8(b), 2);
      store<u8>(dst, clip8(a), 3);
    }
}

/** The RGBA picture `start` bytes into what unpack() left, resized to `outW` x `outH` at OUT by the
 * tables at ACROSS and DOWN; 0 when any of it doesn't fit. Its pixels are changed in place, so the
 * picture at its own size is read before the first call. */
export function resize(start: i32, width: i32, height: i32, outW: i32, outH: i32): i32 {
  if (width < 1 || height < 1 || width > MAX_SIDE || height > MAX_SIDE) return 0;
  if (outW < 1 || outH < 1 || outW > MAX_OUT || outH > MAX_OUT) return 0;
  if (start < 0 || <i64>start + (<i64>width * height) * 4 > rawBytes) return 0;
  if (!tableFits(ACROSS, outW, width) || !tableFits(DOWN, outH, height)) return 0;
  const src = RAW + start;
  if (!premultiplied) premultiply(src, width * height);
  premultiplied = true;
  pass(src, <usize>width << 2, MID, outW, height, ACROSS, true);
  pass(MID, <usize>outW << 2, OUT, outW, outH, DOWN, false);
  unpremultiply(OUT, outW * outH);
  return 1;
}
