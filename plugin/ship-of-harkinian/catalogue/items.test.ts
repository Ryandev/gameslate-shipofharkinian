import sohPack from '../pack.js';
import { OOT_ICON_SYMBOLS } from '../../zelda/tools/data/icon-tables.js';
import { GUIDE_REFERENCE, ITEM_GUIDE } from './guide-reference.js';
import type { CatalogueLayout, GameState } from '@gameslate/sdk';
import { createEvaluationContext, layoutSlotViews } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue } from '../pack.js';
import { inventoryLayouts } from './items.js';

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
        expect(ids.indexOf('golden_scale')).toBeLessThan(ids.indexOf('stone_of_agony'));
    });

    /* text on an item with no slot would never be seen, now that Ref has no item sections */
    it.each(ITEM_GUIDE.map(e => e.item))('%s has a slot to tap', id => {
        expect(slotted).toContain(id);
    });

    it('leaves Items and Equipment out of Ref', () => {
        expect(GUIDE_REFERENCE.map(s => s.id)).toEqual(['secrets']);
    });
});

describe("the theme's icons", () => {
    /* an icon the extractor doesn't know is never built, and its tab or header keeps nothing */
    it.each(['game_logo', 'dungeon_map', 'kokiri_sword', 'kokiri_emerald', 'song_note', 'bottle_fairy'])(
        '%s is one the extractor builds',
        id => {
            expect(Object.keys(OOT_ICON_SYMBOLS)).toContain(id);
        },
    );

    it('names only those', () => {
        const theme = sohPack.theme;
        expect([theme?.logo, ...Object.values(theme?.tabIcons ?? {})]).toEqual([
            'game_logo',
            'dungeon_map',
            'kokiri_sword',
            'kokiri_emerald',
            'song_note',
            'bottle_fairy',
        ]);
    });
});
