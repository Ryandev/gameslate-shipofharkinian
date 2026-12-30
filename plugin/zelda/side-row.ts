import type { Condition, RowPin } from '@mabelguide/sdk';

/*
 * A side row's Show on map (OOT-170, MM-180): `pins` are tried in order and the first whose `when` is met is
 * where the button goes, so the furthest part of a quest comes first. No pin may name what its row doesn't
 * while the player hasn't met it: the core prints a pin's own name on a route (core #745).
 */

export const pinAt = (locationId: string, pinId: string, when?: Condition): RowPin => ({
    ...(when ? { when } : {}),
    locationId,
    pinId,
});

export const allOf = (...all: Condition[]): Condition => ({ all });
export const anyOf = (...any: Condition[]): Condition => ({ any });
export const notYet = (not: Condition): Condition => ({ not });
