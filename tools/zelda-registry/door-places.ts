import type { Condition } from '@mabelguide/sdk';
import { MM_WORLD_MAP } from '../../plugin/2ship2harkinian/world-map.js';
import { OOT_WORLD_MAP } from '../../plugin/ship-of-harkinian/world-map.js';
import type { WorldMapSpec } from '../../plugin/zelda/tools/world-map-spec.js';

/*
 * The shops and houses whose doors open on a street Link has walked (MM-203, OOT-197). The Map keeps back a way
 * out's name, and the map behind it, while the place it leads to is unvisited; a shop Link stands before is no
 * secret, so its location carries a `reachedWhen` for its street.
 */

/** Streets one walks between without leaving town, and the doors on them. */
interface Town {
    streets: readonly string[];
    doors: readonly string[];
    /** a place Link can only have come to through this town, where the save keeps no record of the town itself */
    behindIt?: readonly string[];
}

export const MM_TOWNS: readonly Town[] = [
    {
        streets: ['south_clock_town', 'north_clock_town', 'east_clock_town', 'west_clock_town', 'laundry_pool'],
        doors: [
            'clock_tower_interior', 'mayors_residence', 'stock_pot_inn', 'milk_bar', 'honey_and_darlings', 'treasure_chest_shop', 'town_shooting_gallery',
            'swordsmans_school', 'post_office', 'trading_post', 'bomb_shop', 'curiosity_shop', 'lottery_shop', 'deku_scrub_playground',
        ],
    },
    { streets: ['road_to_southern_swamp'], doors: ['swamp_shooting_gallery'] },
    { streets: ['southern_swamp'], doors: ['tourist_information', 'magic_hags_potion_shop'] },
    { streets: ['romani_ranch'], doors: ['cucco_shack', 'doggy_racetrack'] },
    { streets: ['mountain_village'], doors: ['mountain_smithy'] },
    { streets: ['goron_shrine'], doors: ['goron_shop'] },
    { streets: ['great_bay_coast'], doors: ['fishermans_hut', 'marine_research_lab'] },
];

export const OOT_TOWNS: readonly Town[] = [
    { streets: ['kokiri_forest'], doors: ['links_house', 'kokiri_houses', 'twins_house', 'midos_house', 'sarias_house', 'kokiri_shop'] },
    {
        streets: ['market', 'back_alley'],
        doors: [
            'back_alley', 'back_alley_house', 'dog_lady_house', 'bombchu_shop', 'bombchu_bowling', 'happy_mask_shop', 'market_potion_shop',
            'treasure_box_shop', 'bazaar', 'shooting_gallery',
        ],
        behindIt: ['hyrule_castle', 'outside_ganons_castle'],
    },
    {
        streets: ['kakariko_village'],
        doors: ['impas_house', 'kakariko_houses', 'house_of_skulltula', 'potion_shop', 'grannys_potion_shop', 'bazaar', 'shooting_gallery'],
    },
    { streets: ['graveyard'], doors: ['gravekeepers_hut'] },
    { streets: ['lon_lon_ranch'], doors: ['lon_lon_stable'] },
    { streets: ['goron_city'], doors: ['goron_shop'] },
    { streets: ['zoras_domain'], doors: ['zora_shop'] },
    { streets: ['lake_hylia'], doors: ['lakeside_laboratory', 'fishing_pond'] },
    { streets: ['gerudo_valley'], doors: ['carpenters_tent'] },
];

/** The ways out of a town's streets that keep their "?" until the place is visited or a step names it, and why. */
export const KEPT_BACK: Readonly<Record<string, string>> = {
    clock_tower_rooftop: 'opens on the last night alone',
    astral_observatory: 'the Bombers keep the way in shut',
    fairy_fountain: 'one map for every Great Fairy, named by her row in Missions',
    windmill_dampes_grave: 'its name tells of the race seven years on',
    bottom_of_the_well: 'no house',
    deku_tree: 'no house',
};

const recorded = (spec: WorldMapSpec, place: string): Condition[] =>
    spec.areas.flatMap(a => a.reached?.[place] ?? []);

const inTown = (spec: WorldMapSpec, { streets, doors, behindIt = [] }: Town): Condition[] => [
    ...[...new Set([...streets, ...doors])].map((at): Condition => ({ at })),
    ...[...streets, ...behindIt].flatMap(place => recorded(spec, place)),
];

/** When each door's place is known by its street: the bazaar, which moves from one town to another, by either. */
export function doorPlaces(spec: WorldMapSpec, towns: readonly Town[]): Record<string, Condition> {
    const known = new Map<string, Condition[]>();
    for (const town of towns) {
        for (const door of town.doors) known.set(door, [...(known.get(door) ?? []), ...inTown(spec, town)]);
    }
    return Object.fromEntries([...known].map(([door, any]) => [door, { any }]));
}

export const MM_DOOR_PLACES = doorPlaces(MM_WORLD_MAP, MM_TOWNS);
export const OOT_DOOR_PLACES = doorPlaces(OOT_WORLD_MAP, OOT_TOWNS);
