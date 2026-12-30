import type { Condition, RowPin } from '@mabelguide/sdk';
import { ootEventChkInf } from '../../zelda/live.js';
import { heldOrRecorded, NOT_MOVED } from '../../zelda/moved.js';
import { allOf, anyOf, notYet, pinAt } from '../../zelda/side-row.js';
import type { MASK_SHOP, TRADE_SEQUENCE } from './items.js';
import { GREAT_FAIRY_MET, STONES_HELD, TIME_SKIPPED } from './reveals.js';

/*
 * Where each side quest's next part is (OOT-170). Who wants what, and which event says it is done, is read from
 * zeldaret/oot's actors and checked against Ship of Harkinian 9.3.3's (facts only); the places are the map's own. Where a file's things are moved, only what is still wanted, freed or won
 * there is pointed at.
 */

const has = (id: string): Condition => ({ has: id });

/* his daughter is at the ranch, by day, only once he is home from the castle; till then she waits for him there
 * (z_en_ma1.c) */
const TALON_HOME = ootEventChkInf(0x14);
/* EVENTCHKINF_TALON_WOKEN_IN_CASTLE, _RETURNED_FROM_CASTLE, _WOKEN_IN_KAKARIKO */
const TALON_MET = anyOf(ootEventChkInf(0x13), TALON_HOME);
const TALON_AWAKE = ootEventChkInf(0x6a);

const atCuccoLady = (when: Condition) => pinAt('kakariko_village', 'act_r0_31', when);
const atTalon = (when: Condition) => pinAt('kakariko_houses', 'act_r0_2', when);
const atBiggoron = (when: Condition) => pinAt('death_mountain_trail', 'biggoron', when);

type TradeId = (typeof TRADE_SEQUENCE)[number]['id'];

/* who wants each thing, and when: her cucco goes back to the lady who gave it, once it has woken him */
const TRADE_WANTED_BY: Record<TradeId, readonly RowPin[]> = {
    pocket_egg: [atTalon(allOf(has('pocket_egg'), TALON_MET))],
    pocket_cucco: [
        atCuccoLady(allOf(has('pocket_cucco'), TALON_AWAKE)),
        atTalon(allOf(has('pocket_cucco'), TALON_MET, notYet(TALON_AWAKE))),
    ],
    cojiro: [pinAt('lost_woods', 'carpenters_son', has('cojiro'))],
    odd_mushroom: [pinAt('grannys_potion_shop', 'act_r0_0', has('odd_mushroom'))],
    odd_potion: [pinAt('lost_woods', 'kokiri_girl', has('odd_potion'))],
    poachers_saw: [pinAt('gerudo_valley', 'carpenter_boss', has('poachers_saw'))],
    broken_gorons_sword: [atBiggoron(has('broken_gorons_sword'))],
    prescription: [pinAt('zoras_domain', 'act_r0_1', has('prescription'))],
    eyeball_frog: [pinAt('lakeside_laboratory', 'act_r0_0', has('eyeball_frog'))],
    eyedrops: [atBiggoron(has('eyedrops'))],
    claim_check: [atBiggoron(has('claim_check'))],
};

const TRADE_IDS = Object.keys(TRADE_WANTED_BY);

export const TRADE_PINS: RowPin[] = [
    ...Object.values(TRADE_WANTED_BY).flat().reverse(),
    /* nothing in hand yet: she gives the first */
    atCuccoLady(allOf(NOT_MOVED, TIME_SKIPPED, notYet({ any: TRADE_IDS.map(has) }))),
];

/* z_en_mm.c: he runs for a child who holds all three stones, and for no grown Link */
export const RUNNING_MAN_THERE = allOf(STONES_HELD, { flag: 'age_child' });

type MaskId = Exclude<(typeof MASK_SHOP)[number]['id'], 'mask_of_truth'>;

const MASK_BUYERS: Record<MaskId, RowPin> = {
    keaton_mask: pinAt('kakariko_village', 'act_r0_7', has('keaton_mask')),
    skull_mask: pinAt('lost_woods', 'act_r9_0', has('skull_mask')),
    spooky_mask: pinAt('graveyard', 'act_r1_0', has('spooky_mask')),
    bunny_hood: pinAt('hyrule_field', 'running_man', allOf(has('bunny_hood'), RUNNING_MAN_THERE)),
};

/* no mask in hand: one to fetch, or one to pay for */
export const MASK_PINS: RowPin[] = [
    ...Object.values(MASK_BUYERS),
    pinAt('happy_mask_shop', 'act_r0_0', notYet({ any: Object.keys(MASK_BUYERS).map(has) })),
];

/* the race's man is not named before he is met, nor that there is one before Link is grown */
export const EPONA_PINS: RowPin[] = [
    pinAt('lon_lon_ranch', 'horse_rides', allOf(has('song_epona'), TIME_SKIPPED)),
    pinAt('lon_lon_ranch', 'act_r0_14', allOf(NOT_MOVED, notYet(has('song_epona')), TALON_HOME)),
    pinAt('hyrule_castle', 'act_r0_14', allOf(NOT_MOVED, notYet(has('song_epona')), notYet(TALON_HOME))),
];

/* each carpenter's cell, by the flag his freeing sets (EVENTCHKINF_CARPENTER_n_RESCUED, n his params & 3) */
const CELLS: ReadonlyArray<readonly [flag: number, pinId: string]> = [
    [0x90, 'act_r2_5'],
    [0x91, 'act_r4_8'],
    [0x92, 'act_r5_6'],
    [0x93, 'act_r1_8'],
];
const CARPENTERS_FREED: Condition = { all: CELLS.map(([flag]) => ootEventChkInf(flag)) };
/** the first half of that quest, as its own step has it */
export const CARD_WON = heldOrRecorded(has('gerudo_card'), CARPENTERS_FREED);
export const TRAINING_PINS: RowPin[] = [
    pinAt('gerudos_fortress', 'ex_15', CARD_WON),
    ...CELLS.map(([flag, pinId]) => pinAt('thieves_hideout', pinId, notYet(ootEventChkInf(flag)))),
];

export const FIRE_ARROWS_PINS: RowPin[] = [pinAt('lake_hylia', 'sunrise_spot', allOf(NOT_MOVED, TIME_SKIPPED))];

/** the first scale, or the record of the diving game that gives it (0x38) */
export const DIVING_WON = heldOrRecorded(anyOf(has('silver_scale'), has('golden_scale')), ootEventChkInf(0x38));
/* the fish that wins the second bites for a grown Link alone, which the row can't say sooner */
export const SCALE_PINS: RowPin[] = [
    pinAt('fishing_pond', 'fishing', allOf(NOT_MOVED, DIVING_WON, TIME_SKIPPED)),
    pinAt('zoras_domain', 'act_r0_8', notYet(DIVING_WON)),
];

export const SUN_SONG_PINS: RowPin[] = [pinAt('graveyard', 'ex_7')];
export const STORMS_SONG_PINS: RowPin[] = [pinAt('windmill_dampes_grave', 'act_r6_4', TIME_SKIPPED)];

/* the way in says Great Fairy, so it waits for the first of them */
export const SPELL_PINS = {
    dins_fire: [pinAt('hyrule_castle', 'ex_3', allOf(NOT_MOVED, GREAT_FAIRY_MET))],
    farores_wind: [pinAt('zoras_fountain', 'ex_5', allOf(NOT_MOVED, GREAT_FAIRY_MET))],
    nayrus_love: [pinAt('desert_colossus', 'ex_5', allOf(NOT_MOVED, GREAT_FAIRY_MET, TIME_SKIPPED))],
} satisfies Record<string, RowPin[]>;
