import type { InputFile } from '@mabelguide/sdk';
import { decodeUtf8 } from '../../../shared/utf8.js';
import type { ZeldaGame } from '../icons.js';

/*
 * What a port's settings file says about its texture packs, and the order it loads them in. Read in
 * each port's source: Ship of Harkinian 9.1.2 and 9.3.3 and 2 Ship 2 Harkinian 5.0.1 list them
 * (`UpdateModFiles`, mod_menu.cpp and ModMenu.cpp), 2 Ship 2 Harkinian 4.0.2 sorts them
 * (`OTRGlobals`, BenPort.cpp). In all four the pack loaded last wins (`ArchiveManager::AddArchive`).
 */

/** The port's settings file, beside its archive. */
export const PORT_SETTINGS_FILE: Record<ZeldaGame, string> = {
    oot: 'shipofharkinian.json',
    mm: '2ship2harkinian.json',
};

/* The switch for `alt/` pictures ("Use Alternate Assets", the Tab key), and where it stands with
 * nothing saved: SoH's CVAR_SETTING("AltAssets") is on, 2Ship's is off, in every version read. */
const ALTERNATE: Record<ZeldaGame, { at: readonly string[]; byDefault: boolean }> = {
    oot: { at: ['gSettings', 'AltAssets'], byDefault: true },
    mm: { at: ['gEnhancements', 'Mods', 'AlternateAssets'], byDefault: false },
};
/* the mod menu's list, first loaded first, its names without their type */
const ENABLED_MODS = ['gSettings', 'EnabledMods'];
const SEPARATOR = '|';

export interface PackSettings {
    /** whether a picture under `alt/` is drawn in place of the plain one */
    useAlt: boolean;
    /** the packs the port lists, first loaded first; null when it has no list */
    listed: readonly string[] | null;
    /** the settings file is there and couldn't be read, so these are the port's defaults */
    unreadable: boolean;
}

const at = (value: unknown, keys: readonly string[]): unknown => {
    let inner = value;
    for (const key of keys) {
        if (typeof inner !== 'object' || inner === null || !Object.hasOwn(inner, key)) return undefined;
        inner = Reflect.get(inner, key);
    }
    return inner;
};

/** The port's saved settings; what it does by itself where it has saved none (a port writes a
 * setting only once it is changed) or the file can't be read. */
export function packSettings(inputs: readonly InputFile[], game: ZeldaGame): PackSettings {
    const { at: key, byDefault } = ALTERNATE[game];
    const file = inputs.find(f => f.name === PORT_SETTINGS_FILE[game]);
    if (!file) return { useAlt: byDefault, listed: null, unreadable: false };
    let cvars: unknown;
    try {
        /* the ports take a byte order mark, as an editor may leave; JSON.parse doesn't */
        const text = decodeUtf8(file.read(0, file.size)).replace(/^\uFEFF/, '');
        cvars = at(JSON.parse(text), ['CVars']);
    } catch {
        /* Recovered: half written while the game saved it, or damaged. The port's own defaults
         * stand in, and the build's notes say so. */
        return { useAlt: byDefault, listed: null, unreadable: true };
    }
    const saved = at(cvars, key);
    const list = at(cvars, ENABLED_MODS);
    return {
        useAlt: typeof saved === 'number' || typeof saved === 'boolean' ? Boolean(saved) : byDefault,
        listed: typeof list === 'string' ? list.split(SEPARATOR).filter(name => name !== '') : null,
        unreadable: false,
    };
}

/** A pack's name as the port lists it: its file's, without its type. */
const listedName = (file: string) => file.slice(file.lastIndexOf('/') + 1, file.lastIndexOf('.'));

/* tolower: A to Z alone */
const lower = (s: string) => s.replace(/[A-Z]/g, c => c.toLowerCase());
const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Pack files (`mods/x.o2r`) in the order the port loads them: a later one's pictures win. */
export function loadOrder(files: readonly string[], listed: readonly string[] | null, game: ZeldaGame): string[] {
    /* 2 Ship 2 Harkinian 4.0.2 has no list: by name, in any letter case. 5.0.1 saves one as soon
     * as it has started with a pack there. */
    if (game === 'mm' && listed === null)
        return [...files].sort((a, b) => byText(lower(listedName(a)), lower(listedName(b))));
    const place = (file: string) => (listed ?? []).lastIndexOf(listedName(file));
    const isListed = (file: string) => place(file) >= 0;
    return [
        ...files.filter(isListed).sort((a, b) => place(a) - place(b)),
        /* a pack put there since goes at the end of the list, by its path */
        ...files.filter(f => !isListed(f)).sort(byText),
    ];
}
