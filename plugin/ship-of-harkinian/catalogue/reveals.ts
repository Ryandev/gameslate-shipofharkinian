import type { Condition } from '@gameslate/sdk';
import { ROOMS_ENTERED_SET } from '../../zelda/live.js';

/*
 * When the story's turns are safe to name (the core's spoiler levels, design rule 11): each a
 * read the pack already has, no new flag.
 */

/* Drawing the Master Sword is the seven-year skip: Sheik, the Sages, Ganon's Castle and adult
 * Link all come after it. The sword's equipment bit stays set once drawn, child again or not. */
export const TIME_SKIPPED: Condition = { has: 'master_sword' };

/* The save keeps the rooms entered in each dungeon: a temple Link has been in, whichever room he came in by. */
const ROOM_BYTES_PER_SCENE = 4;
const anyRoomEntered = (scene: number): Condition => ({
    any: Array.from({ length: ROOM_BYTES_PER_SCENE }, (_, byte) => ({
        bit: { set: ROOMS_ENTERED_SET, index: scene * ROOM_BYTES_PER_SCENE + byte, mask: 0xff },
    })),
});

/** An adult's chapter is named once Link has been in one of its dungeons (OOT-96); the core names it too once a
 * step in it is done, or it is the next. */
export const beenInside = (...scenes: number[]): Condition => ({ any: scenes.map(anyRoomEntered) });

/* The first Great Fairy gives magic, and says there are others. */
export const GREAT_FAIRY_MET: Condition = {
    any: [{ flag: 'magic_acquired' }, { has: 'dins_fire' }, { has: 'farores_wind' }, { has: 'nayrus_love' }],
};

/* Play_Init lets the running man into Hyrule Field only once a young Link holds all three. */
export const STONES_HELD: Condition = {
    all: ['kokiri_emerald', 'goron_ruby', 'zora_sapphire'].map(has => ({ has })),
};

/* The last chapter waits for all it needs. */
export const SAGES_AWAKE: Condition = {
    all: ['light', 'forest', 'fire', 'water', 'shadow', 'spirit'].map(m => ({ has: `medallion_${m}` })),
};

/* The escape and the last fight: nothing in the save marks Ganondorf beaten, so these are named
 * only while Link is in the collapsing castle or the arena beyond it (live scene reads). */
export const AT_THE_COLLAPSE: Condition = {
    any: [{ at: 'ganons_tower_collapse' }, { at: 'ganons_castle_collapse' }, { at: 'ganon_boss' }],
};

/* A boss is named once Link holds the item its dungeon gives before the boss door (the
 * walkthrough's own order): the save has no "met" flag the reader takes for any of them. */
export const bossMet = (dungeonItem: string): Condition => ({ has: dungeonItem });

/* A stone or medallion is the boss's reward, so its row names the boss: shown once it's met
 * (the Light Medallion, Rauru's, once Link wakes as an adult). */
export const QUEST_ITEM_REVEALS: Readonly<Record<string, Condition>> = {
    kokiri_emerald: bossMet('slingshot'),
    goron_ruby: bossMet('bombs'),
    zora_sapphire: bossMet('boomerang'),
    medallion_light: TIME_SKIPPED,
    medallion_forest: bossMet('fairy_bow'),
    medallion_fire: bossMet('megaton_hammer'),
    medallion_water: bossMet('longshot'),
    medallion_shadow: bossMet('hover_boots'),
    medallion_spirit: bossMet('mirror_shield'),
};

export function getQuestItemReveal(id: string): Condition {
    const reveal = QUEST_ITEM_REVEALS[id];
    if (!reveal) throw new Error(`no reveal for the quest item ${id}`);
    return reveal;
}
