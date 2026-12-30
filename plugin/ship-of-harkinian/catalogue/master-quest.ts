import type { Condition, PinRule, ReferenceEntry } from '@mabelguide/sdk';
import { asMade, NOT_MOVED } from '../../zelda/moved.js';

/*
 * Master Quest: the same land, but twelve dungeons with their chests, Gold Skulltulas, enemies and
 * people somewhere else. The maps and lists are built from the plain game's dungeons, so on a
 * Master Quest file what stands in one is left off rather than shown in the wrong place. A flag, not
 * the difficulty, which a randomizer's save hasn't got: "not Master Quest" has to hold there too.
 */
export const MASTER_QUEST: Condition = { flag: 'master_quest' };

/** The game as made, either quest: a randomizer's save has no difficulty at all (decode.ts). */
export const AS_BUILT: Condition = {
    any: [{ difficulty: 'normal' }, { difficulty: 'master_quest' }],
};

/**
 * As a list's row asks it: a difficulty that isn't there is an unknown, and a row whose `when` is unknown is
 * drawn, so the rows go by the flags, which are always read.
 */
export const PLAIN_QUEST: Condition = { all: [NOT_MOVED, { not: MASTER_QUEST }] };

/** The places SoH's location list gives chests of their own in Master Quest. */
export const MASTER_QUEST_DUNGEONS = [
    'deku_tree',
    'dodongos_cavern',
    'jabu_jabu',
    'forest_temple',
    'fire_temple',
    'water_temple',
    'spirit_temple',
    'shadow_temple',
    'bottom_of_the_well',
    'ice_cavern',
    'gerudo_training_ground',
    'inside_ganons_castle',
] as const;

/** The item guide: on a Master Quest file what lies in one of its own dungeons is in another chest there, so the
 * sheet leaves out where rather than send the player to the plain game's (OOT-94). */
export const asPlainQuest = (guide: readonly ReferenceEntry[]): ReferenceEntry[] =>
    guide.flatMap(e => asMade([e], MASTER_QUEST_DUNGEONS.some(id => id === e.locationId) ? PLAIN_QUEST : NOT_MOVED));

/* what the room files place: the ways out stay, as the building's shape is the same */
const PLACED_KINDS = ['objective', 'poi', 'enemy', 'npc'] as const;

export const MASTER_QUEST_PIN_RULES: PinRule[] = MASTER_QUEST_DUNGEONS.flatMap(at =>
    PLACED_KINDS.map(kind => ({
        id: `master_quest_${at}_${kind}`,
        match: { at, kind },
        hiddenWhen: MASTER_QUEST,
    })),
);
