import { guard, type MapLandmark } from '@gameslate/sdk';
import { cellId, mmCollectedBy, mmSavedSwitchSetBy, MM_SAVED_COLLECT_FLAGS } from '../../live.js';
import type { Collision } from './collision.js';
import { exitPins, type WayOutPlace, type WayOutRooms, type WayTo } from './exit-pins.js';
import { MM_ACTOR_ID_MASK } from './scene-commands.js';
import type { ActorSpawn } from './scene-commands.js';

/*
 * Majora's Mask pins read from the scene itself: the exits (collision polygons that load another
 * scene) and the freestanding Pieces of Heart.
 */

/*
 * Where each entrance scene (an MM entrance is scene << 9 | spawn << 4 | layer) leads, in our own
 * words. The scene order is the game's entrance scene table. A temple's lair is "the boss", as in
 * Ocarina of Time: the way in never names a boss its own pin still keeps back (MM-104).
 */
export const MM_ENTRANCE_SCENE_NAMES: readonly string[] = [
    "Mayor's Residence",
    "Majora's Lair",
    "Magic Hags' Potion Shop",
    'Romani Ranch Barn',
    "Honey & Darling's Shop",
    'Beneath the Graveyard',
    'Southern Swamp',
    'Curiosity Shop',
    '',
    '',
    'Hidden Grotto',
    '',
    '',
    '',
    'Cutscene',
    '',
    'Ikana Canyon',
    "Pirates' Fortress",
    'Milk Bar',
    'Stone Tower Temple',
    'Treasure Chest Shop',
    'Stone Tower Temple (Inverted)',
    'Clock Tower Rooftop',
    'Clock Tower Twisted Hallway',
    'Woodfall Temple',
    'Path to Mountain Village',
    'Ancient Castle of Ikana',
    'Deku Scrub Playground',
    'the boss',
    'Town Shooting Gallery',
    'Snowhead Temple',
    'Milk Road',
    "Pirates' Fortress Interior",
    'Swamp Shooting Gallery',
    'Pinnacle Rock',
    "Great Fairy's Fountain",
    'Swamp Spider House',
    'Oceanside Spider House',
    'Astral Observatory',
    'Moon (Deku Trial)',
    'Deku Palace',
    'Mountain Smithy',
    'Termina Field',
    'Post Office',
    'Marine Research Lab',
    "Dampé's House",
    '',
    'Goron Shrine',
    'Zora Hall',
    'Trading Post',
    'Romani Ranch',
    'the boss',
    'Great Bay Coast',
    'Zora Cape',
    'Lottery Shop',
    '',
    "Pirates' Fortress Moat",
    "Fisherman's Hut",
    'Goron Shop',
    "Deku King's Chamber",
    'Moon (Goron Trial)',
    'Road to Southern Swamp',
    'Doggy Racetrack',
    'Cucco Shack',
    'Ikana Graveyard',
    'the boss',
    'Southern Swamp',
    'Woodfall',
    'Moon (Zora Trial)',
    'Goron Village',
    'Great Bay Temple',
    'Waterfall Rapids',
    'Beneath the Well',
    'Zora Hall Stage & Rooms',
    'Goron Village',
    'Goron Graveyard',
    "Sakon's Hideout",
    'Mountain Village',
    'Ghost Hut',
    'Deku Shrine',
    'Road to Ikana',
    "Swordsman's School",
    'Music Box House',
    "Igos du Ikana's Lair",
    'Tourist Information',
    'Stone Tower',
    'Stone Tower (Inverted)',
    'Mountain Village',
    'Path to Snowhead',
    'Snowhead',
    'Path to Goron Village',
    'Path to Goron Village',
    'the boss',
    'Secret Shrine',
    'Stock Pot Inn',
    'Great Bay Turtle',
    'Clock Tower Interior',
    'Woods of Mystery',
    'Lost Woods',
    'Moon (Link Trial)',
    'The Moon',
    'Bomb Shop',
    'Chamber of the Four Giants',
    'Gorman Track',
    'Goron Racetrack',
    'East Clock Town',
    'West Clock Town',
    'North Clock Town',
    'South Clock Town',
    'Laundry Pool',
];

/**
 * The place (our id) each of those scenes is, '' where the table has none. Which place each number means,
 * read from 2 Ship 2 Harkinian 4.0.2's src/code/z_scene_table.c; entrances.test.ts compares every row with it.
 */
export const MM_ENTRANCE_PLACES: readonly string[] = [
    'mayors_residence',
    'majoras_lair',
    'magic_hags_potion_shop',
    'ranch_buildings',
    'honey_and_darlings',
    'beneath_the_graveyard',
    'southern_swamp',
    'curiosity_shop',
    '',
    '',
    'grottos',
    '',
    '',
    '',
    'cutscene_scene',
    '',
    'ikana_canyon',
    'pirates_fortress',
    'milk_bar',
    'stone_tower_temple',
    'treasure_chest_shop',
    'stone_tower_temple_inverted',
    'clock_tower_rooftop',
    'before_clock_town',
    'woodfall_temple',
    'path_to_mountain_village',
    'ancient_castle_of_ikana',
    'deku_scrub_playground',
    'odolwas_lair',
    'town_shooting_gallery',
    'snowhead_temple',
    'milk_road',
    'pirates_fortress_interior',
    'swamp_shooting_gallery',
    'pinnacle_rock',
    'fairy_fountain',
    'swamp_spider_house',
    'oceanside_spider_house',
    'astral_observatory',
    'moon_deku_trial',
    'deku_palace',
    'mountain_smithy',
    'termina_field',
    'post_office',
    'marine_research_lab',
    'dampes_house',
    '',
    'goron_shrine',
    'zora_hall',
    'trading_post',
    'romani_ranch',
    'twinmolds_lair',
    'great_bay_coast',
    'zora_cape',
    'lottery_shop',
    '',
    'pirates_fortress_moat',
    'fishermans_hut',
    'goron_shop',
    'deku_kings_chamber',
    'moon_goron_trial',
    'road_to_southern_swamp',
    'doggy_racetrack',
    'cucco_shack',
    'ikana_graveyard',
    'gohts_lair',
    'southern_swamp',
    'woodfall',
    'moon_zora_trial',
    'goron_village',
    'great_bay_temple',
    'waterfall_rapids',
    'beneath_the_well',
    'zora_hall_rooms',
    'goron_village',
    'goron_graveyard',
    'sakons_hideout',
    'mountain_village',
    'ghost_hut',
    'deku_shrine',
    'road_to_ikana',
    'swordsmans_school',
    'music_box_house',
    'igos_du_ikanas_lair',
    'tourist_information',
    'stone_tower',
    'stone_tower_inverted',
    'mountain_village',
    'path_to_snowhead',
    'snowhead',
    'path_to_goron_village',
    'path_to_goron_village',
    'gyorgs_lair',
    'secret_shrine',
    'stock_pot_inn',
    'great_bay_cutscene',
    'clock_tower_interior',
    'woods_of_mystery',
    'lost_woods_intro',
    'moon_link_trial',
    'the_moon',
    'bomb_shop',
    'giants_chamber',
    'gorman_track',
    'goron_racetrack',
    'east_clock_town',
    'west_clock_town',
    'north_clock_town',
    'south_clock_town',
    'laundry_pool',
];

/* Ids that each hold several of the game's places, or one in parts that don't join, as `OOT_PARTED_PLACES`:
 * archive.test.ts finds the parts no door joins; the graves, whose two ways in arrive in one room, are listed by hand. */
export const MM_PARTED_PLACES: ReadonlySet<string> = new Set([
    'fairy_fountain',
    'pirates_fortress_interior',
    'beneath_the_graveyard',
    'dampes_house',
]);
/* and these say nothing of which grotto, building or room the door leads to, as `OOT_UNTOLD_PLACES` */
export const MM_UNTOLD_PLACES: ReadonlySet<string> = new Set(['grottos', 'ranch_buildings', 'zora_hall_rooms']);

/* single spawns that are a place of their own, as "scene:spawn" */
const MM_SPAWN_LABELS: ReadonlyMap<string, string> = new Map([
    ['10:16', 'Exit to Lone Peak Shrine'],
    ['38:0', "Bombers' Hideout"],
    ['94:1', 'Stock Pot Inn (Upstairs)'],
    ['7:1', "Kafei's Hideout"],
    ['40:5', 'Deku Palace (Upper Ledge)'],
    ['59:1', "Monkey's Cell (Upper)"],
    ['66:4', 'Southern Swamp (Outer Ledge)'],
    ['3:1', 'Ranch House'],
]);

/** An exit back to wherever the player came in from (a grotto's way out). */
const ENTRANCE_RETURN = 0xffff;

/** What an exit leading to this entrance is called. */
export function mmExitLabel(entrance: number): string {
    if (entrance === ENTRANCE_RETURN) return 'Exit (back the way you came)';
    const scene = entrance >>> 9;
    const spawn = (entrance >>> 4) & 0x1f;
    const special = MM_SPAWN_LABELS.get(`${scene}:${spawn}`);
    if (special) return special;
    const name = MM_ENTRANCE_SCENE_NAMES[scene];
    if (!name) throw new Error(`entrance 0x${entrance.toString(16)} leads to no scene`);
    return `Exit to ${name}`;
}

/** The place a tap on an exit opens, by the game's entrance table (MM-163). */
export function mmWayTo(entrance: number): WayTo {
    if (entrance === ENTRANCE_RETURN) return {};
    const place = MM_ENTRANCE_PLACES[entrance >>> 9];
    if (!place) throw new Error(`entrance 0x${entrance.toString(16)} leads to no scene`);
    if (MM_UNTOLD_PLACES.has(place)) return {};
    return MM_PARTED_PLACES.has(place) ? { area: place } : { opensPlace: place };
}

/** `ownLabel` names a way that leads back into the scene itself: "Exit to" where Link already is says nothing. */
export const mmExitPins = (
    col: Collision,
    exits: readonly number[],
    {
        rooms,
        ownLabel = () => undefined,
        walked = () => true,
    }: {
        rooms: WayOutRooms;
        ownLabel?: (entrance: number, at: WayOutPlace) => string | undefined;
        walked?: (exit: number) => boolean;
    },
): MapLandmark[] =>
    exitPins(col, exits, {
        nameOf: (entrance, at) => {
            const own = ownLabel(entrance, at);
            return own === undefined ? { label: mmExitLabel(entrance), ...mmWayTo(entrance) } : { label: own, within: true };
        },
        rooms,
        walked,
    });

/* the first exit of a scene that Link's own steps don't take (Player_HandleExitsAndVoids, 2 Ship 2
 * Harkinian 4.0.2) */
const FIRST_UNWALKED_EXIT: ReadonlyMap<string, number> = new Map([
    ['Z2_GORONRACE', 3],
    ['Z2_DEKU_KING', 3],
    ['Z2_20SICHITAI', 0x15],
    ['Z2_20SICHITAI2', 0x15],
    ['Z2_11GORONNOSATO', 6],
]);
export const isWalkedExit = (sceneKey: string, exit: number): boolean =>
    exit < (FIRST_UNWALKED_EXIT.get(sceneKey) ?? Infinity);

const MM_DOOR_WARP = 0x0038;
/* the portal that stands open; a temple's own kinds open only once its boss has been beaten */
const OPEN_PORTAL = 0;

/** The ways out that are a portal, not a doorway (the Moon's four trials): DoorWarp1's params name the exit. */
export function mmPortalPins(
    exits: readonly number[],
    actors: ReadonlyMap<number, readonly ActorSpawn[]>,
): MapLandmark[] {
    return [...actors].flatMap(([room, list]) =>
        list.flatMap((a, idx): MapLandmark[] => {
            if ((a.id & MM_ACTOR_ID_MASK) !== MM_DOOR_WARP || (a.params & 0xff) !== OPEN_PORTAL) return [];
            const entrance = exits[a.params >> 8];
            if (entrance === undefined) throw new Error(`a portal names exit ${a.params >> 8}, not in the exit list`);
            return [
                {
                    id: `portal_r${room}_${idx}`,
                    label: mmExitLabel(entrance),
                    ...mmWayTo(entrance),
                    world: [a.x, a.y, a.z],
                    kind: 'exit',
                    spoilerFree: true,
                    cell: cellId([room]),
                },
            ];
        }),
    );
}

const TURTLE = 0x019a;
/* the emblem that turns the Stone Tower over, and back: its switch is the one Obj_Wturn waits for in either scene */
const TOWER_EMBLEM = {
    id: 'tower_turns',
    actor: 0x00b2,
    params: 0x1418,
    context: 'Shoot the emblem with a Light Arrow and the whole tower turns over.',
};

interface ActorWay {
    id: string;
    actor: number;
    params: number;
    label: string;
    opensPlace: string;
    context?: string;
}
/*
 * The ways out that are part of an actor, not of the place's own ground: Woodfall Temple rises from the lake with its
 * doors, a turtle carries Link to Great Bay Temple and back, and the Stone Tower turns over (z_dm_char01.c,
 * z_dm_char08.c, z_obj_lightswitch.c and z_obj_wturn.c, 2 Ship 2 Harkinian 4.0.2).
 */
const ACTOR_WAYS: ReadonlyMap<string, ActorWay> = new Map([
    ['woodfall', { id: 'temple_way_in', actor: 0x0193, params: 2, label: 'Exit to Woodfall Temple', opensPlace: 'woodfall_temple' }],
    ['zora_cape', { id: 'temple_way_in', actor: TURTLE, params: 0, label: 'Exit to Great Bay Temple', opensPlace: 'great_bay_temple' }],
    ['great_bay_temple', { id: 'turtle_way_out', actor: TURTLE, params: 0, label: 'Exit to Zora Cape', opensPlace: 'zora_cape' }],
    ['stone_tower', { ...TOWER_EMBLEM, label: 'Exit to Stone Tower (Inverted)', opensPlace: 'stone_tower_inverted' }],
    ['stone_tower_inverted', { ...TOWER_EMBLEM, label: 'Exit to Stone Tower', opensPlace: 'stone_tower' }],
]);

/** The way out of a place that no exit of its ground marks (MM-181, MM-198): where the actor that has it is. */
export function mmActorWayPins(placeId: string, actors: ReadonlyMap<number, readonly ActorSpawn[]>): MapLandmark[] {
    const way = ACTOR_WAYS.get(placeId);
    if (!way) return [];
    const { id, label, opensPlace, context } = way;
    const found = [...actors].flatMap(([room, list]) =>
        list.filter(a => (a.id & MM_ACTOR_ID_MASK) === way.actor && a.params === way.params).map(a => ({ room, a })),
    );
    const [only] = found;
    guard(only !== undefined && found.length === 1, () => `${placeId} has ${found.length} of the actor behind "${label}", not one`);
    const { room, a } = only;
    return [{ id, label, opensPlace, world: [a.x, a.y, a.z], kind: 'exit', spoilerFree: true, cell: cellId([room]), ...(context ? { context } : {}) }];
}

const MM_EN_ITEM00 = 0x000e;
const ITEM00_HEART_PIECE = 6;

/** The freestanding Pieces of Heart (collectible actors) in each room of a scene. */
export function mmHeartPieces(
    scene: number,
    actors: ReadonlyMap<number, readonly ActorSpawn[]>,
): MapLandmark[] {
    const out: MapLandmark[] = [];
    for (const [room, list] of [...actors].sort((a, b) => a[0] - b[0])) {
        for (const [idx, a] of list.entries()) {
            if ((a.id & MM_ACTOR_ID_MASK) !== MM_EN_ITEM00) continue;
            if ((a.params & 0xff) !== ITEM00_HEART_PIECE) continue;
            const flag = (a.params >> 8) & 0x7f;
            out.push({
                /* known by its flag, as a chest is, so the checklist can point at it */
                id: flag > 0 ? `heart_c${flag}` : `hp_r${room}_${idx}`,
                label: 'Piece of Heart',
                world: [a.x, a.y, a.z],
                kind: 'poi',
                /* flag 0 is never set, and one past the first word isn't saved */
                ...(flag > 0 && flag < MM_SAVED_COLLECT_FLAGS
                    ? { collectedBy: mmCollectedBy(scene, flag) }
                    : {}),
                cell: cellId([room]),
            });
        }
    }
    return out;
}

const MM_EN_TALK_GIBUD = 0x01da;
/* what each asks for, by the low bits of its params (sRequestedItemTable, z_en_talk_gibud.c, 2 Ship 2
 * Harkinian 4.0.2); it lets Link by for good once given it, by a switch of the scene */
const GIBDO_ASKS_FOR: readonly string[] = [
    'a Blue Potion',
    '5 Magic Beans',
    'Spring Water',
    'a Fish',
    'Bugs',
    '10 Deku Nuts',
    '10 Bombs',
    'Hot Spring Water',
    'a Big Poe',
    'Milk',
];

/** The Gibdos that stand in a doorway Beneath the Well until given what they ask for (MM-123). */
export const mmGibdoPins = (sceneNum: number, actors: ReadonlyMap<number, readonly ActorSpawn[]>): MapLandmark[] =>
    [...actors].flatMap(([room, list]) =>
        list.flatMap((a, idx): MapLandmark[] => {
            if ((a.id & MM_ACTOR_ID_MASK) !== MM_EN_TALK_GIBUD) return [];
            const item = GIBDO_ASKS_FOR[a.params & 0xf];
            if (item === undefined) throw new Error(`a Gibdo asks for item ${a.params & 0xf}, not in the game's table`);
            return [
                {
                    id: `gibdo_r${room}_${idx}`,
                    label: `Gibdo: wants ${item}`,
                    world: [a.x, a.y, a.z],
                    kind: 'poi',
                    spoilerFree: false,
                    collectedBy: mmSavedSwitchSetBy(sceneNum, (a.params >> 4) & 0xff),
                    cell: cellId([room]),
                },
            ];
        }),
    );
