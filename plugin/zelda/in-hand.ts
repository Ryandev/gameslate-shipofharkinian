import { guardNotNull, type CatalogueItem, type CatalogueLayout, type Condition, type GameState, type Walkthrough } from '@mabelguide/sdk';

/*
 * A thing that is used up keeps its place on the item screen with none left (after Majora's Song of Time, always), so
 * having the place is not having the thing. Each has a second id, held only while one or more is left, which the
 * walkthrough's needs ask for; the Items page goes by the place, as the game's does (OOT-190, MM-201).
 * What fires or carries it is a need beside it, kept with none left, so an empty quiver never reads as no bow.
 */

export interface UsedUpItem {
    /** the words a step's needs show for having some */
    some: string;
    /** its picture, where the item's own is of what fires it */
    icon?: string;
    /** what is kept with none left: the item itself, or an entry of its own, held by the same place */
    kept?: 'itself' | Pick<CatalogueItem, 'id' | 'label' | 'icon'>;
}

/** Used-up items by id. */
export type UsedUp = Readonly<Record<string, UsedUpItem>>;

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
    const kept = slots.flatMap(id => {
        const own = id === undefined ? undefined : usedUp[id]?.kept;
        return typeof own === 'object' ? [own.id] : [];
    });
    return ammo === undefined
        ? { inventory: kept, inventoryUnread: placed.map(p => p.id) }
        : { inventory: [...kept, ...placed.filter(p => (ammo[p.slot] ?? 0) > 0).map(p => p.id)], inventoryUnread: [] };
}

/** Met in no save, for a grid that is there and never drawn. */
export const NEVER: Condition = { all: [{ counter: 'rupees', gte: 1 }, { counter: 'rupees', lte: 0 }] };

export const IN_HAND_GRID = 'in_hand';

/**
 * A grid of those ids that is never drawn: the app lists whatever is held and in no grid as a plain row of its own on
 * the Items page, where the thing itself already has its slot.
 */
export const inHandGrid = (usedUp: UsedUp): CatalogueLayout => ({
    kind: 'slotGrid',
    id: IN_HAND_GRID,
    title: 'In hand',
    columns: 6,
    count: false,
    slots: Object.entries(usedUp).flatMap(([id, { kept }]) =>
        [...(typeof kept === 'object' ? [kept.id] : []), inHandId(id)].map(own => ({ id: own, when: NEVER })),
    ),
});

/** The catalogue's entries of those ids: the thing's own picture, and the words. */
export const inHandItems = (usedUp: UsedUp, items: readonly CatalogueItem[]): CatalogueItem[] =>
    Object.entries(usedUp).flatMap(([id, { some, icon, kept }]) => {
        const item = items.find(i => i.id === id);
        guardNotNull(item, `no item ${id} to have some of`);
        return [
            ...(typeof kept === 'object' ? [{ ...item, ...kept }] : []),
            { ...item, id: inHandId(id), label: some, ...(icon === undefined ? {} : { icon }) },
        ];
    });

function needsFor(usedUp: UsedUp, id: string): string[] {
    const thing = usedUp[id];
    if (!thing) return [id];
    const { kept } = thing;
    if (kept === undefined) return [inHandId(id)];
    return [kept === 'itself' ? id : kept.id, inHandId(id)];
}

/** Each step's needs, asking for some left of what is used up, after what is kept with none left. */
export const needsInHand = (walkthrough: Walkthrough, usedUp: UsedUp): Walkthrough => ({
    ...walkthrough,
    chapters: walkthrough.chapters.map(c => ({
        ...c,
        steps: c.steps.map(s => (s.needs ? { ...s, needs: s.needs.flatMap(id => needsFor(usedUp, id)) } : s)),
    })),
});
