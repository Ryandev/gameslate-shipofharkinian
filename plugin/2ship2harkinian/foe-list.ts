import type { Condition } from '@mabelguide/sdk';
import { DUNGEON_ITEMS_SET, mmWeekEvent, ROOMS_ENTERED_SET } from '../zelda/live.js';
import { anyFoeMet, foesReference, reached, type FoeArea, type FoeBoss, type FoeList } from '../zelda/foe-list.js';
import { mmBossStatus } from './boss-pins.js';
import { MM_ROOMS_READ_FLAG } from './foe-records.js';
import {
    ENTERED_GREAT_BAY_COAST,
    ENTERED_IKANA_GRAVEYARD,
    ENTERED_MOUNTAIN_VILLAGE,
    ENTERED_SNOWHEAD_TEMPLE,
    ENTERED_STONE_TOWER_TEMPLE,
    ENTERED_SWAMP,
    ENTERED_WOODFALL_TEMPLE,
    TOWN_REACHED,
} from './walkthrough.js';

/*
 * Majora's Mask's part of Ref's list of enemies (zelda/foe-list.ts). The game records no enemy met, so one is
 * named once the player has been to a part of the world it lives in: the week events the game sets on coming to
 * each (zeldaret/mm's WEEKEVENTREG_ENTERED_*), which the Song of Time keeps.
 */
const ENTERED_TERMINA_FIELD = mmWeekEvent(0, 0x02);
const ENTERED_PIRATES_FORTRESS = mmWeekEvent(1, 0x10);
const ENTERED_IKANA_CANYON = mmWeekEvent(1, 0x80);
const ENTERED_STONE_TOWER = mmWeekEvent(2, 0x02);
export const ENTERED_INVERTED_STONE_TOWER_TEMPLE = mmWeekEvent(3, 0x04);
/* in one of the moon's trials, whose bits the song keeps too */
const MOON_TRIALS = [0x10, 0x20, 0x40].map(trial => mmWeekEvent(3, trial));

/* a file as the game made it: a randomizer may hand Link any boss's remains, or any song */
const AS_MADE: Condition = { variant: 'vanilla' };

/* no week event is set for this one: the rooms entered this cycle, and what lasts of having been there */
const GREAT_BAY_TEMPLE = 0x49;
const GREAT_BAY_TEMPLE_ITEMS = 2;
const MAP_AND_COMPASS = 0x06;
export const BEEN_TO_GREAT_BAY_TEMPLE: Condition = {
    any: [
        {
            all: [
                { flag: MM_ROOMS_READ_FLAG },
                {
                    any: [0, 1, 2, 3].map(byte => ({
                        bit: { set: ROOMS_ENTERED_SET, index: GREAT_BAY_TEMPLE * 4 + byte, mask: 0xff },
                    })),
                },
            ],
        },
        {
            all: [
                AS_MADE,
                {
                    any: [
                        { bit: { set: DUNGEON_ITEMS_SET, index: GREAT_BAY_TEMPLE_ITEMS, mask: MAP_AND_COMPASS } },
                        { has: 'remains_gyorg' },
                    ],
                },
            ],
        },
    ],
};

/*
 * What the plain game takes Link through before each part of Termina: the mountain's ice needs Woodfall Temple's bow;
 * the bay and Ikana's fence need Epona, whose ranch waits for Snowhead's thaw; the canyon needs the Hookshot, from the
 * pirates; and its spring needs Great Bay Temple's arrows.
 */
const BY_THE_MOUNTAIN = ['woodfall_temple'];
const BY_THE_BAY = [...BY_THE_MOUNTAIN, 'snowhead_temple'];
const BY_THE_CANYON = [...BY_THE_BAY, 'pirates_fortress'];
const BY_THE_TOWER = [...BY_THE_CANYON, 'great_bay_temple'];

const AREAS: readonly FoeArea[] = [
    {
        id: 'clock_town',
        label: 'Clock Town',
        places: ['south_clock_town', 'astral_observatory'],
        record: TOWN_REACHED,
    },
    { id: 'termina_field', label: 'Termina Field', places: ['termina_field'], record: ENTERED_TERMINA_FIELD },
    {
        id: 'swamp',
        label: 'Southern Swamp',
        places: [
            'southern_swamp',
            'road_to_southern_swamp',
            'woods_of_mystery',
            'deku_palace',
            'deku_kings_chamber',
            'deku_shrine',
            'swamp_spider_house',
            'woodfall',
        ],
        record: ENTERED_SWAMP,
    },
    {
        id: 'woodfall_temple',
        label: 'Woodfall Temple',
        places: ['woodfall_temple'],
        within: ['odolwas_lair'],
        dungeonAfter: [],
        record: ENTERED_WOODFALL_TEMPLE,
    },
    {
        id: 'mountain',
        label: 'Snowhead Mountains',
        places: ['mountain_village', 'path_to_mountain_village', 'path_to_goron_village', 'goron_village', 'path_to_snowhead', 'snowhead'],
        after: BY_THE_MOUNTAIN,
        record: ENTERED_MOUNTAIN_VILLAGE,
    },
    {
        id: 'snowhead_temple',
        label: 'Snowhead Temple',
        places: ['snowhead_temple'],
        within: ['gohts_lair'],
        dungeonAfter: BY_THE_MOUNTAIN,
        record: ENTERED_SNOWHEAD_TEMPLE,
    },
    {
        id: 'great_bay',
        label: 'Great Bay',
        places: ['great_bay_coast', 'zora_cape', 'oceanside_spider_house', 'pinnacle_rock'],
        after: BY_THE_BAY,
        record: ENTERED_GREAT_BAY_COAST,
    },
    {
        id: 'pirates_fortress',
        label: 'Pirates’ Fortress',
        places: ['pirates_fortress', 'pirates_fortress_moat', 'pirates_fortress_interior'],
        dungeonAfter: BY_THE_BAY,
        record: ENTERED_PIRATES_FORTRESS,
    },
    {
        id: 'great_bay_temple',
        label: 'Great Bay Temple',
        places: ['great_bay_temple'],
        within: ['gyorgs_lair'],
        dungeonAfter: BY_THE_CANYON,
        record: BEEN_TO_GREAT_BAY_TEMPLE,
    },
    {
        id: 'ikana_graveyard',
        label: 'Ikana Graveyard',
        places: ['ikana_graveyard', 'road_to_ikana', 'beneath_the_graveyard'],
        within: ['dampes_house'],
        after: BY_THE_BAY,
        record: ENTERED_IKANA_GRAVEYARD,
    },
    {
        id: 'ikana_canyon',
        label: 'Ikana Canyon',
        places: ['ikana_canyon', 'sakons_hideout', 'ghost_hut', 'secret_shrine', 'beneath_the_well', 'ancient_castle_of_ikana'],
        within: ['igos_du_ikanas_lair'],
        after: BY_THE_CANYON,
        record: ENTERED_IKANA_CANYON,
    },
    { id: 'stone_tower', label: 'Stone Tower', places: ['stone_tower', 'stone_tower_inverted'], dungeonAfter: BY_THE_TOWER, record: ENTERED_STONE_TOWER },
    {
        id: 'stone_tower_temple',
        label: 'Stone Tower Temple',
        places: ['stone_tower_temple'],
        dungeonAfter: BY_THE_TOWER,
        record: ENTERED_STONE_TOWER_TEMPLE,
    },
    {
        id: 'inverted_stone_tower_temple',
        label: 'Inverted Stone Tower Temple',
        places: ['stone_tower_temple_inverted'],
        /* its door leads to the lair, and the temple's the right way up has none */
        within: ['twinmolds_lair'],
        dungeonAfter: [...BY_THE_TOWER, 'stone_tower_temple'],
        record: ENTERED_INVERTED_STONE_TOWER_TEMPLE,
    },
    {
        id: 'the_moon',
        label: 'The Moon',
        places: ['the_moon'],
        within: ['moon_deku_trial', 'moon_goron_trial', 'moon_zora_trial', 'moon_link_trial', 'majoras_lair'],
        dungeonAfter: [...BY_THE_TOWER, 'stone_tower_temple', 'inverted_stone_tower_temple'],
        record: { any: MOON_TRIALS },
    },
    { id: 'grottos', label: 'Hidden Grottos', places: ['grottos'], unlisted: true },
];

function lairBoss(lair: string): FoeBoss {
    const { revealWhen } = mmBossStatus(lair);
    if (!revealWhen) throw new Error(`${lair}'s boss has no gate`);
    return { lair, met: revealWhen };
}

/* not one of the temples' bosses, but the end of a castle: named once stood before, or once he has taught his song */
const IGOS_MET: Condition = {
    any: [{ at: 'igos_du_ikanas_lair' }, { all: [AS_MADE, { has: 'song_elegy' }] }],
};

const REMAINS_LEFT_OUT = 'beside Majora alone, whose own entry is the fight’s';

export const MM_FOE_LIST: FoeList = {
    areas: AREAS,
    ignored: new Set(),
    bosses: {
        Odolwa: lairBoss('odolwas_lair'),
        Goht: lairBoss('gohts_lair'),
        Gyorg: lairBoss('gyorgs_lair'),
        Twinmold: lairBoss('twinmolds_lair'),
        Majora: lairBoss('majoras_lair'),
    },
    metIn(name, areas) {
        if (name === 'Igos du Ikana') return IGOS_MET;
        const listed = areas.filter(a => !a.unlisted);
        if (listed.length > 0) return { any: listed.map(reached) };
        /* found in grottos alone, which open off Termina Field */
        return areas.length > 0 ? ENTERED_TERMINA_FIELD : undefined;
    },
    leftOut: {
        'ReDead / Gibdo': 'the Map’s name for one whose mask is on, listed as each of the two',
        'Pirate Leader': 'Aviel, listed by her name',
        Shabom: 'nowhere in the game, though its code is',
        "Odolwa's Remains": REMAINS_LEFT_OUT,
        "Gyorg's Remains": REMAINS_LEFT_OUT,
        "Goht's Remains": REMAINS_LEFT_OUT,
        "Twinmold's Remains": REMAINS_LEFT_OUT,
    },
};

export const MM_FOES_REFERENCE = foesReference(
    MM_FOE_LIST,
    'An enemy is named here once you have been to a part of Termina it lives in, and a boss once you have stood before it. Where each is found is read from your own game as the maps are built.',
);

/** Enemies has something on it: a part of Termina reached, or a boss. */
export const MM_ANY_FOE_MET = anyFoeMet(MM_FOE_LIST, AREAS.filter(a => !a.unlisted).map(reached));
