import { guardNotNull, type MapLandmark } from '@gameslate/sdk';
import { BIG_WEB_SWITCH, DODONGO_LEDGE_SWITCH, DODONGO_SKULL_OPEN } from '../../../ship-of-harkinian/catalogue/dungeon-steps/child-dungeons.js';
import { cellId } from '../../live.js';
import { roundTo } from './affine.js';
import type { StepInside } from './next-marks.js';
import type { SceneData } from './scene-data.js';

/*
 * The door, switch, web or picture a step of a dungeon's walk ends at, where the scene has no pin of its own for it
 * (OOT-198). Each is found in the player's own files, by the rooms on its two sides or by what it is, and drawn only
 * while Next is that step.
 */

type Spots = Pick<SceneData, 'transitionActors' | 'actors'>;

/** The way from one room into another: `from` is the side the player comes from, whose cell it goes by. */
interface WayBetween {
    from: number;
    into: number;
}
/** What stands in a room: the actor's id and the bits of its params that tell it from its like. */
interface Standing {
    room: number;
    actor: number;
    mask: number;
    is: number;
}
type Spot = { step: string; label: string } & (WayBetween | Standing);

const OBJ_SWITCH = 0x12a;
const SWITCH_FLAG = { mask: 0x3f00, shift: 8 };
/* the switch a web sets once it is broken, and the skull once both its eyes are lit */
const OWN_SWITCH = 0x3f;
const BG_YDAN_SP = 0x0f;
const BG_DODOAGO = 0x3f;
const PO_EVENT = 0x93;
/* the blocks that fall from the painting are each their own; type 4 is the painting itself (z_bg_po_event.c) */
const PO_EVENT_TYPE = 0x0f00;
const PAINTING_WHOLE = 0x0400;
const BX_TENTACLE = 0xde;
const TENTACLE_KIND = 0xff;
const GREEN_TENTACLE = 1;
/* the spot an ocarina is heard at: its type says what the song does there (z_en_okarina_tag.c) */
const EN_OKARINA_TAG = 0x12e;
const TAG_TYPE = { mask: 0xfc00, shift: 10 };
const OPENS_DOOR_OF_TIME = 4;

export const OOT_STEP_SPOTS: Readonly<Record<string, readonly Spot[]>> = {
    deku_tree: [
        { step: 'web_drop', label: 'Big web', room: 0, actor: BG_YDAN_SP, mask: OWN_SWITCH, is: BIG_WEB_SWITCH },
        { step: 'basement', label: 'Door to take', from: 6, into: 7 },
    ],
    dodongos_cavern: [
        {
            step: 'dodongo_east',
            label: 'Switch on the ledge',
            room: 0,
            actor: OBJ_SWITCH,
            mask: SWITCH_FLAG.mask,
            is: DODONGO_LEDGE_SWITCH << SWITCH_FLAG.shift,
        },
        { step: 'dodongo_stairs', label: 'Opening high up', from: 0, into: 9 },
        { step: 'skull_eyes', label: 'Giant skull', room: 0, actor: BG_DODOAGO, mask: OWN_SWITCH, is: DODONGO_SKULL_OPEN },
    ],
    jabu_jabu: [
        { step: 'jabu_tentacles', label: 'Green tentacle', room: 8, actor: BX_TENTACLE, mask: TENTACLE_KIND, is: GREEN_TENTACLE },
    ],
    forest_temple: [
        { step: 'forest_blocks', label: 'Locked door', from: 11, into: 19 },
        { step: 'forest_twist', label: 'Locked door', from: 20, into: 14 },
        { step: 'forest_amy', label: 'Big painting', room: 16, actor: PO_EVENT, mask: PO_EVENT_TYPE, is: PAINTING_WHOLE },
    ],
    shadow_temple: [{ step: 'shadow_pot_key', label: 'Locked door', from: 11, into: 18 }],
    temple_of_time: [
        {
            step: 'door_of_time',
            label: 'Altar',
            room: 1,
            actor: EN_OKARINA_TAG,
            mask: TAG_TYPE.mask,
            is: OPENS_DOOR_OF_TIME << TAG_TYPE.shift,
        },
    ],
};

const placeOf = (spot: Spot, { transitionActors, actors }: Spots) =>
    'from' in spot
        ? transitionActors.find(
              d => [d.front, d.back].includes(spot.from) && [d.front, d.back].includes(spot.into),
          )
        : actors.get(spot.room)?.find(a => a.id === spot.actor && (a.params & spot.mask) === spot.is);

/** The marks of a dungeon's steps, each drawn only while Next is it. */
export const ootStepPins = (placeId: string, data: Spots): MapLandmark[] =>
    (Object.hasOwn(OOT_STEP_SPOTS, placeId) ? (OOT_STEP_SPOTS[placeId] ?? []) : []).map(spot => {
        const at = placeOf(spot, data);
        guardNotNull(at, () => `${placeId} has nothing for its step ${spot.step}`);
        const pinId = `step_${spot.step}`;
        return {
            id: pinId,
            label: spot.label,
            /* a door is drawn as one, though it leads to no other place */
            kind: 'from' in spot ? 'exit' : 'poi',
            world: [roundTo(at.x, 1), roundTo(at.y, 1), roundTo(at.z, 1)],
            cell: cellId(['from' in spot ? spot.from : spot.room]),
            goal: { locationId: placeId, pinId },
        };
    });

/** The steps whose own place is behind a door of the place Link comes through (OOT-206). */
export const OOT_STEPS_INSIDE: readonly StepInside[] = [
    { goal: { locationId: 'temple_of_time', pinId: 'step_door_of_time' }, through: 'temple_of_time_exterior' },
];
