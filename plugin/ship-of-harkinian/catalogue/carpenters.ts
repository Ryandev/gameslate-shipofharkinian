import type { PinRule } from '@mabelguide/sdk';
import { ootEventChkInf } from '../../zelda/live.js';

/* each carpenter's pin in the Thieves' Hideout, and which of the four he is: the last two bits of his params, and the
 * event that says he is free (z_en_daiku.c, EVENTCHKINF_CARPENTERS_FREE) */
const CELLS = [
    ['act_r2_5', 0],
    ['act_r4_8', 1],
    ['act_r5_6', 2],
    ['act_r1_8', 3],
] as const;
const FIRST_FREE = 0x90;

/** A carpenter who has been let out is gone from his cell. */
export const FREED_CARPENTERS: PinRule[] = CELLS.map(([id, who]) => ({
    id: `carpenter_${who}_freed`,
    match: { at: 'thieves_hideout', ids: [id] },
    hiddenWhen: ootEventChkInf(FIRST_FREE + who),
}));
