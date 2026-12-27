import { getMmEnemyLabel, getMmNpcLabel } from '../../2ship2harkinian/actors.js';
import { getOotEnemyLabel, getOotNpcLabel } from '../../ship-of-harkinian/actors.js';
import type { FoePlaces } from '../foe-list.js';
import { MM_SCENES } from './data/mm-scenes.js';
import { OOT_SCENES } from './data/oot-scenes.js';
import type { SceneSpec } from './data/specs.js';
import type { ZeldaGame } from './icons.js';
import { readActorLists } from './map/scene-data.js';
import { MM_ACTOR_ID_MASK } from './map/scene-commands.js';
import type { O2rArchive } from './o2r.js';

/*
 * Where each enemy stands (OOT-139, MM-139): read from the rooms' own actor lists in the player's archive, in
 * every setup the player walks in, by the name the Map gives it. Never committed (data-licensing.md).
 */

type Spawner = (params: number) => string | undefined;
const kindOf = (params: number): number => (params >> 11) & 0x1f;

/*
 * Enemies in no room's list, by what is there and makes them as Link comes near: from each one's code (zeldaret/oot
 * and zeldaret/mm, read for the ids only).
 */
const OOT_SPAWNERS: ReadonlyMap<number, Spawner> = new Map<number, Spawner>([
    [0x00a7, p => ['Leever', 'Tektite', 'Stalchild', 'Wolfos'][kindOf(p)]], // En_Encount1
    [0x0136, () => 'Dark Link'], // En_Blkobj, the room that hides him
    [0x00f6, () => 'Anubis'], // En_Anubice_Tag
    [0x00c8, p => ((p & 0xff) === 0 ? 'Big Octo' : undefined)], // Bg_Bdan_Objects, the platform it rises round
    [0x0093, () => 'Poe Sister'], // Bg_Po_Event, the paintings
    [0x0105, () => 'Poe Sister'], // Bg_Po_Syokudai, the torches
]);
const MM_SPAWNERS: ReadonlyMap<number, Spawner> = new Map<number, Spawner>([
    [0x05b, p => ['Dragonfly', 'Wallmaster', 'Skullfish', 'Skullfish'][kindOf(p)]], // En_Encount1
    [0x112, () => 'Garo'], // En_Encount3
    [0x11b, () => 'Stalchild'], // En_Encount4
    [0x20c, () => 'Deep Python'], // Bg_Sinkai_Kabe, the holes
    [0x1de, p => ((p & 7) === 0 ? 'Poe Sister' : undefined)], // En_Gb2, the ghost who sets the four on you
]);

/* one enemy the Map has more than one name for, by the name its tip on the list has */
const LISTED_AS: ReadonlyMap<string, string> = new Map([
    ['ReDead / Gibdo', 'ReDead'],
    ['Pirate Leader', 'Aviel (Pirate Leader)'],
]);

export const foeScenes = (game: ZeldaGame): readonly SceneSpec[] => (game === 'oot' ? OOT_SCENES : MM_SCENES);

interface FoeRoom {
    /** the place, as the live reader names it */
    id: string;
    scene: string;
}
/* scenes with no map of their own, each what a place becomes: the grown Link's Market, and Majora's once a temple's
 * curse is off (the game's own scene tables; the live reader gives both scenes the one place) */
const BECOMES: Readonly<Record<ZeldaGame, readonly FoeRoom[]>> = {
    oot: [{ id: 'market', scene: 'market_ruins_scene' }],
    mm: [
        { id: 'southern_swamp', scene: 'Z2_20SICHITAI2' },
        { id: 'mountain_village', scene: 'Z2_10YUKIYAMANOMURA2' },
        { id: 'goron_village', scene: 'Z2_11GORONNOSATO2' },
        { id: 'path_to_goron_village', scene: 'Z2_17SETUGEN2' },
    ],
};

/** Every scene Link meets enemies in. */
export const foeRooms = (game: ZeldaGame): readonly FoeRoom[] => [...foeScenes(game), ...BECOMES[game]];

/** Scenes with an enemy of the list in them that no player meets there, and why. */
export const UNREAD_SCENES: Readonly<Record<ZeldaGame, Readonly<Record<string, string>>>> = {
    oot: {
        depth_test_scene: 'the makers’ test room, with no way in, and commands that can’t be read',
        sutaru_scene: 'the makers’ test room, with no way in',
        sasatest_scene: 'the makers’ test room, with no way in',
    },
    mm: {
        Z2_KONPEKI_ENT: 'the set of Great Bay’s cutscene, which Link never walks in',
    },
};

/** The enemies of one scene, by name, each as often as it is there; and its people, whom nothing asks for. */
export const foesIn = (base: O2rArchive, game: ZeldaGame, scene: string): string[] =>
    foeNames(game, readActorLists(base, game, scene));

/** Those of an actor list. */
export function foeNames(game: ZeldaGame, actors: ReadonlyArray<{ id: number; params: number }>): string[] {
    /* some an enemy's tip is for stand among the people: the Deku King's guards */
    const [enemyLabel, npcLabel] =
        game === 'oot' ? [getOotEnemyLabel, getOotNpcLabel] : [getMmEnemyLabel, getMmNpcLabel];
    const spawners = game === 'oot' ? OOT_SPAWNERS : MM_SPAWNERS;
    return actors.flatMap(actor => {
        const actorId = game === 'mm' ? actor.id & MM_ACTOR_ID_MASK : actor.id;
        const found =
            enemyLabel(actorId, actor.params) ??
            spawners.get(actorId)?.(actor.params) ??
            npcLabel(actorId, actor.params);
        return found ? [LISTED_AS.get(found) ?? found] : [];
    });
}

/** Every enemy's places in the archive, by name. */
export function readFoePlaces(base: O2rArchive, game: ZeldaGame): FoePlaces {
    const places = new Map<string, Set<string>>();
    for (const { id, scene } of foeRooms(game))
        for (const name of foesIn(base, game, scene)) {
            const at = places.get(name);
            if (at) at.add(id);
            else places.set(name, new Set([id]));
        }
    return places;
}
