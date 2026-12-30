import { guard, guardNotNull, type MapLandmark } from '@gameslate/sdk';
import { DAY_PHASES, type Day } from '../../../2ship2harkinian/days.js';
import { cellId } from '../../live.js';
import { MM_ACTOR_ID_MASK } from './scene-commands.js';
import type { AlsoMeant, Goal } from './next-marks.js';
import type { ActorSpawn } from './scene-commands.js';
import type { SceneData } from './scene-data.js';

/*
 * The marks of the steps with no pin of their own (MM-206), found in the player's own files and drawn only while
 * Next is that step. Some are in several places at once, or in another each day: a step names one pin, so
 * the others stand for it, and are marked with it.
 */

type Places = Pick<SceneData, 'actors' | 'starts' | 'transitionActors'>;

const OBJ_SNOWBALL = 0x1dc;
/* what is inside goes by the turn it stands at, in whole degrees above the low seven bits (z_obj_snowball.c) */
const TURN_SHIFT = 7;
const HOLDS_THE_ELDER = 1;
/* a spawn's own half days, the evening before the first day highest (z_actor.c): the low bits of two of its turns */
const HALF_DAYS: Readonly<Record<Day, number>> = { 1: 0b0011000000, 2: 0b0000110000, 3: 0b0000001100 };
const halfDaysOf = ({ rotX, rotZ }: ActorSpawn) => ((rotX & 7) << 7) | (rotZ & 0x7f);

const DAYS = [1, 2, 3] as const;
const ELDER_ON_DAY_1: Goal = { locationId: 'path_to_goron_village', pinId: 'step_frozen_elder' };

/** The elder's snowball on each day this place has it: the first day's is the one the step names. */
function frozenElder(actors: Places['actors']): MapLandmark[] {
    return [...actors].flatMap(([room, list]) =>
        list
            .filter(a => (a.id & MM_ACTOR_ID_MASK) === OBJ_SNOWBALL && (a.rotY ?? 0) >> TURN_SHIFT === HOLDS_THE_ELDER)
            .map(a => {
                const day = DAYS.find(d => (halfDaysOf(a) & HALF_DAYS[d]) !== 0);
                guardNotNull(day, 'the snowball the Goron Elder is in is there on no day');
                return {
                    id: day === 1 ? ELDER_ON_DAY_1.pinId : `${ELDER_ON_DAY_1.pinId}_day${day}`,
                    label: 'Huge snowball',
                    kind: 'poi',
                    world: [a.x, a.y, a.z],
                    cell: cellId([room]),
                    hiddenWhen: { any: DAYS.filter(d => d !== day).flatMap(DAY_PHASES) },
                    goal: ELDER_ON_DAY_1,
                };
            }),
    );
}

/** The song is played anywhere: it is marked where Link gets his ocarina back, and so first can. */
function firstSong(placeId: string, starts: Places['starts']): MapLandmark[] {
    const at = starts[0];
    guardNotNull(at, () => `${placeId} has nowhere Link comes in`);
    const pinId = 'step_first_song_of_time';
    return [
        {
            id: pinId,
            label: 'Play your song here',
            kind: 'poi',
            world: [at.x, at.y, at.z],
            goal: { locationId: placeId, pinId },
        },
    ];
}

const LONE_CHILD: Goal = { locationId: 'the_moon', pinId: 'act_r0_0' };
/* the last room on the floor Link comes in on, and the one above it: the child is up there */
const TRIAL_ROOM_BELOW = 2;
const TRIAL_ROOM_ABOVE = 7;

/** The way up to the child at the end of Link's trial, on the floor Link starts on. */
function trialDoor(doors: Places['transitionActors']): MapLandmark[] {
    const beside = (d: (typeof doors)[number], room: number) => d.front === room || d.back === room;
    const door = doors.find(d => beside(d, TRIAL_ROOM_BELOW) && beside(d, TRIAL_ROOM_ABOVE));
    guardNotNull(door, "Link's trial has no door up to its second floor");
    return [
        {
            id: 'step_trial_door',
            label: 'Door to take',
            kind: 'exit',
            world: [door.x, door.y, door.z],
            cell: cellId([TRIAL_ROOM_BELOW]),
            goal: LONE_CHILD,
        },
    ];
}

/** The marks a place has only for a step. */
export function mmStepPins(placeId: string, { actors, starts, transitionActors }: Places): MapLandmark[] {
    if (placeId === 'moon_link_trial') return trialDoor(transitionActors);
    if (placeId === 'clock_tower_rooftop') return firstSong(placeId, starts);
    if (placeId !== 'path_to_goron_village' && placeId !== 'mountain_village') return [];
    const pins = frozenElder(actors);
    guard(pins.length > 0, () => `${placeId} has no snowball with the Goron Elder in it`);
    return pins;
}

const FORTRESS_EGGS: Goal = { locationId: 'pirates_fortress_interior', pinId: 'egg_s16' };
const KOTAKE: Goal = { locationId: 'magic_hags_potion_shop', pinId: 'act_r0_0' };
const MIKAU: Goal = { locationId: 'great_bay_coast', pinId: 'act_r0_3' };

export const MM_ALSO_MEANT: AlsoMeant = {
    /* the other three of the pirates' eggs; the one beside their chest is the step's own */
    pirates_fortress_interior: { egg_s13: FORTRESS_EGGS, egg_s14: FORTRESS_EGGS, egg_s15: FORTRESS_EGGS },
    /* Kotake on the second day and the third */
    woods_of_mystery: { act_r8_0: KOTAKE, act_r6_0: KOTAKE },
    /* the wounded Zora on the second day and the third */
    great_bay_coast: { act_r0_5: MIKAU, act_r0_4: MIKAU },
    /* the child at the far end of each trial, on the way to the one who sits alone */
    moon_deku_trial: { act_r1_0: LONE_CHILD },
    moon_goron_trial: { act_r1_0: LONE_CHILD },
    moon_zora_trial: { act_r0_0: LONE_CHILD },
    moon_link_trial: { act_r5_0: LONE_CHILD },
};

const OBJ_GHAKA = 0x1fb;
/** The pin of the ghost at the Goron's grave, which two steps name: once he is laid to rest, the stone is what is there. */
export const GRAVE_PIN = 'act_r0_4';

/**
 * That pin, on the gravestone and called after it and the spring under it (MM-213), so it is right while the ghost waits
 * and after. It keeps its id: a map built before this has it under the ghost's name, and the steps find it there too.
 */
export function onTheGravestone(placeId: string, pins: readonly MapLandmark[], actors: Places['actors']): MapLandmark[] {
    if (placeId !== 'goron_graveyard') return [...pins];
    const stone = [...actors.values()].flat().find(a => (a.id & MM_ACTOR_ID_MASK) === OBJ_GHAKA);
    guardNotNull(stone, `${placeId} has no gravestone`);
    return pins.map(pin =>
        pin.id === GRAVE_PIN ? { ...pin, label: 'Gravestone and Hot Spring', kind: 'poi', world: [stone.x, stone.y, stone.z] } : pin,
    );
}

/** The places a step sends Link into while its own place is the one outside, by that outside place (MM-210). */
export const MM_SENT_INTO: Readonly<Record<string, string>> = {
    moon_deku_trial: 'the_moon',
    moon_goron_trial: 'the_moon',
    moon_zora_trial: 'the_moon',
    moon_link_trial: 'the_moon',
    /* the fisherman, who has the seahorse */
    fishermans_hut: 'great_bay_coast',
};

/** Their way back out says only its area: a tap still opens the map, but it is never marked as the way to Next, for
 * Link has just come through it. */
export function wayBackUnmarked(placeId: string, pins: readonly MapLandmark[]): MapLandmark[] {
    const outside = Object.hasOwn(MM_SENT_INTO, placeId) ? MM_SENT_INTO[placeId] : undefined;
    return pins.map(pin => {
        if (outside === undefined || pin.opensPlace !== outside) return pin;
        const { opensPlace, ...rest } = pin;
        return { ...rest, area: opensPlace };
    });
}
