import { describe, expect, it } from 'vitest';
import type { AssetExtractor } from '@gameslate/sdk/plugin';
import { FOE_NOTES, foeNotesJson, withFoeNotes } from './foe-notes-asset.js';

const extractorOf = (ids: readonly string[]): AssetExtractor => ({
    listAssets: () => ({ assets: ids.map(id => ({ id, label: id })), notes: ['a note'] }),
    buildAsset: id => [{ kind: 'notes', id, json: '{}' }],
});

const NONE = { tips: {}, pictured: new Set<string>() };

describe('OOT-100, MM-100: the tips as an asset of the build', () => {
    it('come last, and only when the files build something', () => {
        const ids = (from: readonly string[]) =>
            withFoeNotes(extractorOf(from), NONE).listAssets([], 'folder').assets.map(a => a.id);
        expect(ids(['map', 'icons'])).toEqual(['map', 'icons', FOE_NOTES]);
        expect(ids([])).toEqual([]);
    });

    it('file each tip under the key the app makes from the enemy’s name', () => {
        const json = foeNotesJson({
            tips: { 'Mad Jelly & Gekko': 'Hit it.', 'Aviel (Pirate Leader)': 'Run.' },
            pictured: new Set(['Aviel (Pirate Leader)']),
        });
        expect(JSON.parse(json)).toEqual({
            actors: { mad_jelly_gekko: { tip: 'Hit it.' }, aviel: { tip: 'Run.', picture: 'aviel' } },
        });
    });

    it('leave every other asset to the extractor', () => {
        const [out] = withFoeNotes(extractorOf(['map']), NONE).buildAsset('map', []);
        expect(out).toEqual({ kind: 'notes', id: 'map', json: '{}' });
    });
});
