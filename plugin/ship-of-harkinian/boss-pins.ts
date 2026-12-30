import type { Condition, MapLandmark } from '@mabelguide/sdk';
import { ootEventChkInf, ootRoomClearedBy } from '../zelda/live.js';
import { NOT_MOVED } from '../zelda/moved.js';
import type { BossLair } from '../zelda/tools/map/boss-pins.js';
import { PIN_CATEGORIES } from './pin-categories.js';

/*
 * Each boss's pin in its lair. The room's clear flag is the game's own record of the win: every
 * boss sets it as it dies and asks it before it stands there again (each one's Init, Ship of
 * Harkinian 9.1.2). Ganondorf and Ganon set none, so theirs is never ticked.
 */

interface OotBoss extends BossLair {
    /** its EVENTCHKINF_BEGAN_<X>_BATTLE, set as the fight's first scene ends; Ganon has none */
    begunFlag?: number;
    /** nothing in the save marks it beaten */
    unrecorded?: true;
}

export const OOT_BOSS_LAIRS: Readonly<Record<string, OotBoss>> = {
    deku_tree_boss: { actorId: 0x28, begunFlag: 0x70 },
    dodongos_cavern_boss: { actorId: 0x27, begunFlag: 0x71 },
    jabu_jabu_boss: { actorId: 0xba, begunFlag: 0x76 },
    forest_temple_boss: { actorId: 0x52, begunFlag: 0x72 },
    fire_temple_boss: { actorId: 0x96, begunFlag: 0x73 },
    water_temple_boss: { actorId: 0xc4, begunFlag: 0x74 },
    spirit_temple_boss: { actorId: 0xdc, begunFlag: 0x75 },
    shadow_temple_boss: { actorId: 0xe9, begunFlag: 0x77 },
    ganondorf_boss: { actorId: 0xe8, begunFlag: 0x78, unrecorded: true },
    ganon_boss: { actorId: 0x17a, unrecorded: true },
};

/* a Boss Rush starts with every fight marked begun (BossRush_InitSave) */
const begun = (flag: number): Condition => ({ all: [NOT_MOVED, ootEventChkInf(flag)] });

/** Link has stood before a lair's boss: he is there, or the save has its fight begun. */
export function bossFaced(locationId: string): Condition {
    const begunFlag = OOT_BOSS_LAIRS[locationId]?.begunFlag;
    return { any: [{ at: locationId }, ...(begunFlag === undefined ? [] : [begun(begunFlag)])] };
}

/** What a lair's boss pin says of the fight: its name waits until Link has stood in the lair. */
export function ootBossStatus(
    locationId: string,
    { scene, room }: { scene: number; room: number },
): Pick<MapLandmark, 'category' | 'revealWhen' | 'collectedBy'> {
    const boss = OOT_BOSS_LAIRS[locationId];
    if (!boss) throw new Error(`${locationId} is no boss's lair`);
    const beaten = boss.unrecorded ? undefined : ootRoomClearedBy(scene, room);
    return {
        category: PIN_CATEGORIES.bosses,
        revealWhen: {
            any: [
                { at: locationId },
                ...(boss.begunFlag === undefined ? [] : [begun(boss.begunFlag)]),
                ...(beaten ? [beaten] : []),
            ],
        },
        ...(beaten ? { collectedBy: beaten } : {}),
    };
}
