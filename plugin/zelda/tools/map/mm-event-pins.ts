import type { MapLandmark } from '@mabelguide/sdk';
import { guard, guardNotNull } from '@mabelguide/sdk';
import { BARN_DEFENDED, LETTER_TO_POST, PENDANT_TO_GIVE } from '../../../2ship2harkinian/side-pins.js';
import { cellId } from '../../live.js';
import { MM_ACTOR_ID_MASK } from './scene-commands.js';
import type { ActorSpawn } from './scene-commands.js';
import type { Walk } from './walks.js';

/*
 * Where the Bombers' Notebook's events are with no person listed there (MM-181): the inn's kitchen, which Anju walks to
 * at midnight, and the room upstairs she sweeps on the last morning; Cremia's wagon in the ranch's yard; and the postbox
 * that is emptied last. Which actor, and which of her walks, comes from zeldaret/mm (facts only: z_en_an.c's
 * sSearchTimePathLimit, z_obj_um.c, z_en_pst.c); where, from the player's own files.
 */

const EN_AN = 0x202;
const AN_WALK = 0xff;
const MIDNIGHT_WALKS_ON = 15;
const SWEEPING_WALKS_ON = 22;
const OBJ_UM = 0x215;
const UM_TYPE_SHIFT = 8;
const UM_AT_THE_RANCH = 1;
const EN_PST = 0x1f2;
const EMPTIED_LAST = 4;

const ANJU_SWEEPS = 'Anju sweeps here on the morning of the Final Day, and leaves town by noon.';

const actorOf = (a: ActorSpawn) => a.id & MM_ACTOR_ID_MASK;

/** The walk so many on from one (SubS_GetAdditionalPath). */
function walkOnFrom(walks: readonly Walk[], from: number, on: number): Walk['points'] {
    let walk = walks[from];
    for (let i = 0; i < on; i++) walk = walk?.next === undefined ? undefined : walks[walk.next];
    guard(walk !== undefined && walk.points.length > 0, () => `walk ${from} has no ${on} more after it`);
    return walk.points;
}

const spot = (id: string, label: string, world: Walk['points'][number] | undefined): MapLandmark => {
    guardNotNull(world, () => `${id} has no place`);
    return { id, label, kind: 'poi', world: [...world], spoilerFree: true };
};

export function mmEventPins(
    placeId: string,
    { actors, walks }: { actors: ReadonlyMap<number, readonly ActorSpawn[]>; walks?: (() => readonly Walk[]) | undefined },
): MapLandmark[] {
    const listed = [...actors].flatMap(([room, list]) => list.map(a => ({ room, a })));
    if (placeId === 'stock_pot_inn') {
        const anju = listed.find(({ a }) => actorOf(a) === EN_AN && (a.params & 0x8000) === 0);
        if (!anju) return [];
        const walkOn = (on: number) => walkOnFrom(walks?.() ?? [], anju.a.params & AN_WALK, on);
        return [
            spot('kitchen', 'Inn Kitchen', walkOn(MIDNIGHT_WALKS_ON).at(-1)),
            /* she sweeps where the walk down starts; seen only with something to give her, for it tells that she leaves */
            { ...spot('upstairs', 'Upstairs at the Inn', walkOn(SWEEPING_WALKS_ON)[0]), hiddenWhen: { not: PENDANT_TO_GIVE }, context: ANJU_SWEEPS },
        ];
    }
    /* seen only while there is a letter to put in it: the box is no find of its own */
    if (placeId === 'south_clock_town')
        return listed
            .filter(({ a }) => actorOf(a) === EN_PST && a.params === EMPTIED_LAST)
            .map(({ room, a }) => ({
                ...spot('postbox', 'Postbox', [a.x, a.y, a.z]),
                cell: cellId([room]),
                hiddenWhen: { not: LETTER_TO_POST },
                context: 'The Postman empties it at 11:25 AM, the last of the five.',
            }));
    if (placeId !== 'romani_ranch') return [];
    return listed
        .filter(({ a }) => actorOf(a) === OBJ_UM && (a.params >> UM_TYPE_SHIFT) === UM_AT_THE_RANCH)
        .map(({ room, a }) => ({
            id: 'milk_wagon',
            label: 'Milk Wagon',
            kind: 'poi',
            world: [a.x, a.y, a.z],
            cell: cellId([room]),
            hiddenWhen: { not: BARN_DEFENDED },
            context: 'It waits here from 6 to 7 PM on Day 2.',
        }));
}
