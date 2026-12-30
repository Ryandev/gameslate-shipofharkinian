import type { CollectibleEntry, Condition } from '@mabelguide/sdk';

/*
 * The four temples, for the lists Items opens on what each holds. A boss's room is a place of its
 * own with no map of the temple, but the save's counts there are still the temple's.
 */
export interface Temple {
    id: 'woodfall' | 'snowhead' | 'great_bay' | 'stone_tower';
    name: string;
    at: string;
    lair: string;
    /** Stone Tower's temple the other way up: a map of its own, the same flags, and most chests on both */
    inverted?: string;
    /** its own colour of Stray Fairy */
    fairyIcon: string;
}

export const MM_TEMPLES: readonly Temple[] = [
    {
        id: 'woodfall',
        name: 'Woodfall',
        at: 'woodfall_temple',
        lair: 'odolwas_lair',
        fairyIcon: 'stray_fairy_woodfall',
    },
    {
        id: 'snowhead',
        name: 'Snowhead',
        at: 'snowhead_temple',
        lair: 'gohts_lair',
        fairyIcon: 'stray_fairy_snowhead',
    },
    {
        id: 'great_bay',
        name: 'Great Bay',
        at: 'great_bay_temple',
        lair: 'gyorgs_lair',
        fairyIcon: 'stray_fairy_great_bay',
    },
    {
        id: 'stone_tower',
        name: 'Stone Tower',
        at: 'stone_tower_temple',
        lair: 'twinmolds_lair',
        inverted: 'stone_tower_temple_inverted',
        fairyIcon: 'stray_fairy_stone_tower',
    },
];

/** The counter that holds a temple's Stray Fairies while Link is in it (decode.ts). */
export const fairiesHereCounter = (t: Temple): string => `fairiesHere_${t.id}`;
/** The same count on a file whose fairies come from anywhere: on a card that opens no list. */
export const fairiesHeldCounter = (t: Temple): string => `fairiesHeld_${t.id}`;

/** What a row says of its find, in our own words: the room, how it is got, what that takes. */
export interface Find {
    pinId: string;
    collectedBy: Condition;
    name: string;
    where: string;
    needItems?: string[];
    /** the one way up Stone Tower's temple has the room it is in; on the other map it has no pin */
    roomOnly?: 'upright' | 'inverted';
    /** it is there only while Stone Tower's temple is upside down */
    turned?: true;
}

/**
 * A temple's finds as rows. Stone Tower's temple has two maps with most finds on both, so each
 * find has a row per map: upside down the list has that map's, anywhere else (Twinmold's lair too) the
 * upright one's. A find whose room is there one way up only is shown on that way's map in both.
 */
export function templeRows(
    prefix: string,
    t: Temple,
    finds: readonly Find[],
    here: Condition | undefined,
): CollectibleEntry[] {
    const mapOf = { upright: t.at, inverted: t.inverted ?? t.at };
    const rowsAt = (locationId: string, suffix: string, when: Condition | undefined): CollectibleEntry[] =>
        finds.map(({ roomOnly, turned: _, ...f }) => ({
            id: `${prefix}_${t.id}_${f.pinId}${suffix}`,
            locationId: roomOnly === undefined ? locationId : mapOf[roomOnly],
            ...f,
            ...(when === undefined ? {} : { when }),
        }));
    if (t.inverted === undefined) return rowsAt(t.at, '', here);
    const upsideDown: Condition = { at: t.inverted };
    const upright: Condition = { not: upsideDown };
    return [
        ...rowsAt(t.at, '', here === undefined ? upright : { all: [here, upright] }),
        ...rowsAt(t.inverted, '_inverted', upsideDown),
    ];
}
