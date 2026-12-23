import type { MapLandmark } from '@gameslate/sdk';
import { mmCollectedBy, MM_SAVED_COLLECT_FLAGS } from '../../live.js';
import { roundTo } from './affine.js';
import type { Collision, Vec3 } from './collision.js';
import { exitIndexOf } from './collision.js';
import type { ActorSpawn } from './scene-commands.js';
import { MM_ACTOR_ID_MASK } from './room-pins.js';

/*
 * Majora's Mask pins read from the scene itself: the exits (collision polygons that load another
 * scene) and the freestanding Pieces of Heart.
 */

/*
 * Where each entrance scene (an MM entrance is scene << 9 | spawn << 4 | layer) leads, in our own
 * words. The scene order is the game's entrance scene table.
 */
const MM_ENTRANCE_SCENE_NAMES: readonly string[] = [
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
    "Odolwa's Lair",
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
    "Twinmold's Lair",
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
    "Goht's Lair",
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
    "Gyorg's Lair",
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

const mean = (points: readonly Vec3[], f: (p: Vec3) => number): number =>
    roundTo(points.reduce((s, p) => s + f(p), 0) / points.length, 1);

/**
 * One pin per exit the scene's collision uses, at the mean of its polygons' corners. `exits` is
 * the scene's exit list: collision exit n leads to exits[n - 1].
 */
export function mmExitPins(col: Collision, exits: readonly number[]): MapLandmark[] {
    const corners = new Map<number, Vec3[]>();
    for (const p of col.polys) {
        const surface = col.surfaces[p.type];
        if (surface === undefined) throw new Error('a polygon names a missing surface type');
        const exit = exitIndexOf(surface);
        if (!exit) continue;
        const list = corners.get(exit) ?? [];
        for (const v of p.vertices) {
            const at = col.vertices[v];
            if (!at) throw new Error('a polygon names a missing vertex');
            list.push(at);
        }
        corners.set(exit, list);
    }
    return [...corners]
        .sort((a, b) => a[0] - b[0])
        .map(([exit, pts]) => {
            const entrance = exits[exit - 1];
            if (entrance === undefined) throw new Error(`exit ${exit} is not in the exit list`);
            return {
                id: `ex_${exit}`,
                label: mmExitLabel(entrance),
                world: [mean(pts, p => p.x), mean(pts, p => p.y), mean(pts, p => p.z)],
                kind: 'exit',
                spoilerFree: true,
            };
        });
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
            });
        }
    }
    return out;
}
