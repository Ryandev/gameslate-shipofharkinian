import { Bytes } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { mmHealthRule } from './enemy-health.js';

/*
 * 2Ship notes an actor's full health straight after its Init, so the note is right only for one
 * whose Init sets its health: one set later is noted at the default 8. Here is where its source at 4.0.2 sets the
 * health of each enemy whose note is trusted. An enemy new to the rules fails the test until its
 * code has been read: set in Init, it goes in this table; set later, its rule gives its own number.
 * It checks actors, not their forms: read a form added to one already here too.
 */
const SET_IN_INIT: ReadonlyMap<number, string> = new Map([
    [0x0007, 'EnPametfrog_Init'],
    [0x0008, 'EnOkuta_Init'],
    [0x000a, 'EnWallmas_Init'],
    [0x000b, 'EnDodongo_Init'],
    [0x000c, 'EnFirefly_Init'],
    [0x0012, 'EnTite_Init'],
    [0x0014, 'EnPeehat_Init'],
    [0x0019, 'EnDinofos_Init'],
    [0x0032, 'EnAm_Init'],
    [0x0033, 'EnDekubaba_Init'],
    [0x003b, 'EnDekunuts_Init'],
    [0x003c, 'EnBbfall_Init'],
    [0x003e, 'EnBb_Init'],
    [0x0043, 'EnDeath_Init'],
    [0x004a, 'EnFloormas_Init'],
    [0x004c, 'EnRd_Init'],
    [0x0050, 'EnSw_Init'],
    [0x0064, 'EnSb_Init'],
    [0x0065, 'EnBigslime_Init'],
    [0x006c, 'EnRr_Init'],
    [0x0084, 'EnIk_Init'],
    [0x008f, 'EnFz_Init'],
    [0x00ec, 'EnWf_Init'],
    [0x00ed, 'EnSkb_Init'],
    [0x00f1, 'EnCrow_Init'],
    [0x0109, 'EnGrasshopper_Init'],
    [0x0113, 'EnJso_Init'],
    [0x0115, 'EnKnight_Init'],
    [0x0129, 'Boss01_Init'],
    [0x012a, 'Boss02_Init'],
    [0x012b, 'Boss03_Init'],
    [0x012c, 'Boss04_Init'],
    [0x012d, 'Boss05_Init'],
    /* the remains' 5 by 2Ship's own note, their intro sets it later */
    [0x012f, 'Boss07_Init'],
    [0x014a, 'EnSlime_Init'],
    [0x014b, 'EnPr_Init'],
    [0x015b, 'EnBat_Init'],
    [0x015d, 'EnWiz_Init'],
    [0x0180, 'EnPr2_Init'],
    [0x0182, 'EnJso2_Init'],
    [0x0184, 'EnEgol_Init'],
    [0x01ba, 'EnKame_Init'],
    [0x01dd, 'BossHakugin_Init'],
    [0x01e6, 'EnSnowman_Init'],
    [0x01e8, 'EnPoSisters_Init'],
    [0x01e9, 'EnPp_Init'],
    [0x01f3, 'EnPoh_Init'],
    [0x0206, 'EnDragon_Init'],
    [0x0208, 'EnBigpo_Init'],
    [0x0216, 'EnNeoReeba_Init'],
    [0x021d, 'EnKaizoku_Init'],
    [0x0235, 'EnRailgibud_Init'],
    [0x028f, 'EnBsb_Init'],
    [0x0291, 'EnThiefbird_Init'],
]);

const ACTOR_IDS = 0x300;
/* enough to meet a trusted form of every actor */
const PARAMS = 0x100;

describe('MM-35: the enemies whose full health is the one noted', () => {
    it('are those whose health is set in their Init', () => {
        const noted: number[] = [];
        const bytes = new Bytes(new Uint8Array(1));
        for (let id = 0; id < ACTOR_IDS; id++) {
            const rules = Array.from({ length: PARAMS }, (_, params) =>
                mmHealthRule({ id, params, bytes }, { hintId: 0 }),
            );
            if (rules.some(rule => rule?.full === 'recorded')) noted.push(id);
        }
        expect(noted).toEqual([...SET_IN_INIT.keys()]);
    });
});
