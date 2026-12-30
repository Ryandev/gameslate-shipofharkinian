import { guardNotNull, type MapLandmark } from '@mabelguide/sdk';
import { BIG_WEB_SWITCH, DODONGO_LEDGE_SWITCH, DODONGO_SKULL_OPEN } from '../../../ship-of-harkinian/catalogue/dungeon-steps/child-dungeons.js';
import { cellId } from '../../live.js';
import { roundTo } from './affine.js';
import type { AlsoMeant, Goal, StepInside } from './next-marks.js';
import type { SceneData } from './scene-data.js';

/*
 * The door, switch, web or picture a step of a dungeon's walk ends at, where the scene has no pin of its own for it
 * (OOT-198). Each is found in the player's own files, by the rooms on its two sides or by what it is, and drawn only
 * while Next is that step.
 */

type Spots = Pick<SceneData, 'transitionActors' | 'actors' | 'otherSetupActors'>;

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
/** `goal`: the pin of the step's own place, for a mark inside the place that step sends Link into. */
type Spot = { step: string; label: string; goal?: Goal } & (WayBetween | Standing);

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
const BG_TOKI_SWD = 0x6c;
const BG_ICE_SHUTTER = 0x1c8;
const ANY = { mask: 0, is: 0 };
/* at the crest in a Great Fairy's fountain: its type, and the song it listens for, Zelda's Lullaby */
const FOUNTAIN_CREST = {
    label: 'Play Zelda’s Lullaby here',
    room: 0,
    actor: EN_OKARINA_TAG,
    mask: 0xffc0,
    is: (7 << TAG_TYPE.shift) | (2 << 6),
};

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
    ice_cavern: [{ step: 'ice_block', label: 'Bars to raise', room: 5, actor: BG_ICE_SHUTTER, ...ANY }],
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
        {
            step: 'master_sword',
            label: 'Master Sword',
            room: 0,
            actor: BG_TOKI_SWD,
            ...ANY,
            goal: { locationId: 'temple_of_time_exterior', pinId: 'ex_2' },
        },
    ],
    /* two of the fountains are this one scene, so each step has a mark of its own at the crest */
    great_fairys_fountain: [
        { step: 'magic_meter', ...FOUNTAIN_CREST, goal: { locationId: 'death_mountain_trail', pinId: 'ex_5' } },
        { step: 'dins_fire', ...FOUNTAIN_CREST, goal: { locationId: 'hyrule_castle', pinId: 'ex_3' } },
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
            goal: spot.goal ?? { locationId: placeId, pinId },
        };
    });

/** The Goron the Goron Tunic's step names: no other is called so, on the Map or live. */
export const ROLLING_GORON: Goal = { locationId: 'goron_city', pinId: 'act_r3_rolling_goron' };
const EN_GO2 = 0x1ae;
const GORON_KIND = 0x1f;
const DARUNIAS_SON = 1;

/**
 * He is there for Link grown up alone, in another setup of the city, and rolls round it. The pin is where he sets off, and
 * the live Goron of its name has the mark once Link is in the city: the app tells the pin's room by its id (OOT-135).
 */
export function rollingGoron(placeId: string, { otherSetupActors }: Spots): MapLandmark[] {
    if (placeId !== ROLLING_GORON.locationId) return [];
    return [...otherSetupActors].flatMap(([room, list]) => {
        const at = list.find(a => a.id === EN_GO2 && (a.params & GORON_KIND) === DARUNIAS_SON);
        if (!at) return [];
        const pinId = `act_r${room}_rolling_goron`;
        return [
            {
                id: pinId,
                label: 'Rolling Goron',
                kind: 'npc',
                world: [at.x, at.y, at.z],
                cell: cellId([room]),
                goal: { locationId: placeId, pinId },
            },
        ];
    });
}

const CARPENTERS: Goal = { locationId: 'gerudo_valley', pinId: 'ex_4' };
const HOOKSHOT: Goal = { locationId: 'windmill_dampes_grave', pinId: 'chest_0' };

/** The pins a map has anyway that a step means as well as the one it names: by place, then by pin. */
export const OOT_ALSO_MEANT: AlsoMeant = {
    /* the race under the grave, from the graveyard and from the village before it; and the windmill */
    graveyard: { ex_4: HOOKSHOT },
    kakariko_village: { ex_3: HOOKSHOT, ex_9: { locationId: 'windmill_dampes_grave', pinId: 'act_r6_4' } },
    /* the four in their cells, and each door of the fortress that leads into a room with one (the hideout's entrances) */
    thieves_hideout: { act_r1_8: CARPENTERS, act_r2_5: CARPENTERS, act_r4_8: CARPENTERS, act_r5_6: CARPENTERS },
    gerudos_fortress: {
        ex_2: CARPENTERS,
        ex_3: CARPENTERS,
        ex_6: CARPENTERS,
        ex_7: CARPENTERS,
        ex_8: CARPENTERS,
        ex_9: CARPENTERS,
        ex_14: CARPENTERS,
    },
    /* back out for the Requiem, and the way to each of the great statue's hands, by the chest on it */
    spirit_temple: {
        ex_1: { locationId: 'desert_colossus', pinId: 'ex_2' },
        ex_3: { locationId: 'desert_colossus', pinId: 'chest_11' },
        ex_4: { locationId: 'desert_colossus', pinId: 'chest_9' },
    },
    /* back in from the hand, with the shield */
    desert_colossus: { ex_4: { locationId: 'spirit_temple', pinId: 'chest_5' } },
};

/** The steps whose own place is behind a door of the place Link comes through (OOT-206, OOT-208). */
export const OOT_STEPS_INSIDE: readonly StepInside[] = [
    { goal: { locationId: 'temple_of_time', pinId: 'step_door_of_time' }, through: 'temple_of_time_exterior' },
    { goal: { locationId: 'kokiri_shop', pinId: 'act_r0_0' }, through: 'kokiri_forest' },
    { goal: { locationId: 'castle_courtyard_zelda', pinId: 'act_r0_6' }, through: 'castle_courtyard' },
];
