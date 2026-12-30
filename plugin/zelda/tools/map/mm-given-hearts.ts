import { guardNotNull } from '@mabelguide/sdk';
import type { MapLandmark } from '@mabelguide/sdk';
import { PIECES_OF_HEART } from '../../../2ship2harkinian/hearts.js';
import { cellId } from '../../live.js';
import { MM_ACTOR_ID_MASK } from './scene-commands.js';
import type { ActorSpawn } from './scene-commands.js';

/*
 * Majora's Mask's Pieces of Heart that lie nowhere: who gives each, or whose game it is won at (MM-160).
 * Which actor hands one over is read from the actors' code in 2 Ship 2 Harkinian 4.0.2 (facts only); where
 * they stand comes from the player's own files, and what ticks it from the checklist's row.
 */

interface Giver {
    actor: number;
    /** which of several with that actor id, by its params; the first in the place's list otherwise */
    is?: (params: number) => boolean;
    /** where that is, for a row named by what to do there: a mark is seen before its row's own reveal (MM-160) */
    at?: string;
}

const EN_NB = 0x243;

/* by the row's id in hearts.ts, whose place says which scene */
const GIVERS: ReadonlyMap<string, Giver> = new Map<string, Giver>([
    ['heart_postbox', { actor: 0x1f2 }], // En_Pst: any of them, so the first of the place's
    ['heart_keaton', { at: 'Moving grass', actor: 0x171 }], // En_Kusa2, the ring of grass he comes out of
    ['heart_bank', { actor: 0x177 }], // En_Ginko_Man
    ['heart_rosa_sisters', { actor: 0x27b }], // En_Rz
    ['heart_postman', { at: 'Post Office', actor: 0x1d5 }], // En_Pm
    ['heart_swordsman', { actor: 0x1ef, is: p => p === 0 }], // En_Kendo_Js; his other one hides on the last night
    ['heart_honey_and_darling', { actor: 0x0b5 }], // En_Fu
    ['heart_town_shooting_gallery', { actor: 0x11d }], // En_Syateki_Man
    ['heart_treasure_chest_shop', { actor: 0x1c1 }], // En_Takaraya: the chest is not there until she starts a game
    ['heart_mayor', { at: "Mayor's office", actor: 0x26f }], // En_Dt
    ['heart_grandma_short', { at: "Grandmother's room", actor: EN_NB }],
    ['heart_grandma_long', { at: "Grandmother's room", actor: EN_NB }],
    ['heart_toilet_hand', { at: 'Inn restroom', actor: 0x27d }], // En_Bjt
    ['heart_deku_playground', { actor: 0x1c9 }], // En_Lift_Nuts
    ['heart_scrub_grotto', { actor: 0x24c }], // En_Scopenuts
    ['heart_swamp_shooting_gallery', { actor: 0x11d }],
    ['heart_pictograph_contest', { actor: 0x1c5 }], // En_Shn
    ['heart_boat_archery', { actor: 0x168 }], // En_Dnh
    ['heart_frog_choir', { at: 'Village pond', actor: 0x022, is: p => (p & 0xff) === 0xf0 }], // En_Minifrog, the one who leads
    ['heart_fisherman', { at: "Fisherman's island", actor: 0x292 }], // En_Jgame_Tsn
    ['heart_marine_lab', { at: 'Laboratory tank', actor: 0x1f1, is: p => p === 0 }], // En_Fish2; its others are what the fish eat
    ['heart_seahorses', { at: 'Pinnacle Rock', actor: 0x205 }], // En_Ot
    ['heart_beavers', { actor: 0x18d, is: p => ((p >> 8) & 0xf) === 0 }], // En_Az, where the two wait to race
    ['heart_evan', { at: "Evan's room", actor: 0x241 }], // En_Zos
    ['heart_dog_races', { actor: 0x117 }], // En_Aob_01
    ['heart_ghost_hut', { actor: 0x1de }], // En_Gb2
]);

/** The checklist's rows a person gives, and no pin can stand for: why not. */
export const NO_ONE_PLACE: ReadonlyMap<string, string> = new Map([
    ['heart_gossip_stones', 'it comes from whichever of the four grottos’ stones is sung to last'],
]);

export const GIVEN_HEARTS: readonly string[] = [...GIVERS.keys()];

type Rooms = ReadonlyMap<number, readonly ActorSpawn[]>;

function findGiver(setups: readonly Rooms[], { actor, is = () => true }: Giver) {
    for (const rooms of setups)
        for (const [room, list] of rooms) {
            const spawn = list.find(a => (a.id & MM_ACTOR_ID_MASK) === actor && is(a.params));
            if (spawn) return { room, spawn };
        }
    return undefined;
}

/** The Pieces of Heart somebody in this place gives, each where they stand. */
export function mmGivenHearts(placeId: string, setups: readonly Rooms[]): MapLandmark[] {
    return PIECES_OF_HEART.filter(row => row.locationId === placeId).flatMap((row): MapLandmark[] => {
        const giver = GIVERS.get(row.id);
        const at = giver && findGiver(setups, giver);
        if (!at) return [];
        const { pinId, collectedBy } = row;
        guardNotNull(pinId, `${row.id} names no pin`);
        guardNotNull(collectedBy, `${row.id} has no condition`);
        return [
            {
                id: pinId,
                label: `Piece of Heart: ${giver.at ?? row.name}`,
                world: [at.spawn.x, at.spawn.y, at.spawn.z],
                kind: 'poi',
                collectedBy,
                cell: cellId([at.room]),
            },
        ];
    });
}
