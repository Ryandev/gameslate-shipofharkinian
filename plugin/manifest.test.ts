import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import assets from './assets.js';
import { archiveName } from './zelda/tools/assets.js';
import { ROM_FILE_TYPES } from './zelda/tools/cartridge/rom.js';
import { MOD_ARCHIVE_TYPES, PORT_SETTINGS_FILE } from './zelda/tools/resources.js';
import type { ZeldaGame } from './zelda/tools/icons.js';

/*
 * What the manifest must agree with that `validate` and `support` can't see. They check the rest:
 * the builds the code reads (both ways), and `icons` against the pictures a pack shows.
 */
/* the parts read here; the build parses the whole file with PluginManifestSchema */
const manifest = z
    .object({
        name: z.string(),
        version: z.string(),
        games: z.array(
            z.object({
                id: z.string(),
                inputs: z
                    .array(
                        z.object({
                            label: z.string(),
                            folders: z.array(z.string()),
                            extensions: z.array(z.string()).optional(),
                        }),
                    )
                    .default([]),
            }),
        ),
    })
    .parse(JSON.parse(fs.readFileSync(new URL('./manifest.json', import.meta.url), 'utf8')));
const pkg = z
    .object({ version: z.string() })
    .parse(JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')));

/* a word in capitals with no lower case ("N64", "PS1", "GC") is an abbreviation */
const ABBREVIATION = /^(?=.*[A-Z])[A-Z0-9]{2,}$/;

describe('plugin manifest', () => {
    /* `name` heads the plugin's card in Settings: what the player knows it as, the console in full
     * or the game or port, with no bracketed note and no bare abbreviation (the maintainer,
     * 2026-12-14: "N64 (emulator)" and "PlayStation (PS1)" sat beside "GameCube") */
    it('is named as the player knows it', () => {
        expect(manifest.name).not.toMatch(/[()[\]{}]/);
        expect(manifest.name.split(/\s+/).filter(w => ABBREVIATION.test(w))).toEqual([]);
    });

    /* the release checks the tag against both, but only once the tag is pushed */
    it('carries the package version', () => {
        expect(manifest.version).toBe(pkg.version);
    });

    /* the app offers Build only for a game with input folders: five gameslate-n64 games had
     * extractors and none, so players couldn't build their maps (2026-12-06) */
    it('gives every game the assets module builds an input to build from', () => {
        const without = [...assets.extractors.keys()].filter(
            id => (manifest.games.find(g => g.id === id)?.inputs.length ?? 0) === 0,
        );
        expect(without).toEqual([]);
    });

    /* The core hands asset code only the files of a location's declared types, and takes files
     * over 4 GiB (Majora's Mask's 22.6 GiB HD pack) only from a location that declares them: a
     * type read here but left out is silently never handed over, one declared but never read is a
     * file handed over for nothing. */
    it.each<[string, ZeldaGame]>([
        ['ship-of-harkinian', 'oot'],
        ['2ship2harkinian', 'mm'],
    ])('%s declares exactly the file types its extractor reads', (id, game) => {
        const inputs = manifest.games.find(g => g.id === id)?.inputs ?? [];
        const port = inputs.find(l => l.label.includes(archiveName(game)));
        const rom = inputs.find(l => l.label.includes('ROM'));
        const ext = (name: string) => name.slice(name.lastIndexOf('.')).toLowerCase();
        const portReads = [
            archiveName(game),
            PORT_SETTINGS_FILE[game],
            ...MOD_ARCHIVE_TYPES.map(t => `mods/pack.${t}`),
        ].map(ext);
        expect([...(port?.extensions ?? [])].sort()).toEqual([...new Set(portReads)].sort());
        expect([...(rom?.extensions ?? [])].sort()).toEqual(ROM_FILE_TYPES.map(t => `.${t}`).sort());
    });

    /* the misspelt one first: the command line builds from the first that holds a declared file, so a
     * player who has both keeps the one their maps came from (the cog offers each) */
    it.each<[string, ZeldaGame, string[]]>([
        ['ship-of-harkinian', 'oot', ['~/Games/ShipOfHarkinan', '~/Games/ShipOfHarkinian']],
        ['2ship2harkinian', 'mm', ['~/Games/2Ship2Harkinan', '~/Games/2Ship2Harkinian']],
    ])("OOT-33, MM-32: %s builds from the port's folder in either spelling", (id, game, folders) => {
        const inputs = manifest.games.find(g => g.id === id)?.inputs ?? [];
        expect(inputs.find(l => l.label.includes(archiveName(game)))?.folders).toEqual(folders);
    });
});
