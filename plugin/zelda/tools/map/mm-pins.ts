import { guard, type MapLandmark } from '@gameslate/sdk';
import { cellId, mmCollectedBy, mmSavedSwitchSetBy, MM_SAVED_COLLECT_FLAGS } from '../../live.js';
import type { Collision } from './collision.js';
import { exitPins, type WayOutPlace, type WayOutRooms } from './exit-pins.js';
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
            return own === undefined ? { label: mmExitLabel(entrance) } : { label: own, within: true };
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
                    world: [a.x, a.y, a.z],
                    kind: 'exit',
                    spoilerFree: true,
                    cell: cellId([room]),
                },
            ];
        }),
    );
}

/* the temples whose way in is part of an actor, not of the place's own ground: Woodfall's rises from the lake with
 * its doors, and a turtle carries Link to Great Bay's (z_dm_char01.c, z_dm_char08.c) */
const TEMPLE_WAYS_IN: ReadonlyMap<string, { actor: number; params: number; temple: string }> = new Map([
    ['woodfall', { actor: 0x0193, params: 2, temple: 'Woodfall Temple' }],
    ['zora_cape', { actor: 0x019a, params: 0, temple: 'Great Bay Temple' }],
]);

/** The way in to a temple that no exit of its place marks (MM-186): where the actor that has it is. */
export function mmTempleWayInPins(placeId: string, actors: ReadonlyMap<number, readonly ActorSpawn[]>): MapLandmark[] {
    const way = TEMPLE_WAYS_IN.get(placeId);
    if (!way) return [];
    const found = [...actors].flatMap(([room, list]) =>
        list.filter(a => (a.id & MM_ACTOR_ID_MASK) === way.actor && a.params === way.params).map(a => ({ room, a })),
    );
    const [only] = found;
    guard(only !== undefined && found.length === 1, () => `${placeId} has ${found.length} ways in to ${way.temple}, not one`);
    const { room, a } = only;
    return [
        {
            id: 'temple_way_in',
            label: `Exit to ${way.temple}`,
            world: [a.x, a.y, a.z],
            kind: 'exit',
            spoilerFree: true,
            cell: cellId([room]),
        },
    ];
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
