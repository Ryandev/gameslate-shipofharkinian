import type { CatalogueMission, Condition, RowPin } from '@mabelguide/sdk';
import { MOVED, NOT_MOVED, standsIn } from '../zelda/moved.js';
import { allOf, anyOf, notYet, pinAt } from '../zelda/side-row.js';
import type { MmGreatFairyMeta } from './data/masks.js';
import { fairiesOf } from './fairies.js';
import { BEEN_TO_GREAT_BAY_TEMPLE, ENTERED_INVERTED_STONE_TOWER_TEMPLE } from './foe-list.js';
import { MM_TEMPLES, type Find, type Temple } from './temples.js';
import { ENTERED_SNOWHEAD_TEMPLE, ENTERED_STONE_TOWER_TEMPLE, ENTERED_WOODFALL_TEMPLE } from './walkthrough.js';

/*
 * Where each Great Fairy's row goes (MM-180, MM-186): to her temple until Link has been in it, then to a fairy he
 * hasn't caught, then to her fountain with all of them.
 */

interface FountainPlaces {
    /** the way in to the Great Fairy */
    fountain: RowPin;
    /** the way in to the temple her fairies are in: never an Owl Statue, which the Map ticks once struck */
    wayIn: RowPin;
    entered: Condition;
}

const PLACES: Readonly<Record<Temple['id'], FountainPlaces>> = {
    woodfall: {
        fountain: pinAt('woodfall', 'ex_3'),
        wayIn: pinAt('woodfall', 'temple_way_in'),
        entered: ENTERED_WOODFALL_TEMPLE,
    },
    snowhead: {
        fountain: pinAt('snowhead', 'ex_3'),
        wayIn: pinAt('snowhead', 'ex_2'),
        entered: ENTERED_SNOWHEAD_TEMPLE,
    },
    great_bay: {
        fountain: pinAt('zora_cape', 'ex_6'),
        wayIn: pinAt('zora_cape', 'temple_way_in'),
        entered: BEEN_TO_GREAT_BAY_TEMPLE,
    },
    stone_tower: {
        fountain: pinAt('ikana_canyon', 'ex_9'),
        wayIn: pinAt('stone_tower', 'ex_2'),
        entered: ENTERED_STONE_TOWER_TEMPLE,
    },
};

const templeOf = (id: string): Temple | undefined => MM_TEMPLES.find(t => t.id === id);

const inTemple = (t: Temple): Condition => ({ any: [t.at, t.inverted].flatMap(at => (at === undefined ? [] : [{ at }])) });
/* or with one of its fairies on him */
const beenIn = (t: Temple, statKey: string): Condition =>
    anyOf(inTemple(t), PLACES[t.id].entered, { counter: statKey, gte: 1 });

/** The fairies still to catch, the first of the temple's own list first. */
function fairyPins(t: Temple): RowPin[] {
    const finds = fairiesOf(t);
    const at = (place: string, list: readonly Find[], when: readonly Condition[]) =>
        list.map(f => pinAt(place, f.pinId, { all: [...when, notYet(f.collectedBy)] }));
    const { inverted } = t;
    if (inverted === undefined) return at(t.at, finds, []);
    /* those got upside down are on that map, which Link sees first while he is on it and never before he has been */
    const turned = finds.filter(f => f.turned);
    return [
        ...at(inverted, turned, [{ at: inverted }]),
        ...at(t.at, finds.filter(f => !f.turned), []),
        ...at(inverted, turned, [ENTERED_INVERTED_STONE_TOWER_TEMPLE]),
        ...at(t.at, turned, []),
    ];
}

const CLOCK_TOWN_FAIRY: Condition = { flag: 'clock_town_fairy' };
const BY_NIGHT: Condition = { any: [1, 2, 3].map(day => ({ difficulty: `night_${day}` })) };
/* the town's one: the pool by day, East Clock Town by night, and the door to each says its name */
const CLOCK_TOWN_FOUNTAIN = pinAt('north_clock_town', 'ex_4', CLOCK_TOWN_FAIRY);
const CLOCK_TOWN_PINS: RowPin[] = [
    CLOCK_TOWN_FOUNTAIN,
    pinAt('south_clock_town', 'ex_3', allOf(NOT_MOVED, BY_NIGHT, notYet({ at: 'east_clock_town' }))),
    pinAt('south_clock_town', 'ex_7', allOf(NOT_MOVED, notYet(BY_NIGHT), notYet({ at: 'laundry_pool' }))),
];

export function fountainPins({ id, statKey, target }: Pick<MmGreatFairyMeta, 'id' | 'statKey' | 'target'>): RowPin[] {
    const temple = templeOf(id);
    if (!temple || statKey === undefined) return CLOCK_TOWN_PINS;
    const { fountain, wayIn } = PLACES[temple.id];
    const allInHand: Condition = { counter: statKey, gte: target };
    const short = [NOT_MOVED, notYet(allInHand)];
    return [
        { ...fountain, when: allInHand },
        { ...wayIn, when: { all: [...short, notYet(beenIn(temple, statKey))] } },
        ...fairyPins(temple).map(p => ({ ...p, when: { all: [...short, ...(p.when ? [p.when] : [])] } })),
    ];
}

const TOWN_FAIRY = 'The town’s Stray Fairy';
export const TOWN_FAIRY_BY_DAY_AND_NIGHT = `${TOWN_FAIRY}: in the Laundry Pool by day, in East Clock Town by night`;

/** The town's row says where its fairy is, so it is one for the game as made and one, with no place, where things are moved. */
export const asPlacedOrMoved = (row: CatalogueMission): CatalogueMission[] =>
    row.needsText !== TOWN_FAIRY_BY_DAY_AND_NIGHT
        ? [row]
        : [
              { ...row, when: NOT_MOVED },
              { ...row, id: `${row.id}_anywhere`, needsText: TOWN_FAIRY, pins: [CLOCK_TOWN_FOUNTAIN], when: standsIn(MOVED) },
          ];

/** The row's first step, which says what its Show on map shows till Link has been in (MM-186). */
export function wayInStep({ id, statKey, wayIn, temple }: MmGreatFairyMeta): NonNullable<CatalogueMission['steps']> {
    const t = templeOf(id);
    if (!t || statKey === undefined || wayIn === undefined) return [];
    return [{ id: 'way_in', label: `The way in to ${temple}: ${wayIn}`, done: beenIn(t, statKey) }];
}
