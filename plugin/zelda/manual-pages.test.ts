import { evaluate, type Catalogue, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { anyFound, foundOnes, withManual, type ManualPage } from './manual-pages.js';
import { emptySave } from './story-saves.js';

const holding = (...inventory: string[]): GameState => ({ ...emptySave(), inventory });
const { inventory: _, ...unread } = emptySave();

const guide = [
    { id: 'bombs', title: 'Bombs', item: 'bombs' },
    { id: 'hookshot', title: 'Hookshot', item: 'hookshot', done: { any: [{ has: 'hookshot' }, { has: 'longshot' }] } },
    { id: 'bottle', title: 'Bottle', item: 'bottle', when: { not: { flag: 'things_moved' } } },
];
const found = foundOnes(guide);
const drawn = (s: GameState) => found.filter(e => evaluate(e.when ?? { all: [] }, s) === 'met').map(e => e.id);

describe('foundOnes', () => {
    it('has a thing once it is held, or was before what it was traded up to', () => {
        const plain = (s: GameState): GameState => ({ ...s, flags: { things_moved: false } });
        expect(drawn(plain(holding()))).toEqual([]);
        expect(drawn(plain(holding('bombs', 'bottle')))).toEqual(['found_bombs', 'found_bottle']);
        expect(drawn(plain(holding('longshot')))).toEqual(['found_hookshot']);
    });

    it('keeps the when the thing’s own sheet has', () =>
        expect(drawn({ ...holding('bombs', 'bottle'), flags: { things_moved: true } })).toEqual(['found_bombs']));

    it('refuses one nothing says is found', () =>
        expect(() => foundOnes([{ id: 'x', title: 'X' }])).toThrow(/nothing says when x is found/));
});

describe('anyFound', () => {
    it('is met by one of them, and never by a save with nothing read', () => {
        const page = anyFound(found);
        expect([holding(), holding('longshot'), unread].map(s => evaluate(page, s))).toEqual(['unmet', 'met', 'unknown']);
    });
});

describe('withManual', () => {
    const cat: Catalogue = {
        items: [], counters: [], inventoryLayouts: [], missions: [], collectibles: [], reference: [], chips: [], pinRules: [], flagSets: [],
    };
    const sections: ManualPage[] = [
        { id: 'secrets', title: 'Secrets', kind: 'items', ref: 'secrets' },
        { id: 'enemies', title: 'Enemies', kind: 'bestiary' },
    ];
    const pagesOf = (c: Catalogue) => withManual(c, { logo: 'game_logo', sections }).manual?.sections.map(p => ('ref' in p ? `${p.id}: ${p.ref}` : p.id));

    it('has a page for enemies once the pack lists them, and none before', () => {
        expect(pagesOf(cat)).toEqual(['secrets: secrets']);
        expect(pagesOf({ ...cat, actorNotes: { file: 'notes/foes.json' } })).toEqual(['secrets: secrets']);
        const listed = { ...cat, actorNotes: { file: 'notes/foes.json', reference: { id: 'foes', title: 'Enemies' } } };
        expect(pagesOf(listed)).toEqual(['secrets: secrets', 'enemies: foes']);
    });
});
