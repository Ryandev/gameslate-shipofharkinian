import type { CollectibleEntry, Condition } from '@mabelguide/sdk';

/*
 * The hearts made from Pieces of Heart, in both games: how many so far, and how many are still to come, so that the
 * Hearts list's rows add up to the count at its head (OOT-97, MM-94). One pair of rows for each number there can be,
 * of which the list draws the pair that is so.
 */
export const HEARTS_FROM_PIECES_COUNTER = 'heartsFromPieces';
/** set by the decoder, never left out in play: whether the counter could be told */
export const HEARTS_COUNTED_FLAG = 'hearts_counted';

interface FromPieces {
    /** how many hearts all the pieces make */
    most: number;
    locationName: string;
    where: string;
}

const hearts = (n: number, more = ''): string => `${n}${more} heart${n === 1 ? '' : 's'}`;

export function heartsFromPiecesRows({ most, locationName, where }: FromPieces): CollectibleEntry[] {
    const atLeast = (n: number): Condition => ({ counter: HEARTS_FROM_PIECES_COUNTER, gte: n });
    const counted: Condition = { flag: HEARTS_COUNTED_FLAG };
    /* a hacked save's count past the most is all of them; one below nought is none */
    const exactly = (n: number): Condition => ({
        all: [counted, ...(n > 0 ? [atLeast(n)] : []), ...(n < most ? [{ not: atLeast(n + 1) }] : [])],
    });
    const row = (id: string, name: string, when: Condition, collectedBy: Condition): CollectibleEntry => ({
        id: `hearts_from_pieces${id}`,
        name,
        locationName,
        where,
        when,
        collectedBy,
        /* names no place and no boss: shown at every spoiler level, so the rows can be added up */
        revealWhen: { counter: 'heartContainers', gte: 0 },
    });
    const all = atLeast(most);
    return Array.from({ length: most + 1 }, (_, n) => [
        ...(n > 0 && n < most ? [row(`_${n}`, `${hearts(n)}: made from Pieces of Heart so far`, exactly(n), atLeast(n))] : []),
        ...(n > 0 && n < most ? [row(`_after_${n}`, `${hearts(most - n, ' more')}: from the Pieces of Heart still out there`, exactly(n), all)] : []),
    ])
        .flat()
        .concat(
            row('', `${hearts(most)}: from Pieces of Heart`, { any: [exactly(0), exactly(most), { not: counted }] }, all),
        );
}
