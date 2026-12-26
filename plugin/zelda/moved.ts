import type { CollectibleEntry, Condition, ReferenceEntry } from '@gameslate/sdk';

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
    when: STANDS_IN,
});

const HOW_MANY = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'];
/** A row for each of so many: where they come from is anybody's guess, but not how many Link has. */
export const howMany = (id: string, counter: string, most: number): CollectibleEntry[] =>
    HOW_MANY.slice(0, most).map((name, i) => anywhere(`${id}_${i + 1}`, name, { counter, gte: i + 1 }));

/* what an entry says of getting the thing, apart from what the thing is and does; its notes add to it */
const OF_GETTING_IT = ['where', 'area', 'pinId', 'locationId', 'needs', 'needsText', 'reward'] as const;
const TELLS = ['summary', 'uses', 'sequence', 'rows'] as const;

/** An entry of the reference: as made, and beside it what is left of it where things are moved, if anything is.
 * `summary` is said there in place of one that tells how the thing is got. */
export function asMadeOrMoved(e: ReferenceEntry, summary = e.summary): ReferenceEntry[] {
    if (!OF_GETTING_IT.some(k => e[k] !== undefined)) return [e];
    const { where: _w, area: _a, pinId: _p, locationId: _l, needs: _n, needsText: _t, reward: _r, notes: _o, ...what } = e;
    const moved = { ...what, id: `${e.id}_moved`, ...(summary === undefined ? {} : { summary }), when: both(STANDS_IN, e.when) };
    return [...asMade([e]), ...(TELLS.some(k => moved[k] !== undefined) ? [moved] : [])];
}
