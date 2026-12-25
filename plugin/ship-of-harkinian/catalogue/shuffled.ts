import type { CollectibleEntry, Condition } from '@gameslate/sdk';
import { NOT_SHUFFLED } from './master-quest.js';

/*
 * A randomizer puts everything somewhere else, so a list's rows of who gives what are the plain game's
 * alone. What is still true there is how much of it Link has, and those rows stand in their place.
 */
const SHUFFLED: Condition = { flag: 'randomizer' };

const both = (a: Condition, b: Condition | undefined): Condition => (b === undefined ? a : { all: [a, b] });

/** The rows as they are, on a file whose things are where the game put them. */
export const asMade = (rows: readonly CollectibleEntry[], where: Condition = NOT_SHUFFLED): CollectibleEntry[] =>
    rows.map(r => ({ ...r, when: both(where, r.when) }));

/** A row for a randomizer's file: what it is, and nothing of where. */
export const anywhere = (id: string, name: string, collectedBy: Condition): CollectibleEntry => ({
    id: `${id}_anywhere`,
    name,
    locationName: 'Anywhere',
    where: 'A randomizer can put this in any place.',
    collectedBy,
    when: SHUFFLED,
});
