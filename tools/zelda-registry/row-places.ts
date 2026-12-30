import { guardNotNull, type Condition } from '@mabelguide/sdk';
import { MM_BOMBER_SCHEDULE } from '../../plugin/2ship2harkinian/data/bombers.js';
import { GREAT_FAIRY_MET } from '../../plugin/ship-of-harkinian/catalogue/reveals.js';
import { CARD_WON } from '../../plugin/ship-of-harkinian/catalogue/side-pins.js';
import { MM_GREAT_FAIRY_FOUNTAINS } from '../../plugin/2ship2harkinian/data/masks.js';
import {
    ENTERED_GREAT_BAY_COAST,
    ENTERED_SNOWHEAD_TEMPLE,
    ENTERED_STONE_TOWER_TEMPLE,
    ENTERED_SWAMP,
    getChapterReveal,
} from '../../plugin/2ship2harkinian/walkthrough.js';
import { mmWeekEvent } from '../../plugin/zelda/live.js';

/*
 * The places a side quest's row names and sends the player to, and when it is drawn (OOT-172, MM-182): as a
 * walkthrough step's (named-places.ts), their ways in keep nothing back that Missions has said.
 */

type RowPlaces = Readonly<Record<string, Condition>>;

export const OOT_ROW_PLACES: RowPlaces = {
    great_fairys_fountain: GREAT_FAIRY_MET,
    gerudo_training_ground: CARD_WON,
};

const ENTERED_SNOWHEAD = mmWeekEvent(0, 0x80);
const ENTERED_STONE_TOWER = mmWeekEvent(2, 0x02);

/* a temple's row is drawn once its chapter is, or once one of its fairies is caught, and names the fountain */
const fountainNamed: Condition = {
    any: MM_GREAT_FAIRY_FOUNTAINS.flatMap(f => [
        f.rewarded,
        ...(f.chapter ? [getChapterReveal(f.chapter)] : []),
        f.statKey ? { counter: f.statKey, gte: 1 } : { flag: 'clock_town_fairy' },
    ]),
};

/* and a Notebook event names its place, once its person is in it */
const eventKnown = (id: string): Condition => {
    const event = MM_BOMBER_SCHEDULE.find(e => e.id === id);
    guardNotNull(event, `no event ${id}`);
    return event.knownWhen;
};

export const MM_ROW_PLACES: RowPlaces = {
    fairy_fountain: fountainNamed,
    /* its chapter opens on a song learned elsewhere: the way in is named once Link stands before it */
    snowhead_temple: { any: [ENTERED_SNOWHEAD, ENTERED_SNOWHEAD_TEMPLE, { has: 'remains_goht' }] },
    stone_tower_temple: { any: [ENTERED_STONE_TOWER, ENTERED_STONE_TOWER_TEMPLE, { has: 'remains_twinmold' }] },
    swamp_spider_house: ENTERED_SWAMP,
    oceanside_spider_house: ENTERED_GREAT_BAY_COAST,
    romani_ranch: eventKnown('romani_aliens'),
    curiosity_shop: eventKnown('day3_curiosity_and_sakon'),
};
