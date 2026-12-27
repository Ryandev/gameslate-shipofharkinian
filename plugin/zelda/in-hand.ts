import { guardNotNull, type CatalogueItem, type GameState, type Walkthrough } from '@gameslate/sdk';

/*
 * A thing that is used up keeps its place on the item screen with none left (after Majora's Song of Time, always), so
 * having the place is not having the thing. Each has a second id, held only while one or more is left, which the
 * walkthrough's needs ask for; the Items page goes by the place, as the game's does (OOT-190, MM-201).
 */

/** Used-up items by id, with the words a step's needs show for having some. */
export type UsedUp = Readonly<Record<string, string>>;

export const inHandId = (id: string): string => `${id}_in_hand`;

/**
 * What of the used-up is in hand: `slots` are the item each place holds, `ammo` how many, place by place. Where the
 * count isn't read, a thing whose place is held is unread, neither held nor missing.
 */
export function inHand(
    usedUp: UsedUp,
    slots: ReadonlyArray<string | undefined>,
    ammo: readonly number[] | undefined,
): Required<Pick<GameState, 'inventory' | 'inventoryUnread'>> {
    const placed = slots.flatMap((id, slot) => (id !== undefined && id in usedUp ? [{ id: inHandId(id), slot }] : []));
    return ammo === undefined
        ? { inventory: [], inventoryUnread: placed.map(p => p.id) }
        : { inventory: placed.filter(p => (ammo[p.slot] ?? 0) > 0).map(p => p.id), inventoryUnread: [] };
}

/** The catalogue's entries of those ids: the thing's own picture, and the words. */
export const inHandItems = (usedUp: UsedUp, items: readonly CatalogueItem[]): CatalogueItem[] =>
    Object.entries(usedUp).map(([id, label]) => {
        const item = items.find(i => i.id === id);
        guardNotNull(item, `no item ${id} to have some of`);
        return { ...item, id: inHandId(id), label };
    });

/** Each step's needs, asking for some left of what is used up. */
export const needsInHand = (walkthrough: Walkthrough, usedUp: UsedUp): Walkthrough => ({
    ...walkthrough,
    chapters: walkthrough.chapters.map(c => ({
        ...c,
        steps: c.steps.map(s => (s.needs ? { ...s, needs: s.needs.map(id => (id in usedUp ? inHandId(id) : id)) } : s)),
    })),
});
