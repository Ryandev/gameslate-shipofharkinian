import type { Condition, RowPin } from '@gameslate/sdk';
import { mmWeekEvent } from '../zelda/live.js';
import { NOT_MOVED } from '../zelda/moved.js';
import { allOf, anyOf, notYet, pinAt } from '../zelda/side-row.js';

/*
 * Where each Bombers' Notebook event and side quest's next part is (MM-180): whoever it is by the hours the entry
 * gives. Who stands where, and when, is the actors' own schedules in zeldaret/mm (facts only), checked against the
 * day and night each is listed for in the player's own files.
 */

const has = (id: string): Condition => ({ has: id });
const NIGHT_3: Condition = { difficulty: 'night_3' };

const EXPRESS_MAIL_GIVEN = mmWeekEvent(80, 0x10); // RECEIVED_PRIORITY_MAIL
export const BARN_DEFENDED = mmWeekEvent(22, 0x01); // DEFENDED_AGAINST_ALIENS
/* HAD_MIDNIGHT_MEETING, and none of DEPOSITED_LETTER_TO_KAFEI_*: the letter is still on Link */
export const LETTER_TO_POST = allOf(mmWeekEvent(50, 0x20), notYet(mmWeekEvent(27, 0x3e)));
/* RECEIVED_PENDANT_OF_MEMORIES, DELIVERED_PENDANT_OF_MEMORIES */
export const PENDANT_TO_GIVE = allOf(mmWeekEvent(50, 0x80), notYet(mmWeekEvent(51, 0x01)));
const clockFrom = (hour: number, minute: number): Condition => ({ counter: 'clockMinutes', gte: hour * 60 + minute });
/* off the desk at 7:50 PM on Day 2, but on the ground floor by it until 8:30; she takes it as she goes up too, and is next
 * to be found upstairs in the morning (z_en_an.c) */
const ANJU_UPSTAIRS = anyOf(
    { difficulty: 'day_3' },
    allOf({ difficulty: 'night_2' }, anyOf(clockFrom(20, 30), notYet(clockFrom(6, 0)))),
);
const NOON_GONE = anyOf(allOf({ difficulty: 'day_3' }, clockFrom(12, 0)), NIGHT_3);
const TO_ANJU = allOf(PENDANT_TO_GIVE, notYet(NOON_GONE));
/* Kafei waits there till 7:00 PM, for nothing if Anju never got what he sent */
const KAFEI_WAITS = allOf(notYet(PENDANT_TO_GIVE), anyOf(EXPRESS_MAIL_GIVEN, allOf(NIGHT_3, notYet(clockFrom(19, 0)))));
const ESCAPED_HIDEOUT = mmWeekEvent(51, 0x20); // ESCAPED_SAKONS_HIDEOUT
/* the smith has been met: his sword is on Link, or Link's is with him */
const SMITH_MET = anyOf(
    has('razor_sword'),
    has('gilded_sword'),
    notYet(anyOf(has('kokiri_sword'), has('razor_sword'), has('gilded_sword'))),
);

/** By the entry's id in `MM_BOMBER_SCHEDULE`. */
export const NOTEBOOK_PINS: Readonly<Record<string, RowPin[]>> = {
    kafeis_mask_aroma: [pinAt('mayors_residence', 'act_r2_0')],
    /* behind the desk but for her rounds, which end before each of the two begins */
    anju_inn_key: [pinAt('stock_pot_inn', 'act_r0_19')],
    anju_kafei_talk: [pinAt('stock_pot_inn', 'act_r0_19')],
    anju_midnight_letter: [pinAt('stock_pot_inn', 'kitchen')],
    romani_practice: [pinAt('romani_ranch', 'act_r0_5')],
    romani_aliens: [pinAt('romani_ranch', 'ex_3')],
    sakon_robbery: [pinAt('north_clock_town', 'act_r0_1')],
    kamaro_dance: [pinAt('termina_field', 'act_r0_212')],
    guru_guru_laundry: [pinAt('laundry_pool', 'act_r0_12')],
    cucco_shack_grog: [pinAt('cucco_shack', 'act_r0_10')],
    gorman_horse_race: [pinAt('gorman_track', 'act_r0_0')],
    mountain_smithy_gilded: [pinAt('mountain_smithy', 'act_r0_2', SMITH_MET)],
    /* he is out at the postbox for the first of it: the door is where he comes back to */
    kafei_pendant_day2: [pinAt('south_clock_town', 'postbox', LETTER_TO_POST), pinAt('laundry_pool', 'ex_3')],
    /* no wagon stands there unless the barn was defended */
    cremia_milk_escort: [pinAt('romani_ranch', 'milk_wagon', BARN_DEFENDED)],
    milk_bar_gorman_troupe: [pinAt('milk_bar', 'act_r0_2')],
    /* first Anju, before she leaves town; then the last day is three places in turn. Kafei leaves Ikana's rocks at dusk,
     * mail fetched or not */
    day3_curiosity_and_sakon: [
        pinAt('stock_pot_inn', 'upstairs', allOf(TO_ANJU, ANJU_UPSTAIRS)),
        pinAt('stock_pot_inn', 'act_r0_19', TO_ANJU),
        pinAt('stock_pot_inn', 'act_r2_11', ESCAPED_HIDEOUT),
        pinAt('sakons_hideout', 'act_r1_1', { at: 'sakons_hideout' }),
        pinAt('ikana_canyon', 'act_r4_9', KAFEI_WAITS),
        pinAt('curiosity_shop', 'act_r1_0'),
    ],
};

interface FountainPins {
    /** the way in to the Great Fairy */
    fountain: RowPin;
    /** the way to the temple her fairies are in */
    temple: RowPin;
    /** the places of the temple itself, whose own map marks each fairy */
    inside: readonly string[];
}

const TEMPLES: Readonly<Record<string, FountainPins>> = {
    woodfall: {
        fountain: pinAt('woodfall', 'ex_3'),
        temple: pinAt('woodfall', 'act_r0_23'),
        inside: ['woodfall_temple'],
    },
    snowhead: {
        fountain: pinAt('snowhead', 'ex_3'),
        temple: pinAt('snowhead', 'ex_2'),
        inside: ['snowhead_temple'],
    },
    great_bay: {
        fountain: pinAt('zora_cape', 'ex_6'),
        temple: pinAt('zora_cape', 'act_r0_51'),
        inside: ['great_bay_temple'],
    },
    stone_tower: {
        fountain: pinAt('ikana_canyon', 'ex_9'),
        temple: pinAt('stone_tower', 'ex_2'),
        inside: ['stone_tower_temple', 'stone_tower_temple_inverted'],
    },
};

const CLOCK_TOWN_FAIRY: Condition = { flag: 'clock_town_fairy' };
const BY_NIGHT: Condition = { any: [1, 2, 3].map(day => ({ difficulty: `night_${day}` })) };

/** A fountain's: the temple while its fairies are short, then the fountain itself. */
export function fountainPins({ id, statKey, target }: { id: string; statKey?: string; target: number }): RowPin[] {
    const at = TEMPLES[id];
    /* the town's one: the pool by day, East Clock Town by night, and the door to each says its name */
    if (!at || statKey === undefined)
        return [
            pinAt('north_clock_town', 'ex_4', CLOCK_TOWN_FAIRY),
            pinAt('south_clock_town', 'ex_3', allOf(NOT_MOVED, BY_NIGHT, notYet({ at: 'east_clock_town' }))),
            pinAt('south_clock_town', 'ex_7', allOf(NOT_MOVED, notYet(BY_NIGHT), notYet({ at: 'laundry_pool' }))),
        ];
    const short = notYet({ counter: statKey, gte: target });
    return [
        { ...at.fountain, when: { counter: statKey, gte: target } },
        { ...at.temple, when: { all: [NOT_MOVED, short, ...at.inside.map(place => notYet({ at: place }))] } },
    ];
}

/* inside, the house's own map marks each spider */
export const SPIDER_PINS = {
    swamp: [pinAt('southern_swamp', 'ex_9', notYet({ at: 'swamp_spider_house' }))],
    ocean: [pinAt('great_bay_coast', 'ex_9', notYet({ at: 'oceanside_spider_house' }))],
};
