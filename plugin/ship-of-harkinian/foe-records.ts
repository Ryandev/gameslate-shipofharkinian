import type { Condition } from '@gameslate/sdk';
import { SOH_BEATEN_KINDS, type SohBeatenKind } from './offsets.js';

/*
 * What the save says of the enemies met: Ship of Harkinian counts each kind beaten in the file, and the game
 * marks each area of the world map as Link first comes to it. A cartridge build reads neither, and a condition
 * on a set that isn't there is unknown, which the app takes for "met"; so the decoder says with a flag whether
 * they were read, and everything that names an enemy or an area by them asks it too.
 */
export const BEATEN_SET = 'beaten';
export const WORLD_AREAS_SET = 'worldAreas';
export const FOES_COUNTED_FLAG = 'foes_counted';

const bitOf = (set: string, bit: number): Condition => ({ bit: { set, index: bit >> 3, mask: 1 << (bit & 7) } });

/** At least one of a kind beaten in this file. */
export const beaten = (kind: SohBeatenKind): Condition => bitOf(BEATEN_SET, SOH_BEATEN_KINDS.indexOf(kind));

/** An area of the world map been to, by its bit (the scene's own command sets it, z_scene.c). */
export const worldAreaReached = (bit: number): Condition => bitOf(WORLD_AREAS_SET, bit);
