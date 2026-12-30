import type { CatalogueItem, Condition, PinRule } from '@mabelguide/sdk';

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

/*
 * A name kept back until found hides every card, heading and row that says it (the core's
 * SPOILERS-07), whatever that card's own `revealWhen`: with no Boss Key the card "Boss Key: No" was a
 * "?". Every dungeon has these three and their names tell nothing, so they are never kept back.
 */
const NAMED_FROM_THE_START = new Set(['boss_key', 'dungeon_map', 'compass']);
/* Met whether or not a save is read: on the title screen and file select no counter is, and one that isn't
 * read is unknown, not nought. No place has this id. (The schema refuses an empty `all`.) */
export const ALWAYS: Condition = { not: { at: 'nowhere' } };

/** Catalogue entries for equipment the chest rules reference, so the contract check sees them. `named`: the
 * others whose name a game says from its first minutes. */
export function equipmentItems(labels: Record<string, string>, named: readonly string[] = []): CatalogueItem[] {
    return Object.entries(labels).map(([id, label]) => ({
        id,
        label,
        icon: id,
        category: 'equipment',
        ...(NAMED_FROM_THE_START.has(id) || named.includes(id) ? { revealWhen: ALWAYS } : {}),
    }));
}

/*
 * Holding the item says its chest was opened only where that chest is sure to hold it: `asBuilt`,
 * the condition that the save is the game as made. A randomizer's save puts anything in any chest,
 * so there a pin goes by its chest's own flag alone (the pin's `collectedBy`, from the maps).
 * Only for an item one chest in the game holds: every temple has a Boss Key Chest, and the one held
 * is the temple's Link is in, whichever temple's map is on screen.
 */
export function chestItemRules(chests: readonly ChestItem[], asBuilt: Condition): PinRule[] {
    return chests.map(c => ({
        id: `chest_${c.chest
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/_$/, '')}`,
        match: { label: c.chest },
        collectedBy: { all: [asBuilt, { any: c.items.map(has => ({ has })) }] },
    }));
}
