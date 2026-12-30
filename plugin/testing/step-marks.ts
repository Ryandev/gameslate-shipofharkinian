import type { ZeldaGame } from '../zelda/tools/icons.js';

/*
 * What the Map marks past the way in a step names. A step whose pin is a way out sends Link through it, so either
 * something is marked on the map it leads to, or the step is over by then: each says which (OOT-208, MM-215).
 */

/** The place the step sends Link into, whose map marks something for it, or why nothing is marked past its way in. */
export type PastTheDoor = { into: string } | { over: string };

const INTO_THE_LAIR = { over: 'it is over once Link is in the boss’s own room, where the next step is on the boss' };
const DOOR_OPENED = { over: 'it is over once the way to the boss is open, and the next step is on the boss or his key' };
const ON_COMING_IN = { over: 'it is over as Link comes in' };
const THIS_SIDE = { over: 'it happens on this side of the way out' };

export const PAST_THE_DOOR: Readonly<Record<ZeldaGame, Readonly<Record<string, PastTheDoor>>>> = {
    oot: {
        basement_web: INTO_THE_LAIR,
        fairy_ocarina: ON_COMING_IN,
        open_cavern: ON_COMING_IN,
        dodongo_mouth: INTO_THE_LAIR,
        zora_waterfall: ON_COMING_IN,
        feed_jabu: ON_COMING_IN,
        jabu_last_switch: INTO_THE_LAIR,
        ocarina_of_time: THIS_SIDE,
        master_sword: { into: 'temple_of_time' },
        minuet: THIS_SIDE,
        forest_basement: DOOR_OPENED,
        bolero: THIS_SIDE,
        fire_pillar: DOOR_OPENED,
        water_level: ON_COMING_IN,
        nocturne: ON_COMING_IN,
        magic_meter: { into: 'great_fairys_fountain' },
        dins_fire: { into: 'great_fairys_fountain' },
        shadow_statue: DOOR_OPENED,
        gerudo_card: { into: 'gerudos_fortress' },
        requiem: { into: 'spirit_temple' },
        spirit_face: DOOR_OPENED,
        rainbow_bridge: THIS_SIDE,
        last_barrier: THIS_SIDE,
        escape: { into: 'ganons_tower_collapse' },
    },
    mm: {
        reach_town: { into: 'clock_tower_interior' },
        telescope: { into: 'astral_observatory' },
        moons_tear: { into: 'termina_field' },
        first_midnight: THIS_SIDE,
        first_roof: ON_COMING_IN,
        enter_swamp: { into: 'road_to_southern_swamp' },
        find_koume: { into: 'woods_of_mystery' },
        save_koume: { into: 'woods_of_mystery' },
        monkeys_song: { into: 'deku_kings_chamber' },
        woodfall_boss: INTO_THE_LAIR,
        enter_mountains: { into: 'path_to_mountain_village' },
        lens_of_truth: { into: 'grottos' },
        snowhead_boss: INTO_THE_LAIR,
        enter_coast: ON_COMING_IN,
        pinnacle_eggs: { into: 'pinnacle_rock' },
        eggs_to_lab: { into: 'marine_research_lab' },
        great_bay_boss: INTO_THE_LAIR,
        elegy: { into: 'igos_du_ikanas_lair' },
        turn_tower: { over: 'it is the emblem that turns the tower, on this side of it' },
        stone_tower_boss: INTO_THE_LAIR,
        last_midnight: THIS_SIDE,
    },
};
