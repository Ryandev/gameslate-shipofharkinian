import type { CollectibleEntry, Condition } from '@gameslate/sdk';

/*
 * A file whose things aren't where the game put them (a randomizer's, OoT's Boss Rush): the decoders say so with
 * a flag, read with the save. What a list says of who gives what, and where, is then the game's as made and not
 * this file's, so it steps back. What is still true there is how much of a thing Link has.
 */
export const MOVED: Condition = { flag: 'things_moved' };
export const NOT_MOVED: Condition = { not: MOVED };

/* With no save read the flag is unknown, and a row whose `when` is unknown is drawn: beside the one it stands in
 * for, on the title screen. So a stand-in asks for a place too, and there the decoders give this one. */
const STANDS_IN: Condition = { all: [MOVED, { not: { at: 'file_select' } }] };

const both = (a: Condition, b: Condition | undefined): Condition => (b === undefined ? a : { all: [a, b] });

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
    when: STANDS_IN,
});
