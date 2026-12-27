import { knownGoalPins, type Condition } from '@gameslate/sdk';
import type { Cloud, Spot, WorldArea, WorldFog, WorldMapSpec, WorldName } from '../zelda/tools/world-map-spec.js';
import { isMmRegion, MM_REGIONS, mmCloudsLifted, mmRegionVisited, type MmRegion } from './data/world-map-record.js';
import { walkthrough } from './walkthrough.js';

/*
 * Termina as the pause menu draws it: where the game's code draws each cloud, region and owl statue
 * (z_kaleido_scope_NES.c, zeldaret/mm), and which clouds each of Tingle's maps lifts.
 *
 * The save marks a region as one of its scenes loads, and a region is several places: one who has only been to the Woods
 * of Mystery has "Deku Palace" marked, and under the graveyard counts as Ikana Canyon. So a place is taken for reached
 * only where its region can't be marked without it, or by something had only there. In a randomizer an owl statue
 * found elsewhere warps Link past the way in, so there no place is taken for reached by the save alone.
 */

/* the picture's middle in the code's own numbers, whose heights run upwards */
const ACROSS = 109;
const DOWN = 59;
const FOLDER = 'icon_item_field_static';

/* the regions' points are 8 by 8 and the owls' 24 by 12, each placed by its corner */
const region = (x: number, y: number): Spot => [x + ACROSS + 4, DOWN - y + 4];
const owl = (x: number, y: number): Spot => [x + ACROSS + 12, DOWN - y + 6];

const REGION_AT: Readonly<Record<MmRegion, Spot>> = {
    great_bay: region(-70, -10),
    zora_hall: region(-52, -36),
    romani_ranch: region(-11, -19),
    deku_palace: region(-2, -53),
    woodfall: region(8, -27),
    clock_town: region(2, -2),
    snowhead: region(1, 41),
    ikana_graveyard: region(43, 11),
    ikana_canyon: region(52, -3),
    goron_village: region(54, 45),
    stone_tower: region(62, 18),
};

/* the clouds one of Tingle's maps lifts together, and the regions under them: being in one lifts its own ground */
const fogOf = (mask: number, under: readonly MmRegion[], clouds: ReadonlyArray<readonly [string, number, number]>): WorldFog => ({
    clouds: clouds.map(([name, x, y]): Cloud => [`${FOLDER}/gWorldMap${name}Tex`, x + ACROSS, DOWN - y]),
    ground: under.map(r => ({ at: REGION_AT[r], liftedWhen: { any: [mmCloudsLifted(mask), mmRegionVisited(r)] } })),
});

const fog: WorldFog[] = [
    fogOf(0x3, ['clock_town'], [['ClockTownCloud1', -41, 11], ['ClockTownCloud2', 9, 22]]),
    fogOf(0x1c, ['woodfall', 'deku_palace'], [['WoodfallCloud1', 43, -16], ['WoodfallCloud2', -21, -16], ['WoodfallCloud3', -37, -16]]),
    fogOf(0xe0, ['snowhead', 'goron_village'], [['SnowheadCloud1', 43, 59], ['SnowheadCloud2', -69, 24], ['SnowheadCloud3', -69, 59]]),
    fogOf(0x100, ['romani_ranch'], [['RomaniRanchCloud', -32, -11]]),
    fogOf(0x1e00, ['great_bay', 'zora_hall'], [['GreatBayCloud1', -109, -5], ['GreatBayCloud2', -45, -5], ['GreatBayCloud3', -109, 59], ['GreatBayCloud4', -45, 59]]),
    fogOf(0x6000, ['ikana_graveyard', 'ikana_canyon', 'stone_tower'], [['StoneTowerCloud1', 59, 39], ['StoneTowerCloud2', -5, 31]]),
];

const owlStruck = (bit: number): Condition => ({ bit: { set: 'owls', index: bit >> 3, mask: 1 << (bit & 7) } });
const has = (item: string): Condition => ({ has: item });
const inPlain = (any: Condition[]): Condition => ({ all: [{ variant: 'vanilla' }, { any }] });
const inPlainGame = (...any: Condition[]): Condition => inPlain(any);

/* each spot: when the save has its place down as reached, the place, and what one goes into from it. A road the game
 * counts as Clock Town's is Clock Town's here too */
const spot = (at: Spot, reached: Condition, places: readonly [string, ...string[]]): WorldArea => ({
    at,
    places,
    reached: { [places[0]]: reached },
});

/* the Clock Tower's inside is Clock Town's region too, and the game starts there: Link is out in the town once he has
 * struck its statue, been in any other region, or has the song taught only when he comes back to the tower */
const leftTheTower = inPlain([
    owlStruck(4),
    ...Object.keys(MM_REGIONS).filter(isMmRegion).filter(r => r !== 'clock_town').map(mmRegionVisited),
    has('song_healing'),
]);

const areas: WorldArea[] = [
    spot(REGION_AT.clock_town, leftTheTower, [
        'south_clock_town', 'north_clock_town', 'east_clock_town', 'west_clock_town', 'laundry_pool', 'termina_field', 'astral_observatory',
        'road_to_southern_swamp', 'path_to_mountain_village', 'road_to_ikana', 'swamp_shooting_gallery', 'clock_tower_interior', 'clock_tower_rooftop',
        'mayors_residence', 'stock_pot_inn', 'milk_bar', 'honey_and_darlings', 'treasure_chest_shop', 'town_shooting_gallery', 'swordsmans_school',
        'post_office', 'trading_post', 'bomb_shop', 'curiosity_shop', 'lottery_shop', 'deku_scrub_playground',
    ]),
    spot(owl(-16, -7), inPlainGame(mmRegionVisited('romani_ranch')), ['milk_road', 'gorman_track']),
    spot(REGION_AT.romani_ranch, inPlainGame(has('song_epona')), ['romani_ranch', 'ranch_buildings', 'cucco_shack', 'doggy_racetrack']),
    spot(owl(23, -27), inPlainGame(mmRegionVisited('woodfall')), ['southern_swamp', 'swamp_spider_house', 'tourist_information', 'magic_hags_potion_shop', 'woods_of_mystery']),
    spot(REGION_AT.deku_palace, inPlainGame(has('song_sonata')), ['deku_palace', 'deku_kings_chamber', 'deku_shrine']),
    spot(owl(-1, -28), inPlainGame(owlStruck(6), has('remains_odolwa')), ['woodfall', 'woodfall_temple', 'odolwas_lair']),
    spot(owl(-3, 26), inPlainGame(mmRegionVisited('snowhead')), ['mountain_village', 'mountain_smithy', 'goron_graveyard', 'path_to_goron_village', 'goron_racetrack', 'path_to_snowhead']),
    spot(REGION_AT.goron_village, inPlainGame(mmRegionVisited('goron_village')), ['goron_village', 'goron_shrine', 'goron_shop']),
    spot(owl(-9, 39), inPlainGame(owlStruck(2), has('remains_goht')), ['snowhead', 'snowhead_temple', 'gohts_lair']),
    spot(owl(-80, -8), inPlainGame(mmRegionVisited('great_bay')), [
        'great_bay_coast', 'marine_research_lab', 'fishermans_hut', 'oceanside_spider_house', 'pinnacle_rock', 'pirates_fortress', 'pirates_fortress_moat',
        'pirates_fortress_interior',
    ]),
    spot(owl(-64, -38), inPlainGame(owlStruck(1), mmRegionVisited('zora_hall')), ['zora_cape', 'waterfall_rapids', 'great_bay_temple', 'gyorgs_lair']),
    spot(REGION_AT.zora_hall, inPlainGame(mmRegionVisited('zora_hall')), ['zora_hall', 'zora_hall_rooms']),
    spot(REGION_AT.ikana_graveyard, inPlainGame(mmRegionVisited('ikana_graveyard')), ['ikana_graveyard', 'beneath_the_graveyard', 'dampes_house']),
    spot(REGION_AT.ikana_canyon, inPlainGame(owlStruck(8), mmRegionVisited('stone_tower')), [
        'ikana_canyon', 'sakons_hideout', 'ghost_hut', 'music_box_house', 'secret_shrine', 'beneath_the_well', 'ancient_castle_of_ikana', 'igos_du_ikanas_lair',
    ]),
    spot(REGION_AT.stone_tower, inPlainGame(mmRegionVisited('stone_tower')), [
        'stone_tower', 'stone_tower_inverted', 'stone_tower_temple', 'stone_tower_temple_inverted', 'twinmolds_lair',
    ]),
];

/** The places with a map that are nowhere on the picture, and why. */
export const MM_NOT_ON_WORLD_MAP: Readonly<Record<string, string>> = {
    grottos: 'one scene for every hole in the ground, wherever it is',
    fairy_fountain: 'one scene for every Great Fairy, wherever she is',
    lost_woods_intro: 'before Termina',
    before_clock_town: 'before Termina',
    giants_chamber: 'nowhere in Termina',
    the_moon: 'above it',
    moon_deku_trial: 'on the Moon',
    moon_goron_trial: 'on the Moon',
    moon_zora_trial: 'on the Moon',
    moon_link_trial: 'on the Moon',
    majoras_lair: 'on the Moon',
};

const names: WorldName[] = [
    { label: 'Clock Town', place: 'south_clock_town' },
    { label: 'Great Bay Coast', place: 'great_bay_coast' },
    { label: 'Southern Swamp', place: 'southern_swamp' },
    { label: 'Mountain Village', place: 'mountain_village' },
    { label: 'Ikana Canyon', place: 'ikana_canyon' },
    { label: 'Romani Ranch', place: 'romani_ranch' },
    { label: 'Goron Village', place: 'goron_village' },
    { label: 'Zora Hall', place: 'zora_hall' },
    { label: 'Deku Palace', place: 'deku_palace' },
    { label: 'Snowhead', place: 'snowhead' },
    { label: 'Stone Tower', place: 'stone_tower' },
    { label: 'Ikana Graveyard', place: 'ikana_graveyard' },
    { label: 'Woodfall', place: 'woodfall' },
    { label: 'Milk Road', place: 'milk_road' },
    { label: 'Zora Cape', place: 'zora_cape' },
];

export const MM_WORLD_MAP: WorldMapSpec = {
    picture: { texture: `${FOLDER}/gWorldMapImageTex`, palette: `${FOLDER}/gWorldMapImageTLUT`, size: [216, 128] },
    cloudsBy: 'alpha',
    fog,
    areas,
    names,
    goals: knownGoalPins(walkthrough).flatMap(({ locationId, pinIds }) => pinIds.map(pinId => ({ locationId, pinId }))),
};
