import { guardNotNull, type CollectibleEntry, type Condition } from '@mabelguide/sdk';
import { FINISHED, mmWeekEvent } from '../zelda/live.js';
import { NOTEBOOK_MARKS } from './achievements-notebook.js';
import { BOTTLE_SET } from './bottles.js';
import { ITEM_TEXT } from './data/manual-text.js';
import { MM_BOSS_REMAINS, MM_MASK_GUIDE, MM_OWL_STATUES } from './data/masks.js';
import { FAIRIES_THIS_CYCLE, LAST_FIGHT_NOTED_FLAG, RETURNS_TO_FIRST_DAY, TEMPLE_FAIRIES } from './data/run-record.js';
import { MM_OCARINA_SONGS } from './data/songs.js';
import { mmCloudsLifted, mmRegionVisited, MM_TINGLE_MAPS, type MmRegion } from './data/world-map-record.js';
import { HEARTS_SET } from './heart-containers.js';
import { PIECES_OF_HEART } from './hearts.js';
import { GIANTS_CALLED } from './walkthrough.js';

/*
 * Majora's Mask's achievements, in the shape of the core's docs/specs/achievements.md (core #1172) and of The Wind
 * Waker's list. The sdk has no such field yet, so the types are here and the pack doesn't hold the list.
 *
 * - The titles and descriptions are RetroAchievements', word for word, as of CREDIT's date. Nothing else of theirs is:
 *   neither the logic that decides one nor the notes about the game's memory was opened (data-licensing.md).
 * - Each `follow` was written from the description and what this pack already reads.
 * - Followed is only what the Song of Time keeps: a mark it clears, or may take back,
 *   would tick and then untick. The one exception is the
 *   60 Stray Fairies of one cycle, whose count is about the cycle.
 * - `safe` is about the title, the one part a player sees early: it names no person, place, item or turn ahead.
 */

/** One thing of several still to get. */
export interface AchievementThing {
    readonly label: string;
    readonly met: Condition;
    /** its name waits for this, as in the checklists */
    readonly revealWhen?: Condition;
}

/** The three shapes of ACHIEVE-11: several things, a yes or no, a number to reach. */
export type AchievementFollow =
    | { readonly kind: 'things'; readonly things: readonly AchievementThing[] }
    | { readonly kind: 'once'; readonly left: string; readonly met: Condition }
    | { readonly kind: 'number'; readonly counter: string; readonly target: number; readonly noun: string };

/** What ends the chance for good, where no step of the walkthrough does: something the player may do at any time. */
export interface AchievementClosing {
    /** what to keep from doing, naming nothing ahead */
    readonly by: string;
    /** it could be done now by mistake: when the warning is due */
    readonly soon: Condition;
    /** the save shows that it was done; left out where the save can't tell */
    readonly gone?: Condition;
}

interface PinPlace {
    readonly locationId: string;
    readonly pinId: string;
}

export interface MmAchievement {
    readonly id: string;
    readonly title: string;
    readonly description: string;
    readonly group: string;
    readonly safe?: true;
    readonly easyToMiss?: true;
    readonly follow?: AchievementFollow;
    /** why it can't be followed: every one without a `follow` says */
    readonly whyNot?: string;
    /** what the row can't show by itself, in a line */
    readonly note?: string;
    /** a pin, on its map */
    readonly place?: PinPlace;
    /** an entry of Ref's enemies */
    readonly enemy?: string;
    readonly closes?: AchievementClosing;
}

export const MM_ACHIEVEMENT_CREDIT = { from: 'RetroAchievements', taken: '2026-12-31' } as const;

const CLEARED = 'Going back in time clears it.';
const TAKEN_BACK = 'Going back in time before the last fight is won takes it back.';
const NOT_HOW = 'The save doesn’t keep how it was done.';
const NOT_READ = 'Mabel doesn’t read this.';
const SMALLER_PRIZE = 'A smaller prize may count too: this looks for the Piece of Heart, which the save keeps.';

/* kinds, not parts of the story: a group's heading is drawn while it is closed */
const STORY = 'The story';
const ITEMS = 'Items and upgrades';
const MASKS = 'Masks';
const CARRIED = 'Carried for a while';
const PEOPLE = 'Helping people';
const EXPLORING = 'Exploring';
const GAMES = 'Games and tests of skill';
const CHALLENGES = 'Challenges';

const things = (list: readonly AchievementThing[]): AchievementFollow => ({ kind: 'things', things: list });
const once = (left: string, met: Condition): AchievementFollow => ({ kind: 'once', left, met });
const size = (counter: string, tier: number, left: string): AchievementFollow => once(left, { counter, gte: tier });

type Links = Pick<MmAchievement, 'follow' | 'place'>;
interface Placed {
    readonly locationId?: string | undefined;
    readonly pinId?: string | undefined;
}

/** A row's own pin, for one that has it. */
function at({ locationId, pinId }: Placed): PinPlace {
    guardNotNull(locationId, 'majora: a row with no place');
    guardNotNull(pinId, () => `majora: a row in ${locationId} with no pin`);
    return { locationId, pinId };
}

/** An item the manual describes, held; its place is the manual's. */
function item(id: string, name: string): Links {
    const text = ITEM_TEXT[id];
    guardNotNull(text, () => `majora: the manual has no ${id}`);
    return { follow: once(name, { has: id }), place: at(text) };
}

function mask(id: string): Links {
    const m = MM_MASK_GUIDE[id];
    guardNotNull(m, () => `majora: no mask ${id}`);
    return { follow: once(m.name, { has: id }), ...(m.at ? { place: at(m.at) } : {}) };
}

function remains(id: string): Links {
    const r = MM_BOSS_REMAINS.find(b => b.id === id);
    guardNotNull(r, () => `majora: no boss gives ${id}`);
    /* "Exit to the boss", in all four */
    return { follow: once(r.name, { has: id }), place: { locationId: r.at, pinId: 'ex_2' } };
}

type MarkedRow = CollectibleEntry & { collectedBy: Condition };
function find(entries: readonly CollectibleEntry[] | undefined, id: string): MarkedRow {
    const entry = entries?.find(e => e.id === id);
    guardNotNull(entry, () => `majora: no row ${id}`);
    const { collectedBy } = entry;
    guardNotNull(collectedBy, () => `majora: ${id} has no mark`);
    return { ...entry, collectedBy };
}

/** What a checklist's row ticks by, and its pin. */
function row(entries: readonly CollectibleEntry[] | undefined, id: string, left: string): Links {
    const entry = find(entries, id);
    return { follow: once(left, entry.collectedBy), place: at(entry) };
}
const piece = (id: string): MarkedRow => find(PIECES_OF_HEART, `heart_${id}`);
const heart = (id: string, left: string): Links => row(PIECES_OF_HEART, `heart_${id}`, left);

/* the Song of Time's two variants come with it, and the Lullaby's beginning isn't a song of its own */
const SONGS: readonly AchievementThing[] = MM_OCARINA_SONGS.filter(s => s.unlockedBy === undefined).map(s => ({
    label: s.name,
    met: { has: s.id },
    revealWhen: { has: s.id },
}));

/* a statue is named once the region it stands in has been walked into */
const OWL_REGION: Readonly<Record<string, MmRegion>> = {
    south_clock_town: 'clock_town',
    milk_road: 'romani_ranch',
    southern_swamp: 'woodfall',
    woodfall: 'woodfall',
    mountain_village: 'snowhead',
    snowhead: 'snowhead',
    great_bay_coast: 'great_bay',
    zora_cape: 'great_bay',
    ikana_canyon: 'ikana_canyon',
    stone_tower: 'stone_tower',
};
const OWLS: readonly AchievementThing[] = MM_OWL_STATUES.map(({ bit, locationId, name }) => {
    const region = OWL_REGION[locationId];
    guardNotNull(region, () => `majora: no region for the statue at ${locationId}`);
    const met: Condition = { bit: { set: 'owls', index: bit >> 3, mask: 1 << (bit & 7) } };
    return { label: name, met, revealWhen: { any: [met, mmRegionVisited(region)] } };
});

/** Tingle's six maps, each named once its clouds are lifted or its region has been walked into. */
const mapOf = (label: string, id: keyof typeof MM_TINGLE_MAPS, region: MmRegion): AchievementThing => {
    const met = mmCloudsLifted(MM_TINGLE_MAPS[id]);
    return { label, met, revealWhen: { any: [met, mmRegionVisited(region)] } };
};
const MAPS: readonly AchievementThing[] = [
    mapOf('Clock Town', 'clock_town', 'clock_town'),
    mapOf('Woodfall', 'woodfall', 'woodfall'),
    mapOf('Snowhead', 'snowhead', 'snowhead'),
    mapOf('Romani Ranch', 'romani_ranch', 'romani_ranch'),
    mapOf('Great Bay', 'great_bay', 'great_bay'),
    mapOf('Stone Tower', 'stone_tower', 'ikana_canyon'),
];

/*
 * The last fight is won: the port's own note, with the four remains, as a timed run makes the note at the end of its own
 * splits (walkthrough.ts, LAST_FIGHT_WON). A cartridge keeps no note, and there this reads unknown, never "not yet".
 */
const WON: Condition = { all: [...MM_BOSS_REMAINS.map(r => ({ has: r.id })), { flag: LAST_FIGHT_NOTED_FLAG }] };
/* for a warning: a cartridge's 0 is no win, so it still warns there */
const NOT_NOTED: Condition = { not: FINISHED };

const LAIRS = ['odolwas_lair', 'gohts_lair', 'gyorgs_lair', 'twinmolds_lair'];
const CONTAINERS: readonly Condition[] = ['woodfall', 'snowhead', 'great_bay', 'stone_tower'].map(
    t => find(HEARTS_SET.entries, `heart_container_${t}`).collectedBy,
);
const NO_CONTAINER: Condition = { not: { any: [...CONTAINERS] } };
const FIRST_CONTAINER: AchievementClosing = {
    by: 'Taking the Heart Container a boss leaves behind',
    soon: { all: [{ any: LAIRS.map(l => ({ at: l })) }, NO_CONTAINER, NOT_NOTED] },
    gone: { all: [{ any: [...CONTAINERS] }, { not: WON }] },
};

/*
 * Sram_SaveEndOfCycle counts a return for the Song of Time and for the new day after the last fight alike, and in 2 Ship
 * for a moon crash with its "Save on Moon Crash" on (MoonCrashSave.cpp: off by default, on in a glitchless randomizer
 * file), which the count can't tell from a song. With that off, a win on one song reads 1 until the credits end and 2 from then on, and a second song before the win reads 2 while they run:
 * the Giants' call tells those two apart, as the new day clears it.
 */
const WON_ON_ONE_SONG: Condition = {
    all: [
        WON,
        {
            any: [
                { counter: RETURNS_TO_FIRST_DAY, lte: 1 },
                { all: [{ counter: RETURNS_TO_FIRST_DAY, lte: 2 }, { not: GIANTS_CALLED }] },
            ],
        },
    ],
};
const SECOND_SONG: AchievementClosing = {
    by: 'Playing the Song of Time a second time before the last fight is won',
    soon: { all: [{ counter: RETURNS_TO_FIRST_DAY, gte: 1, lte: 1 }, NOT_NOTED] },
    gone: { all: [{ counter: RETURNS_TO_FIRST_DAY, gte: 2 }, { not: WON }] },
};

/*
 * The Bombers hand the Notebook over by the hideout's door to a Link who told the guard the code this cycle and comes out in any
 * form but the Deku Scrub's (EnBombers2, EnBomBowlMan). It is kept for good, so another round never gives it.
 */
const CODE_TOLD_TO_THE_GUARD = mmWeekEvent(73, 0x80);
const NOTEBOOK_AT_THE_DOOR: AchievementClosing = {
    by: 'Walking out of the Bombers’ hideout into East Clock Town in any form but the Deku Scrub’s: they hand you the Notebook there',
    soon: { all: [CODE_TOLD_TO_THE_GUARD, { has: 'song_healing' }, { not: { has: 'bombers_notebook' } }] },
};

/* the Great Fairy who gives the magic gives a human Link her mask too */
const FOUNTAIN_IN_TOWN: Pick<MmAchievement, 'place'> = { place: at(MM_MASK_GUIDE['great_fairys_mask']?.at ?? {}) };

/** The whole list, in RetroAchievements' own order. */
export const MM_ACHIEVEMENTS: readonly MmAchievement[] = [
    { id: 'ra_55474', title: 'A Gift from Zelda', description: 'Obtain the Ocarina of Time.', group: STORY, safe: true,
        ...item('ocarina_of_time', 'Ocarina of Time') },
    { id: 'ra_55475', title: 'Archer of Time', description: "Obtain the Hero's Bow.", group: ITEMS, safe: true,
        ...item('heros_bow', "Hero's Bow") },
    { id: 'ra_55476', title: 'Exploding Roomba', description: 'Obtain a Bombchu.', group: ITEMS, safe: true,
        ...item('bombchu', 'Bombchu') },
    { id: 'ra_55477', title: 'Chomp Chomp', description: 'Obtain a Magic Bean.', group: ITEMS, safe: true,
        ...item('magic_beans', 'Magic Beans') },
    { id: 'ra_55478', title: 'Boom Goes The... Spring', description: 'Obtain the Powder Keg in the springtime.', group: ITEMS, easyToMiss: true,
        whyNot: NOT_HOW },
    { id: 'ra_55479', title: 'Swamp Paparazzi', description: 'Obtain the Pictograph.', group: ITEMS, safe: true,
        ...item('pictograph_box', 'Pictograph Box') },
    { id: 'ra_55480', title: 'The All Seeing Eye', description: 'Obtain the Lens of Truth.', group: ITEMS, safe: true,
        ...item('lens_of_truth', 'Lens of Truth') },
    { id: 'ra_55481', title: 'The Green Grappler', description: 'Obtain the Hookshot.', group: ITEMS, safe: true,
        ...item('hookshot', 'Hookshot') },
    { id: 'ra_55482', title: "Great Fairy's Sword", description: "Obtain the Great Fairy's Sword.", group: ITEMS,
        ...item('great_fairys_sword', "Great Fairy's Sword") },
    { id: 'ra_55483', title: 'Flaming Arrow', description: 'Obtain the Fire Arrow.', group: ITEMS,
        ...item('fire_arrows', 'Fire Arrows') },
    { id: 'ra_55484', title: 'Frozen Arrow', description: 'Obtain the Ice Arrow.', group: ITEMS,
        ...item('ice_arrows', 'Ice Arrows') },
    { id: 'ra_55485', title: 'Arrow of Light', description: 'Obtain the Light Arrow.', group: ITEMS,
        ...item('light_arrows', 'Light Arrows') },
    { id: 'ra_55486', title: 'Clock Town Postal Service', description: "Obtain the Postman's Hat.", group: MASKS, safe: true,
        ...mask('postmans_hat') },
    { id: 'ra_55487', title: 'Anti-Insomnia', description: 'Obtain the All-Night Mask.', group: MASKS, safe: true,
        ...mask('all_night_mask') },
    { id: 'ra_55488', title: 'Creeper Captor', description: 'Obtain the Blast Mask.', group: MASKS, safe: true,
        ...mask('blast_mask') },
    { id: 'ra_55489', title: 'Plain as a Stone', description: 'Obtain the Stone Mask.', group: MASKS, safe: true,
        ...mask('stone_mask') },
    { id: 'ra_55490', title: 'Fairy Siren', description: 'Obtain the Great Fairy Mask.', group: MASKS, safe: true,
        ...mask('great_fairys_mask') },
    { id: 'ra_55491', title: 'Mystical Fox', description: 'Obtain the Keaton Mask.', group: MASKS, safe: true,
        ...mask('keaton_mask') },
    { id: 'ra_55492', title: 'Animal Leader', description: 'Obtain the Bremen Mask.', group: MASKS, safe: true,
        ...mask('bremen_mask') },
    { id: 'ra_55493', title: 'Cucco Rancher', description: 'Obtain the Bunny Hood.', group: MASKS, safe: true,
        ...mask('bunny_hood') },
    { id: 'ra_55494', title: 'The Quick and the Fed', description: "Obtain Don Gero's Mask.", group: MASKS, safe: true,
        ...mask('don_geros_mask') },
    { id: 'ra_55495', title: 'Fungus Finder', description: 'Obtain the Mask of Scents.', group: MASKS, safe: true,
        ...mask('mask_of_scents') },
    { id: 'ra_55496', title: 'Milk Bar Membership', description: "Obtain Romani's Mask.", group: MASKS, safe: true,
        ...mask('romanis_mask') },
    { id: 'ra_55497', title: 'A Heartwarming Melody', description: "Obtain the Circus Leader's Mask.", group: MASKS, safe: true,
        ...mask('circus_leaders_mask') },
    { id: 'ra_55498', title: 'The Missing Man', description: "Obtain Kafei's Mask.", group: MASKS, safe: true,
        ...mask('kafeis_mask') },
    { id: 'ra_55499', title: 'Love Reunited', description: "Obtain the Couple's Mask.", group: MASKS, safe: true,
        ...mask('couples_mask') },
    { id: 'ra_55500', title: 'Mind Reader', description: 'Obtain the Mask of Truth.', group: MASKS, safe: true,
        ...mask('mask_of_truth') },
    { id: 'ra_55501', title: 'Dancing till Dawn', description: "Obtain the Kamaro's Mask.", group: MASKS, safe: true,
        ...mask('kamaros_mask') },
    { id: 'ra_55502', title: 'Speaker of the Dead', description: "Obtain the Gibdo's Mask.", group: MASKS,
        ...mask('gibdo_mask') },
    { id: 'ra_55503', title: 'Key to Ikana', description: "Obtain the Garo's Mask.", group: MASKS,
        ...mask('garos_mask') },
    { id: 'ra_55504', title: "The Captain's Curse", description: "Obtain the Captain's Hat.", group: MASKS, safe: true,
        ...mask('captains_hat') },
    { id: 'ra_55505', title: 'Mask of the Giants', description: "Obtain the Giant's Mask.", group: MASKS,
        ...mask('giants_mask') },
    { id: 'ra_55506', title: 'Spirit of the Deku', description: 'Obtain the Deku Mask.', group: MASKS,
        ...mask('deku_mask') },
    { id: 'ra_55507', title: 'Spirit of Darmani', description: 'Obtain the Goron Mask.', group: MASKS,
        ...mask('goron_mask') },
    { id: 'ra_55508', title: 'Spirit of Mikau', description: 'Obtain the Zora Mask.', group: MASKS,
        ...mask('zora_mask') },
    { id: 'ra_55509', title: 'Ultimate Power', description: "Obtain the Fierce Deity's Mask.", group: MASKS, safe: true,
        whyNot: TAKEN_BACK, place: at(MM_MASK_GUIDE['fierce_deity_mask']?.at ?? {}) },
    { id: 'ra_55510', title: "Witch's Brew", description: 'Obtain a bottle from the Old Hag.', group: ITEMS, safe: true,
        ...row(BOTTLE_SET.entries, 'bottle_kotake', 'The bottle Kotake gives') },
    { id: 'ra_55511', title: 'Pest Control', description: 'Help clean Stock Pot Inn by catching a bug in the kitchen.', group: CARRIED, safe: true,
        whyNot: NOT_READ },
    { id: 'ra_55512', title: 'Princess in a Bottle', description: 'Catch the Deku Princess in a bottle.', group: CARRIED,
        whyNot: CLEARED },
    { id: 'ra_55513', title: 'Seahorse', description: 'Obtain a Seahorse from the Fisherman.', group: CARRIED,
        whyNot: CLEARED },
    { id: 'ra_55514', title: 'Big Poe', description: 'Catch a Big Poe Soul in "Beneath the Well".', group: CARRIED,
        whyNot: NOT_READ, enemy: 'big_poe' },
    { id: 'ra_55515', title: 'Adult Wallet', description: 'Obtain the Adult Wallet.', group: ITEMS, safe: true,
        follow: size('walletTier', 1, 'The wallet for 200 rupees') },
    { id: 'ra_55516', title: 'Giant Wallet', description: 'Obtain the Giant Wallet.', group: ITEMS, safe: true,
        follow: size('walletTier', 2, 'The wallet for 500 rupees') },
    { id: 'ra_55517', title: 'Biggest Bomb Bag Ever', description: 'Obtain the Biggest Bomb Bag.', group: ITEMS, safe: true,
        follow: size('bombBagTier', 3, 'The Bomb Bag for 40 bombs') },
    { id: 'ra_55518', title: 'Biggest Quiver Ever', description: 'Obtain the Biggest Quiver.', group: ITEMS, safe: true,
        follow: size('quiverTier', 3, 'The Quiver for 50 arrows') },
    { id: 'ra_55522', title: 'A Lost Friend Returned', description: 'Reunite with Epona.', group: STORY,
        follow: once("Epona's Song", { has: 'song_epona' }) },
    { id: 'ra_55527', title: 'Melodious Adventurer', description: 'Learn all songs across Termina.', group: EXPLORING, safe: true,
        follow: things(SONGS) },
    { id: 'ra_55529', title: 'Masked Jungle Warrior', description: "Obtain Odolwa's Remains.", group: STORY,
        ...remains('remains_odolwa') },
    { id: 'ra_55530', title: 'Masked Mechanical Monster', description: "Obtain Goht's Remains.", group: STORY,
        ...remains('remains_goht') },
    { id: 'ra_55531', title: 'Gargantuan Masked Fish', description: "Obtain Gyorg's Remains.", group: STORY,
        ...remains('remains_gyorg') },
    { id: 'ra_55532', title: 'Giant Masked Insect', description: "Obtain Twinmold's Remains.", group: STORY,
        ...remains('remains_twinmold') },
    { id: 'ra_55533', title: 'Flawless Odolwa', description: 'Defeat Odolwa using only Bomb Flowers without taking damage or using any shields.', group: CHALLENGES,
        whyNot: NOT_HOW, enemy: 'odolwa' },
    { id: 'ra_55534', title: 'Flawless Goht', description: 'Defeat Goht without taking damage or using any masks.', group: CHALLENGES,
        whyNot: NOT_HOW, enemy: 'goht' },
    { id: 'ra_55535', title: 'Flawless Gyorg', description: 'Defeat Gyorg without taking damage.', group: CHALLENGES,
        whyNot: NOT_HOW, enemy: 'gyorg' },
    { id: 'ra_55536', title: 'Flawless Twinmold', description: 'Defeat Twinmold without taking damage or using any masks.', group: CHALLENGES,
        whyNot: NOT_HOW, enemy: 'twinmold' },
    { id: 'ra_55537', title: "MoonLegend's Tear", description: "Obtain a Moon's Tear.", group: CARRIED,
        whyNot: CLEARED },
    { id: 'ra_55538', title: 'Land Title Deed', description: 'Obtain the Land Title Deed.', group: CARRIED,
        whyNot: CLEARED },
    { id: 'ra_55539', title: 'Swamp Title Deed', description: 'Obtain the Swamp Title Deed.', group: CARRIED,
        whyNot: CLEARED },
    { id: 'ra_55540', title: 'Mountain Title Deed', description: 'Obtain the Mountain Title Deed.', group: CARRIED,
        whyNot: CLEARED },
    { id: 'ra_55541', title: 'Ocean Title Deed', description: 'Obtain the Ocean Title Deed.', group: CARRIED,
        whyNot: CLEARED },
    { id: 'ra_55542', title: 'Feed Me Paper', description: 'Give the Ocean Title Deed to the Spooky Hand.', group: CARRIED, safe: true,
        whyNot: NOT_HOW },
    { id: 'ra_55543', title: 'Story Time', description: "Stay awake through Granny's story and get a prize.", group: PEOPLE, safe: true,
        follow: once('A Piece of Heart for either of her stories', { any: [piece('grandma_short').collectedBy, piece('grandma_long').collectedBy] }), place: at(piece('grandma_short')) },
    { id: 'ra_55544', title: 'Honey and Darling', description: 'Obtain a reward from the Happy Couple.', group: PEOPLE,
        ...heart('honey_and_darling', 'Their Piece of Heart'), note: SMALLER_PRIZE },
    { id: 'ra_55545', title: 'Sword Master', description: 'Obtain a reward from the Swordsman.', group: PEOPLE, safe: true,
        ...heart('swordsman', 'The Piece of Heart for his expert course') },
    { id: 'ra_55546', title: 'Three-Tailed Fox', description: "Solve Keaton's Riddle and obtain his prize.", group: PEOPLE, safe: true,
        ...heart('keaton', 'The Piece of Heart for five right answers') },
    { id: 'ra_55547', title: 'Thrifty Adventurer', description: 'Deposit over 5,000 Rupees and obtain a reward!', group: PEOPLE, safe: true,
        ...heart('bank', 'The Piece of Heart for 5,000 rupees') },
    { id: 'ra_55548', title: 'Precision Postman', description: "Beat the Postman's Game without using the Bunny Hood.", group: GAMES, safe: true,
        whyNot: NOT_HOW },
    { id: 'ra_55549', title: 'Blind Adventurer', description: 'Reach the top of the ladder in Mountain Village in winter without using the Lens of Truth.', group: GAMES, safe: true,
        whyNot: NOT_HOW },
    { id: 'ra_55551', title: 'Secret Society of Justice', description: "Obtain the Bombers' Notebook after another round of Hide-and-Seek.", group: PEOPLE, safe: true, easyToMiss: true,
        whyNot: NOT_HOW, closes: NOTEBOOK_AT_THE_DOOR },
    { id: 'ra_55552', title: 'Golden Blade', description: 'Obtain the Gilded Sword.', group: ITEMS, safe: true,
        follow: once('Gilded Sword', { has: 'gilded_sword' }) },
    { id: 'ra_55553', title: 'Full Power', description: 'Obtain all 20 Heart Containers.', group: ITEMS, safe: true,
        follow: { kind: 'number', counter: 'heartContainers', target: 20, noun: 'hearts' } },
    { id: 'ra_55554', title: 'A Curse Released', description: 'Defeat Majora and watch the credits until the end.', group: STORY, safe: true,
        follow: once('The last fight won', WON), note: 'The save marks the win as the last blow lands. The credits come after it.' },
    { id: 'ra_55555', title: 'Gifts for Majora', description: 'Bring the Deku Princess, Gold Dust, Sea Horse, Magic Mushroom, Chateau Romani and Hot Spring Water to the Moon.', group: CARRIED,
        whyNot: CLEARED },
    { id: 'ra_55556', title: 'Reflection of Light', description: 'Obtain the Mirror Shield.', group: ITEMS, safe: true,
        ...item('mirror_shield', 'Mirror Shield') },
    { id: 'ra_55557', title: 'Master of Soaring', description: 'Find and strike all the Owl Statues.', group: EXPLORING, safe: true,
        follow: things(OWLS) },
    { id: 'ra_55558', title: 'Termina Cartographer', description: 'Complete the Map of Termina.', group: EXPLORING, safe: true,
        follow: things(MAPS) },
    { id: 'ra_55559', title: 'Stray Fairy Savior', description: 'Find all 60 Dungeon Fairies on the same 3 Day Cycle.', group: EXPLORING, safe: true,
        follow: { kind: 'number', counter: FAIRIES_THIS_CYCLE, target: TEMPLE_FAIRIES, noun: 'Stray Fairies this cycle' } },
    { id: 'ra_55560', title: 'The Fourth Day (RIP)', description: 'Let the Moon crash.', group: STORY, safe: true,
        whyNot: NOT_READ },
    { id: 'ra_55561', title: 'Winged Thief', description: 'Buy back the Sword that Takkuri stole from you.', group: PEOPLE, safe: true,
        whyNot: NOT_READ, enemy: 'takkuri' },
    { id: 'ra_55562', title: 'Dog Race 500', description: 'Win 150 Rupees or more from the Dog Track without using the Mask of Truth.', group: GAMES, safe: true,
        whyNot: NOT_HOW },
    { id: 'ra_55563', title: "A Fairy's Gift", description: 'Obtain the Magic Meter.', group: ITEMS, safe: true,
        follow: once('The magic meter', { flag: 'magic_power' }), ...FOUNTAIN_IN_TOWN },
    { id: 'ra_55564', title: "Greater Fairy's Gift", description: 'Obtain the Biggest Magic Meter.', group: ITEMS, safe: true,
        follow: once('The longer magic meter', { flag: 'double_magic' }), place: { locationId: 'snowhead', pinId: 'ex_3' } },
    { id: 'ra_55565', title: 'Heart Armor', description: 'Obtain enhanced defense from the Great Fairy.', group: ITEMS, safe: true,
        follow: once('The stronger defence', { flag: 'double_defense' }), place: { locationId: 'zora_cape', pinId: 'ex_6' } },
    { id: 'ra_55566', title: 'Secret Shrine', description: 'Find the Secret Shrine and obtain a reward inside.', group: EXPLORING,
        ...heart('secret_shrine', 'The Piece of Heart for its four rooms'), note: SMALLER_PRIZE },
    { id: 'ra_55567', title: 'The Moon - Deku Trial', description: 'Find and obtain a reward in the Deku Trial.', group: STORY,
        ...heart('moon_deku', 'The trial’s Piece of Heart') },
    { id: 'ra_55568', title: 'The Moon - Zora Trial', description: 'Find and obtain a reward in the Zora Trial.', group: STORY,
        ...heart('moon_zora', 'The trial’s Piece of Heart') },
    { id: 'ra_55569', title: 'The Moon - Link Trial', description: 'Find and obtain a reward in the Link Trial.', group: STORY,
        ...heart('moon_link', 'The trial’s Piece of Heart'), note: SMALLER_PRIZE },
    { id: 'ra_55570', title: 'The Moon - Goron Trial', description: 'Find and obtain a reward in the Goron Trial.', group: STORY,
        ...heart('moon_goron', 'The trial’s Piece of Heart') },
    { id: 'ra_55572', title: 'The Three-Day Challenge', description: 'Beat the game without playing the Song of Time more than once - attempts must include the Prologue.', group: CHALLENGES, safe: true, easyToMiss: true,
        follow: once('The last fight won, with the Song of Time played once at most', WON_ON_ONE_SONG), closes: SECOND_SONG,
        note: 'The new day after the win counts as one more return, and so does a moon crash with 2 Ship’s option to save on one: the chance may then read as gone after one song. Another Song of Time or another win after it hides this again: the save doesn’t keep which came first.' },
    { id: 'ra_55573', title: 'A Curse Released', description: 'Beat the game without collecting any Heart Containers.', group: CHALLENGES, safe: true, easyToMiss: true,
        follow: once('The last fight won, with no Heart Container taken from a boss', { all: [WON, NO_CONTAINER] }), closes: FIRST_CONTAINER,
        note: 'A container taken after the win hides this again: the save doesn’t keep which came first.' },
    { id: 'ra_55611', title: 'Traversing the Fortress', description: "Collect all 4 Zora Eggs from the Pirate's Fortress without using the Stone Mask, in a single session and without reloading a save.", group: CHALLENGES,
        whyNot: NOT_HOW },
    { id: 'ra_55612', title: 'Flawless Curse-Breaker', description: 'Defeat Majora without taking damage or using any masks - achievement will unlock at credits.', group: CHALLENGES, safe: true,
        whyNot: NOT_HOW, enemy: 'majora' },
    { id: 'ra_55878', title: 'Clock Town Savior', description: "Complete all entries in the Bombers' Notebook.", group: PEOPLE, safe: true,
        follow: things(NOTEBOOK_MARKS) },
    { id: 'ra_55879', title: 'Ghost Hunter', description: 'Bring 6 Big Poes to "Beneath the Graveyard" on the Final Day.', group: PEOPLE, safe: true,
        whyNot: NOT_READ, enemy: 'big_poe' },
    { id: 'ra_55889', title: 'Explosive Treasure Hunter', description: 'Without entering a grotto, collect 400 Rupees in Termina Field using only the Blast Mask.', group: GAMES, safe: true,
        whyNot: NOT_HOW },
    { id: 'ra_55571', title: 'Scrub Nuggets', description: 'Obtain some Deku Nuts.', group: ITEMS, safe: true,
        ...item('deku_nut', 'Deku Nut') },
];
