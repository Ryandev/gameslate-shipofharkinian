import type { CatalogueChip, Condition, PinRule } from '@mabelguide/sdk';
import type { ChestItem } from '../zelda/chests.js';
import { chestItemRules, equipmentItems } from '../zelda/chests.js';
import { ZELDA_ICON_RULES } from '../zelda/icons.js';
import { NOT_MOVED } from '../zelda/moved.js';
import { DAY_PHASES, type Day } from './days.js';
import { KOUME_POTION, KOUME_SAVED } from './walkthrough.js';
import { MM_OWL_STATUES } from './data/masks.js';

/* Majora's Mask map pin rules: what each registry pin's status depends on. */

const CLOCK_TOWN = [
    'south_clock_town',
    'north_clock_town',
    'east_clock_town',
    'west_clock_town',
    'laundry_pool',
    'before_clock_town',
];

/* Each temple's 15 Stray Fairies are counted separately by the save. Each pin has its own flag;
 * the full count still ticks them all, for a map built before they were told apart. A randomizer's count, and
 * any other rule here that goes by what is held, says nothing of these spots: there a pin ticks by its own
 * flag alone (MM-91), and one with none waits for the player's own tick. */
/* [location, counter, fairy icon colour] */
const TEMPLE_FAIRY_COUNTER: Array<[string, string, string]> = [
    ['woodfall_temple', 'fairiesWoodfall', 'stray_fairy_woodfall'],
    ['snowhead_temple', 'fairiesSnowhead', 'stray_fairy_snowhead'],
    ['great_bay_temple', 'fairiesGreatBay', 'stray_fairy_great_bay'],
    ['stone_tower_temple', 'fairiesStoneTower', 'stray_fairy_stone_tower'],
    ['stone_tower_temple_inverted', 'fairiesStoneTower', 'stray_fairy_stone_tower'],
];
export const TEMPLES = TEMPLE_FAIRY_COUNTER.map(([at]) => at);

const SPIDER_HOUSES: Array<[string, string]> = [
    ['swamp_spider_house', 'swampSkulltulas'],
    ['oceanside_spider_house', 'oceanSkulltulas'],
];

/*
 * Items owned for good once found; Bombchu and Magic Bean chests hold consumables, so get no row.
 * Link starts MM with the Kokiri Sword, so no chest gives it.
 */
export const CHEST_ITEMS: ChestItem[] = [
    { chest: "Hero's Bow Chest", items: ['heros_bow'] },
    { chest: 'Hookshot Chest', items: ['hookshot'] },
    { chest: 'Lens of Truth Chest', items: ['lens_of_truth'] },
    { chest: 'Mirror Shield Chest', items: ['mirror_shield'] },
    { chest: 'Fire Arrow Chest', items: ['fire_arrows'] },
    { chest: 'Ice Arrow Chest', items: ['ice_arrows'] },
    { chest: 'Light Arrow Chest', items: ['light_arrows'] },
    { chest: "Captain's Hat Chest", items: ['captains_hat'] },
    { chest: "Giant's Mask Chest", items: ['giants_mask'] },
];

export const EQUIPMENT = equipmentItems({
    boss_key: 'Boss Key',
    dungeon_map: 'Dungeon Map',
    compass: 'Compass',
    heros_bow: "Hero's Bow",
    hookshot: 'Hookshot',
    lens_of_truth: 'Lens of Truth',
    mirror_shield: 'Mirror Shield',
    kokiri_sword: 'Kokiri Sword',
    fire_arrows: 'Fire Arrows',
    ice_arrows: 'Ice Arrows',
    light_arrows: 'Light Arrows',
});

/*
 * Woods of Mystery: Koume and the monkeys move room each day (rooms 7 / 3 / 5 on days 1 / 2 / 3);
 * pin ids carry the room as `act_r<room>_`. Kotake is in the woods on days 2 and 3.
 */
const WOM = 'woods_of_mystery';
const WOM_ROOM_BY_DAY: Array<[Day, number]> = [
    [1, 7],
    [2, 3],
    [3, 5],
];

const KOTAKE_IN_WOODS = [
    [2, 'act_r8_0'],
    [3, 'act_r6_0'],
] as const;

function woodsOfMysteryRules(): PinRule[] {
    const byRoom = WOM_ROOM_BY_DAY.map(([day, room]) => ({
        id: `wom_room${room}_npcs`,
        match: { at: WOM, ids: [`act_r${room}_1`, `act_r${room}_5`, `act_r${room}_6`] },
        hiddenWhen: { not: { any: DAY_PHASES(day) } },
    }));
    return [
        ...byRoom,
        {
            id: 'wom_koume_saved',
            match: { at: WOM, label: 'Koume' },
            hiddenWhen: { flag: 'saved_koume' },
        },
        ...KOTAKE_IN_WOODS.map(([day, id]) => ({
            id: `wom_kotake_day${day}`,
            match: { at: WOM, ids: [id] },
            hiddenWhen: { not: { any: DAY_PHASES(day) } },
        })),
        {
            /* her counter is empty from the second day until she has given the potion (EnTrt) */
            id: 'kotake_away',
            match: { at: 'magic_hags_potion_shop', label: 'Kotake' },
            hiddenWhen: { all: [{ any: [...DAY_PHASES(2), ...DAY_PHASES(3)] }, { not: KOUME_POTION }, { not: KOUME_SAVED }] },
        },
    ];
}

/* What stands somewhere else each day, by the spawn's own days (the wounded Zora) or its hours (the
 * town's Stray Fairy: the pool by day, East Clock Town by night). Only today's place is on the map. */
const DAYS = [1, 2, 3] as const;
const ANY_NIGHT = DAYS.map(d => ({ difficulty: `night_${d}` }));
const ANY_DAY = DAYS.map(d => ({ difficulty: `day_${d}` }));
const MIKAU_BY_DAY = [
    [1, 'act_r0_3'],
    [2, 'act_r0_5'],
    [3, 'act_r0_4'],
] as const;
const movingRules: PinRule[] = [
    ...MIKAU_BY_DAY.map(([day, id]) => ({
        id: `mikau_day${day}`,
        match: { at: 'great_bay_coast', ids: [id] },
        hiddenWhen: { any: DAYS.filter(d => d !== day).flatMap(DAY_PHASES) },
    })),
    { id: 'fairy_by_day', match: { at: 'laundry_pool', labelContains: 'Stray Fairy' }, hiddenWhen: { any: ANY_NIGHT } },
    { id: 'fairy_by_night', match: { at: 'east_clock_town', labelContains: 'Stray Fairy' }, hiddenWhen: { any: ANY_DAY } },
];

const whereMade = (c: Condition): Condition => ({ all: [NOT_MOVED, c] });

export const pinRules: PinRule[] = [
    ...MM_OWL_STATUES.map(o => ({
        id: `owl_${o.locationId}`,
        match: { at: o.locationId, label: 'Owl Statue' },
        collectedBy: whereMade({ bit: { set: 'owls', index: o.bit >> 3, mask: 1 << (o.bit & 7) } }),
    })),
    ...CLOCK_TOWN.map(at => ({
        id: `fairy_${at}`,
        match: { at, labelContains: 'Stray Fairy' },
        collectedBy: whereMade({ flag: 'clock_town_fairy' }),
        /* no Clock Town fairy icon is extracted; the Woodfall one is the closest match */
        icon: 'stray_fairy_woodfall',
    })),
    ...TEMPLE_FAIRY_COUNTER.map(([at, counter, icon]) => ({
        id: `fairies_${at}`,
        match: { at, labelContains: 'Stray Fairy' },
        collectedBy: whereMade({ counter, gte: 15 }),
        icon,
    })),
    ...SPIDER_HOUSES.map(([at, counter]) => ({
        id: `skulltulas_${at}`,
        /* the gold ones: a plain Skulltula hangs there too */
        match: { at, labelContains: 'Gold Skulltula' },
        collectedBy: whereMade({ counter, gte: 30 }),
    })),
    ...chestItemRules(CHEST_ITEMS, { variant: 'vanilla' }),
    ...woodsOfMysteryRules(),
    ...movingRules,
    ...ZELDA_ICON_RULES,
];

export const chips: CatalogueChip[] = [
    {
        id: 'stray_fairies',
        label: 'Stray Fairies ({counter:strayFairies}/15)',
        prompt: 'Which Stray Fairies in {location} are near me or reachable with my current items?',
        when: { all: [NOT_MOVED, { counter: 'strayFairies', lte: 14 }, { any: TEMPLES.map(at => ({ at })) }] },
    },
    {
        id: 'schedule',
        label: 'Events on {difficulty}',
        when: NOT_MOVED,
        prompt: "What Bombers' Notebook events, side quests or mask rewards happen on {difficulty} around {location} that I can do right now?",
    },
    {
        id: 'where_next',
        label: 'Where should I head next?',
        prompt: 'Based on my masks, songs and Boss Remains, where should my main path lead next from {location}?',
    },
];
