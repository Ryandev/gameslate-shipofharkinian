import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * A ROM folder builds only icons (no maps: they need the port's archive), so it must be a partial
 * source: a complete build from it would drop the maps an archive build made. Read from the raw
 * JSON, as a core reads it; sdk 0.4.1's schema strips the field, so a test of the parsed manifest
 * would pass with it gone. (OOT-06, MM-03)
 */
const manifest: unknown = JSON.parse(readFileSync(new URL('../../../manifest.json', import.meta.url), 'utf8'));
const games =
    typeof manifest === 'object' && manifest !== null && 'games' in manifest && Array.isArray(manifest.games)
        ? manifest.games
        : [];
const romInputs = games.flatMap((g: { id: string; inputs?: { label: string; partial?: boolean }[] }) =>
    (g.inputs ?? []).filter(i => /\bROM\b/.test(i.label)).map(i => ({ game: g.id, ...i })),
);

describe('the cartridge sources in the manifest (OOT-06, MM-03)', () => {
    it('offers a ROM folder for each Zelda game', () => {
        expect(romInputs.map(i => i.game).sort()).toEqual(['2ship2harkinian', 'ship-of-harkinian']);
    });

    it('marks every ROM folder partial, so an icons-only build keeps the maps', () => {
        for (const i of romInputs) expect(i.partial, i.label).toBe(true);
    });
});
