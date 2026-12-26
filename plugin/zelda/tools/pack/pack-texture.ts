import type { InputFile } from '@gameslate/sdk';
import { wasmModule, type WasmModule } from '@gameslate/sdk/plugin';
import { DEFLATED, STORED, type Entry, type O2rArchive } from '../o2r.js';
import { readHeader, RGBA32, type RgbaImage } from '../otex.js';
import { BILINEAR, coefficients, sizeWithin, type Coefficients } from '../resample.js';

/*
 * A texture pack's pictures, through the plugin's WebAssembly module (tools/wasm/pack-texture.as):
 * a 1024 px picture took the interpreter seconds to unpack and scale, four times a map. A pack comes
 * from the internet, so nothing it says of itself is trusted: any picture that can't be had is null,
 * and the game's own is drawn in its place.
 */

const MODULE = 'pack-texture.wasm';

/** The longest sides textures are drawn at. */
export const TEXTURE_SIDES = [32, 64, 128, 256] as const;
export type TextureSide = (typeof TEXTURE_SIDES)[number];

/** The biggest picture taken from a pack, unpacked: 4096 x 4096, as the largest pack known has
 * (a test holds it to the module's own buffer). */
export const MAX_PICTURE_BYTES = 64 * 1024 * 1024 + 256;
/* deflate never does better than 1032 to 1 */
const MAX_RATIO = 1032;
/* A picture that isn't raw RGBA is decoded by the interpreter, a texel at a time: 1 M of them, two
 * bytes each at the most, takes it about a second. */
export const MAX_COPIED_BYTES = 2 * 1024 * 1024 + 256;
export const MAX_COPIED_TEXELS = 1024 * 1024;
const HEADER_BYTES = 92;

/** How long one part of a build spends on packs' pictures before it draws the rest as the game has
 * them: the core gives a part 10 minutes and then drops it whole. */
export const PACK_BUDGET_MS = 4 * 60 * 1000;
/* The core lets a build read a file three times over and one largest read more (ASSET_LIMITS), then
 * drops the part being built: a small pack whose pictures many maps share could reach it. A test
 * holds these to the core's. */
export const READ_PASSES = 3;
export const READ_SPARE_BYTES = 64 * 1024 * 1024;

/** Why an entry can't be a picture, from what the pack's directory says of it; null when it can. */
export function entryProblem({ method, size, compressedSize }: Entry): string | null {
    if (method !== STORED && method !== DEFLATED) return `packed in an unknown way (${method})`;
    if (size <= 0 || compressedSize <= 0) return 'empty';
    if (size > MAX_PICTURE_BYTES) return 'bigger than 4096 x 4096';
    if (method === STORED ? compressedSize !== size : size > compressedSize * MAX_RATIO || compressedSize > size + (size >> 8) + 1024)
        return "of a size that can't be true";
    return null;
}

/** A pack's file, counting what is read of it. */
export function counted(file: InputFile) {
    let read = 0;
    const input: InputFile = {
        ...file,
        read(offset, length) {
            read += length;
            return file.read(offset, length);
        },
    };
    return {
        input,
        spend: (bytes: number) => {
            read += bytes;
        },
        /** whether `bytes` more stay inside what the core allows */
        affords: (bytes: number) => read + bytes <= READ_PASSES * file.size + READ_SPARE_BYTES,
    };
}

export interface Pack {
    file: ReturnType<typeof counted>;
    archive: O2rArchive;
}

/** A picture's own size, and the picture at each of TEXTURE_SIDES. */
export interface Sides {
    width: number;
    height: number;
    sides: Record<TextureSide, RgbaImage>;
}

const bytesOf = (a: Int32Array) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);

export class PackPictures {
    private readonly module: WasmModule;
    /* pictures found damaged: not tried again for every size and map */
    private readonly refused = new Set<string>();
    private spentMs = 0;

    /** Throws when the core gives no WebAssembly: that is no fault of a pack's. */
    constructor(private readonly now: () => number = () => Date.now()) {
        this.module = wasmModule(MODULE);
        this.module.memoryBytes();
    }

    /** A new part of the build has its own time; whether the last one ran out of it. */
    startPart(): boolean {
        const ranOut = this.spentMs > PACK_BUDGET_MS;
        this.spentMs = 0;
        return ranOut;
    }

    /** A pack's entry as it is; null when it is damaged, or too big for the interpreter. */
    raw(pack: Pack, path: string): Uint8Array | null {
        return this.attempt(pack, path, size => {
            if (size > MAX_COPIED_BYTES) return null;
            const raw = this.module.read(this.rawAt(), size);
            const h = readHeader(raw);
            return h && h.width * h.height <= MAX_COPIED_TEXELS ? raw : null;
        });
    }

    /** A pack's raw RGBA picture at each size; null when it is another kind, or damaged. */
    sides(pack: Pack, path: string): Sides | 'another kind' | null {
        return this.attempt(pack, path, size => {
            const h = readHeader(this.module.read(this.rawAt(), Math.min(size, HEADER_BYTES)));
            if (h?.type !== RGBA32) return h ? 'another kind' : null;
            const { start, dataSize, width, height } = h;
            if (start + dataSize > size || dataSize < width * height * 4) return null;
            return this.scaled({ start, width, height });
        });
    }

    private rawAt = () => this.module.call('rawPtr') ?? 0;

    /* `take` with the entry unpacked in the module, `size` bytes at rawAt() */
    private attempt<T>(pack: Pack, path: string, take: (size: number) => T | null): T | null {
        const name = `${pack.archive.name}|${path}`;
        const entry = pack.archive.entry(path);
        if (!entry || this.refused.has(name) || this.spentMs > PACK_BUDGET_MS) return null;
        if (!pack.file.affords(entry.compressedSize + HEADER_BYTES)) return null;
        const began = this.now();
        let made: T | null = null;
        try {
            if (entryProblem(entry) === null && this.unpack(pack, path, entry)) made = take(entry.size);
        } catch {
            /* Recovered: a pack that lies about where its bytes are, or that can't be read there.
             * The caller draws the game's own picture. */
        }
        if (made === null) this.refused.add(name);
        this.spentMs += Math.max(0, this.now() - began);
        return made;
    }

    private unpack(pack: Pack, path: string, entry: Entry): boolean {
        const start = pack.archive.dataStart(path, entry);
        const handle = pack.file.input.handle;
        if (handle === undefined) return false;
        pack.file.spend(entry.compressedSize);
        const { compressedSize, size, method, crc32 } = entry;
        return this.module.call('unpack', handle, start, compressedSize, size, method === DEFLATED ? 1 : 0, crc32 | 0) === 0;
    }

    private scaled(from: { start: number; width: number; height: number }): Sides | null {
        const { start, width, height } = from;
        /* read before the first resize, which works on the picture in place */
        const own =
            width <= 256 && height <= 256
                ? { width, height, pixels: this.module.read(this.rawAt() + start, width * height * 4) }
                : null;
        const at = (side: TextureSide): RgbaImage | null => {
            const to = sizeWithin(from, side);
            return to ? this.resized(from, to) : own;
        };
        const [a, b, c, d] = [at(32), at(64), at(128), at(256)];
        return a && b && c && d ? { width, height, sides: { 32: a, 64: b, 128: c, 256: d } } : null;
    }

    private resized(from: { start: number; width: number; height: number }, to: { width: number; height: number }): RgbaImage | null {
        this.table('acrossPtr', coefficients(from.width, to.width, BILINEAR));
        this.table('downPtr', coefficients(from.height, to.height, BILINEAR));
        if (!this.module.call('resize', from.start, from.width, from.height, to.width, to.height)) return null;
        return { ...to, pixels: this.module.read(this.module.call('outPtr') ?? 0, to.width * to.height * 4) };
    }

    private table(where: 'acrossPtr' | 'downPtr', { taps, first, count, weights }: Coefficients): void {
        const table = new Int32Array(1 + first.length * 2 + weights.length);
        table[0] = taps;
        table.set(first, 1);
        table.set(count, 1 + first.length);
        table.set(weights, 1 + first.length * 2);
        this.module.write(this.module.call(where) ?? 0, bytesOf(table));
    }
}
