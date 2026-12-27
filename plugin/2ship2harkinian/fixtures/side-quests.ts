import type { GameState } from '@gameslate/sdk';
import { decodeTwoShipSnapshot } from '../decode.js';
import { mmSnapshot } from './snapshots.js';

/* For tests: a moment of the three days, as the pack's own decoder reads it, and where each thing to do is then (MM-180). */

/** a day of the cycle and a clock; after midnight is still that day's night */
export type Clock = readonly [day: 1 | 2 | 3, hour: number, minute: number];
export interface Moment {
    at?: Clock;
    has?: readonly string[];
    week?: ReadonlyArray<readonly [index: number, mask: number]>;
    counters?: Readonly<Record<string, number>>;
    place?: string;
    /** a randomizer's file */
    moved?: boolean;
}

/** Everyone in the notebook, and the mountains seen. */
export const EVERYONE_MET = [[66, 0xff], [67, 0xff], [68, 0x0f], [0, 0x20]] as const;

const NONE_YET = {
    fairiesWoodfall: 0,
    fairiesSnowhead: 0,
    fairiesGreatBay: 0,
    fairiesStoneTower: 0,
    swampSkulltulas: 0,
    oceanSkulltulas: 0,
};

export function momentOf({ at = [1, 12, 0], has = [], week = [], counters = {}, place, moved }: Moment): GameState {
    const [day, hour, minute] = at;
    const weekEventReg = Array<number>(100).fill(0);
    for (const [i, mask] of week) weekEventReg[i] = (weekEventReg[i] ?? 0) | mask;
    const state = decodeTwoShipSnapshot({
        ...mmSnapshot(),
        isFirstCycle: 0,
        day,
        isNight: hour >= 6 && hour < 18 ? 0 : 1,
        saveType: moved ? 1 : 0,
        weekEventReg,
    });
    return {
        ...state,
        ...(place ? { locationId: place } : {}),
        inventory: ['song_healing', ...has],
        counters: { ...state.counters, ...NONE_YET, clockMinutes: hour * 60 + minute, ...counters },
    };
}

/* week events by the decomp's names: PROMISED_MIDNIGHT_MEETING, LETTER_TO_KAFEI_SENT_IN_TIME, DEFENDED_AGAINST_ALIENS,
 * RECEIVED_PENDANT_OF_MEMORIES, RECEIVED_PRIORITY_MAIL, ESCAPED_SAKONS_HIDEOUT */
const PROMISED = [50, 0x08] as const;
const LETTER = [91, 0x04] as const;
const MET_LATE = [50, 0x20] as const; // HAD_MIDNIGHT_MEETING
const DEFENDED = [22, 0x01] as const;
const PENDANT = [50, 0x80] as const;
const MAIL = [80, 0x10] as const;
const ESCAPED = [51, 0x20] as const;

/**
 * event · the moment · where Show on map goes. The hours are the actors' own schedules, checked against the
 * half days each is listed for (`side-pins-archive.test.ts`).
 */
export const NOTEBOOK_TIMES: ReadonlyArray<readonly [event: string, moment: Moment, goes: string]> = [
    ['kafeis_mask_aroma', { at: [1, 10, 0] }, 'mayors_residence/act_r2_0'],
    ['kafeis_mask_aroma', { at: [2, 19, 59] }, 'mayors_residence/act_r2_0'],
    ['anju_inn_key', { at: [1, 13, 50] }, 'stock_pot_inn/act_r0_19'],
    ['anju_inn_key', { at: [1, 16, 9] }, 'stock_pot_inn/act_r0_19'],
    ['anju_kafei_talk', { at: [1, 14, 18] }, 'stock_pot_inn/act_r0_19'],
    ['anju_kafei_talk', { at: [1, 19, 59] }, 'stock_pot_inn/act_r0_19'],
    ['anju_midnight_letter', { at: [1, 23, 30], week: [PROMISED] }, 'stock_pot_inn/kitchen'],
    ['anju_midnight_letter', { at: [1, 5, 0], week: [PROMISED] }, 'stock_pot_inn/kitchen'],
    ['romani_practice', { at: [1, 6, 0] }, 'romani_ranch/act_r0_5'],
    ['romani_practice', { at: [1, 17, 59] }, 'romani_ranch/act_r0_5'],
    ['romani_aliens', { at: [1, 2, 30] }, 'romani_ranch/ex_3'],
    ['sakon_robbery', { at: [1, 0, 0] }, 'north_clock_town/act_r0_1'],
    ['sakon_robbery', { at: [1, 0, 19] }, 'north_clock_town/act_r0_1'],
    ['kamaro_dance', { at: [1, 0, 0] }, 'termina_field/act_r0_212'],
    ['kamaro_dance', { at: [3, 5, 0] }, 'termina_field/act_r0_212'],
    ['guru_guru_laundry', { at: [1, 20, 0] }, 'laundry_pool/act_r0_12'],
    ['guru_guru_laundry', { at: [2, 5, 0] }, 'laundry_pool/act_r0_12'],
    ['cucco_shack_grog', { at: [1, 6, 0] }, 'cucco_shack/act_r0_10'],
    ['cucco_shack_grog', { at: [3, 19, 0] }, 'cucco_shack/act_r0_10'],
    ['gorman_horse_race', { at: [1, 12, 0] }, 'gorman_track/act_r0_0'],
    ['gorman_horse_race', { at: [3, 12, 0] }, 'gorman_track/act_r0_0'],
    ['mountain_smithy_gilded', { at: [1, 12, 0], has: ['razor_sword'] }, 'mountain_smithy/act_r0_2'],
    ['mountain_smithy_gilded', { at: [3, 12, 0] }, 'mountain_smithy/act_r0_2'],
    ['kafei_pendant_day2', { at: [2, 15, 10], week: [MET_LATE, LETTER] }, 'laundry_pool/ex_3'],
    ['kafei_pendant_day2', { at: [2, 21, 59], week: [MET_LATE, LETTER] }, 'laundry_pool/ex_3'],
    ['cremia_milk_escort', { at: [2, 18, 0], week: [DEFENDED] }, 'romani_ranch/milk_wagon'],
    ['milk_bar_gorman_troupe', { at: [1, 22, 0] }, 'milk_bar/act_r0_2'],
    ['milk_bar_gorman_troupe', { at: [2, 4, 0] }, 'milk_bar/act_r0_2'],
    ['day3_curiosity_and_sakon', { at: [3, 13, 0], week: [PENDANT] }, 'curiosity_shop/act_r1_0'],
    ['day3_curiosity_and_sakon', { at: [3, 14, 0], week: [PENDANT, MAIL] }, 'ikana_canyon/act_r4_9'],
    ['day3_curiosity_and_sakon', { at: [3, 18, 30], week: [PENDANT] }, 'ikana_canyon/act_r4_9'],
    ['day3_curiosity_and_sakon', { at: [3, 19, 5], week: [PENDANT, MAIL], place: 'sakons_hideout' }, 'sakons_hideout/act_r1_1'],
    ['day3_curiosity_and_sakon', { at: [3, 4, 0], week: [PENDANT, MAIL, ESCAPED] }, 'stock_pot_inn/act_r2_11'],
];

const FAIRY = [8, 0x80] as const;
const SWAMP = [1, 0x01] as const;
const COAST = [1, 0x08] as const;

/** quest · what Link has and has done · where Show on map goes (undefined: no button) */
export const SIDE_QUEST_STATES: ReadonlyArray<readonly [quest: string, when: string, state: Moment, goes: string | undefined]> = [
    ['fairy_clock_town', 'by day', {}, 'south_clock_town/ex_7'],
    ['fairy_clock_town', 'by day, at the pool', { place: 'laundry_pool' }, undefined],
    ['fairy_clock_town', 'by night', { at: [1, 20, 0] }, 'south_clock_town/ex_3'],
    ['fairy_clock_town', 'by night, in the east', { at: [2, 20, 0], place: 'east_clock_town' }, undefined],
    ['fairy_clock_town', 'by night, at the pool', { at: [3, 20, 0], place: 'laundry_pool' }, 'south_clock_town/ex_3'],
    ['fairy_clock_town', 'the fairy with him', { week: [FAIRY] }, 'north_clock_town/ex_4'],
    ['fairy_clock_town', 'things moved', { moved: true }, undefined],
    ['fairy_clock_town', 'done', { has: ['great_fairys_mask'] }, undefined],
    ['fairy_woodfall', 'some short', { has: ['song_sonata'] }, 'woodfall/act_r0_23'],
    ['fairy_woodfall', 'one caught', { counters: { fairiesWoodfall: 1 } }, 'woodfall/act_r0_23'],
    ['fairy_woodfall', 'in the temple', { has: ['song_sonata'], place: 'woodfall_temple' }, undefined],
    ['fairy_woodfall', 'all of them', { has: ['song_sonata'], counters: { fairiesWoodfall: 15 } }, 'woodfall/ex_3'],
    ['fairy_woodfall', 'things moved, some short', { moved: true }, undefined],
    ['fairy_woodfall', 'done', { week: [[23, 0x02]] }, undefined],
    ['fairy_snowhead', 'some short', { has: ['song_goron_lullaby'] }, 'snowhead/ex_2'],
    ['fairy_snowhead', 'in the temple', { place: 'snowhead_temple' }, undefined],
    ['fairy_snowhead', 'all of them', { has: ['song_goron_lullaby'], counters: { fairiesSnowhead: 15 } }, 'snowhead/ex_3'],
    ['fairy_great_bay', 'some short', { has: ['song_new_wave'] }, 'zora_cape/act_r0_51'],
    ['fairy_great_bay', 'in the temple', { place: 'great_bay_temple' }, undefined],
    ['fairy_great_bay', 'all of them', { has: ['song_new_wave'], counters: { fairiesGreatBay: 15 } }, 'zora_cape/ex_6'],
    ['fairy_stone_tower', 'some short', { has: ['song_elegy'] }, 'stone_tower/ex_2'],
    ['fairy_stone_tower', 'in the temple', { place: 'stone_tower_temple' }, undefined],
    ['fairy_stone_tower', 'in it upside down', { place: 'stone_tower_temple_inverted' }, undefined],
    ['fairy_stone_tower', 'all of them', { has: ['song_elegy'], counters: { fairiesStoneTower: 15 } }, 'ikana_canyon/ex_9'],
    ['spider_swamp', 'some short', { week: [SWAMP] }, 'southern_swamp/ex_9'],
    ['spider_swamp', 'inside', { week: [SWAMP], place: 'swamp_spider_house' }, undefined],
    ['spider_swamp', 'done', { counters: { swampSkulltulas: 30 } }, undefined],
    ['spider_ocean', 'some short', { week: [COAST] }, 'great_bay_coast/ex_9'],
    ['spider_ocean', 'inside', { week: [COAST], place: 'oceanside_spider_house' }, undefined],
    ['spider_ocean', 'done', { counters: { oceanSkulltulas: 30 } }, undefined],
];
