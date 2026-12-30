import type { Condition, MapLandmark } from '@mabelguide/sdk';
import { cellId, mmSavedSwitchSetBy } from '../../live.js';
import { NOT_MOVED } from '../../moved.js';
import { MM_ACTOR_ID_MASK } from './scene-commands.js';
import type { ActorSpawn } from './scene-commands.js';

/*
 * Majora's Mask's things to get that no chest, collectible or person of the map stands for (MM-161). Which actor
 * each is comes from 2 Ship 2 Harkinian 4.0.2's code (facts only); where it is, from the player's own files.
 */

const DM_CHAR02 = 0x194; // the ocarina the Skull Kid drops on the tower
const EN_SEKIHI = 0x15c;
const MIKAUS_GRAVE = 4;
const OBJ_KINOKO = 0x23b;
const MUSHROOM = 0x7f; // any other is only a smell
const EN_ZORAEGG = 0x1f5;
const EGG_TO_TAKE = 0; // the others are those in the laboratory's tank

/* a randomizer hands these out anywhere, so there what Link holds says nothing of this spot (MM-91) */
const heldAsMade = (item: string): Condition => ({ all: [NOT_MOVED, { has: item }] });

type Named = Pick<MapLandmark, 'id' | 'label' | 'collectedBy'>;

function thingOf(scene: number, room: number, { id, params }: ActorSpawn): Named | undefined {
    switch (id & MM_ACTOR_ID_MASK) {
        case DM_CHAR02:
            return { id: 'ocarina', label: 'Ocarina of Time', collectedBy: heldAsMade('ocarina_of_time') };
        case EN_SEKIHI:
            return (params & 0xf) === MIKAUS_GRAVE
                ? { id: 'mikaus_grave', label: 'Zora Mask: where Mikau is laid to rest', collectedBy: heldAsMade('zora_mask') }
                : undefined;
        case OBJ_KINOKO:
            /* it grows back, so nothing ticks it */
            return (params & 0x7f) === MUSHROOM ? { id: `mushroom_r${room}`, label: 'Magical Mushroom' } : undefined;
        case EN_ZORAEGG: {
            const flag = (params >> 9) & 0x7f;
            return (params & 0x1f) === EGG_TO_TAKE
                ? { id: `egg_s${flag}`, label: 'Zora Egg', collectedBy: mmSavedSwitchSetBy(scene, flag) }
                : undefined;
        }
        default:
            return undefined;
    }
}

export const mmItemPins = (scene: number, actors: ReadonlyMap<number, readonly ActorSpawn[]>): MapLandmark[] =>
    [...actors].flatMap(([room, list]) =>
        list.flatMap((a): MapLandmark[] => {
            const thing = thingOf(scene, room, a);
            return thing ? [{ ...thing, world: [a.x, a.y, a.z], kind: 'poi', cell: cellId([room]) }] : [];
        }),
    );
