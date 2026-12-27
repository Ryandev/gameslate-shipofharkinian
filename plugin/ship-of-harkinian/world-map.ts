import type { PictureBox, Spot, WorldArea, WorldFog, WorldMapSpec, WorldName } from '../zelda/tools/world-map-spec.js';
import { worldAreaReached } from './foe-records.js';

/*
 * Hyrule as the pause menu draws it: where the game's code draws each cloud, area and point (z_kaleido_scope.c and
 * z_kaleido_map.c, zeldaret/oot), and the bit of the save's `worldMapAreaData` that says each was reached. A scene's
 * own header gives its area's number (command 0x19), which world-map-archive.test.ts holds the places below to.
 */

/* the picture's middle in the code's own numbers, whose heights run upwards */
const ACROSS = 108;
const DOWN = 58;
/* a point is eight pixels across, placed by its corner */
const POINT_HALF = 4;

const FOLDER = 'textures/icon_item_field_static';

/* a cloud by its number: its left and top, and the area that lifts it */
const CLOUDS: ReadonlyArray<readonly [cloud: number, x: number, y: number, area: number]> = [
    [16, 47, 15, 5], [15, -49, 40, 0], [14, -17, 11, 19], [13, -15, 45, 14], [12, -9, 52, 15], [11, 24, 37, 1], [10, 43, 36, 2], [9, 14, 57, 16],
    [8, 9, 54, 18], [7, 38, 33, 3], [6, 82, 31, 7], [5, 71, 45, 8], [4, -76, 32, 9], [3, -87, 42, 12], [2, -108, 49, 11], [1, -54, -10, 6],
];

const fog: WorldFog[] = CLOUDS.map(([cloud, x, y, area]) => ({
    clouds: [[`${FOLDER}/gWorldMapCloud${cloud}Tex`, x + ACROSS, DOWN - y]],
    ground: [{ at: [x + ACROSS, DOWN - y], liftedWhen: worldAreaReached(area) }],
}));

interface Area {
    /** its number: its bit in the save */
    bit: number;
    place: string;
    /** the box the game lights it in: left, top, width and height */
    box: PictureBox;
    /** the point the game marks it with; the middle of its box where it has none */
    point?: Spot;
    /** what one goes into from it: houses, caves and dungeons */
    within?: readonly string[];
    /** the places the save has down as reached, by their bit, where that isn't its own place alone */
    reached?: Readonly<Record<string, number>>;
}

const CASTLE_BOX: PictureBox = [-6, 50, 32, 17];

const AREAS: readonly Area[] = [
    { bit: 0, place: 'hyrule_field', box: [-41, 30, 96, 59], point: [14, 7] },
    { bit: 1, place: 'kakariko_village', box: [19, 36, 32, 19], point: [35, 30], within: ['grannys_potion_shop', 'house_of_skulltula', 'impas_house', 'kakariko_houses', 'potion_shop', 'windmill_dampes_grave', 'bottom_of_the_well'] },
    { bit: 2, place: 'graveyard', box: [44, 35, 32, 13], within: ['gravekeepers_hut', 'royal_familys_tomb', 'redead_grave', 'grave_fairys_fountain', 'shadow_temple', 'shadow_temple_boss'] },
    { bit: 3, place: 'zoras_river', box: [40, 26, 48, 19] },
    { bit: 4, place: 'kokiri_forest', box: [49, 7, 48, 38], point: [74, -9], within: ['links_house', 'kokiri_houses', 'twins_house', 'midos_house', 'sarias_house', 'kokiri_shop', 'deku_tree', 'deku_tree_boss'] },
    { bit: 5, place: 'sacred_forest_meadow', box: [51, 11, 32, 17], within: ['forest_temple', 'forest_temple_boss'] },
    { bit: 6, place: 'lake_hylia', box: [-49, -31, 48, 38], point: [-33, -49], within: ['lakeside_laboratory', 'fishing_pond', 'water_temple', 'water_temple_boss'] },
    { bit: 7, place: 'zoras_domain', box: [83, 30, 32, 17], point: [89, 25], within: ['zora_shop'] },
    { bit: 8, place: 'zoras_fountain', box: [80, 38, 32, 13], within: ['jabu_jabu', 'jabu_jabu_boss', 'ice_cavern'] },
    { bit: 9, place: 'gerudo_valley', box: [-67, 23, 32, 26], point: [-56, 15], within: ['carpenters_tent'] },
    { bit: 10, place: 'lost_woods', box: [50, 2, 16, 16], point: [58, 1] },
    { bit: 11, place: 'desert_colossus', box: [-109, 42, 32, 26], within: ['spirit_temple', 'spirit_temple_boss'] },
    { bit: 12, place: 'gerudos_fortress', box: [-76, 40, 32, 26], point: [-67, 27], within: ['thieves_hideout', 'gerudo_training_ground'] },
    { bit: 13, place: 'haunted_wasteland', box: [-86, 32, 16, 16], point: [-93, 31] },
    {
        bit: 14, place: 'market', box: [-10, 38, 32, 19], point: [1, 38],
        within: ['market_entrance', 'market_guard_house', 'back_alley', 'back_alley_house', 'bombchu_bowling', 'bombchu_shop', 'dog_lady_house', 'happy_mask_shop', 'market_potion_shop', 'treasure_box_shop', 'temple_of_time', 'temple_of_time_exterior'],
        /* its gatehouse sets the bit before the market is seen */
        reached: { market_entrance: 14 },
    },
    {
        bit: 15, place: 'hyrule_castle', box: CASTLE_BOX, within: ['castle_courtyard', 'castle_courtyard_zelda'],
    },
    {
        /* seven years on it has a number of its own, in the same box */
        bit: 21, place: 'outside_ganons_castle', box: CASTLE_BOX,
        within: ['inside_ganons_castle', 'ganons_tower', 'ganons_tower_exterior', 'ganondorf_boss', 'ganon_boss', 'ganons_castle_collapse', 'ganons_tower_collapse'],
    },
    { bit: 16, place: 'death_mountain_trail', box: [19, 57, 32, 26], point: [24, 47], within: ['dodongos_cavern', 'dodongos_cavern_boss'] },
    { bit: 17, place: 'death_mountain_crater', box: [24, 58, 32, 13], within: ['fire_temple', 'fire_temple_boss'] },
    { bit: 18, place: 'goron_city', box: [11, 56, 32, 17], within: ['goron_shop'] },
    { bit: 19, place: 'lon_lon_ranch', box: [-17, 12, 32, 17], point: [-10, 8], within: ['lon_lon_buildings', 'lon_lon_stable'] },
];

const areas: WorldArea[] = AREAS.map(({ bit, place, box: [x, y, w, h], point, within = [], reached = { [place]: bit } }) => ({
    at: point ? [point[0] + ACROSS + POINT_HALF, DOWN - point[1] + POINT_HALF] : [x + ACROSS + w / 2, DOWN - y + h / 2],
    places: [place, ...within],
    reached: Object.fromEntries(Object.entries(reached).map(([id, n]) => [id, worldAreaReached(n)])),
}));

/** The places with a map that are nowhere on the picture, and why. */
export const OOT_NOT_ON_WORLD_MAP: Readonly<Record<string, string>> = {
    grottos: 'one scene for every hole in the ground, wherever it is',
    fairys_fountain: 'one scene for every fountain, wherever it is',
    great_fairys_fountain: 'one scene for several fountains, wherever they are',
    bazaar: 'in Castle Town, and seven years on in Kakariko Village',
    shooting_gallery: 'in Castle Town, and seven years on in Kakariko Village',
};

const names: WorldName[] = [
    { label: 'Hyrule Field', place: 'hyrule_field' },
    { label: 'Kakariko Village', place: 'kakariko_village' },
    /* the save marks it at the gatehouse; what it opens is the market, once Link has been seen there */
    { label: 'Castle Town', place: 'market_entrance', opens: 'market' },
    { label: 'Zora’s Domain', place: 'zoras_domain' },
    { label: 'Kokiri Forest', place: 'kokiri_forest' },
    { label: 'Lake Hylia', place: 'lake_hylia' },
    { label: 'Gerudo Valley', place: 'gerudo_valley' },
    { label: 'Gerudo’s Fortress', place: 'gerudos_fortress' },
    { label: 'Lost Woods', place: 'lost_woods' },
    { label: 'Lon Lon Ranch', place: 'lon_lon_ranch' },
    { label: 'Haunted Wasteland', place: 'haunted_wasteland' },
    { label: 'Desert Colossus', place: 'desert_colossus' },
    /* one spot, and what stands there in Link's own time */
    { label: 'Hyrule Castle', place: 'hyrule_castle', hiddenWhen: { flag: 'is_adult' } },
    { label: 'Hyrule Castle', place: 'outside_ganons_castle', hiddenWhen: { not: { flag: 'is_adult' } } },
    { label: 'Zora’s River', place: 'zoras_river' },
    { label: 'Death Mountain Trail', place: 'death_mountain_trail' },
    { label: 'Goron City', place: 'goron_city' },
    { label: 'Sacred Forest Meadow', place: 'sacred_forest_meadow' },
    { label: 'Zora’s Fountain', place: 'zoras_fountain' },
    { label: 'Death Mountain Crater', place: 'death_mountain_crater' },
    { label: 'Graveyard', place: 'graveyard' },
];

/* the Kokiri Forest's box, where the game starts and no cloud is */
const START: PictureBox = [49 + ACROSS, DOWN - 7, 48, 38];

export const OOT_WORLD_MAP: WorldMapSpec = {
    picture: { texture: `${FOLDER}/gWorldMapImageTex`, palette: `${FOLDER}/gWorldMapImageTLUT`, size: [216, 128] },
    cloudsBy: 'brightness',
    start: START,
    fog,
    areas,
    names,
};
