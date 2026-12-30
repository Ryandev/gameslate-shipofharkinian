import { Bytes } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { foughtOnly } from '../zelda/enemy-health.js';
import type { ListedActor } from '../zelda/live.js';
import { MM_FORMS, mmHealthRule } from './enemy-health.js';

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

const listedAs = (id: number, params: number, flags = 0): ListedActor => ({
    actor: { id: `${id}_${params}`, label: 'x', x: 0, y: 0, z: 0, headingDeg: 0 },
    id,
    params,
    flags,
    at: 0n,
    bytes: new Bytes(new Uint8Array(1)),
});

const ACTOR_IDS = 0x300;
/* enough to meet a trusted form of every actor */
const PARAMS = 0x100;

describe('MM-35: the enemies whose full health is the one noted', () => {
    it('are those whose health is set in their Init', () => {
        const noted: number[] = [];
        for (let id = 0; id < ACTOR_IDS; id++) {
            const rules = Array.from({ length: PARAMS }, (_, params) =>
                mmHealthRule(listedAs(id, params), { hintId: 0 }),
            );
            if (rules.some(rule => rule?.full === 'recorded')) noted.push(id);
        }
        expect(noted).toEqual([...SET_IN_INIT.keys()]);
    });
});

/* every actor of each boss's fight, by its params: the enums of 2Ship's z_boss_01, 02, 03 and 07,
 * z_boss_hakugin and z_en_knight at 4.0.2 */
const FIGHTS: [string, number, { fought: number[]; parts: number[] }][] = [
    ['Odolwa', 0x0129, { fought: [0], parts: [10, 35] }],
    ['Goht', 0x01dd, { fought: [0], parts: [] }],
    ['Gyorg', 0x012b, { fought: [0], parts: [35] }],
    ['the two Twinmolds', 0x012a, { fought: [0, 35], parts: [100, 200] }],
    ['Igos du Ikana and his two knights', 0x0115, { fought: [0, 35], parts: [100, 200, 201, 202] }],
    ['Majora, the four remains not yet off the walls', 0x012f, { fought: [0, 10, 20, 30], parts: [11, 21, 100, 101, 150, 180, 200, 201, 202, 203] }],
];

describe('MM-205: one mark for each thing a boss’s fight is with', () => {
    it.each(FIGHTS)('%s', (_, id, { fought, parts }) => {
        const listed = [...fought, ...parts].map(params => listedAs(id, params));
        expect(foughtOnly(listed, MM_FORMS).map(e => e.params)).toEqual(fought);
    });

    it('MM-211: Majora’s remains are marked once Link can aim at them, and no other part ever is', () => {
        const AIMED_AT = 1;
        const flying = [200, 201, 202, 203, 204, 199, 100, 21].map(params => listedAs(0x012f, params, AIMED_AT | 0x30));
        expect(foughtOnly(flying, MM_FORMS).map(e => e.params)).toEqual([200, 201, 202, 203]);
        const waiting = [200, 201, 202, 203].map(params => listedAs(0x012f, params, 0x30));
        expect(foughtOnly(waiting, MM_FORMS)).toEqual([]);
    });
});
