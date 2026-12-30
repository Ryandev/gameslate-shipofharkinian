import { readFileSync } from 'node:fs';
import path from 'node:path';
import { AssetOutputSchema, PluginManifestSchema } from '@mabelguide/sdk';
import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { inputOf, SOH_TINY, sourceTarGz, TINY_PLACES } from '../fixtures/tarball.js';
import { SOH_REPO, SOH_SHA } from './build.js';
import { CHECK_NOTES, withCheckNotes } from './check-notes-asset.js';
import { toLocMap } from './notes.js';
import { SOH_SOURCE_INPUT } from './soh-source.js';

/* a stand-in for the map extractor: one asset of its own, and a note */
const maps: AssetExtractor = {
    listAssets: () => ({ assets: [{ id: 'icons', label: 'Item icons' }], notes: ['no oot.o2r'] }),
    buildAsset: id => [{ kind: 'notes', id, json: '{}' }],
};
const LocMapJsonSchema = z.record(z.string(), z.string());
const locMap = toLocMap(
        LocMapJsonSchema.parse(JSON.parse(readFileSync(path.join(SOH_TINY, 'locmap.json'), 'utf8'))),
    );
const source = inputOf(SOH_SOURCE_INPUT, sourceTarGz(SOH_TINY, `Shipwright-${SOH_SHA}`));
const golden = readFileSync(path.join(SOH_TINY, 'check-notes.golden.txt'), 'utf8');

describe('the check-notes asset', () => {
    const ex = withCheckNotes(maps, locMap, TINY_PLACES);

    it("is offered beside the maps when the run has SoH's source", () => {
        expect(ex.listAssets([source], 'folder')).toEqual({
            assets: [
                { id: 'icons', label: 'Item icons' },
                { id: CHECK_NOTES, label: 'Check notes (from Ship of Harkinian’s source)' },
            ],
            notes: ['no oot.o2r'],
        });
    });

    it('says why it is missing when the core handed in no source', () => {
        const list = ex.listAssets([], 'folder');
        expect(list.assets.map(a => a.id)).toEqual(['icons']);
        expect(list.notes[1]).toMatch(/no Ship of Harkinian source/);
        expect(() => ex.buildAsset(CHECK_NOTES, [])).toThrow(/no downloads\/soh-source/);
    });

    it('builds notes/check-notes.json exactly as the golden file', () => {
        const outputs = ex.buildAsset(CHECK_NOTES, [source]);
        expect(outputs).toEqual([{ kind: 'notes', id: CHECK_NOTES, json: golden }]);
        for (const o of outputs) AssetOutputSchema.parse(o);
    });

    it("leaves the maps' assets to the map extractor", () => {
        expect(ex.buildAsset('icons', [source])).toEqual([{ kind: 'notes', id: 'icons', json: '{}' }]);
    });
});

/* The download is the very commit the notes and offsets are pinned to: one source of truth. */
describe('the manifest', () => {
    it("downloads SoH's source at SOH_SHA", () => {
        const manifest = PluginManifestSchema.parse({
            ...JSON.parse(readFileSync(path.resolve(__dirname, '../../manifest.json'), 'utf8')),
            code: { file: 'live.js', sha256: '0'.repeat(64) },
            assets: { file: 'assets.js', sha256: '0'.repeat(64) },
        });
        const oot = manifest.games.find(g => g.id === 'ship-of-harkinian');
        expect(oot?.downloads.map(d => [`downloads/${d.id}`, d.url])).toEqual([
            [SOH_SOURCE_INPUT, `https://codeload.github.com/${SOH_REPO}/tar.gz/${SOH_SHA}`],
        ]);
    });
});
