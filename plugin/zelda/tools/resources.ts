import type { InputFile } from '@gameslate/sdk';
import { lusCrc64Halves } from './lus-crc64.js';
import { O2rArchive } from './o2r.js';
import { decodeOtex, isIntensity, readOtexSize, type RgbaImage } from './otex.js';
import { fitWithin } from './resample.js';
import type { ZeldaGame } from './icons.js';
import { ByteBoundedCache } from './byte-cache.js';
import { Bytes } from '@gameslate/sdk';

/* per cache: both together leave most of the sandbox's ~1 GB heap to the render itself */
const TEXTURE_CACHE_BYTES = 192 * 1024 * 1024;

/*
 * A port's resources as the game loads them, as tools/extract-zelda-local-assets.py's
 * discover_o2r_archives and _read_resource_prefer_mods find them: texture packs in mods/ first
 * (sorted by name), each preferring its alternate asset (`alt/<path>`), then the base archive.
 */

/** The port's settings file, beside its archive. */
export const PORT_SETTINGS_FILE: Record<ZeldaGame, string> = {
    oot: 'shipofharkinian.json',
    mm: '2ship2harkinian.json',
};
/** The texture-pack types read from mods/ (the manifest's port locations declare them). */
export const MOD_ARCHIVE_TYPES = ['o2r', 'otr'] as const;
const MOD_ARCHIVE = new RegExp(`^mods/([^/]+)\\.(${MOD_ARCHIVE_TYPES.join('|')})$`, 'i');

/** What the port's settings file says about assets (both on when there's no file). */
interface PortSettings {
    useAlt: boolean;
    disabledMods: Set<string>;
}

const objectAt = (value: unknown, key: string): Record<string, unknown> | null => {
    if (typeof value !== 'object' || value === null || !(key in value)) return null;
    const inner: unknown = Reflect.get(value, key);
    return typeof inner === 'object' && inner !== null && !Array.isArray(inner)
        ? Object.fromEntries(Object.entries(inner))
        : null;
};

function portSettings(inputs: readonly InputFile[], game: ZeldaGame): PortSettings {
    const file = inputs.find(f => f.name === PORT_SETTINGS_FILE[game]);
    /* no settings file: the port runs on its defaults, so these are the real settings */
    if (!file) return { useAlt: true, disabledMods: new Set<string>() };
    let json: unknown;
    try {
        /* the keys read here are ASCII, so UTF-8 elsewhere in the file doesn't matter */
        json = JSON.parse(new Bytes(file.read(0, file.size)).toString('latin1'));
    } catch (err) {
        /* a half-written or broken file may switch packs off: defaults would be a guess */
        throw new Error(`${file.name} isn't readable JSON (if the game was saving it, run again)`, {
            cause: err,
        });
    }
    /* the port writes CVars only once a setting is saved (libultraship ConsoleVariable::Save), so
     * a fresh file has none, nor a Mods entry per pack: the port's defaults are what it runs on */
    const cvars = objectAt(json, 'CVars');
    /* SoH: CVAR_SETTING("AltAssets"), default on; 2Ship's is left as the Python leaves it */
    const useAlt = !(game === 'oot' && objectAt(cvars, 'gSettings')?.['AltAssets'] === 0);
    const mods = objectAt(objectAt(cvars, 'gEnhancements'), 'Mods') ?? {};
    const disabledMods = new Set(Object.keys(mods).filter(k => mods[k] === 0));
    return { useAlt, disabledMods };
}

export class ZeldaResources {
    private constructor(
        readonly base: O2rArchive,
        private readonly mods: readonly O2rArchive[],
        private readonly useAlt: boolean,
    ) {}

    static open(
        inputs: readonly InputFile[],
        game: ZeldaGame,
        baseFile: InputFile,
    ): ZeldaResources {
        const settings = portSettings(inputs, game);
        const mods = inputs
            .flatMap(f => {
                const m = MOD_ARCHIVE.exec(f.name);
                const file = f.name.slice('mods/'.length);
                const stem = m?.[1];
                if (
                    !m ||
                    !stem ||
                    settings.disabledMods.has(file) ||
                    settings.disabledMods.has(stem)
                ) {
                    return [];
                }
                return [f];
            })
            .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
            .flatMap(f => {
                try {
                    return [O2rArchive.open(f)];
                } catch {
                    /* legacy .otr packs are MPQ archives, which the Python renderer skips too */
                    return [];
                }
            });
        return new ZeldaResources(O2rArchive.open(baseFile), mods, settings.useAlt);
    }

    /** A resource's bytes and whether a texture pack supplied it; null when nothing has it. */
    read(path: string): { raw: Uint8Array; fromMod: boolean } | null {
        const alt = path.startsWith('alt/') ? path : `alt/${path}`;
        for (const [archive, fromMod] of [
            ...this.mods.map(m => [m, true] as const),
            [this.base, false] as const,
        ]) {
            const at = this.useAlt && archive.has(alt) ? alt : archive.has(path) ? path : null;
            const raw = at ? archive.read(at) : undefined;
            if (raw) return { raw, fromMod };
        }
        return null;
    }

    private crcIndex: Map<string, string> | null = null;
    private readonly textures = new ByteBoundedCache<Texture | null>(
        TEXTURE_CACHE_BYTES,
        t => t?.image.pixels.byteLength ?? 0,
    );
    /* decoded once (while it stays cached), whatever sizes it's then fitted to */
    private readonly decoded = new ByteBoundedCache<{
        image: RgbaImage;
        width: number;
        height: number;
        intensity: boolean;
    } | null>(TEXTURE_CACHE_BYTES, d => d?.image.pixels.byteLength ?? 0);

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
    texture(path: string | null, tlutPath: string | null, maxDim: number, seeThrough = false): Texture | null {
        if (!path) return null;
        const made = this.baked.get(path);
        if (made) return made;
        const key = `${path}|${tlutPath ?? ''}|${maxDim}|${seeThrough}`;
        const known = this.textures.get(key);
        if (known !== undefined) return known;
        const d = this.decode(path, tlutPath);
        const image = d && seeThrough && d.intensity ? withBrightnessAsAlpha(d.image) : d?.image;
        const tex = d && image
            ? { image: fitWithin(image, maxDim), width: d.width, height: d.height }
            : null;
        this.textures.set(key, tex);
        return tex;
    }

    /* the full-size texture and the size its UVs were authored for (a pack's keeps the vanilla size) */
    private decode(path: string, tlutPath: string | null) {
        const key = `${path}|${tlutPath ?? ''}`;
        const known = this.decoded.get(key);
        if (known !== undefined) return known;
        const found = this.read(path);
        let d: { image: RgbaImage; width: number; height: number; intensity: boolean } | null = null;
        if (found) {
            const vanilla = found.fromMod && this.base.has(path) ? this.base.read(path) : undefined;
            const size = vanilla ? readOtexSize(vanilla) : null;
            const image = decodeOtex(found.raw, this.palette(tlutPath));
            if (image)
                d = {
                    image,
                    width: size?.width ?? image.width,
                    height: size?.height ?? image.height,
                    intensity: isIntensity(found.raw),
                };
        }
        this.decoded.set(key, d);
        return d;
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
        const found = this.read(path);
        return (found && decodeOtex(found.raw)?.pixels) ?? null;
    }
}

const HALF_CLEAR = 128;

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
