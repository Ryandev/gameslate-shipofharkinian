import type { CollectibleEntry, Condition, ReferenceEntry } from '@mabelguide/sdk';

/*
 * A file whose things aren't where the game put them (a randomizer's, OoT's Boss Rush): the decoders say so with
 * a flag, read with the save. What a list says of who gives what, and where, is then the game's as made and not
 * this file's, so it steps back. What is still true there is how much of a thing Link has.
 */
export const MOVED: Condition = { flag: 'things_moved' };
export const NOT_MOVED: Condition = { not: MOVED };

/*
 * A row whose `when` reads unknown is drawn, so a row that stands in for another needs a `when` that is false, not
 * unknown, where the flag isn't there. A flag can't give that, but a value the state does carry can: every state of
 * the plain game says its variant, and the title screen its place. Never gate a stand-in on a flag alone.
 */
export const OFF_THE_TITLE: Condition = { not: { at: 'file_select' } };
export const standsIn = (when: Condition): Condition => ({ all: [when, { not: { variant: 'vanilla' } }, OFF_THE_TITLE] });

const both = (a: Condition, b: Condition | undefined): Condition => (b === undefined ? a : { all: [a, b] });

/** Done, by holding what is given there; where things are moved that thing comes from anywhere, so by the record the
 * game itself keeps of the place. */
export const heldOrRecorded = (held: Condition, record: Condition): Condition => ({
    any: [{ all: [NOT_MOVED, held] }, { all: [MOVED, record] }],
});

/** Rows or entries as they are, on a file whose things are where the game put them. */
export const asMade = <T extends { when?: Condition | undefined }>(rows: readonly T[], where: Condition = NOT_MOVED): T[] =>
    rows.map(r => ({ ...r, when: both(where, r.when) }));

/** A row for a file whose things are moved: what it is, and nothing of where. */
export const anywhere = (id: string, name: string, collectedBy: Condition): CollectibleEntry => ({
    id: `${id}_anywhere`,
    name,
    locationName: 'Anywhere',
    where: 'This kind of file doesn’t keep things where the game put them.',
    collectedBy,
    when: standsIn(MOVED),
});

const HOW_MANY = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'];
/** A row for each of so many: where they come from is anybody's guess, but not how many Link has. */
export const howMany = (id: string, counter: string, most: number): CollectibleEntry[] =>
    HOW_MANY.slice(0, most).map((name, i) => anywhere(`${id}_${i + 1}`, name, { counter, gte: i + 1 }));

/* what an entry says of getting the thing, apart from what the thing is and does */
const OF_GETTING_IT = ['where', 'area', 'pinId', 'locationId', 'needs', 'needsText', 'reward'] as const;

/**
 * The reference's entries, those that say how a thing is got left out where things are moved. Nothing stands in for
 * them there: Ref is drawn with no state at all too, where every entry is, whatever its `when`, so a second one of
 * the same thing would be drawn beside the first.
 */
export const placesAsMade = (entries: readonly ReferenceEntry[]): ReferenceEntry[] =>
    entries.flatMap(e => (OF_GETTING_IT.some(k => e[k] !== undefined) ? asMade([e]) : [e]));
