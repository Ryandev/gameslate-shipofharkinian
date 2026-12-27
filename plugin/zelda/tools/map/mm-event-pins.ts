import type { MapLandmark } from '@gameslate/sdk';
import { guardNotNull } from '@gameslate/sdk';
import { cellId } from '../../live.js';
import { MM_ACTOR_ID_MASK } from './scene-commands.js';
import type { ActorSpawn } from './scene-commands.js';
import type { Walk } from './walks.js';

/*
 * Where two of the Bombers' Notebook's events are with no actor listed there (MM-181): the inn's kitchen, which Anju
 * walks to at midnight, and Cremia's wagon in the ranch's yard. Which actor, and which of her walks, comes from
 * zeldaret/mm (facts only: z_en_an.c's sSearchTimePathLimit, z_obj_um.c); where, from the player's own files.
 */

const EN_AN = 0x202;
const AN_WALK = 0xff;
const MIDNIGHT_WALKS_ON = 15;
const OBJ_UM = 0x215;
const UM_TYPE_SHIFT = 8;
const UM_AT_THE_RANCH = 1;

const actorOf = (a: ActorSpawn) => a.id & MM_ACTOR_ID_MASK;

/** The last step of the walk so many on from one (SubS_GetAdditionalPath). */
function endOfWalk(walks: readonly Walk[], from: number, on: number): Walk['points'][number] {
    let walk = walks[from];
    for (let i = 0; i < on; i++) walk = walk?.next === undefined ? undefined : walks[walk.next];
    const end = walk?.points.at(-1);
    guardNotNull(end, () => `walk ${from} has no ${on} more after it`);
    return end;
}

export function mmEventPins(
    placeId: string,
    { actors, walks }: { actors: ReadonlyMap<number, readonly ActorSpawn[]>; walks?: (() => readonly Walk[]) | undefined },
): MapLandmark[] {
    const listed = [...actors].flatMap(([room, list]) => list.map(a => ({ room, a })));
    if (placeId === 'stock_pot_inn') {
        const anju = listed.find(({ a }) => actorOf(a) === EN_AN && (a.params & 0x8000) === 0);
        if (!anju) return [];
        const world = endOfWalk(walks?.() ?? [], anju.a.params & AN_WALK, MIDNIGHT_WALKS_ON);
        return [{ id: 'kitchen', label: 'Inn Kitchen', kind: 'poi', world: [...world], spoilerFree: true }];
    }
    if (placeId !== 'romani_ranch') return [];
    return listed
        .filter(({ a }) => actorOf(a) === OBJ_UM && (a.params >> UM_TYPE_SHIFT) === UM_AT_THE_RANCH)
        .map(({ room, a }) => ({
            id: 'milk_wagon',
            label: 'Milk Wagon',
            kind: 'poi',
            world: [a.x, a.y, a.z],
            cell: cellId([room]),
            context: 'It waits here from 6 to 7 PM on Day 2.',
        }));
}
