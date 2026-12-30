import type { Condition, MapLandmark } from '@mabelguide/sdk';
import { mmWeekEvent } from '../zelda/live.js';
import type { BossLair } from '../zelda/tools/map/boss-pins.js';
import { PIN_CATEGORIES } from './pin-categories.js';

/*
 * Each boss's pin in its lair. The temple's cleared week event is the game's own record of the win,
 * which each boss's Init asks before it stands there (2 Ship 2 Harkinian 4.0.2). The Song of Time
 * brings the boss back and unsets it; its remains, kept, still say Link has met it. Majora sets
 * nothing, so its pin is never ticked.
 */

/* a randomizer may hand Link any boss's remains */
const AS_MADE: Condition = { variant: 'vanilla' };

interface MmBoss extends BossLair {
    won?: { cleared: Condition; remains: string };
}

export const MM_BOSS_LAIRS: Readonly<Record<string, MmBoss>> = {
    odolwas_lair: { actorId: 0x129, won: { cleared: mmWeekEvent(20, 0x02), remains: 'remains_odolwa' } },
    gohts_lair: { actorId: 0x1dd, won: { cleared: mmWeekEvent(33, 0x80), remains: 'remains_goht' } },
    gyorgs_lair: { actorId: 0x12b, won: { cleared: mmWeekEvent(55, 0x80), remains: 'remains_gyorg' } },
    twinmolds_lair: { actorId: 0x12a, won: { cleared: mmWeekEvent(52, 0x20), remains: 'remains_twinmold' } },
    majoras_lair: { actorId: 0x12f },
};

/** What a lair's boss pin says of the fight: its name waits until Link has stood in the lair. */
export function mmBossStatus(locationId: string): Pick<MapLandmark, 'category' | 'revealWhen' | 'collectedBy'> {
    const boss = MM_BOSS_LAIRS[locationId];
    if (!boss) throw new Error(`${locationId} is no boss's lair`);
    const { won } = boss;
    return {
        category: PIN_CATEGORIES.bosses,
        revealWhen: { any: [{ at: locationId }, ...(won ? [won.cleared, { all: [AS_MADE, { has: won.remains }] }] : [])] },
        ...(won ? { collectedBy: won.cleared } : {}),
    };
}
