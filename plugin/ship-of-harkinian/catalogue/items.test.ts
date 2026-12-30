import sohPack from '../pack.js';
import { OOT_ICON_SYMBOLS, OOT_TINTED_ICONS } from '../../zelda/tools/data/icon-tables.js';
import { GUIDE_REFERENCE, ITEM_GUIDE } from './guide-reference.js';
import type { CatalogueLayout, GameState, ReferenceEntry } from '@mabelguide/sdk';
import { createEvaluationContext, findCounterChecklist, layoutSlotViews, slotItemIds } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue } from '../pack.js';
import { inventoryLayouts } from './items.js';
import { decodeSohSnapshot } from '../decode.js';
import { sohSnapshot } from '../fixtures/snapshots.js';
import { referenceDrawn } from '../../testing/file-kinds.js';
import { SKULLTULA_REWARDS } from './missions.js';
import { countedRewardsInProse, entriesOf } from '../../zelda/entry-prose.js';

/* as the plain game's file draws it; what a randomizer draws is moved.test.ts's */
const reference = referenceDrawn(catalogue, decodeSohSnapshot(sohSnapshot()));

function grid(id: string): Extract<CatalogueLayout, { kind: 'slotGrid' }> {
    const layout = inventoryLayouts.find(l => l.id === id);
    if (layout?.kind !== 'slotGrid') throw new Error(`no slot grid ${id}`);
    return layout;
}

const holding = (inventory: string[] | undefined): GameState => ({
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 0 },
    locationId: 'kokiri_forest',
    position: null,
    ...(inventory ? { inventory } : {}),
    objectives: {},
    flags: {},
});

/* the strength and scale slots the Equipment grid draws, as [id, applies] */
function upgradeSlots(inventory: string[] | undefined) {
    const state = holding(inventory);
    return layoutSlotViews(grid('equipment'), state, createEvaluationContext(catalogue, state))
        .filter(v => /bracelet|gauntlets|scale/.test(v.id))
        .map(v => [v.id, v.applies]);
}

describe('the subscreen grids', () => {
    it.each<[string, string[] | undefined, string[][]]>([
        ['nothing yet: the first stage of each, to win', [], [['gorons_bracelet', 'yes'], ['silver_scale', 'yes']]],
        ['the bracelet', ['gorons_bracelet'], [['gorons_bracelet', 'yes'], ['silver_scale', 'yes']]],
        ['silver gauntlets, golden scale', ['silver_gauntlets', 'golden_scale'], [['silver_gauntlets', 'yes'], ['golden_scale', 'yes']]],
        ['golden gauntlets', ['golden_gauntlets'], [['golden_gauntlets', 'yes'], ['silver_scale', 'yes']]],
        [
            'an unread inventory: every stage, not tracked',
            undefined,
            [
                ['gorons_bracelet', 'unknown'],
                ['silver_gauntlets', 'unknown'],
                ['golden_gauntlets', 'unknown'],
                ['silver_scale', 'unknown'],
                ['golden_scale', 'unknown'],
            ],
        ],
    ])('one slot per upgrade chain: %s', (_, inventory, want) => {
        expect(upgradeSlots(inventory)).toEqual(want);
    });

    it('draws the Ocarina of Time in the Fairy Ocarina’s place', () => {
        const state = holding(['ocarina_time']);
        const ids = layoutSlotViews(grid('items'), state, createEvaluationContext(catalogue, state)).map(v => v.id);
        expect(ids).toContain('ocarina_time');
        expect(ids).not.toContain('ocarina_fairy');
    });
});

/* the core heads a list with the total of the counter it names: "2/4 collected", over 36 */
it('OOT-51: the Pieces of Heart list is headed by its own rows, not by the four toward the next heart', () => {
    const set = findCounterChecklist(catalogue, 'heartPieces');
    expect(set?.id).toBe('pieces_of_heart');
    expect(set?.title).toBe('Pieces of Heart found');
    expect(set?.counter).toBeUndefined();
});

describe('counter icons', () => {
    it.each([
        ['heartPieces', 'heart_piece'],
        ['heartContainers', 'heart_container'],
    ])('%s draws %s', (id, icon) => {
        expect(catalogue.counters.find(c => c.id === id)?.icon).toBe(icon);
    });
});

describe('pictures (design rules 1 and 5)', () => {
    const built = new Set([...Object.keys(OOT_ICON_SYMBOLS), ...Object.keys(OOT_TINTED_ICONS)]);

    /* an icon the extractor doesn't build leaves its card or row a word beside pictured ones */
    it('OOT-16: names only icons the extractor builds, on every item, counter and set', () => {
        const named = [
            ...catalogue.items.map(i => [i.id, i.icon]),
            ...catalogue.counters.map(c => [c.id, c.icon]),
            ...catalogue.collectibles.map(c => [c.id, c.icon]),
        ].filter((pair): pair is [string, string] => pair[1] !== undefined);
        expect(named.length).toBeGreaterThan(0);
        expect(named.filter(([, icon]) => !built.has(icon))).toEqual([]);
    });

    /* the design audit's O3: the only Ref rows with no picture, beside pictured counters */
    it.each([
        ['gold_skulltulas', 'gold_skulltula'],
        ['hearts', 'heart_piece'],
    ])('OOT-19: the Secrets entry %s draws the %s the extractor builds', (id, icon) => {
        const entry = reference.flatMap(s => s.entries).find(e => e.id === id);
        expect(entry?.icon).toBe(icon);
        expect(built.has(icon)).toBe(true);
    });

    it("OOT-16: every checklist set has a picture, the Chests the minimap's chest", () => {
        expect(catalogue.collectibles.filter(c => !c.icon).map(c => c.id)).toEqual([]);
        expect(catalogue.collectibles.find(c => c.id === 'chests')?.icon).toBe('chest');
        expect(OOT_ICON_SYMBOLS.chest).toBe('gMapChestIconTex');
    });
});

describe('capacity cards', () => {
    /* a dash reads as "not reported"; no bag is a known answer (the core's design rule 4) */
    it.each(['quiverTier', 'bombBagTier', 'bulletBagTier'])('OOT-14: %s says None with no bag, never a dash', id => {
        const display = catalogue.counters.find(c => c.id === id)?.display;
        expect(display?.['0']).toBe('None');
        expect(Object.values(display ?? {})).not.toContain('—');
    });
});

describe("the item guide, shown on the inventory's slots", () => {
    const slotted = new Set(
        inventoryLayouts.flatMap(l => (l.kind === 'slotGrid' ? l.slots.flatMap(slotItemIds) : [])),
    );

    it("follows the pause screen's order", () => {
        const ids = ITEM_GUIDE.map(e => e.item);
        expect(ids.slice(0, 6)).toEqual(['deku_stick', 'deku_nut', 'bombs', 'fairy_bow', 'fire_arrows', 'slingshot']);
        expect(ids.indexOf('hookshot')).toBeLessThan(ids.indexOf('boomerang'));
        expect(ids.at(-1)).toBe('golden_scale');
    });

    /* a thing to find opens from its slot: Ref shows it only once it's found */
    it.each(ITEM_GUIDE.map(e => e.item))('%s has a slot to tap', id => {
        expect(slotted).toContain(id);
    });

    it('leaves Items and Equipment out of Ref', () => {
        expect(GUIDE_REFERENCE.map(s => s.id)).toEqual(['secrets']);
    });
});

describe("the game's quest screen, on two pages of Ref", () => {
    const questSections = catalogue.reference.filter(s => ['songs', 'quest_status'].includes(s.id));
    const questIds = questSections.flatMap(s => s.entries.map(e => e.item));
    const inventoryIds = new Set(
        inventoryLayouts.flatMap(l => (l.kind === 'slotGrid' ? l.slots.flatMap(slotItemIds) : [])),
    );

    it('holds the songs, the stones, the medallions and the two quest items, each once', () => {
        expect(questIds.slice(12)).toEqual([
            'kokiri_emerald', 'goron_ruby', 'zora_sapphire',
            'medallion_light', 'medallion_forest', 'medallion_fire', 'medallion_water', 'medallion_shadow', 'medallion_spirit',
            'stone_of_agony', 'gerudo_card',
        ]);
        expect(questIds).toHaveLength(6 + 3 + 12 + 2);
        expect(new Set(questIds).size).toBe(questIds.length);
    });

    /* a thing is said in one place: Inventory has the item screens, Ref the quest screen */
    it.each(questIds)('%s is not on Items too', id => {
        expect(inventoryIds).not.toContain(id);
        expect(ITEM_GUIDE.map(e => e.item)).not.toContain(id);
    });

    it.each(questSections.flatMap(s => s.entries))('$id says where it is and what it is for', e => {
        expect(e.where).toBeTruthy();
        expect(e.summary ?? e.uses?.join(' ')).toBeTruthy();
    });
});

describe("the theme's logo", () => {
    /* an icon the extractor doesn't know is never built, and the header keeps nothing */
    it('is one the extractor builds', () => {
        expect(sohPack.theme?.logo).toBe('game_logo');
        expect(Object.keys(OOT_ICON_SYMBOLS)).toContain('game_logo');
    });

    it("names tab icons the extractor builds (else the app's icons stand in)", () => {
        const icons = Object.values(sohPack.theme?.tabIcons ?? {});
        expect(icons).toHaveLength(5);
        for (const id of icons) expect(Object.keys(OOT_ICON_SYMBOLS)).toContain(id);
    });
});

describe('song icons', () => {
    const songs = catalogue.items.filter(i => i.category === 'song');

    it('OOT-02: gives every song a note of its own colour', () => {
        expect(songs).toHaveLength(12);
        expect(new Set(songs.map(s => s.icon)).size).toBe(12);
        expect(songs.map(s => s.icon)).not.toContain('song_note');
        const colours = Object.values(OOT_TINTED_ICONS).map(t => t.rgb.join(','));
        expect(new Set(colours).size).toBe(colours.length);
    });

    /* a tinted icon is derived from one the extractor reads, else it's never built */
    it('names only icons the extractor builds', () => {
        const built = new Set([...Object.keys(OOT_ICON_SYMBOLS), ...Object.keys(OOT_TINTED_ICONS)]);
        for (const s of songs) expect(built).toContain(s.icon);
        for (const t of Object.values(OOT_TINTED_ICONS))
            expect(Object.keys(OOT_ICON_SYMBOLS)).toContain(t.from);
    });
});

describe('what the maintainer decided for the pages (2026-12-09)', () => {
    it('OOT-07: an item is described once: Ref says of it what its slot opens', () => {
        const found = catalogue.reference.find(s => s.id === 'found_items')?.entries ?? [];
        const words = (e: ReferenceEntry) => [e.title, e.item, e.summary, e.where, e.notes, e.needs, e.needsText, e.pinId, e.locationId];
        expect(found.map(words)).toEqual((catalogue.itemGuide ?? []).map(words));
        expect(found.map(e => e.title)).toContain('Hookshot');
        /* a page's card draws a summary and its uses, which are the same words */
        const twiceSaid = catalogue.reference.flatMap(s => s.entries).filter(e => e.summary && e.uses);
        expect(twiceSaid.map(e => e.id)).toEqual([]);
        /* nothing is held on this save */
        expect(reference.flatMap(s => s.entries.map(e => e.title))).not.toContain('Hookshot');
    });

    it("OOT-08: the inventory's grids are the game's own pages, with no Tools split", () => {
        const grids = inventoryLayouts.filter(l => l.kind === 'slotGrid').map(l => l.title);
        expect(grids).toEqual(['Items', 'Equipment']);
    });

    it('OOT-09: the songs are said to be the ocarina’s, and the last six to warp', () => {
        const songs = reference.find(s => s.id === 'songs');
        expect(songs?.intro).toMatch(/ocarina/);
        expect(songs?.intro).toMatch(/last six warp/);
        const warps = songs?.entries.slice(6).map(e => e.title) ?? [];
        expect(warps).toEqual(['Minuet of Forest', 'Bolero of Fire', 'Serenade of Water', 'Requiem of Spirit', 'Nocturne of Shadow', 'Prelude of Light']);
    });
});

describe("an entry's facts, labelled and apart (design rule 10, 2026-12-16)", () => {
    const entry = (id: string) => {
        const found = [...entriesOf(reference), ...ITEM_GUIDE].find(e => e.id === id);
        if (!found) throw new Error(`no entry ${id}`);
        return found;
    };

    it('OOT-12: Gold Skulltulas give where, needs and the House of Skulltula rewards one tier a line, count first', () => {
        const gs = entry('gold_skulltulas');
        expect(gs.where).toMatch(/night/);
        expect(gs.needsText).toMatch(/Bombs/);
        expect(gs.reward).toEqual([
            { count: 10, text: "Adult's Wallet" },
            { count: 20, text: 'Stone of Agony' },
            { count: 30, text: "Giant's Wallet" },
            { count: 40, text: 'Bombchus (10)' },
            { count: 50, text: 'Piece of Heart' },
            { count: 100, text: 'Huge Rupee (repeatable)' },
        ]);
        expect(gs.reward).toEqual(SKULLTULA_REWARDS.map(r => ({ count: r.tokens, text: r.reward })));
        expect(gs.notes).toBeUndefined();
    });

    it('OOT-13: no Ref or item entry lists rewards by count in its prose', () => {
        expect(countedRewardsInProse([...entriesOf(reference), ...ITEM_GUIDE])).toEqual([]);
    });

    it('OOT-13: the Stone of Agony takes its token count from the House of Skulltula tiers, not its where', () => {
        const stone = entry('stone_of_agony');
        expect(stone.where).not.toMatch(/\d/);
        expect(stone.needsText).toBe('20 Gold Skulltula tokens.');
    });

    it('OOT-17: the Great Fairy of Power gives magic and the spin attack on her Reward line', () => {
        const fairy = entry('great_fairy_magic');
        expect(fairy.reward).toBe('Magic, and a stronger spin attack.');
        expect(fairy.summary).toBeUndefined();
    });

    it.each([
        ['bombs', /Bigger bags/],
        ['fairy_bow', /Bigger quivers/],
        ['hearts', /Heart Container/],
    ])('OOT-17: %s keeps what else it gives out of its Where line, in a note', (id, moved) => {
        const e = entry(id);
        expect(e.where).not.toMatch(moved);
        expect(e.notes?.some(n => moved.test(n))).toBe(true);
    });

    it.each([
        ['great_fairy_dins', 'dins_fire'],
        ['great_fairy_farores', 'farores_wind'],
        ['great_fairy_nayrus', 'nayrus_love'],
        ['biggoron', 'biggoron_sword'],
    ])('OOT-18: the %s secret draws the picture Items draws for %s', (id, item) => {
        expect(entry(id).item).toBe(item);
        expect(catalogue.items.find(i => i.id === item)?.icon).toBe(item);
    });

    it('OOT-13: a secret says where in its Where line, not in a note', () => {
        const secrets = reference.find(s => s.id === 'secrets')?.entries ?? [];
        expect(secrets.length).toBeGreaterThan(0);
        expect(secrets.filter(e => !e.where).map(e => e.id)).toEqual([]);
        expect(entry('frogs').reward).toMatch(/Piece of Heart/);
        expect(entry('frogs').summary).not.toMatch(/Piece of Heart|rupees/i);
    });
});
