import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { declaresFile } from '@mabelguide/sdk';
import { z } from 'zod';
import assets from './assets.js';
import { archiveName } from './zelda/tools/assets.js';
import { ROM_FILE_TYPES } from './zelda/tools/cartridge/rom.js';
import { SOH_BUILDS } from './ship-of-harkinian/offsets.js';
import { TWOSHIP_SUPPORTED_BUILDS } from './2ship2harkinian/offsets.js';
import { shipOfHarkinianPlugin } from './ship-of-harkinian/source.js';
import { twoShipPlugin } from './2ship2harkinian/source.js';
import { MOD_ARCHIVE_TYPES } from './zelda/tools/resources.js';
import { PORT_SETTINGS_FILE } from './zelda/tools/pack/settings.js';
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
                builds: z.array(
                    z.object({ id: z.string(), kind: z.string(), name: z.string(), version: z.string().optional() }),
                ),
                inputs: z
                    .array(
                        z.object({
                            label: z.string(),
                            folders: z.array(z.string()),
                            extensions: z.array(z.string()).optional(),
                            files: z.array(z.string()).optional(),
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

    /* the app offers Build only for a game with input folders: five mabelguide-n64 games had
     * extractors and none, so players couldn't build their maps (2026-12-06) */
    it('gives every game the assets module builds an input to build from', () => {
        const without = [...assets.extractors.keys()].filter(
            id => (manifest.games.find(g => g.id === id)?.inputs.length ?? 0) === 0,
        );
        expect(without).toEqual([]);
    });

    /* The core hands asset code only the files a location declares, and takes files over 4 GiB
     * (Majora's Mask's 22.6 GiB HD pack) only from a location that says which it wants: a file read
     * here but left out is silently never handed over, one declared but never read is handed over
     * for nothing. The settings file goes by its name: the folder holds saves and a mod's own
     * settings of the same type (the core's SETTINGS-144). */
    it.each<[string, ZeldaGame]>([
        ['ship-of-harkinian', 'oot'],
        ['2ship2harkinian', 'mm'],
    ])('OOT-131, MM-131: %s declares exactly the files its extractor reads', (id, game) => {
        const inputs = manifest.games.find(g => g.id === id)?.inputs ?? [];
        const port = inputs.find(l => l.label.includes(archiveName(game)));
        const rom = inputs.find(l => l.label.includes('ROM'));
        const files = port?.files ?? [];
        expect(files).toEqual([
            ...MOD_ARCHIVE_TYPES.map(t => `*.${t}`),
            PORT_SETTINGS_FILE[game],
            ...MOD_ARCHIVE_TYPES.map(t => `mods/*.${t}`),
        ]);
        expect(port?.extensions).toBeUndefined();
        const taken = (folder: string, name: string) => declaresFile(files, folder, name);
        const read = [
            ['', archiveName(game)],
            ['', PORT_SETTINGS_FILE[game]],
            ...MOD_ARCHIVE_TYPES.map(t => ['mods', `HD Pack v1.${t}`]),
        ] as const;
        expect(read.filter(([folder, name]) => !taken(folder ?? '', name ?? ''))).toEqual([]);
        /* what else the port keeps there: saves, a randomizer's spoilers, its window's layout, logs */
        const kept = [
            ['Save', 'file1.sav'],
            ['Save', 'global.sav'],
            ['Randomizer', 'seed.json'],
            ['', 'other.json'],
            ['', 'imgui.ini'],
            ['', 'oot_save.sav'],
            ['logs', 'Ship of Harkinian.log'],
            ['mods', 'mod.json'],
        ] as const;
        expect(kept.filter(([folder, name]) => taken(folder, name))).toEqual([]);
        expect([...(rom?.extensions ?? [])].sort()).toEqual(ROM_FILE_TYPES.map(t => `.${t}`).sort());
    });

    /* the misspelt one first: the command line builds from the first that holds a declared file, so a
     * player who has both keeps the one their maps came from (the cog offers each). Only Ship of Harkinian's own folder is
     * a game folder: the maintainer's yes (core #341) is for it alone, and 2 Ship 5.0.1 keeps no such folder */
    it.each<[string, ZeldaGame, string[]]>([
        ['ship-of-harkinian', 'oot', ['~/Games/ShipOfHarkinian', '~/Games/ShipOfHarkinan', '~/.local/share/soh']],
        ['2ship2harkinian', 'mm', ['~/Games/2Ship2Harkinian', '~/Games/2Ship2Harkinan']],
    ])("OOT-33, OOT-131, MM-32: %s builds from the port's folder in either spelling, then a new install's own", (id, game, folders) => {
        const inputs = manifest.games.find(g => g.id === id)?.inputs ?? [];
        expect(inputs.find(l => l.label.includes(archiveName(game)))?.folders).toEqual(folders);
    });

    /* what a player on another version is told works (the core's unsupported-version notice) */
    it.each([
        ['ship-of-harkinian', [...SOH_BUILDS].map(([id, b]) => [id, b.region])],
        ['2ship2harkinian', [...TWOSHIP_SUPPORTED_BUILDS].map(([id, b]) => [id, b.region])],
    ])('OOT-145, MM-145: %s names the version of every port build it reads', (id, read) => {
        const programs = (manifest.games.find(g => g.id === id)?.builds ?? []).filter(b => b.kind === 'program');
        expect(programs.map(b => b.id).sort()).toEqual(read.map(([build]) => build).sort());
        for (const b of programs) {
            expect(b.version, b.id).toMatch(/^\d+\.\d+\.\d+$/);
            expect(read.find(([build]) => build === b.id)?.[1]).toContain(`-${b.version}-`);
        }
    });

    /* the core looks for a running game by these names, and opens the build by the manifest's */
    it.each([shipOfHarkinianPlugin, twoShipPlugin])('OOT-34, MM-146: $gameId is looked for by the name of every program it reads', plugin => {
        const builds = manifest.games.find(g => g.id === plugin.gameId)?.builds ?? [];
        const names = builds.flatMap(b => (b.kind === 'program' ? [b.name] : []));
        expect([...new Set(names)].sort()).toEqual([...plugin.executableHints].sort());
    });

    /* 5.0.0 came between the two, and isn't read */
    it('MM-145: a player on 2 Ship 2 Harkinian 5.0.0 is told 4.0.2 and 5.0.1', () => {
        const builds = manifest.games.find(g => g.id === '2ship2harkinian')?.builds ?? [];
        const versions = builds.flatMap(b => (b.kind === 'program' ? [b.version] : []));
        expect([...new Set(versions)]).toEqual(['4.0.2', '5.0.1']);
    });
});
