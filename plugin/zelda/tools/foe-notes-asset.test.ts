import { describe, expect, it } from 'vitest';
import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import { MM_FOE_LIST } from '../../2ship2harkinian/foe-list.js';
import { FOE_NOTES, foeNotesJson, withFoeNotes, type FoeCards } from './foe-notes-asset.js';

const extractorOf = (ids: readonly string[]): AssetExtractor => ({
    listAssets: () => ({ assets: ids.map(id => ({ id, label: id })), notes: ['a note'] }),
    buildAsset: id => [{ kind: 'notes', id, json: '{}' }],
});

const CARDS: FoeCards = {
    game: 'mm',
    tips: { 'Mad Jelly & Gekko': 'Hit it.', Snapper: 'Flip it.' },
    list: { ...MM_FOE_LIST, bosses: {}, leftOut: { Snapper: 'for this test' } },
};
const NO_ARCHIVE = { archiveIn: () => null };

describe('OOT-100, MM-100: the tips as an asset of the build', () => {
    it('come last, and only when the files build something', () => {
        const ids = (from: readonly string[]) =>
            withFoeNotes(extractorOf(from), CARDS, NO_ARCHIVE).listAssets([], 'folder').assets.map(a => a.id);
        expect(ids(['map', 'icons'])).toEqual(['map', 'icons', FOE_NOTES]);
        expect(ids([])).toEqual([]);
    });

    it('file each tip under the key the app makes from the enemy’s name, with what the list says of it', () => {
        expect(JSON.parse(foeNotesJson(CARDS, new Map([['Mad Jelly & Gekko', new Set(['great_bay_temple'])]])))).toEqual({
            actors: {
                mad_jelly_gekko: {
                    name: 'Mad Jelly & Gekko',
                    picture: 'mad_jelly_gekko',
                    seenWhen: expect.any(Object) as unknown,
                    where: ['Great Bay Temple'],
                    filters: { area: ['great_bay_temple'] },
                    tip: 'Hit it.',
                },
                snapper: { tip: 'Flip it.' },
            },
        });
    });

    /* icons from a cartridge's ROM alone: nothing to read places from, and nothing said of them */
    it('are there with no archive too, each by its name and tip', () => {
        const [out] = withFoeNotes(extractorOf(['icons']), CARDS, NO_ARCHIVE).buildAsset(FOE_NOTES, []);
        if (out?.kind !== 'notes') throw new Error('no notes');
        expect(JSON.parse(out.json)).toEqual({
            actors: {
                mad_jelly_gekko: { name: 'Mad Jelly & Gekko', picture: 'mad_jelly_gekko', tip: 'Hit it.' },
                snapper: { tip: 'Flip it.' },
            },
        });
    });

    it('leave every other asset to the extractor', () => {
        const [out] = withFoeNotes(extractorOf(['map']), CARDS, NO_ARCHIVE).buildAsset('map', []);
        expect(out).toEqual({ kind: 'notes', id: 'map', json: '{}' });
    });
});
