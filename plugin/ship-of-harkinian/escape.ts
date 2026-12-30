import type { Condition } from '@mabelguide/sdk';

/*
 * The run down the falling tower (OOT-203): from room to outer stairs and back, one leg after another. Each scene holds
 * several legs in one place on the Map, so what a door is, and which are Link's now, goes by the leg he is on.
 */

export const ESCAPE_PLACES: ReadonlySet<string> = new Set(['ganons_tower_exterior', 'ganons_tower_collapse', 'ganons_castle_collapse']);

interface Leg {
    /** the entrance the leg is come into by on the way down */
    down: number;
    /** and by going back up into it, where that can be done */
    backUp?: number;
}
/*
 * The legs in order, by the game's own entrance numbers: each door of one leads to the next's `down` or the last's `backUp`.
 * Read from Ship of Harkinian 9.1.2's soh/include/tables/entrance_table.h; the doors of the player's own files are
 * followed through them by archive.test.ts, from the first leg to the last.
 */
const LEGS: readonly Leg[] = [
    { down: 0x43f, backUp: 0x4ba },
    { down: 0x179, backUp: 0x134 },
    { down: 0x32c, backUp: 0x330 },
    { down: 0x1b5, backUp: 0x256 },
    { down: 0x334, backUp: 0x1c9 },
    { down: 0x3dc, backUp: 0x3e0 },
    { down: 0x51c, backUp: 0x524 },
    { down: 0x3e4, backUp: 0x4b6 },
    { down: 0x56c },
];
/* what waits below */
const RUINS = 0x517;

const flagOf = (leg: number): string => `escape_leg_${leg + 1}`;

/** Which leg Link is on, by the entrance he last came in by: a flag for the doors' pins, none anywhere else. */
export function escapeFlags(place: string | undefined, entrance: number | undefined): Record<string, boolean> {
    if (place === undefined || !ESCAPE_PLACES.has(place)) return {};
    const leg = LEGS.findIndex(l => entrance !== undefined && (l.down === entrance || l.backUp === entrance));
    return leg < 0 ? {} : { [flagOf(leg)]: true };
}

export interface EscapeDoor {
    /** the leg it is on, from 0 */
    leg: number;
    way: 'down' | 'back up' | 'out';
    /** while Link is on neither this leg nor the one before it, whose way on opens this one's map */
    hiddenWhen: Condition;
}

/** The door of the falling tower that leads to this entrance, or undefined for any other. */
export function escapeDoor(entrance: number): EscapeDoor | undefined {
    const door = (leg: number, way: EscapeDoor['way']): EscapeDoor => ({
        leg,
        way,
        hiddenWhen: { any: LEGS.flatMap((_, other) => (other === leg || other === leg - 1 ? [] : [{ flag: flagOf(other) }])) },
    });
    if (entrance === RUINS) return door(LEGS.length - 1, 'out');
    const down = LEGS.findIndex(l => l.down === entrance);
    if (down > 0) return door(down - 1, 'down');
    const up = LEGS.findIndex(l => l.backUp === entrance);
    return up < 0 ? undefined : door(up + 1, 'back up');
}
