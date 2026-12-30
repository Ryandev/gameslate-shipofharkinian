import type { CollectibleEntry, Condition } from '@mabelguide/sdk';
import { anywhere, OFF_THE_TITLE } from './moved.js';

/*
 * The sizes of what an upgrade makes bigger (a wallet, a quiver, a bag), as the rows of a list. The save
 * keeps only the size owned, so a size is ticked once the one owned is as big.
 */

export type Told = Omit<CollectibleEntry, 'id' | 'name' | 'collectedBy' | 'when'>;

/** Somebody who gives the next size up, whichever that is, once: `given` is met once they have. */
export interface Giver {
    given: Condition;
    told: Told;
}

/** A size of a counter's: `tier` is the counter's number for it. */
export interface Size {
    tier: number;
    holds: string;
}

export const sizeRow = (counter: string, size: Size, told: Told): CollectibleEntry => ({
    id: `${counter}_${size.tier}`,
    name: size.holds,
    ...told,
    collectedBy: { counter, gte: size.tier },
});

/** The sizes with nobody's name on them, for a file whose givers give something else. */
export const anySize = (counter: string, all: readonly Size[]): CollectibleEntry[] =>
    all.map(({ tier, holds }) => anywhere(`${counter}_${tier}`, holds, { counter, gte: tier }));

/**
 * Two sizes and the two who give them in either order: the first giver's row is the smaller size's,
 * unless the second has given theirs and the first hasn't. Then they change places, so the size still to
 * get names the one still to visit. `read` is met where the givers' flags can be told: without them the
 * usual order is drawn, and not both; nor on the title screen, where no flag is read.
 */
export function eitherOrder(
    counter: string,
    [small, big]: [Size, Size],
    [first, second]: [Giver, Giver],
    read?: Condition,
): CollectibleEntry[] {
    const swapped: Condition = { all: [OFF_THE_TITLE, ...(read ? [read] : []), second.given, { not: first.given }] };
    const usual: Condition = { not: swapped };
    const other = (size: Size, told: Told): CollectibleEntry => {
        const row = sizeRow(counter, size, told);
        return { ...row, id: `${row.id}_other`, when: swapped };
    };
    return [
        { ...sizeRow(counter, small, first.told), when: usual },
        { ...sizeRow(counter, big, second.told), when: usual },
        other(small, second.told),
        other(big, first.told),
    ];
}
