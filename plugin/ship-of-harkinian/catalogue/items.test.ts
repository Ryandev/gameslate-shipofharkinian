import sohPack from '../pack.js';
import { OOT_ICON_SYMBOLS, OOT_TINTED_ICONS } from '../../zelda/tools/data/icon-tables.js';
import { GUIDE_REFERENCE, ITEM_GUIDE } from './guide-reference.js';
import type { CatalogueLayout, GameState } from '@gameslate/sdk';
import { createEvaluationContext, layoutSlotViews } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue } from '../pack.js';
import { inventoryLayouts } from './items.js';
import { reference } from './reference.js';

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

describe('counter icons', () => {
    it.each([
        ['heartPieces', 'heart_piece'],
        ['heartContainers', 'heart_container'],
    ])('%s draws %s', (id, icon) => {
        expect(catalogue.counters.find(c => c.id === id)?.icon).toBe(icon);
    });
});

describe("the item guide, shown on the inventory's slots", () => {
    const slotted = new Set(
        inventoryLayouts.flatMap(l => (l.kind === 'slotGrid' ? l.slots.map(s => (typeof s === 'string' ? s : s.id)) : [])),
    );

    it("follows the pause screen's order", () => {
        const ids = ITEM_GUIDE.map(e => e.item);
        expect(ids.slice(0, 6)).toEqual(['deku_stick', 'deku_nut', 'bombs', 'fairy_bow', 'fire_arrows', 'slingshot']);
        expect(ids.indexOf('hookshot')).toBeLessThan(ids.indexOf('boomerang'));
        expect(ids.at(-1)).toBe('golden_scale');
    });

    /* text on an item with no slot would never be seen, now that Ref has no item sections */
    it.each(ITEM_GUIDE.map(e => e.item))('%s has a slot to tap', id => {
        expect(slotted).toContain(id);
    });

    it('leaves Items and Equipment out of Ref', () => {
        expect(GUIDE_REFERENCE.map(s => s.id)).toEqual(['secrets']);
    });
});

describe("Quest, drawn as the game's quest screen", () => {
    const slotSections = reference.filter(s => s.slots);
    const questIds = slotSections.flatMap(s => s.entries.map(e => e.item));
    const inventoryIds = new Set(
        inventoryLayouts.flatMap(l => (l.kind === 'slotGrid' ? l.slots.map(s => (typeof s === 'string' ? s : s.id)) : [])),
    );

    it('holds the medallions, stones, songs and quest items, in that order, each once', () => {
        expect(slotSections.map(s => s.id)).toEqual(['medallions', 'stones', 'songs', 'warp_songs', 'quest_items']);
        expect(questIds).toHaveLength(6 + 3 + 12 + 2);
        expect(new Set(questIds).size).toBe(questIds.length);
    });

    /* a thing is said in one place: Inventory has the item screens, Quest the quest screen */
    it.each(questIds)('%s is on Quest only', id => {
        expect(inventoryIds).not.toContain(id);
        expect(ITEM_GUIDE.map(e => e.item)).not.toContain(id);
    });

    it.each(slotSections.flatMap(s => s.entries))('$id says where it is and what it is for', e => {
        expect(e.where).toBeTruthy();
        expect(e.uses?.length).toBeGreaterThan(0);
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

    it('gives each warp song its own note, and the others the plain one', () => {
        const warps = songs.filter(s => s.icon !== 'song_note');
        expect(warps.map(s => s.id)).toEqual([
            'song_minuet',
            'song_bolero',
            'song_serenade',
            'song_requiem',
            'song_nocturne',
            'song_prelude',
        ]);
        expect(new Set(warps.map(s => s.icon)).size).toBe(6);
    });

    /* a tinted icon is derived from one the extractor reads, else it's never built */
    it('names only icons the extractor builds', () => {
        const built = new Set([...Object.keys(OOT_ICON_SYMBOLS), ...Object.keys(OOT_TINTED_ICONS)]);
        for (const s of songs) expect(built).toContain(s.icon);
        for (const t of Object.values(OOT_TINTED_ICONS))
            expect(Object.keys(OOT_ICON_SYMBOLS)).toContain(t.from);
    });
});
