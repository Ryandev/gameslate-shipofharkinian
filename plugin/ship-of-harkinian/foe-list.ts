import type { Condition } from '@mabelguide/sdk';
import { OOT_BOSS_KEY_BIT, ootDungeonItemHeld } from '../zelda/live.js';
import { anyFoeMet, foesReference, type FoeArea, type FoeBoss, type FoeList } from '../zelda/foe-list.js';
import { NOT_MOVED } from '../zelda/moved.js';
import { bossFaced } from './boss-pins.js';
import { beenInside, getQuestItemReveal, TIME_SKIPPED } from './catalogue/reveals.js';
import { beaten, FOES_COUNTED_FLAG, worldAreaReached } from './foe-records.js';
import type { SohBeatenKind } from './offsets.js';

/*
 * Ocarina of Time's part of Ref's list of enemies (zelda/foe-list.ts): its areas, what the save records of having
 * come to each, and which of Ship of Harkinian's counts is each enemy's.
 */

/* what the save records of a place is read by the Ship of Harkinian builds only, as its counts are */
const recorded = (when: Condition): Condition => ({ all: [{ flag: FOES_COUNTED_FLAG }, when] });

const FLAG_BYTES = 4;
const anyFlagOf = (set: string, scene: number): Condition[] =>
    Array.from({ length: FLAG_BYTES }, (_, byte) => ({ bit: { set, index: scene * FLAG_BYTES + byte, mask: 0xff } }));
/* the game keeps no rooms entered past the Ice Cavern: something taken there says Link was in it */
const takenIn = (...scenes: number[]): Condition => ({
    any: scenes.flatMap(scene => [...anyFlagOf('chests', scene), ...anyFlagOf('collect', scene)]),
});

/* a dungeon by its scene, which is its number in the save too, and its boss's lair */
const dungeon = (id: string, label: string, scene: number, after: readonly string[], lair?: string): FoeArea => ({
    id,
    label,
    places: [id],
    ...(lair ? { within: [lair] } : {}),
    dungeonAfter: after,
    record: recorded(beenInside(scene)),
});
const country = (id: string, label: string, bit: number, within?: readonly string[]): FoeArea => ({
    id,
    label,
    places: [id],
    ...(within ? { within } : {}),
    record: recorded(worldAreaReached(bit)),
});

/*
 * What the plain game takes Link through before each dungeon: the three stones make him an adult, the Water Temple
 * needs the Ice Cavern's boots, and the Shadow Temple's song waits for three medallions and its lens for the well.
 */
const CHILD = ['deku_tree', 'dodongos_cavern', 'jabu_jabu'];
const BEFORE_SHADOW = [...CHILD, 'forest_temple', 'fire_temple', 'ice_cavern', 'water_temple', 'bottom_of_the_well'];

const GANONS_TOWER = 10;
const TRAINING_GROUND = 11;
const HIDEOUT = 12;
const GANONS_CASTLE = 13;

const AREAS: readonly FoeArea[] = [
    country('kokiri_forest', 'Kokiri Forest', 4),
    /* no secret: the story opens by sending Link there */
    { ...dungeon('deku_tree', 'Inside the Deku Tree', 0, [], 'deku_tree_boss'), dungeonAfter: undefined },
    country('lost_woods', 'Lost Woods', 10),
    country('sacred_forest_meadow', 'Sacred Forest Meadow', 5),
    country('hyrule_field', 'Hyrule Field', 0),
    country('lon_lon_ranch', 'Lon Lon Ranch', 19),
    country('graveyard', 'Kakariko Graveyard', 2, ['royal_familys_tomb', 'redead_grave', 'windmill_dampes_grave']),
    country('death_mountain_trail', 'Death Mountain Trail', 16),
    dungeon('dodongos_cavern', 'Dodongo’s Cavern', 1, ['deku_tree'], 'dodongos_cavern_boss'),
    country('death_mountain_crater', 'Death Mountain Crater', 17),
    country('zoras_river', 'Zora’s River', 3),
    country('zoras_fountain', 'Zora’s Fountain', 8),
    dungeon('jabu_jabu', 'Inside Jabu-Jabu’s Belly', 2, ['deku_tree'], 'jabu_jabu_boss'),
    country('lake_hylia', 'Lake Hylia', 6),
    /* in ruins once Link is grown, and full of ReDeads: said by name on no card, for a child may have met one in a tomb */
    { ...country('market', 'Market', 14), dungeonAfter: CHILD, notBefore: TIME_SKIPPED },
    dungeon('forest_temple', 'Forest Temple', 3, CHILD, 'forest_temple_boss'),
    dungeon('fire_temple', 'Fire Temple', 4, CHILD, 'fire_temple_boss'),
    dungeon('ice_cavern', 'Ice Cavern', 9, CHILD),
    dungeon('water_temple', 'Water Temple', 5, [...CHILD, 'ice_cavern'], 'water_temple_boss'),
    dungeon('bottom_of_the_well', 'Bottom of the Well', 8, CHILD),
    dungeon('shadow_temple', 'Shadow Temple', 7, BEFORE_SHADOW, 'shadow_temple_boss'),
    country('gerudo_valley', 'Gerudo Valley', 9),
    {
        id: 'thieves_hideout',
        label: 'Thieves’ Hideout',
        places: ['thieves_hideout'],
        dungeonAfter: CHILD,
        record: recorded(takenIn(HIDEOUT)),
    },
    {
        id: 'gerudo_training_ground',
        label: 'Gerudo Training Ground',
        places: ['gerudo_training_ground'],
        dungeonAfter: [...CHILD, 'thieves_hideout'],
        record: recorded(takenIn(TRAINING_GROUND)),
    },
    country('haunted_wasteland', 'Haunted Wasteland', 13),
    country('desert_colossus', 'Desert Colossus', 11),
    dungeon('spirit_temple', 'Spirit Temple', 6, CHILD, 'spirit_temple_boss'),
    {
        id: 'ganons_castle',
        label: 'Ganon’s Castle',
        places: ['inside_ganons_castle', 'ganons_tower'],
        within: ['ganons_tower_exterior', 'ganondorf_boss', 'ganon_boss', 'ganons_tower_collapse', 'ganons_castle_collapse'],
        record: recorded({
            any: [takenIn(GANONS_CASTLE, GANONS_TOWER), ootDungeonItemHeld(GANONS_TOWER, OOT_BOSS_KEY_BIT)],
        }),
        dungeonAfter: [...BEFORE_SHADOW, 'shadow_temple', 'spirit_temple'],
    },
    { id: 'grottos', label: 'Hidden Grottos', places: ['grottos'], unlisted: true },
];

/* the count or counts each enemy is beaten under */
export const OOT_COUNTED_AS: Readonly<Record<string, readonly SohBeatenKind[]>> = {
    Stalfos: ['STALFOS'],
    Poe: ['POE', 'POE_COMPOSER'],
    Octorok: ['OCTOROK'],
    Wallmaster: ['WALLMASTER'],
    Dodongo: ['DODONGO'],
    Keese: ['KEESE'],
    'Fire Keese': ['KEESE_FIRE'],
    'Ice Keese': ['KEESE_ICE'],
    Tektite: ['TEKTITE_BLUE', 'TEKTITE_RED'],
    Leever: ['LEEVER', 'LEEVER_BIG'],
    Peahat: ['PEAHAT', 'PEAHAT_LARVA'],
    Dinolfos: ['DINOLFOS'],
    Lizalfos: ['LIZALFOS'],
    'Gohma Larva': ['GOHMA_LARVA'],
    Shabom: ['SHABOM'],
    'Baby Dodongo': ['DODONGO_BABY'],
    'Dark Link': ['DARK_LINK'],
    Biri: ['BIRI'],
    Tailpasaran: ['TAILPASARAN'],
    Skulltula: ['SKULLTULA', 'SKULLTULA_BIG'],
    'Torch Slug': ['TORCH_SLUG'],
    Stinger: ['STINGER'],
    Moblin: ['MOBLIN', 'MOBLIN_CLUB'],
    Armos: ['ARMOS'],
    'Deku Baba': ['DEKU_BABA', 'DEKU_BABA_BIG', 'WITHERED_DEKU_BABA'],
    'Mad Scrub': ['MAD_SCRUB'],
    Bari: ['BARI'],
    Bubble: ['BUBBLE_GREEN', 'BUBBLE_BLUE', 'BUBBLE_WHITE', 'BUBBLE_RED'],
    Beamos: ['BEAMOS'],
    Floormaster: ['FLOORMASTER'],
    Gibdo: ['GIBDO'],
    ReDead: ['REDEAD'],
    'Poe Sister': ['POE_SISTERS'],
    Skullwalltula: ['SKULLWALLTULA'],
    'Flare Dancer': ['FLARE_DANCER'],
    'Dead Hand': ['DEAD_HAND'],
    Shellblade: ['SHELLBLADE'],
    'Big Octo': ['BIG_OCTO'],
    'Like Like': ['LIKE_LIKE'],
    'Parasitic Tentacle': ['PARASITIC_TENTACLE'],
    Anubis: ['ANUBIS'],
    Spike: ['SPIKE'],
    'Iron Knuckle': ['IRON_KNUCKLE', 'IRON_KNUCKLE_NABOORU'],
    'Flying Pot': ['FLYING_POT'],
    Freezard: ['FREEZARD'],
    'Big Poe': ['POE_BIG'],
    'Gerudo Thief': ['GERUDO_THIEF'],
    'White Wolfos': ['WOLFOS_WHITE'],
    Wolfos: ['WOLFOS'],
    Stalchild: ['STALCHILD'],
    Guay: ['GUAY'],
};

/* nothing beats these, so nothing counts them: only having been where they are tells */
export const OOT_UNCOUNTED: ReadonlySet<string> = new Set(['Blade Trap', 'Muscle Block']);

/* places a child walks too, whose actor lists have these for the grown Link alone (by day or night): a child who has been
 * there has met none. Checked against the player's own files (`foe-places.test.ts`). */
export const OOT_GROWN_ONLY: Readonly<Record<string, readonly string[]>> = {
    'Big Poe': ['hyrule_field'],
    Bubble: ['death_mountain_crater'],
    Guay: ['lake_hylia'],
    Keese: ['graveyard'],
    'Mad Scrub': ['kokiri_forest'],
    Moblin: ['sacred_forest_meadow'],
    Octorok: ['gerudo_valley', 'kokiri_forest', 'zoras_fountain'],
    Poe: ['graveyard'],
    Skulltula: ['kokiri_forest', 'zoras_fountain'],
    Skullwalltula: ['graveyard'],
    Tektite: ['zoras_fountain'],
};

/* The save's word that Link has been to an area where its enemies are: not standing there, which would name them only
 * until he left a place it keeps no record of. */
const recordOf = (a: FoeArea, grown: boolean): Condition[] => {
    const notBefore = a.notBefore ?? (grown ? TIME_SKIPPED : undefined);
    return a.record ? [notBefore ? { all: [notBefore, a.record] } : a.record] : [];
};
/* `within`, the tombs of the graveyard and the lairs, and the grottos have no record of their own */
const recordedIn = (name: string, areas: readonly FoeArea[], places: ReadonlySet<string>): Condition[] =>
    areas.flatMap(a => {
        const here = a.places.filter(p => places.has(p));
        return here.length > 0 ? recordOf(a, here.every(p => OOT_GROWN_ONLY[name]?.includes(p))) : [];
    });

/* Missions names a boss by what it gives (reveals.ts): the same gate, or having stood before it */
const templeBoss = (lair: string, reward: string): FoeBoss => ({
    lair,
    met: { any: [getQuestItemReveal(reward), bossFaced(lair), { all: [NOT_MOVED, { has: reward }] }] },
});

export const OOT_FOE_LIST: FoeList = {
    areas: AREAS,
    ignored: new Set(['bombchu_bowling']),
    bosses: {
        'Queen Gohma': templeBoss('deku_tree_boss', 'kokiri_emerald'),
        'King Dodongo': templeBoss('dodongos_cavern_boss', 'goron_ruby'),
        Barinade: templeBoss('jabu_jabu_boss', 'zora_sapphire'),
        'Phantom Ganon': templeBoss('forest_temple_boss', 'medallion_forest'),
        Volvagia: templeBoss('fire_temple_boss', 'medallion_fire'),
        Morpha: templeBoss('water_temple_boss', 'medallion_water'),
        'Bongo Bongo': templeBoss('shadow_temple_boss', 'medallion_shadow'),
        Twinrova: templeBoss('spirit_temple_boss', 'medallion_spirit'),
        Ganondorf: { lair: 'ganondorf_boss', met: bossFaced('ganondorf_boss') },
        Ganon: { lair: 'ganon_boss', met: bossFaced('ganon_boss') },
    },
    metIn(name, areas, places) {
        const kinds = Object.hasOwn(OOT_COUNTED_AS, name) ? OOT_COUNTED_AS[name] : undefined;
        const ways = [...(kinds ? [recorded({ any: kinds.map(beaten) })] : []), ...recordedIn(name, areas, places)];
        return ways.length > 0 ? { any: ways } : undefined;
    },
    leftOut: {},
};

export const OOT_FOES_REFERENCE = foesReference(
    OOT_FOE_LIST,
    'An enemy is named here once you have been to a place it lives in, or have beaten one, and a boss once you have reached it. Where each is found is read from your own game as the maps are built.',
);

/** Enemies has something on it: a place with enemies been to, a kind beaten, as the save counts them, or a boss reached. */
export const OOT_ANY_FOE_MET = anyFoeMet(OOT_FOE_LIST, [
    ...AREAS.flatMap(a => recordOf(a, false)),
    ...Object.values(OOT_COUNTED_AS).map(kinds => recorded({ any: kinds.map(beaten) })),
]);
