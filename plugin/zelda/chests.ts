import type { CatalogueItem, Condition, PinRule } from '@gameslate/sdk';

/*
 * Pin rules shared by the Zelda packs (OoT, MM): a big-item chest is collected once the item is
 * owned.
 */

export interface ChestItem {
    /** registry pin label, e.g. "Hookshot Chest" */
    chest: string;
    /** owning any of these means the chest was opened (Longshot implies the Hookshot chest) */
    items: string[];
}

/** Catalogue entries for equipment the chest rules reference, so the contract check sees them. */
export function equipmentItems(labels: Record<string, string>): CatalogueItem[] {
    return Object.entries(labels).map(([id, label]) => ({
        id,
        label,
        icon: id,
        category: 'equipment',
    }));
}

/*
 * Holding the item says its chest was opened only where that chest is sure to hold it: `asBuilt`,
 * the condition that the save is the game as made. A randomizer's save puts anything in any chest,
 * so there a pin goes by its chest's own flag alone (the pin's `collectedBy`, from the maps).
 */
const DUNGEON_ITEMS = [
    ['boss_key', 'Boss Key Chest', 'has_boss_key'],
    ['dungeon_map', 'Dungeon Map Chest', 'has_dungeon_map'],
    ['compass', 'Compass Chest', 'has_compass'],
].map(([item = '', chest = '', flag = '']) => ({
    id: `chest_${item}`,
    chest,
    held: { any: [{ flag }, { has: item }] },
}));

export function chestItemRules(chests: readonly ChestItem[], asBuilt: Condition): PinRule[] {
    const dungeonItems = DUNGEON_ITEMS.map(d => ({
        id: d.id,
        match: { label: d.chest },
        collectedBy: { all: [asBuilt, d.held] },
    }));
    const items = chests.map(c => ({
        id: `chest_${c.chest
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/_$/, '')}`,
        match: { label: c.chest },
        collectedBy: { all: [asBuilt, { any: c.items.map(has => ({ has })) }] },
    }));
    return [...dungeonItems, ...items];
}
