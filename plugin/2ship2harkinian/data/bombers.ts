/* Hand-written Majora's Mask reference data (names, places, timings), shared by the catalogue and the schedule. */

import { guard, type Condition } from '@gameslate/sdk';
import { mmWeekEvent } from '../../zelda/live.js';

export type MmCyclePhase = 'day_1' | 'night_1' | 'day_2' | 'night_2' | 'day_3' | 'night_3';

const MINUTES_PER_DAY = 1440;
const DAWN_MIN = 360;

/** A stretch of the cycle, in minutes since the Dawn of the First Day; `to` is the first minute after it. */
export interface MmWindow {
    from: number;
    to: number;
}

const clockToMin = (clock: string): number => {
    const [h = NaN, m = NaN] = clock.split(':').map(Number);
    guard(Number.isInteger(h) && Number.isInteger(m), `bad clock ${clock}`);
    return h * 60 + m;
};
/* the game's day runs from 6:00 to 6:00, so 0:30 on day 1 is that night's half past midnight */
const sinceDawn = (clock: string): number =>
    (clockToMin(clock) - DAWN_MIN + MINUTES_PER_DAY) % MINUTES_PER_DAY;

/** From one time to another of one of the three days; to 6:00 is to its end. */
const on = (day: 1 | 2 | 3, from: string, to: string): MmWindow => {
    const start = (day - 1) * MINUTES_PER_DAY;
    return { from: start + sinceDawn(from), to: start + (sinceDawn(to) || MINUTES_PER_DAY) };
};

export interface MmScheduleEntry {
    id: string;
    title: string;
    timeLabel: string;
    /** when it can be done, in order */
    windows: MmWindow[];
    /** safe to name (MM-54): its person is in the notebook, or the quest has led to it */
    knownWhen: Condition;
    /** what it takes is in hand: until then it is never the thing to do now (MM-55) */
    doable: Condition;
    /** the event it follows from: missed with it */
    after?: string;
    /** from this minute of the cycle it can no longer be done, unless */
    lostFrom?: ReadonlyArray<{ minute: number; unless: Condition }>;
    /** done in this cycle, where what it earns isn't kept to show it */
    doneWhen?: Condition;
    locationId: string;
    locationLabel: string;
    npcLabel?: string;
    rewardLabel: string;
    /** what it takes besides being there on time: the entry's Needs line (design rule 10) */
    needsText?: string;
    /** how to do it, after the Where, Needs and Reward lines: never the reward or the needs again */
    summary: string;
    completedByItems: string[];
}

export type MmTimingStatus = 'now' | 'soon' | 'later' | 'missed';

/** `untracked` when the inventory isn't read (title, file select): unknown, not missing. */
export type MmRewardStatus = 'obtained' | 'missing' | 'untracked';

export interface EvaluatedMmScheduleEntry extends MmScheduleEntry {
    reward: MmRewardStatus;
    isHere: boolean;
    timingStatus: MmTimingStatus;
}

/* The people, as the notebook has them: `met_<id>` (MM_NOTEBOOK_MET, ids.ts). */
const MET = {
    anju: { flag: 'met_anju' },
    bomb_shop_lady: { flag: 'met_bomb_shop_lady' },
    cremia: { flag: 'met_cremia' },
    gorman_brothers: { flag: 'met_gorman_brothers' },
    grog: { flag: 'met_grog' },
    guru_guru: { flag: 'met_guru_guru' },
    kafei: { flag: 'met_kafei' },
    kamaro: { flag: 'met_kamaro' },
    madame_aroma: { flag: 'met_madame_aroma' },
    romani: { flag: 'met_romani' },
    toto: { flag: 'met_toto' },
} satisfies Record<string, Condition>;

/* Week events by the decomp's names (z64save.h); all but the first are this cycle's. */
const MOUNTAIN_VILLAGE_SEEN = mmWeekEvent(0, 0x20); // ENTERED_MOUNTAIN_VILLAGE_WINTER
const PROMISED_ROMANI = mmWeekEvent(21, 0x20); // PROMISED_TO_HELP_WITH_ALIENS
const BARN_DEFENDED = mmWeekEvent(22, 0x01); // DEFENDED_AGAINST_ALIENS
const PROMISED_MEETING = mmWeekEvent(50, 0x08); // PROMISED_MIDNIGHT_MEETING
const ROOM_KEY_RECEIVED = mmWeekEvent(75, 0x10); // RECEIVED_ROOM_KEY
const HAD_MEETING = mmWeekEvent(50, 0x20); // HAD_MIDNIGHT_MEETING
const PENDANT_RECEIVED = mmWeekEvent(50, 0x80); // RECEIVED_PENDANT_OF_MEMORIES
/* DEPOSITED_LETTER_TO_KAFEI_*, a bit for each of the five postboxes */
const LETTER_POSTED = mmWeekEvent(27, 0x3e);
/* posted before its box is emptied on Day 2, or already on the Postman's round: only then does it
 * reach Kafei that afternoon (LETTER_TO_KAFEI_SENT_IN_TIME, LETTER_TO_KAFEI_SCHEDULED_DAY_2) */
const LETTER_IN_TIME: Condition = { any: [mmWeekEvent(91, 0x04), mmWeekEvent(28, 0x08)] };
const ESCAPED_HIDEOUT = mmWeekEvent(51, 0x20); // ESCAPED_SAKONS_HIDEOUT
/* Sakon lost the bag, or his life: Kafei never goes to Ikana (RECOVERED_STOLEN_BOMB_BAG, SAKON_DEAD) */
const SAKON_STOPPED: Condition = { any: [mmWeekEvent(33, 0x08), mmWeekEvent(79, 0x40)] };
/* the last postbox is emptied at 11:25 */
const LAST_POST = on(2, '11:25', '6:00').from;
/* the song that lifts the curse: before it Link is a Deku Scrub */
const HUMAN: Condition = { has: 'song_healing' };
const SWORD: Condition = { any: ['kokiri_sword', 'razor_sword', 'gilded_sword'].map(has => ({ has })) };
/* The smith takes the sword off Link and has it ready by Day 3 at the latest (func_80B40DB4, z_en_kgy.c). */
const FINISHED_SWORD_WAITS: Condition = {
    all: [{ not: SWORD }, { any: [{ difficulty: 'day_3' }, { difficulty: 'night_3' }] }],
};

export const MM_BOMBER_SCHEDULE: MmScheduleEntry[] = [
    {
        id: 'kafeis_mask_aroma',
        title: "Madame Aroma's Request",
        timeLabel: '10:00 AM – 8:00 PM',
        windows: [on(1, '10:00', '20:00'), on(2, '10:00', '20:00')],
        knownWhen: MET.madame_aroma,
        doable: HUMAN,
        locationId: 'mayors_residence',
        locationLabel: "Mayor's Residence (East Clock Town)",
        npcLabel: 'Madame Aroma',
        rewardLabel: "Kafei's Mask",
        summary: 'Speak to Madame Aroma in the right-hand drawing room to start the Kafei search.',
        completedByItems: ['kafeis_mask', 'couples_mask'],
    },
    {
        id: 'anju_inn_key',
        title: 'Anju\'s Inn Reservation ("Kafei")',
        timeLabel: '1:50 PM – 4:10 PM',
        windows: [on(1, '13:50', '16:10')],
        knownWhen: MET.anju,
        doable: HUMAN,
        /* the key's slot holds another thing once the Letter to Mama is given */
        doneWhen: ROOM_KEY_RECEIVED,
        locationId: 'stock_pot_inn',
        locationLabel: 'Stock Pot Inn',
        npcLabel: 'Anju',
        rewardLabel: 'Room Key',
        needsText: 'Human form',
        summary:
            "Wait for the Postman to deliver Kafei's letter, then claim a reservation before Goron Link arrives.",
        completedByItems: ['room_key', 'couples_mask'],
    },
    {
        id: 'anju_kafei_talk',
        title: "Anju's Request",
        timeLabel: '2:18 PM – 8:00 PM',
        windows: [on(1, '14:18', '20:00')],
        knownWhen: MET.anju,
        doable: { has: 'kafeis_mask' },
        doneWhen: PROMISED_MEETING,
        locationId: 'stock_pot_inn',
        locationLabel: 'Stock Pot Inn',
        npcLabel: 'Anju',
        rewardLabel: 'Midnight Meeting',
        needsText: "Kafei's Mask, worn",
        summary: 'Speak to Anju once the Postman has left, so she asks to meet in the Inn kitchen at 11:30 PM.',
        completedByItems: ['letter_to_kafei', 'pendant_of_memories', 'couples_mask'],
    },
    {
        id: 'romani_practice',
        title: "Romani's Balloon Practice",
        timeLabel: '6:00 AM – 6:00 PM',
        windows: [on(1, '6:00', '18:00')],
        knownWhen: MET.romani,
        doable: { any: [{ has: 'powder_keg' }, { at: 'romani_ranch' }] },
        doneWhen: PROMISED_ROMANI,
        locationId: 'romani_ranch',
        locationLabel: 'Romani Ranch',
        npcLabel: 'Romani',
        rewardLabel: "Epona's Song",
        needsText: 'A Powder Keg for the Milk Road boulder',
        summary: 'Clear the boulder on Day 1 and agree to help defend the barn at 2:30 AM.',
        completedByItems: ['song_epona', 'romanis_mask'],
    },
    {
        id: 'anju_midnight_letter',
        title: "Anju's Kitchen Meeting",
        timeLabel: '11:30 PM – 6:00 AM',
        windows: [on(1, '23:30', '6:00')],
        knownWhen: MET.anju,
        after: 'anju_kafei_talk',
        doable: PROMISED_MEETING,
        doneWhen: { any: [HAD_MEETING, LETTER_POSTED] },
        locationId: 'stock_pot_inn',
        locationLabel: 'Stock Pot Inn Kitchen',
        npcLabel: 'Anju',
        rewardLabel: 'Letter to Kafei',
        needsText: 'The Room Key, or the Deku Flower upstairs',
        summary:
            'Meet Anju in the downstairs kitchen and mail the letter before the Postman empties the boxes on the morning of Day 2.',
        completedByItems: ['letter_to_kafei', 'pendant_of_memories', 'couples_mask'],
    },
    {
        id: 'sakon_robbery',
        title: "Stop Sakon's Bomb Bag Robbery",
        timeLabel: '12:00 AM – 1:00 AM',
        windows: [on(1, '0:00', '1:00')],
        knownWhen: MET.bomb_shop_lady,
        doable: { all: [HUMAN, SWORD] },
        locationId: 'north_clock_town',
        locationLabel: 'North Clock Town',
        npcLabel: 'Sakon',
        rewardLabel: 'Blast Mask',
        needsText: 'A sword (not arrows)',
        summary:
            "Be in North Clock Town before 12:20 AM, then slash Sakon as he runs off with the Old Lady's luggage. Note: stopping him skips Kafei's quest for this cycle.",
        completedByItems: ['blast_mask'],
    },
    {
        id: 'romani_aliens',
        title: 'Defend the Barn Against "Them"',
        timeLabel: '2:30 AM – 5:15 AM',
        windows: [on(1, '2:30', '5:15')],
        knownWhen: MET.romani,
        /* they come whether or not Romani was promised help */
        doable: { has: 'heros_bow' },
        doneWhen: BARN_DEFENDED,
        locationId: 'romani_ranch',
        locationLabel: 'Romani Ranch',
        npcLabel: 'Romani',
        rewardLabel: 'Milk Bottle',
        needsText: 'The Inverted Song of Time, and the Bow',
        summary: "Keep the ghosts out of the barn until dawn; unlocks Cremia's Night 2 escort.",
        completedByItems: ['romanis_mask'],
    },
    {
        id: 'kamaro_dance',
        title: "Kamaro's Midnight Dance",
        timeLabel: '12:00 AM – 6:00 AM',
        windows: [on(1, '0:00', '6:00'), on(2, '0:00', '6:00'), on(3, '0:00', '6:00')],
        knownWhen: MET.kamaro,
        doable: { has: 'song_healing' },
        locationId: 'termina_field',
        locationLabel: 'Termina Field (North)',
        npcLabel: 'Kamaro',
        rewardLabel: "Kamaro's Mask",
        needsText: 'The Song of Healing',
        summary:
            'Jump onto the tall mushroom rock outside North Clock Town after midnight and play the song.',
        completedByItems: ['kamaros_mask'],
    },
    {
        id: 'guru_guru_laundry',
        title: "Guru-Guru's Confession",
        timeLabel: '6:00 PM – 6:00 AM',
        windows: [on(1, '18:00', '6:00'), on(2, '18:00', '6:00')],
        knownWhen: MET.guru_guru,
        doable: HUMAN,
        locationId: 'laundry_pool',
        locationLabel: 'Laundry Pool',
        npcLabel: 'Guru-Guru',
        rewardLabel: 'Bremen Mask',
        needsText: 'Human form',
        summary: "Listen to Guru-Guru's story by the water.",
        completedByItems: ['bremen_mask'],
    },
    {
        id: 'cucco_shack_grog',
        title: "March Grog's Chicks to Adulthood",
        timeLabel: '6:00 AM – 8:00 PM',
        windows: [on(1, '6:00', '20:00'), on(2, '6:00', '20:00'), on(3, '6:00', '20:00')],
        knownWhen: MET.grog,
        doable: { has: 'bremen_mask' },
        locationId: 'cucco_shack',
        locationLabel: 'Cucco Shack (Romani Ranch)',
        npcLabel: 'Grog',
        rewardLabel: 'Bunny Hood',
        needsText: 'The Bremen Mask',
        summary: 'March all 10 chicks in a line before the Shack closes at 8:00 PM.',
        completedByItems: ['bunny_hood'],
    },
    {
        id: 'gorman_horse_race',
        title: 'Gorman Bros. Horse Race',
        timeLabel: '6:00 AM – 6:00 PM',
        windows: [on(1, '6:00', '18:00'), on(2, '6:00', '18:00'), on(3, '6:00', '18:00')],
        knownWhen: MET.gorman_brothers,
        doable: { all: [{ has: 'song_epona' }, { counter: 'rupees', gte: 50 }] },
        locationId: 'gorman_track',
        locationLabel: 'Gorman Track (Milk Road)',
        npcLabel: 'Gorman Bros.',
        rewardLabel: "Garo's Mask",
        needsText: 'Epona, and 50 Rupees',
        summary: 'Speak to the Gorman Bros. from the saddle and win the race.',
        completedByItems: ['garos_mask'],
    },
    {
        id: 'mountain_smithy_gilded',
        title: 'Mountain Smithy',
        timeLabel: 'Drop off before Night 2 ends · collect by the end of Day 3',
        windows: [{ from: 0, to: 3 * MINUTES_PER_DAY }],
        knownWhen: MOUNTAIN_VILLAGE_SEEN,
        doable: {
            all: [
                HUMAN,
                {
                    any: [
                        { all: [{ has: 'razor_sword' }, { has: 'gold_dust' }] },
                        { all: [{ has: 'kokiri_sword' }, { counter: 'rupees', gte: 100 }] },
                        FINISHED_SWORD_WAITS,
                    ],
                },
            ],
        },
        /* a day for each sword, and no work taken on Day 3; with no sword on him, the smith has it */
        lostFrom: [
            { minute: MINUTES_PER_DAY, unless: { not: { has: 'kokiri_sword' } } },
            { minute: 2 * MINUTES_PER_DAY, unless: { not: SWORD } },
        ],
        locationId: 'mountain_smithy',
        locationLabel: 'Mountain Smithy',
        npcLabel: 'Zubora',
        rewardLabel: 'Gilded Sword',
        needsText: '100 Rupees for the Razor Sword, then Gold Dust from the Goron Races',
        summary:
            'Thaw the hearth, forge the Razor Sword on Day 1, then the Gilded Sword from it on Day 2. The smith keeps your sword overnight: collect it before the Song of Time.',
        completedByItems: ['gilded_sword'],
    },
    {
        id: 'kafei_pendant_day2',
        title: "Kafei's Hideout",
        timeLabel: '3:10 PM – 10:00 PM',
        windows: [on(2, '15:10', '22:00')],
        knownWhen: { any: [MET.kafei, LETTER_POSTED] },
        after: 'anju_midnight_letter',
        doable: LETTER_IN_TIME,
        lostFrom: [{ minute: LAST_POST, unless: LETTER_IN_TIME }],
        doneWhen: PENDANT_RECEIVED,
        locationId: 'laundry_pool',
        locationLabel: 'Curiosity Backroom (Laundry Pool)',
        npcLabel: 'Kafei',
        rewardLabel: 'Pendant of Memories',
        needsText: 'Your letter to Kafei, delivered by the Postman around 3:10 PM',
        summary: 'Enter the unlocked Laundry Pool door, then deliver the Pendant to Anju.',
        completedByItems: ['pendant_of_memories', 'couples_mask'],
    },
    {
        id: 'cremia_milk_escort',
        title: "Cremia's Milk Run Escort",
        timeLabel: '6:00 PM – 7:00 PM',
        windows: [on(2, '18:00', '19:00')],
        knownWhen: MET.cremia,
        after: 'romani_aliens',
        doable: { all: [BARN_DEFENDED, { has: 'heros_bow' }] },
        locationId: 'romani_ranch',
        locationLabel: 'Romani Ranch',
        npcLabel: 'Cremia',
        rewardLabel: "Romani's Mask",
        needsText: 'The barn defended on Night 1, and the Bow',
        summary: "Board Cremia's wagon at 6:00 PM and repel the two bandits.",
        completedByItems: ['romanis_mask'],
    },
    {
        id: 'milk_bar_gorman_troupe',
        title: 'Milk Bar Sound Check',
        timeLabel: '10:00 PM – 5:00 AM',
        windows: [on(1, '22:00', '5:00'), on(2, '22:00', '5:00')],
        knownWhen: MET.toto,
        doable: {
            all: ['romanis_mask', 'deku_mask', 'goron_mask', 'zora_mask'].map(has => ({ has })),
        },
        locationId: 'milk_bar',
        locationLabel: 'Milk Bar (East Clock Town)',
        npcLabel: 'Toto',
        rewardLabel: "Troupe Leader's Mask",
        needsText: "Romani's Mask, to get in",
        summary:
            "Enter after 10:00 PM and play the four-form ballad on Toto's stage to move Gorman to tears.",
        completedByItems: ['circus_leaders_mask'],
    },
    {
        id: 'day3_curiosity_and_sakon',
        title: "Final Day — Curiosity Backroom & Sakon's Hideout",
        timeLabel: '1:00 PM Backroom · 6:00 PM Ikana · 4:30 AM Inn',
        windows: [on(3, '13:00', '6:00')],
        knownWhen: { any: [MET.kafei, PENDANT_RECEIVED] },
        after: 'kafei_pendant_day2',
        doable: PENDANT_RECEIVED,
        /* Kafei waits in Ikana until 19:00; inside with him, the hour no longer matters */
        lostFrom: [
            { minute: 0, unless: { not: SAKON_STOPPED } },
            {
                minute: on(3, '19:00', '6:00').from,
                unless: { any: [ESCAPED_HIDEOUT, { at: 'sakons_hideout' }] },
            },
        ],
        locationId: 'sakons_hideout',
        locationLabel: 'Laundry Pool → Ikana Canyon → Stock Pot Inn',
        npcLabel: 'Kafei',
        rewardLabel: "Couple's Mask & Postman's Hat",
        needsText: 'The Pendant of Memories, which Kafei gives on Day 2, and Sakon not stopped on Night 1',
        summary:
            "Get Keaton Mask + Express Mail at 1:00 PM (deliver to Postman or Madame Aroma), help Kafei inside Sakon's Hideout at 6:00 PM, then reunite at the Inn at 4:30 AM.",
        completedByItems: ['couples_mask'],
    },
];
