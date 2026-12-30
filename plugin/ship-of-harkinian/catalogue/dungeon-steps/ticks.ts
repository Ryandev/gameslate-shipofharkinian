import type { Condition, Walkthrough } from '@mabelguide/sdk';
import { OOT_BOSS_KEY_BIT, ootChestCollectedBy, ootDungeonItemHeld, ootRoomEnteredBy, ootSwitchSetBy } from '../../../zelda/live.js';

/*
 * What ticks a dungeon's steps, room by room (OOT-196). A step ends on what it finds, so its pin is still to be
 * opened while it is next: its chests, all of them, or the first later moment that can't come without them. The
 * numbers are each chest's and each lock's own (`dungeon-steps-archive.test.ts` reads them off the player's archive).
 */

export type Step = Walkthrough['chapters'][number]['steps'][number];

/** Chests opened, every one, or `later`: a lock those keys are spent on, or a thing found beyond it. */
export const foundIn = (scene: number, chests: readonly number[], ...later: Condition[]): Condition => ({
    any: [{ all: chests.map(flag => ootChestCollectedBy(scene, flag)) }, ...later],
});

export const lockOpened = (scene: number, flag: number): Condition => ootSwitchSetBy(scene, flag);
export const bossKeyOf = (scene: number): Condition => ootDungeonItemHeld(scene, OOT_BOSS_KEY_BIT);
/** A switch the save keeps (below 0x20), whatever set it: a torch, a fallen statue, a barrier cut down. */
export const switchSet = ootSwitchSetBy;
/** A room only reached by what the step says: the save keeps every room entered in a dungeon. */
export const roomReached = ootRoomEnteredBy;
