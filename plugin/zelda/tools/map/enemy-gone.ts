import type { Condition } from '@mabelguide/sdk';
import {
    mmSavedRoomClearedBy,
    mmSavedSwitchSetBy,
    mmWeekEvent,
    MM_SAVED_SWITCH_FLAGS,
    OOT_SAVED_SWITCH_FLAGS,
    ootRoomClearedBy,
    ootSwitchSetBy,
} from '../../live.js';
import { MM_ACTOR_ID_MASK } from './scene-commands.js';
import type { ActorSpawn } from './scene-commands.js';

/*
 * When an enemy pin's enemy won't be there, by each game's own rules. In both, Actor_Spawn spawns no
 * ACTORCAT_ENEMY actor in a room whose clear flag is set; an actor of another category stays unless
 * its own code asks.
 */

const OOT_EN_IK = 0x0113;
/*
 * Pinned enemies whose actor isn't in ACTORCAT_ENEMY (their InitVars in SoH 9.1.2's source), so a
 * cleared room doesn't stop them spawning: Leever (MISC), Dark Link and the Iron Knuckle (BOSS; the
 * Iron Knuckle has its own rule), Blade Trap (BG), Flying Pot (PROP), Skullwalltula (NPC).
 */
const OOT_PINNED_NOT_ENEMY_CATEGORY: ReadonlySet<number> = new Set([
    0x001c, 0x0033, 0x0080, OOT_EN_IK, 0x011d, 0x0095,
]);

/**
 * An Iron Knuckle (EnIk_Init) with a switch flag in its params' high byte is gone once that flag is
 * set (it sets it as it dies); without one, one that isn't Nabooru (params 0) goes with the room's
 * clear flag. Undefined: always there.
 */
export function ootEnemyGoneWhen(scene: number, room: number, a: ActorSpawn): Condition | undefined {
    if (a.id === OOT_EN_IK) {
        const flag = (a.params >> 8) & 0xff;
        if (flag !== 0xff) return flag < OOT_SAVED_SWITCH_FLAGS ? ootSwitchSetBy(scene, flag) : undefined;
        return (a.params & 0xff) !== 0 ? ootRoomClearedBy(scene, room) : undefined;
    }
    return OOT_PINNED_NOT_ENEMY_CATEGORY.has(a.id) ? undefined : ootRoomClearedBy(scene, room);
}

const MM_EN_BIGOKUTA = 0x01a8;
/*
 * Majora's pinned enemies whose actor isn't in ACTORCAT_ENEMY (their ActorProfile in 2 Ship 2
 * Harkinian 4.0.2's source) and which spawn whatever its clear flag: Skullwalltula, the Gerudo
 * Pirates, their Leader and the Deku Guard (NPC), Flying Pot and Blade Trap (PROP),
 * Igos du Ikana and his men (BOSS, who ask it only how to begin). The Gekkos (BOSS) and the Wolfos
 * (PROP) do ask, and go with their room; so does the first Gekko's Snapper, which the Gekko spawns.
 */
const MM_PINNED_NOT_CLEARED: ReadonlySet<number> = new Set([
    0x0050, 0x009f, 0x00fa, 0x021e, 0x017a, 0x008d, 0x0103, 0x0115,
]);

/* EnBigokuta_Init: gone once Woodfall Temple is cleared (WEEKEVENTREG_CLEARED_WOODFALL_TEMPLE), or
 * its own switch flag (its params, 0xff for none) is set */
function bigOctoGoneWhen(scene: number, flag: number): Condition {
    const woodfallCleared = mmWeekEvent(20, 0x02);
    return flag < MM_SAVED_SWITCH_FLAGS
        ? { any: [woodfallCleared, mmSavedSwitchSetBy(scene, flag)] }
        : woodfallCleared;
}

const MM_EN_BSB = 0x028f;
/* Captain Keeta doesn't come back once he is beaten (EnBsb_Init, WEEKEVENTREG_23_04) */
const KEETA_BEATEN = mmWeekEvent(23, 0x04);
/*
 * Enemies that set a switch flag of their own as they die and don't come back once it's set (each
 * one's Init): the bits of their params that name it, and the value for none.
 */
const MM_OWN_SWITCH: ReadonlyMap<number, { shift: number; mask: number; none: number }> = new Map([
    [0x0024, { shift: 0, mask: 0x3f, none: 0x3f }] /* Skulltula */,
    [0x0184, { shift: 6, mask: 0x7f, none: 0x7f }] /* Eyegore */,
    [0x0208, { shift: 8, mask: 0xff, none: 0xff }] /* Big Poe */,
    [0x021d, { shift: 6, mask: 0x7f, none: 0x7f }] /* Fighter Pirate */,
]);

function ownSwitchSetBy(scene: number, id: number, params: number): Condition | undefined {
    const own = MM_OWN_SWITCH.get(id);
    if (!own) return undefined;
    const flag = (params >> own.shift) & own.mask;
    return flag !== own.none && flag < MM_SAVED_SWITCH_FLAGS ? mmSavedSwitchSetBy(scene, flag) : undefined;
}

/** Undefined: always there. The Song of Time unsets every room's clear flag, so the enemies are back. */
export function mmEnemyGoneWhen(scene: number, room: number, a: ActorSpawn): Condition | undefined {
    const id = a.id & MM_ACTOR_ID_MASK;
    if (id === MM_EN_BIGOKUTA) return bigOctoGoneWhen(scene, a.params);
    if (id === MM_EN_BSB) return KEETA_BEATEN;
    if (MM_PINNED_NOT_CLEARED.has(id)) return undefined;
    const cleared = mmSavedRoomClearedBy(scene, room);
    const own = ownSwitchSetBy(scene, id, a.params);
    return own ? { any: [cleared, own] } : cleared;
}
