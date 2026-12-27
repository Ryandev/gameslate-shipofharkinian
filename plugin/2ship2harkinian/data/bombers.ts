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
    /** its days and hours, where its windows alone don't say them (`whenOf`) */
    inWords?: string;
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
    /** what it still takes once part of that is done or lost, and how to do that where it differs: the first that is so */
    needsLeft?: ReadonlyArray<{ when: Condition; text: string; summary?: string }>;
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
/* she takes it from him at the inn till she leaves town at noon on Day 3, and without it Kafei comes too late
 * (DELIVERED_PENDANT_OF_MEMORIES, z_en_an.c and z_en_test3.c) */
const PENDANT_DELIVERED = mmWeekEvent(51, 0x01);
/* DEPOSITED_LETTER_TO_KAFEI_*, a bit for each of the five postboxes */
const LETTER_POSTED = mmWeekEvent(27, 0x3e);
/* posted before its box is emptied on Day 2, or already on the Postman's round: only then does it
 * reach Kafei that afternoon (LETTER_TO_KAFEI_SENT_IN_TIME, LETTER_TO_KAFEI_SCHEDULED_DAY_2) */
const LETTER_IN_TIME: Condition = { any: [mmWeekEvent(91, 0x04), mmWeekEvent(28, 0x08)] };
const ESCAPED_HIDEOUT = mmWeekEvent(51, 0x20); // ESCAPED_SAKONS_HIDEOUT
const WITH_KAFEI: Condition = { any: [ESCAPED_HIDEOUT, { at: 'sakons_hideout' }] };
const MAIL_RECEIVED = mmWeekEvent(80, 0x10); // RECEIVED_PRIORITY_MAIL
const clockFrom = (clock: string): Condition => ({ counter: 'clockMinutes', gte: clockToMin(clock) });
/* noon has gone with what he gave still on Link, or Kafei has gone in alone, and the mail is still to be had */
const ONLY_THE_MAIL_LEFT: Condition = {
    all: [
        { not: MAIL_RECEIVED },
        { not: WITH_KAFEI },
        {
            any: [
                {
                    all: [
                        { not: PENDANT_DELIVERED },
                        { any: [{ all: [{ difficulty: 'day_3' }, clockFrom('12:00')] }, { difficulty: 'night_3' }] },
                    ],
                },
                { all: [{ difficulty: 'night_3' }, clockFrom('19:00')] },
            ],
        },
    ],
};
/* Sakon lost the bag, or his life: Kafei never goes to Ikana (RECOVERED_STOLEN_BOMB_BAG, SAKON_DEAD) */
const SAKON_STOPPED: Condition = { any: [mmWeekEvent(33, 0x08), mmWeekEvent(79, 0x40)] };
const ESCORT_WON = mmWeekEvent(52, 0x01); // ESCORTED_CREMIA: the brothers leave their track (z_en_in.c)
const ESCORT_LOST = mmWeekEvent(52, 0x02); // the milk was lost on the road: she doesn't ride again
/* the last postbox is emptied at 11:25 */
const LAST_POST = on(2, '11:25', '6:00').from;
/* the song that lifts the curse: before it Link is a Deku Scrub */
const HUMAN: Condition = { has: 'song_healing' };
const SWORD: Condition = { any: ['kokiri_sword', 'razor_sword', 'gilded_sword'].map(has => ({ has })) };
const ON_DAY_1: Condition = { any: [{ difficulty: 'day_1' }, { difficulty: 'night_1' }] };
const ON_DAY_3: Condition = { any: [{ difficulty: 'day_3' }, { difficulty: 'night_3' }] };
/* The smith takes the sword off Link and has it ready by Day 3 at the latest (func_80B40DB4, z_en_kgy.c). */
const FINISHED_SWORD_WAITS: Condition = { all: [{ not: SWORD }, ON_DAY_3] };
const NO_MORE_WORK = 'It is too late this cycle: Zubora keeps each sword overnight, and takes no more on the last day.';

/* what the smith is waiting for, from the sword Link has now: none, and it is with him */
const SMITHY_LEFT: MmScheduleEntry['needsLeft'] = [
    {
        when: FINISHED_SWORD_WAITS,
        text: 'Only a visit: your sword is ready',
        summary: 'Collect it from Zubora before you go back to the First Day.',
    },
    {
        when: { not: SWORD },
        text: 'Only a night’s wait: Zubora has your sword',
        summary: 'One he got on Day 1 is ready on Day 2, a later one on Day 3. Collect it before you go back to the First Day.',
    },
    {
        when: { all: [{ has: 'razor_sword' }, ON_DAY_3] },
        text: 'The Razor Sword and Gold Dust, handed over by the end of Night 2',
        summary: `${NO_MORE_WORK} The Song of Time takes the Razor Sword back too, so begin again with 100 Rupees on Day 1.`,
    },
    {
        when: { all: [{ has: 'razor_sword' }, { has: 'gold_dust' }] },
        text: 'The Razor Sword and the Gold Dust, which you have: hand them over by the end of Night 2',
        summary: 'Zubora keeps the sword overnight. Collect it before you go back to the First Day.',
    },
    {
        when: { has: 'razor_sword' },
        text: 'Gold Dust from the Goron Races, by the end of Night 2',
        summary: 'Hand the dust over with the Razor Sword. Zubora keeps the sword overnight. Collect it before you go back to the First Day.',
    },
    {
        when: { all: [{ has: 'kokiri_sword' }, { not: ON_DAY_1 }] },
        text: 'Your sword and 100 Rupees, handed over on Day 1',
        summary:
            'It is too late this cycle: Zubora keeps your sword overnight twice, once for the Razor Sword and once more with Gold Dust, and takes no more on the last day. Hand it over on Day 1 of the next.',
    },
    {
        when: { all: [{ has: 'kokiri_sword' }, { counter: 'rupees', lte: 99 }] },
        text: '100 Rupees by the end of Night 1 for the Razor Sword: you have fewer. Then Gold Dust from the Goron Races',
    },
];

export const MM_BOMBER_SCHEDULE: MmScheduleEntry[] = [
    {
        id: 'kafeis_mask_aroma',
        title: "Madame Aroma's Request",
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
        windows: [on(1, '14:18', '20:00')],
        knownWhen: MET.anju,
        doable: { has: 'kafeis_mask' },
        doneWhen: PROMISED_MEETING,
        locationId: 'stock_pot_inn',
        locationLabel: 'Stock Pot Inn',
        npcLabel: 'Anju',
        rewardLabel: 'Midnight Meeting',
        needsText: "To be wearing Kafei's Mask",
        summary: 'Speak to Anju once the Postman has left, so she asks to meet in the Inn kitchen at 11:30 PM.',
        completedByItems: ['letter_to_kafei', 'pendant_of_memories', 'couples_mask'],
    },
    {
        id: 'romani_practice',
        title: "Romani's Balloon Practice",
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
        windows: [on(1, '0:00', '0:20')],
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
        windows: [on(1, '6:00', '18:00'), on(2, '6:00', '18:00'), on(3, '6:00', '18:00')],
        knownWhen: MET.gorman_brothers,
        doable: { all: [{ has: 'song_epona' }, { counter: 'rupees', gte: 10 }] },
        lostFrom: [{ minute: 0, unless: { not: ESCORT_WON } }],
        locationId: 'gorman_track',
        locationLabel: 'Gorman Track (Milk Road)',
        npcLabel: 'Gorman Bros.',
        rewardLabel: "Garo's Mask",
        needsText: 'Epona, and 10 Rupees',
        summary: 'Speak to the Gorman Bros. from the saddle and win the race, before you see Cremia’s wagon safely to town: they are gone after that.',
        completedByItems: ['garos_mask'],
    },
    {
        id: 'mountain_smithy_gilded',
        title: 'Mountain Smithy',
        inWords: 'Drop off before Night 2 ends · collect by the end of Day 3',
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
        needsLeft: SMITHY_LEFT,
        summary:
            'Thaw the hearth. Zubora keeps your sword overnight each time: hand it over on Day 1, and again on Day 2 with the dust. Collect it before you go back to the First Day.',
        completedByItems: ['gilded_sword'],
    },
    {
        id: 'kafei_pendant_day2',
        title: "Kafei's Hideout",
        windows: [on(2, '15:10', '22:00')],
        /* Anju hands his letter over to be posted, and no other entry says where */
        knownWhen: { any: [MET.kafei, HAD_MEETING, LETTER_POSTED] },
        after: 'anju_midnight_letter',
        doable: LETTER_IN_TIME,
        lostFrom: [{ minute: LAST_POST, unless: LETTER_IN_TIME }],
        doneWhen: PENDANT_RECEIVED,
        locationId: 'laundry_pool',
        locationLabel: 'Curiosity Backroom (Laundry Pool)',
        npcLabel: 'Kafei',
        rewardLabel: 'Pendant of Memories',
        needsText: 'The letter to Kafei in a postbox by 11:25 AM, the time the South Clock Town one is emptied',
        needsLeft: [{ when: LETTER_POSTED, text: 'Your letter to Kafei, delivered by the Postman around 3:10 PM' }],
        summary: 'Enter the unlocked Laundry Pool door, talk to Kafei, and take what he gives you to Anju.',
        completedByItems: ['pendant_of_memories', 'couples_mask'],
    },
    {
        id: 'cremia_milk_escort',
        title: "Cremia's Milk Run Escort",
        windows: [on(2, '18:00', '19:00')],
        knownWhen: MET.cremia,
        after: 'romani_aliens',
        doable: { all: [BARN_DEFENDED, { has: 'heros_bow' }] },
        lostFrom: [{ minute: 0, unless: { not: ESCORT_LOST } }],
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
        inWords: 'Final Day: Inn by noon · 1:00 PM Backroom · 6:00 PM Ikana · 4:30 AM Inn',
        windows: [on(3, '13:00', '6:00')],
        knownWhen: { any: [MET.kafei, PENDANT_RECEIVED] },
        after: 'kafei_pendant_day2',
        doable: PENDANT_RECEIVED,
        /* Kafei waits in Ikana until 19:00; inside with him, the hour no longer matters. Whatever else is lost, the man in
         * the back room has the mask and the mail to give until 22:00 (z_en_fsn.c) */
        lostFrom: [
            { minute: 0, unless: { not: SAKON_STOPPED } },
            { minute: on(3, '12:00', '13:00').from, unless: { any: [PENDANT_DELIVERED, { not: MAIL_RECEIVED }] } },
            {
                minute: on(3, '19:00', '6:00').from,
                unless: { any: [WITH_KAFEI, { not: MAIL_RECEIVED }] },
            },
            { minute: on(3, '22:00', '6:00').from, unless: WITH_KAFEI },
        ],
        locationId: 'sakons_hideout',
        locationLabel: 'Stock Pot Inn → Laundry Pool → Ikana Canyon → Stock Pot Inn',
        npcLabel: 'Kafei',
        rewardLabel: "Couple's Mask & Postman's Hat",
        needsText: 'What Kafei gives you on Day 2, in Anju’s hands by noon on the Final Day, and Sakon not stopped on Night 1',
        needsLeft: [
            {
                when: ONLY_THE_MAIL_LEFT,
                text: "A visit to the back room by 10:00 PM: the man there still has the Keaton Mask, and the Express Mail that earns the Postman's Hat. It is too late for the Couple's Mask this cycle",
            },
            { when: PENDANT_DELIVERED, text: 'Sakon not stopped on Night 1' },
        ],
        summary:
            "Anju is at the Inn's desk until 7:50 PM on Day 2, by its front door until 8:30 PM, and upstairs on the morning of the Final Day. At 1:00 PM the man in the back room gives you the Keaton Mask and the Express Mail, for the Postman or Madame Aroma. Help Kafei inside Sakon's Hideout at 6:00 PM, then be with Anju at the Inn by 4:30 AM.",
        completedByItems: ['couples_mask'],
    },
];
