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
