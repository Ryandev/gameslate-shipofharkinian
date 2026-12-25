import { Bytes } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { ootHealthRule } from './enemy-health.js';

/*
 * SoH notes an actor's full health straight after its Init, so the note is right only for one
 * whose Init sets its health: one set later is noted at the default 8. Here is where its source (9.1.2 and 9.3.3 alike) sets the
 * health of each enemy whose note is trusted. An enemy new to the rules fails the test until its
 * code has been read: set in Init, it goes in this table; set later, its rule gives its own number.
 * It checks actors, not their forms: read a form added to one already here too.
 */
const SET_IN_INIT: ReadonlyMap<number, string> = new Map([
    [0x0002, 'EnTest_Init'],
    [0x000d, 'EnPoh_Init'],
    [0x000e, 'EnOkuta_Init'],
    [0x0011, 'EnWallmas_Init'],
    [0x0012, 'EnDodongo_Init'],
    [0x0013, 'EnFirefly_Init'],
    [0x001b, 'EnTite_Init'],
    [0x001c, 'EnReeba_Init'],
    [0x001d, 'EnPeehat_Init'],
    [0x0025, 'EnZf_Init'],
    [0x002b, 'EnGoma_Init'],
    [0x0033, 'EnTorch2_Init'],
    [0x0034, 'EnBili_Init'],
    [0x0037, 'EnSt_InitColliders, called by EnSt_Init'],
    [0x0038, 'EnBw_Init'],
    [0x003a, 'EnEiyer_Init'],
    [0x004b, 'EnMb_Init'],
    [0x0054, 'EnAm_Init'],
    [0x0055, 'EnDekubaba_Init'],
    [0x0060, 'EnDekunuts_Init'],
    [0x0063, 'EnVali_Init'],
    [0x0069, 'EnBb_Init'],
    [0x008a, 'EnVm_Init'],
    [0x008e, 'EnFloormas_Init'],
    [0x0090, 'EnRd_Init'],
    [0x0091, 'EnPoSisters_Init'],
    [0x0095, 'EnSw_Init'],
    [0x0099, 'EnFd_Init'],
    [0x00a4, 'EnDh_Init'],
    [0x00c5, 'EnSb_Init'],
    [0x00c6, 'EnBigokuta_Init'],
    [0x00dd, 'EnRr_Init'],
    [0x00de, 'EnBa_Init'],
    [0x00ec, 'EnNy_Init'],
    [0x0113, 'func_80A74398, called by EnIk_Init'],
    [0x0121, 'EnFz_Init'],
    [0x0175, 'EnPoField_Init'],
    [0x018c, 'EnWeiyer_Init'],
    [0x0197, 'EnGeldB_Init'],
    [0x01af, 'EnWf_Init'],
    [0x01b0, 'EnSkb_Init'],
    [0x01c0, 'EnCrow_Init'],
]);

const ACTOR_IDS = 0x300;
/* enough to meet a trusted form of every actor */
const PARAMS = 0x100;

describe('OOT-37: the enemies whose full health is the one noted', () => {
    it('are those whose health is set in their Init', () => {
        const noted: number[] = [];
        const bytes = new Bytes(new Uint8Array(1));
        for (let id = 0; id < ACTOR_IDS; id++) {
            const rules = Array.from({ length: PARAMS }, (_, params) =>
                ootHealthRule({ id, params, bytes }, { naviEnemyId: 0, kingDodongoHealth: 0 }, 0),
            );
            if (rules.some(rule => rule?.full === 'recorded')) noted.push(id);
        }
        expect(noted).toEqual([...SET_IN_INIT.keys()]);
    });
});
