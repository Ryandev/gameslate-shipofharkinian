import { guard, type InputFile } from '@mabelguide/sdk';
import { wasmModule, type WasmModule } from '@mabelguide/sdk/plugin';
import { DEFLATED, READ_CHUNK_BYTES, STORED, type Entry, type O2rArchive } from '../o2r.js';
import { decodeOtex, isIntensity, readHeader, type RgbaImage } from '../otex.js';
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
const HEADER_BYTES = 92;
/* a palette is read by the interpreter: 256 colours at most count, and none holds this many */
const MAX_PALETTE_BYTES = 64 * 64 * 4 + HEADER_BYTES;
const PALETTE_ENTRIES = 256;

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

/* Reading a directory takes the interpreter about a second for every 3 MB. The game's own archive
 * may have 64 MB of it; a 24 GB pack has a few. */
export const MAX_PACK_DIRECTORY_BYTES = 16 * 1024 * 1024;
export const MAX_PACKS_DIRECTORY_BYTES = 3 * MAX_PACK_DIRECTORY_BYTES;

/** What all of a game's packs may have for directories. */
export function directoryAllowance(): (bytes: number) => void {
    let left = MAX_PACKS_DIRECTORY_BYTES;
    return bytes => {
        guard(bytes <= Math.min(left, MAX_PACK_DIRECTORY_BYTES), `a directory of ${bytes} bytes is too long`);
        left -= bytes;
    };
}

/** Fails the part being built, and has the core open the files again for the next: it replaces a
 * builder only for going over its read limit, which this does. */
export function startAfresh(file: InputFile, why: string): never {
    const length = Math.min(file.size, READ_CHUNK_BYTES);
    const reads = Math.ceil((READ_PASSES * file.size + READ_SPARE_BYTES) / Math.max(1, length));
    for (let n = 0; n <= reads; n++) file.read(0, length);
    throw new Error(why);
}

export interface Pack {
    file: ReturnType<typeof counted>;
    archive: O2rArchive;
}

/** A picture's own size, and the picture at each of TEXTURE_SIDES. */
export interface Sides {
    width: number;
    height: number;
    /** one of brightness alone, which a see-through surface has for its alpha */
    intensity: boolean;
    sides: Record<TextureSide, RgbaImage>;
}

const bytesOf = (a: Int32Array) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);

export class PackPictures {
    private readonly module: WasmModule;
    /* pictures found damaged: not tried again for every size and map */
    private readonly refused = new Set<string>();
    private spentMs = 0;
    private parts = 0;

    /** `openingMs`: what opening the packs took, which counts for the first part. Throws when the core
     * gives no WebAssembly: that is no fault of a pack's. */
    constructor(
        private readonly now: () => number,
        private readonly openingMs = 0,
    ) {
        this.module = wasmModule(MODULE);
        this.module.memoryBytes();
    }

    /** A new part of the build has its own time; whether the last one ran out of it. */
    startPart(): boolean {
        const ranOut = this.spentMs > PACK_BUDGET_MS;
        this.spentMs = this.parts === 0 ? this.openingMs : 0;
        this.parts++;
        return ranOut;
    }

    /** A pack's palette's colours (RGBA8); null when it is damaged, or too big to be one. */
    palette(pack: Pack, path: string): Uint8Array | null {
        if ((pack.archive.entry(path)?.size ?? 0) > MAX_PALETTE_BYTES) return null;
        return this.attempt(pack, path, size => decodeOtex(this.module.read(this.rawAt(), size))?.pixels ?? null);
    }

    /** A pack's picture at each size, by its palette's colours (RGBA8); null when it is damaged or no
     * picture. `brightness`: one of brightness alone has it for its alpha. */
    sides(pack: Pack, path: string, colours: Uint8Array | null = null, brightness = false): Sides | null {
        return this.attempt(pack, path, size => {
            const head = this.module.read(this.rawAt(), Math.min(size, HEADER_BYTES));
            const h = readHeader(head);
            if (!h) return null;
            const { start, dataSize, type, width, height } = h;
            if (start + dataSize > size) return null;
            const palette = colours?.subarray(0, PALETTE_ENTRIES * 4) ?? new Uint8Array();
            this.module.write(this.module.call('palettePtr') ?? 0, palette);
            if (!this.module.call('decode', start, dataSize, type, width, height, palette.length / 4, brightness ? 1 : 0)) return null;
            return this.scaled({ start, width, height }, isIntensity(head));
        });
    }

    private rawAt = () => this.module.call('rawPtr') ?? 0;

    /* `take` with the entry unpacked in the module, `size` bytes at rawAt() */
    private attempt<T>(pack: Pack, path: string, take: (size: number) => T | null): T | null {
        const name = `${pack.archive.name}|${path}`;
        const entry = pack.archive.entry(path);
        if (!entry || this.refused.has(name) || this.spentMs > PACK_BUDGET_MS) return null;
        if (!pack.file.affords(entry.compressedSize + HEADER_BYTES)) {
            /* earlier parts read it: this one is built whole by a new builder, next time. One part
             * that reads this much by itself never would be, so it goes on without. */
            if (this.parts > 1) startAfresh(pack.file.input, `${pack.archive.name} was read too often`);
            return null;
        }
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

    private scaled(from: { start: number; width: number; height: number }, intensity: boolean): Sides | null {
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
        return a && b && c && d ? { width, height, intensity, sides: { 32: a, 64: b, 128: c, 256: d } } : null;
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
