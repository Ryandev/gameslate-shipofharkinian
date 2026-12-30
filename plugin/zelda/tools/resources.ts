import type { InputFile } from '@mabelguide/sdk';
import { lusCrc64Halves } from './lus-crc64.js';
import { O2rArchive } from './o2r.js';
import { decodeOtex, isIntensity, readOtexSize, type RgbaImage } from './otex.js';
import { fitWithin } from './resample.js';
import type { ZeldaGame } from './icons.js';
import { ByteBoundedCache } from './byte-cache.js';
import { counted, directoryAllowance, entryProblem, PackPictures, TEXTURE_SIDES, type Pack, type Sides, type TextureSide } from './pack/pack-texture.js';
import { loadOrder, packSettings, PORT_SETTINGS_FILE, type PackSettings } from './pack/settings.js';

/* per cache: both together leave most of the sandbox's ~1 GB heap to the render itself */
const TEXTURE_CACHE_BYTES = 192 * 1024 * 1024;

/*
 * A port's resources as the game loads them: every texture pack straight in mods/ over the base
 * archive, the one the port loads last first, and where its alternate assets are on, `alt/<path>`
 * in any of them before `<path>` in any (`ResourceManager::LoadResource`).
 */

/** The texture-pack types read from mods/ (the manifest's port locations declare them). */
export const MOD_ARCHIVE_TYPES = ['o2r', 'otr'] as const;
const MOD_ARCHIVE = new RegExp(`^mods/[^/]+\\.(${MOD_ARCHIVE_TYPES.join('|')})$`, 'i');

const ALT = 'alt/';
/* a note's longest file name: notes have a length limit of their own */
const NAME_CHARS = 120;

/** Where a resource is: in a pack, or in the base archive (null). */
interface Place {
    pack: Pack | null;
    at: string;
}

/** A decoded texture at its own size (`image`) or, from a pack, at each size maps draw. */
type Decoded = Sides | { width: number; height: number; image: RgbaImage; intensity: boolean; sides?: undefined };

export class ZeldaResources {
    private constructor(
        readonly base: O2rArchive,
        /* the one the port loads last, which wins, first */
        private readonly packs: readonly Pack[],
        private readonly settings: PackSettings,
        private readonly openingNotes: readonly string[],
        private readonly pictures: PackPictures | null,
    ) {}

    static open(
        inputs: readonly InputFile[],
        game: ZeldaGame,
        baseFile: InputFile,
        now: () => number = () => Date.now(),
    ): ZeldaResources {
        const settings = packSettings(inputs, game);
        const notes = settings.unreadable
            ? [`${PORT_SETTINGS_FILE[game]} can't be read, so texture packs are used as the game does with nothing set. If the game was saving it, build again.`]
            : [];
        const files = new Map(inputs.filter(f => MOD_ARCHIVE.test(f.name)).map(f => [f.name, f]));
        const packs: Pack[] = [];
        const claim = directoryAllowance();
        const began = now();
        for (const name of loadOrder([...files.keys()], settings.listed, game).reverse()) {
            const file = files.get(name);
            if (!file) continue;
            const read = counted(file);
            try {
                packs.push({ file: read, archive: O2rArchive.open(read.input, claim) });
            } catch {
                /* Recovered: an old .otr (an MPQ archive), a damaged file, or one whose directory is
                 * too long. The build goes on without it and says so. */
                notes.push(`${shortName(name)} can't be read as a texture pack, so none of its pictures are used.`);
            }
        }
        const pictures = packs.length ? new PackPictures(now, now() - began) : null;
        return new ZeldaResources(O2rArchive.open(baseFile), packs, settings, notes, pictures);
    }

    /** Whether the port's settings file couldn't be read, so its defaults are used. */
    get usesDefaults(): boolean {
        return this.settings.unreadable;
    }

    /** What the player is told of their packs: those that can't be read, and how many pictures of
     * the rest can't be used by what the pack's own directory says of them. */
    notes(): string[] {
        const refused = this.packs.flatMap(({ archive }) => {
            let count = 0;
            for (const path of archive.paths()) {
                const plain = path.startsWith(ALT) ? path.slice(ALT.length) : path;
                const entry = this.base.has(plain) ? archive.entry(path) : undefined;
                if (entry && entryProblem(entry) !== null) count++;
            }
            return count
                ? [`${shortName(archive.name)}: ${count} of its pictures can't be used (damaged, or bigger than 4096 x 4096), so the game's own are drawn for them.`]
                : [];
        });
        return [...this.openingNotes, ...refused];
    }

    /** A new part of the build: pictures drawn plain only because the last ran out of time are
     * tried again. */
    startPart(): void {
        if (!this.pictures?.startPart()) return;
        this.textures.clear();
        this.decoded.clear();
    }

    /* where the game takes a resource from; null when nothing has it */
    private find(path: string): Place | null {
        const alt = path.startsWith(ALT) ? path : `${ALT}${path}`;
        for (const at of this.settings.useAlt ? [alt, path] : [path]) {
            const pack = this.packs.find(p => p.archive.has(at));
            if (pack) return { pack, at };
            if (this.base.has(at)) return { pack: null, at };
        }
        return null;
    }

    /* the base archive's own, for a pack's that can't be used */
    private readBase(path: string): Uint8Array | null {
        const alt = path.startsWith(ALT) ? path : `${ALT}${path}`;
        return (this.settings.useAlt ? this.base.read(alt) : undefined) ?? this.base.read(path) ?? null;
    }

    private crcIndex: Map<string, string> | null = null;
    private readonly textures = new ByteBoundedCache<Texture | null>(
        TEXTURE_CACHE_BYTES,
        t => t?.image.pixels.byteLength ?? 0,
    );
    /* decoded once (while it stays cached), whatever sizes it's then fitted to */
    private readonly decoded = new ByteBoundedCache<Decoded | null>(TEXTURE_CACHE_BYTES, bytesHeld);

    /** A base resource path by its CRC64's halves (how display lists name textures, vertices
     * and calls). */
    pathOf(hi: number, lo: number): string | undefined {
        if (!this.crcIndex) {
            this.crcIndex = new Map();
            for (const p of this.base.paths()) this.crcIndex.set(lusCrc64Halves(p).join(':'), p);
        }
        return this.crcIndex.get(`${hi >>> 0}:${lo >>> 0}`);
    }

    private readonly baked = new Map<string, Texture>();

    /** Keep a picture made here under a name that `texture` then finds, at its own size. */
    bake(name: string, image: RgbaImage): void {
        this.baked.set(name, { image, width: image.width, height: image.height });
    }

    /**
     * A texture as _get_texture returns it: decoded with its palette, an HD one fitted to
     * `maxDim`, and the vanilla size its UVs were authored for (a pack's texture keeps the base
     * archive's size for that). Null when there's no such texture. A see-through surface's texture
     * of brightness alone has it for its alpha.
     */
    texture(path: string | null, tlutPath: string | null, maxDim: TextureSide, seeThrough = false): Texture | null {
        if (!path) return null;
        const made = this.baked.get(path);
        if (made) return made;
        const key = `${path}|${tlutPath ?? ''}|${maxDim}|${seeThrough}`;
        const known = this.textures.get(key);
        if (known !== undefined) return known;
        let d = this.decode(path, tlutPath);
        if (seeThrough && d?.sides && d.intensity) d = this.decode(path, tlutPath, true);
        const tex = d && { image: fitted(d, maxDim, seeThrough), width: d.width, height: d.height };
        this.textures.set(key, tex);
        return tex;
    }

    /** An item's picture, one bigger than `maxDim` fitted to it, and whether a texture pack
     * supplied it; null when nothing has it. */
    icon(path: string, maxDim: TextureSide): { image: RgbaImage; fromMod: boolean } | null {
        const place = this.find(path);
        const packed = place?.pack ? this.fromPack({ pack: place.pack, at: place.at }, null, false) : null;
        if (packed) return { image: fitted(packed, maxDim), fromMod: true };
        const raw = this.readBase(path);
        const image = raw && decodeOtex(raw);
        return image ? { image: fitWithin(image, maxDim), fromMod: false } : null;
    }

    /* the texture and the size its UVs were authored for (a pack's keeps the vanilla size); a pack's
     * of brightness alone comes with it as its alpha when `brightness` */
    private decode(path: string, tlutPath: string | null, brightness = false): Decoded | null {
        const key = `${path}|${tlutPath ?? ''}|${brightness}`;
        const known = this.decoded.get(key);
        if (known !== undefined) return known;
        const place = this.find(path);
        const packed = place?.pack ? this.fromPack({ pack: place.pack, at: place.at }, tlutPath, brightness) : null;
        const d = packed ? { ...packed, ...this.authoredSize(path) } : this.fromBase(path, tlutPath);
        this.decoded.set(key, d);
        return d;
    }

    private authoredSize(path: string): { width: number; height: number } | null {
        const vanilla = this.base.read(path);
        return vanilla ? readOtexSize(vanilla) : null;
    }

    private fromBase(path: string, tlutPath: string | null): Decoded | null {
        const raw = this.readBase(path);
        return raw && decodedFrom(raw, this.palette(tlutPath));
    }

    /* null when the pack's can't be used: damaged, too big or no picture at all */
    private fromPack({ pack, at }: { pack: Pack; at: string }, tlutPath: string | null, brightness: boolean): Decoded | null {
        return this.pictures?.sides(pack, at, this.palette(tlutPath), brightness) ?? null;
    }

    private readonly sheets = new Map<string, boolean>();

    /** Whether the game's own texture (never a pack's) covers its whole surface, as water's does: no texel is
     * clearer than half. A path's edge or a glare has clear texels, and a texture of brightness alone is all
     * shape. True where there's no texture. */
    isSheet(path: string | null, tlutPath: string | null): boolean {
        if (!path || !this.base.has(path)) return true;
        const key = `${path}|${tlutPath ?? ''}`;
        const known = this.sheets.get(key);
        if (known !== undefined) return known;
        const raw = this.base.read(path);
        const colours = tlutPath ? this.base.read(tlutPath) : undefined;
        const image = raw ? decodeOtex(raw, colours ? decodeOtex(colours)?.pixels : null) : null;
        const sheet = !raw || (!isIntensity(raw) && (image?.pixels.every((v, i) => i % 4 !== 3 || v >= HALF_CLEAR) ?? true));
        this.sheets.set(key, sheet);
        return sheet;
    }

    /* _get_tlut: a palette texture's colours, RGBA8 entries */
    private palette(path: string | null): Uint8Array | null {
        if (!path) return null;
        const place = this.find(path);
        const colours = place?.pack ? this.pictures?.palette(place.pack, place.at) : null;
        if (colours) return colours;
        const raw = this.readBase(path);
        return (raw && decodeOtex(raw)?.pixels) ?? null;
    }
}

const HALF_CLEAR = 128;

const shortName = (name: string) => name.slice(name.lastIndexOf('/') + 1).slice(0, NAME_CHARS);

function decodedFrom(raw: Uint8Array, palette: Uint8Array | null): Decoded | null {
    const image = decodeOtex(raw, palette);
    return image && { image, width: image.width, height: image.height, intensity: isIntensity(raw) };
}

function fitted(d: Decoded, maxDim: TextureSide, seeThrough = false): RgbaImage {
    if (d.sides) return d.sides[maxDim];
    return fitWithin(seeThrough && d.intensity ? withBrightnessAsAlpha(d.image) : d.image, maxDim);
}

function bytesHeld(d: Decoded | null): number {
    if (!d) return 0;
    if (!d.sides) return d.image.pixels.byteLength;
    return TEXTURE_SIDES.reduce((sum, side) => sum + d.sides[side].pixels.byteLength, 0);
}

function withBrightnessAsAlpha(image: RgbaImage): RgbaImage {
    const pixels = image.pixels.slice();
    for (let i = 0; i < pixels.length; i += 4) pixels[i + 3] = pixels[i] ?? 0;
    return { ...image, pixels };
}

/** A decoded texture, and the size its UVs were authored for. */
export interface Texture {
    image: RgbaImage;
    width: number;
    height: number;
}
