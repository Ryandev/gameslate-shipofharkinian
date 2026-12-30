import type { GameState } from '@mabelguide/sdk';
import { decodeTwoShipSnapshot } from '../decode.js';
import { fairiesOf } from '../fairies.js';
import { MM_TEMPLES, type Find, type Temple } from '../temples.js';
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
    /** fairies caught, whose bits the save then has */
    caught?: readonly Find[];
    /** what the smith's scene keeps of the sword he has; left out, a build that doesn't read it */
    smithy?: number;
}

type SideQuestState = readonly [quest: string, when: string, state: Moment, goes: string | undefined, whom?: string];

const SAVED_SETS = ['chests', 'collect', 'switches', 'rooms', 'dungeonItems'];
const SAVED_SET_BYTES = 0x80 * 16;

/** Those sets as a new cycle has them, with these fairies' bits struck. */
function setsWith(caught: readonly Find[]): Record<string, number[]> {
    const sets: Record<string, number[]> = Object.fromEntries(SAVED_SETS.map(s => [s, Array<number>(SAVED_SET_BYTES).fill(0)]));
    for (const { pinId, collectedBy } of caught) {
        const set = 'bit' in collectedBy ? sets[collectedBy.bit.set] : undefined;
        if (!set || !('bit' in collectedBy)) throw new Error(`${pinId} is kept in no set of the save's`);
        const { index, mask } = collectedBy.bit;
        set[index] = (set[index] ?? 0) | mask;
    }
    return sets;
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

export function momentOf({ at = [1, 12, 0], has = [], week = [], counters = {}, place, moved, caught = [], smithy }: Moment): GameState {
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
        ...(smithy === undefined ? {} : { smithyWork: smithy }),
    });
    return {
        ...state,
        ...(place ? { locationId: place } : {}),
        flagSets: { ...state.flagSets, ...setsWith(caught) },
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
const GIVEN = [51, 0x01] as const; // DELIVERED_PENDANT_OF_MEMORIES
const POSTED = [27, 0x02] as const; // DEPOSITED_LETTER_TO_KAFEI_*

/**
 * event · the moment · where Show on map goes · whom or what the built map must have there, written from what the event
 * needs and not from the pin. The hours are the actors' own schedules, checked against the
 * half days each is listed for (`side-pins-archive.test.ts`).
 */
export const NOTEBOOK_TIMES: ReadonlyArray<readonly [event: string, moment: Moment, goes: string, whom: string]> = [
    ['kafeis_mask_aroma', { at: [1, 10, 0] }, 'mayors_residence/act_r2_0', 'Madame Aroma'],
    ['kafeis_mask_aroma', { at: [2, 19, 59] }, 'mayors_residence/act_r2_0', 'Madame Aroma'],
    ['anju_inn_key', { at: [1, 13, 50] }, 'stock_pot_inn/act_r0_19', 'Anju'],
    ['anju_inn_key', { at: [1, 16, 9] }, 'stock_pot_inn/act_r0_19', 'Anju'],
    ['anju_kafei_talk', { at: [1, 14, 18] }, 'stock_pot_inn/act_r0_19', 'Anju'],
    ['anju_kafei_talk', { at: [1, 19, 59] }, 'stock_pot_inn/act_r0_19', 'Anju'],
    ['anju_midnight_letter', { at: [1, 23, 30], week: [PROMISED] }, 'stock_pot_inn/kitchen', 'Inn Kitchen'],
    ['anju_midnight_letter', { at: [1, 5, 0], week: [PROMISED] }, 'stock_pot_inn/kitchen', 'Inn Kitchen'],
    ['romani_practice', { at: [1, 6, 0] }, 'romani_ranch/act_r0_5', 'Romani'],
    ['romani_practice', { at: [1, 17, 59] }, 'romani_ranch/act_r0_5', 'Romani'],
    ['romani_aliens', { at: [1, 2, 30] }, 'romani_ranch/ex_3', 'Exit to Romani Ranch Barn'],
    ['sakon_robbery', { at: [1, 0, 0] }, 'north_clock_town/act_r0_1', 'Sakon'],
    ['sakon_robbery', { at: [1, 0, 19] }, 'north_clock_town/act_r0_1', 'Sakon'],
    ['kamaro_dance', { at: [1, 0, 0] }, 'termina_field/act_r0_212', 'Kamaro'],
    ['kamaro_dance', { at: [3, 5, 0] }, 'termina_field/act_r0_212', 'Kamaro'],
    ['guru_guru_laundry', { at: [1, 20, 0] }, 'laundry_pool/act_r0_12', 'Guru-Guru'],
    ['guru_guru_laundry', { at: [2, 5, 0] }, 'laundry_pool/act_r0_12', 'Guru-Guru'],
    ['cucco_shack_grog', { at: [1, 6, 0] }, 'cucco_shack/act_r0_10', 'Grog'],
    ['cucco_shack_grog', { at: [3, 19, 0] }, 'cucco_shack/act_r0_10', 'Grog'],
    ['gorman_horse_race', { at: [1, 12, 0] }, 'gorman_track/act_r0_0', 'Gorman Bros.'],
    ['gorman_horse_race', { at: [3, 12, 0] }, 'gorman_track/act_r0_0', 'Gorman Bros.'],
    ['mountain_smithy_gilded', { at: [1, 12, 0], has: ['razor_sword'] }, 'mountain_smithy/act_r0_2', 'Zubora'],
    ['mountain_smithy_gilded', { at: [3, 12, 0] }, 'mountain_smithy/act_r0_2', 'Zubora'],
    ['mountain_smithy_gilded', { at: [2, 12, 0], smithy: 3 }, 'mountain_smithy/act_r0_2', 'Zubora'],
    ['mountain_smithy_gilded', { at: [3, 12, 0], smithy: 5 }, 'mountain_smithy/act_r0_2', 'Zubora'],
    ['kafei_pendant_day2', { at: [1, 0, 30], week: [MET_LATE] }, 'south_clock_town/postbox', 'Postbox'],
    ['kafei_pendant_day2', { at: [2, 11, 24], week: [MET_LATE] }, 'south_clock_town/postbox', 'Postbox'],
    ['kafei_pendant_day2', { at: [2, 9, 0], week: [MET_LATE, POSTED, LETTER] }, 'laundry_pool/ex_3', "Kafei's Hideout"],
    ['kafei_pendant_day2', { at: [2, 15, 10], week: [MET_LATE, POSTED, LETTER] }, 'laundry_pool/ex_3', "Kafei's Hideout"],
    ['kafei_pendant_day2', { at: [2, 21, 59], week: [MET_LATE, POSTED, LETTER] }, 'laundry_pool/ex_3', "Kafei's Hideout"],
    ['cremia_milk_escort', { at: [2, 18, 0], week: [DEFENDED] }, 'romani_ranch/milk_wagon', 'Milk Wagon'],
    ['milk_bar_gorman_troupe', { at: [1, 22, 0] }, 'milk_bar/act_r0_2', 'Toto'],
    ['milk_bar_gorman_troupe', { at: [2, 4, 0] }, 'milk_bar/act_r0_2', 'Toto'],
    ['day3_curiosity_and_sakon', { at: [2, 16, 30], week: [PENDANT] }, 'stock_pot_inn/act_r0_19', 'Anju'],
    ['day3_curiosity_and_sakon', { at: [2, 20, 29], week: [PENDANT] }, 'stock_pot_inn/act_r0_19', 'Anju'],
    ['day3_curiosity_and_sakon', { at: [2, 20, 30], week: [PENDANT] }, 'stock_pot_inn/upstairs', 'Upstairs at the Inn'],
    ['day3_curiosity_and_sakon', { at: [2, 3, 0], week: [PENDANT] }, 'stock_pot_inn/upstairs', 'Upstairs at the Inn'],
    ['day3_curiosity_and_sakon', { at: [3, 6, 0], week: [PENDANT] }, 'stock_pot_inn/upstairs', 'Upstairs at the Inn'],
    ['day3_curiosity_and_sakon', { at: [3, 11, 59], week: [PENDANT] }, 'stock_pot_inn/upstairs', 'Upstairs at the Inn'],
    ['day3_curiosity_and_sakon', { at: [3, 13, 0], week: [PENDANT] }, 'curiosity_shop/act_r1_0', 'Curiosity Shop Man'],
    ['day3_curiosity_and_sakon', { at: [3, 18, 30], week: [PENDANT] }, 'curiosity_shop/act_r1_0', 'Curiosity Shop Man'],
    ['day3_curiosity_and_sakon', { at: [3, 21, 59], week: [PENDANT] }, 'curiosity_shop/act_r1_0', 'Curiosity Shop Man'],
    ['day3_curiosity_and_sakon', { at: [3, 19, 0], week: [PENDANT, GIVEN] }, 'curiosity_shop/act_r1_0', 'Curiosity Shop Man'],
    ['day3_curiosity_and_sakon', { at: [3, 13, 0], week: [PENDANT, GIVEN] }, 'curiosity_shop/act_r1_0', 'Curiosity Shop Man'],
    ['day3_curiosity_and_sakon', { at: [3, 14, 0], week: [PENDANT, GIVEN, MAIL] }, 'ikana_canyon/act_r4_9', 'Kafei'],
    ['day3_curiosity_and_sakon', { at: [3, 18, 30], week: [PENDANT, GIVEN] }, 'ikana_canyon/act_r4_9', 'Kafei'],
    ['day3_curiosity_and_sakon', { at: [3, 19, 5], week: [PENDANT, GIVEN, MAIL], place: 'sakons_hideout' }, 'sakons_hideout/act_r1_1', 'Kafei'],
    ['day3_curiosity_and_sakon', { at: [3, 4, 0], week: [PENDANT, GIVEN, MAIL, ESCAPED] }, 'stock_pot_inn/act_r2_11', 'Anju'],
];

/** event · how its chain went wrong · the moment: it is over till the next cycle, and nobody is pointed at. */
export const NOTEBOOK_LOST: ReadonlyArray<readonly [event: string, wrong: string, moment: Moment]> = [
    ['anju_midnight_letter', 'the meeting never promised', { at: [1, 23, 30] }],
    ['kafei_pendant_day2', 'the letter kept past the last box', { at: [2, 11, 25], week: [MET_LATE] }],
    ['kafei_pendant_day2', 'no meeting', { at: [2, 8, 0] }],
    ['cremia_milk_escort', 'the barn lost', { at: [2, 18, 0] }],
    ['cremia_milk_escort', 'the milk lost on the road', { at: [2, 18, 30], week: [DEFENDED, [52, 0x02]] }],
    ['gorman_horse_race', 'the brothers beaten off the wagon', { at: [3, 12, 0], week: [DEFENDED, [52, 0x01]] }],
    ['day3_curiosity_and_sakon', 'Kafei never seen', { at: [3, 8, 0], week: [MET_LATE, POSTED, LETTER] }],
    ['day3_curiosity_and_sakon', 'what he gave never handed on, and the mail in hand', { at: [3, 13, 0], week: [PENDANT, MAIL] }],
    ['day3_curiosity_and_sakon', 'neither given nor fetched by closing time', { at: [3, 22, 0], week: [PENDANT] }],
    ['day3_curiosity_and_sakon', 'never handed on, and out of the hideout', { at: [3, 4, 0], week: [PENDANT, MAIL, ESCAPED] }],
    ['day3_curiosity_and_sakon', 'Sakon stopped on Night 1', { at: [3, 14, 0], week: [PENDANT, GIVEN, [33, 0x08]] }],
    ['day3_curiosity_and_sakon', 'Kafei left to go in alone', { at: [3, 19, 0], week: [PENDANT, GIVEN, MAIL] }],
];

/** Each fairy of a temple in turn, those before it caught: the four of Stone Tower's that need it turned come last. */
function fairyInTurn(t: Temple): SideQuestState[] {
    const finds = [...fairiesOf(t)].sort((a, b) => Number(a.turned ?? false) - Number(b.turned ?? false));
    return finds.flatMap((f, n): SideQuestState[] => {
        const caught = finds.slice(0, n);
        const whom = f.pinId.startsWith('chest_') ? 'Stray Fairy Chest' : 'Stray Fairy';
        const to = (moment: Moment, place: string): SideQuestState => [`fairy_${t.id}`, `${n} caught`, moment, `${place}/${f.pinId}`, whom];
        const here = to({ place: t.at, caught }, t.at);
        if (!f.turned || t.inverted === undefined) return [here];
        return [here, to({ week: [IN_STONE_TOWER, IN_INVERTED], caught }, t.inverted), to({ place: t.inverted, caught }, t.inverted)];
    });
}

const FAIRY = [8, 0x80] as const;
/* ENTERED_WOODFALL_TEMPLE, _SNOWHEAD_, _STONE_TOWER_ and _STONE_TOWER_TEMPLE_INVERTED */
const IN_WOODFALL = [2, 0x40] as const;
const IN_SNOWHEAD = [2, 0x80] as const;
const IN_STONE_TOWER = [3, 0x02] as const;
const IN_INVERTED = [3, 0x04] as const;

const SWAMP = [1, 0x01] as const;
const COAST = [1, 0x08] as const;

/** quest · what Link has and has done · where Show on map goes (undefined: no button) */
export const SIDE_QUEST_STATES: readonly SideQuestState[] = [
    ['fairy_clock_town', 'by day', {}, 'south_clock_town/ex_7', 'Exit to Laundry Pool'],
    ['fairy_clock_town', 'by day, at the pool', { place: 'laundry_pool' }, undefined],
    ['fairy_clock_town', 'by night', { at: [1, 20, 0] }, 'south_clock_town/ex_3', 'Exit to East Clock Town'],
    ['fairy_clock_town', 'by night, in the east', { at: [2, 20, 0], place: 'east_clock_town' }, undefined],
    ['fairy_clock_town', 'by night, at the pool', { at: [3, 20, 0], place: 'laundry_pool' }, 'south_clock_town/ex_3', 'Exit to East Clock Town'],
    ['fairy_clock_town', 'the fairy with him', { week: [FAIRY] }, 'north_clock_town/ex_4', "Exit to Great Fairy's Fountain"],
    ['fairy_clock_town', 'things moved', { moved: true }, undefined],
    ['fairy_clock_town_anywhere', 'things moved', { moved: true }, undefined],
    ['fairy_clock_town_anywhere', 'things moved, the fairy with him', { moved: true, week: [FAIRY] }, 'north_clock_town/ex_4', "Exit to Great Fairy's Fountain"],
    ['fairy_clock_town', 'done', { has: ['great_fairys_mask'] }, undefined],
    ['fairy_woodfall', 'none, the temple not entered', { has: ['song_sonata'] }, 'woodfall/temple_way_in', 'Exit to Woodfall Temple'],
    ['fairy_woodfall', 'in the temple', { has: ['song_sonata'], place: 'woodfall_temple' }, 'woodfall_temple/fairy_s43', 'Stray Fairy'],
    ['fairy_woodfall', 'been in, and out again', { week: [IN_WOODFALL] }, 'woodfall_temple/fairy_s43', 'Stray Fairy'],
    ['fairy_woodfall', 'all of them', { has: ['song_sonata'], counters: { fairiesWoodfall: 15 } }, 'woodfall/ex_3', "Exit to Great Fairy's Fountain"],
    ['fairy_woodfall', 'things moved, some short', { moved: true }, undefined],
    ['fairy_woodfall', 'done', { week: [[23, 0x02]] }, undefined],
    ['fairy_snowhead', 'none, the temple not entered', { has: ['song_goron_lullaby'] }, 'snowhead/ex_2', 'Exit to Snowhead Temple'],
    ['fairy_snowhead', 'in the temple', { place: 'snowhead_temple' }, 'snowhead_temple/fairy_s48', 'Stray Fairy (in a bubble)'],
    ['fairy_snowhead', 'been in, and out again', { week: [IN_SNOWHEAD] }, 'snowhead_temple/fairy_s48', 'Stray Fairy (in a bubble)'],
    ['fairy_snowhead', 'all of them', { has: ['song_goron_lullaby'], counters: { fairiesSnowhead: 15 } }, 'snowhead/ex_3', "Exit to Great Fairy's Fountain"],
    ['fairy_great_bay', 'none, the temple not entered', { has: ['song_new_wave'] }, 'zora_cape/temple_way_in', 'Exit to Great Bay Temple'],
    ['fairy_great_bay', 'in the temple', { place: 'great_bay_temple' }, 'great_bay_temple/chest_24', 'Stray Fairy Chest'],
    ['fairy_great_bay', 'all of them', { has: ['song_new_wave'], counters: { fairiesGreatBay: 15 } }, 'zora_cape/ex_6', "Exit to Great Fairy's Fountain"],
    ['fairy_stone_tower', 'none, the temple not entered', { has: ['song_elegy'] }, 'stone_tower/ex_2', 'Exit to Stone Tower Temple'],
    ['fairy_stone_tower', 'in the temple', { place: 'stone_tower_temple' }, 'stone_tower_temple/chest_22', 'Stray Fairy Chest'],
    ['fairy_stone_tower', 'in it upside down', { place: 'stone_tower_temple_inverted' }, 'stone_tower_temple_inverted/chest_16', 'Stray Fairy Chest'],
    ['fairy_stone_tower', 'been in, and out again', { week: [IN_STONE_TOWER] }, 'stone_tower_temple/chest_22', 'Stray Fairy Chest'],
    ['fairy_stone_tower', 'one caught, the save silent on the temple', { has: ['song_elegy'], counters: { fairiesStoneTower: 1 } }, 'stone_tower_temple/chest_22', 'Stray Fairy Chest'],
    ...MM_TEMPLES.flatMap(fairyInTurn),
    ['fairy_stone_tower', 'all of them', { has: ['song_elegy'], counters: { fairiesStoneTower: 15 } }, 'ikana_canyon/ex_9', "Exit to Great Fairy's Fountain"],
    ['spider_swamp', 'some short', { week: [SWAMP] }, 'southern_swamp/ex_9', 'Exit to Swamp Spider House'],
    ['spider_swamp', 'inside', { week: [SWAMP], place: 'swamp_spider_house' }, undefined],
    ['spider_swamp', 'done', { counters: { swampSkulltulas: 30 } }, undefined],
    ['spider_ocean', 'some short', { week: [COAST] }, 'great_bay_coast/ex_9', 'Exit to Oceanside Spider House'],
    ['spider_ocean', 'inside', { week: [COAST], place: 'oceanside_spider_house' }, undefined],
    ['spider_ocean', 'done', { counters: { oceanSkulltulas: 30 } }, undefined],
];
