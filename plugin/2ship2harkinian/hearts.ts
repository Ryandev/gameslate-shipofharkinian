import type { CollectibleEntry, Condition } from '@mabelguide/sdk';
import {
    mmCollectedBy,
    mmLastingChestCollectedBy,
    mmSavedSwitchSetBy,
    mmWeekEvent,
} from '../zelda/live.js';
import { asMade } from '../zelda/moved.js';
import { MM_BOSS_REMAINS } from './data/masks.js';
import { MM_SCENE_IDS } from './ids.js';

/*
 * Majora's Mask's 52 Pieces of Heart, in our own words. The flag numbers, and what each piece
 * takes, are read from 2 Ship 2 Harkinian 4.0.2 (CC0-1.0): its check list and the actors that
 * give them. Each row reads the flag the game itself keeps
 * through the Song of Time: a collectible flag for one lying about, a chest's lasting flag, or
 * the week event the person who gives it sets.
 */

interface Where {
    scene: number;
    name: string;
    where: string;
    needItems?: string[];
    needs?: string[][];
    revealWhen?: Condition;
}

const placeOf = (scene: number): string => {
    const id = MM_SCENE_IDS[scene];
    if (id === undefined) throw new Error(`no location for scene ${scene}`);
    return id;
};

const row = (id: string, { scene, ...rest }: Where, collectedBy: Condition, pinId?: string): CollectibleEntry => ({
    id: `heart_${id}`,
    locationId: placeOf(scene),
    ...rest,
    collectedBy,
    ...(pinId === undefined ? {} : { pinId }),
});

/** One lying in the open (or in a beehive), by its collectible flag. */
const placed = (id: string, flag: number, at: Where): CollectibleEntry =>
    row(id, at, mmCollectedBy(at.scene, flag), `heart_c${flag}`);

/** One in a chest, by the chest's flag and its lasting one. */
const inChest = (id: string, flag: number, lasting: number, at: Where): CollectibleEntry =>
    row(id, at, mmLastingChestCollectedBy(at.scene, flag, lasting), `chest_${flag}`);

/** One somebody gives, or a game is won for, by the flag that keeps it; its pin stands by them (MM-160). */
const givenBy = (id: string, collectedBy: Condition, at: Where): CollectibleEntry =>
    row(id, at, collectedBy, `heart_${id}`);

const given = (id: string, index: number, mask: number, at: Where): CollectibleEntry =>
    givenBy(id, mmWeekEvent(index, mask), at);

/* what a cursed Link can win already, before he has the mask: so his form is asked for, not the mask (MM-214) */
const AS_DEKU_LINK = { needs: [['Deku Link']] };

const SOUTH_CLOCK_TOWN = 0x6f;
const NORTH_CLOCK_TOWN = 0x6e;
const WEST_CLOCK_TOWN = 0x6d;
const STOCK_POT_INN = 0x61;
const GROTTOS = 0x07;
const TOURIST_INFORMATION = 0x57;
const GREAT_BAY_COAST = 0x37;
const ZORA_HALL_ROOMS = 0x4c;

/* the moon's trials open with all four Boss Remains */
const ON_THE_MOON: Condition = { all: MM_BOSS_REMAINS.map(r => ({ has: r.id })) };

const CLOCK_TOWN: CollectibleEntry[] = [
    placed('clock_tower', 10, {
        scene: SOUTH_CLOCK_TOWN,
        name: "Clock Tower's platform",
        where: "On the ledge partway up the Clock Tower. Give the Business Scrub the Moon's Tear, then fly up from the Deku Flower it leaves.",
        ...AS_DEKU_LINK,
    }),
    given('postbox', 81, 0x08, {
        scene: SOUTH_CLOCK_TOWN,
        name: 'A postbox',
        where: "Wear the Postman's Hat and look in any postbox in Clock Town. Only the first one pays out.",
        needItems: ['postmans_hat'],
    }),
    placed('north_tree', 10, {
        scene: NORTH_CLOCK_TOWN,
        name: 'Playground tree',
        where: "You can see it from the ground, up among the branches by the playground. No mask is needed: the slide's far side is the way up, and a running jump does the rest.",
    }),
    given('keaton', 79, 0x80, {
        scene: NORTH_CLOCK_TOWN,
        name: "Keaton's quiz",
        where: 'Cut down the moving ring of grass while wearing the Keaton Mask, then answer five questions. North Clock Town, Milk Road and spring in Mountain Village each have a patch.',
        needItems: ['keaton_mask'],
    }),
    given('bank', 59, 0x08, {
        scene: WEST_CLOCK_TOWN,
        name: 'The bank',
        where: 'Bring your savings up to 5000 rupees. The banker keeps them through the Song of Time.',
    }),
    given('rosa_sisters', 75, 0x80, {
        scene: WEST_CLOCK_TOWN,
        name: 'Rosa Sisters',
        where: "Dance for them in Kamaro's Mask, on the first or second night.",
        needItems: ['kamaros_mask'],
    }),
    given('postman', 77, 0x01, {
        scene: 0x2e,
        name: "The Postman's count",
        where: 'Stop his count at exactly ten seconds, in the Post Office on the first or second afternoon or evening. The Bunny Hood keeps the timer in sight.',
    }),
    given('swordsman', 63, 0x20, {
        scene: 0x54,
        name: "Swordsman's School",
        where: 'Take the expert course and cut every log with a jump attack.',
    }),
    given('honey_and_darling', 22, 0x80, {
        scene: 0x11,
        name: 'Honey & Darling',
        where: 'Win their game on all three days of one cycle: Bombchu, then Bombs, then the bow.',
        needItems: ['heros_bow'],
    }),
    given('town_shooting_gallery', 32, 0x04, {
        scene: 0x20,
        name: 'Town Shooting Gallery',
        where: 'A perfect round, every red Octorok and no blue one, once you already have its quiver.',
        needItems: ['heros_bow'],
    }),
    givenBy('treasure_chest_shop', mmSavedSwitchSetBy(0x17, 1), {
        scene: 0x17,
        name: 'Treasure Chest Shop',
        where: 'Play as a Goron and reach the chest in the maze before the time runs out.',
        needItems: ['goron_mask'],
    }),
    given('mayor', 60, 0x10, {
        scene: 0x12,
        name: "The Mayor's meeting",
        where: "Wear the Couple's Mask in the Mayor's office while they argue: from ten in the morning, until eight at night (six on the last day).",
        needItems: ['couples_mask'],
    }),
    given('grandma_short', 50, 0x02, {
        scene: STOCK_POT_INN,
        name: "Grandmother's short story",
        where: "Sit through it in the All-Night Mask, by day in her room, then answer her question right. It takes two hours.",
        needItems: ['all_night_mask'],
    }),
    given('grandma_long', 50, 0x04, {
        scene: STOCK_POT_INN,
        name: "Grandmother's long story",
        where: 'Her other tale, also in the All-Night Mask, then her question. It lasts until the next morning.',
        needItems: ['all_night_mask'],
    }),
    given('toilet_hand', 73, 0x08, {
        scene: STOCK_POT_INN,
        name: 'The hand in the toilet',
        where: 'After midnight, give it something made of paper: a title deed or a letter.',
    }),
    given('deku_playground', 14, 0x80, {
        scene: 0x1e,
        name: 'Deku Scrub Playground',
        where: 'Beat its flying game on all three days of one cycle, under the grotto in North Clock Town.',
        ...AS_DEKU_LINK,
    }),
];

const TERMINA_FIELD: CollectibleEntry[] = [
    inChest('peahat_grotto', 4, 11, {
        scene: GROTTOS,
        name: 'Peahat grotto',
        where: 'A hole in Termina Field, hidden by long grass not far from the road to the ranch. A Peahat lives in it, and beating it brings the chest.',
    }),
    inChest('dodongo_grotto', 0, 10, {
        scene: GROTTOS,
        name: 'Dodongo grotto',
        where: 'A hole on the snowy side of Termina Field. Its two Dodongos guard the chest; their tails are the weak spot.',
    }),
    placed('bio_baba_grotto', 2, {
        scene: GROTTOS,
        name: 'Bio Deku Baba grotto',
        where: 'Termina Field, on the way to the coast. It is in a beehive over the water: knock the hive down.',
        needItems: ['zora_mask'],
    }),
    given('scrub_grotto', 53, 0x02, {
        scene: GROTTOS,
        name: "Business Scrub's grotto",
        where: 'Watch the Scrub fly down through the Astral Observatory telescope, then find its hole outside. Turn down the first price and it drops to 100 rupees.',
    }),
    /* no pin: it comes from whichever of the four is sung to last */
    row(
        'gossip_stones',
        {
            scene: GROTTOS,
            name: 'Four Gossip Stones',
            where: "Four grottos in Termina Field each hold a coloured stone. Play a transformed hero's temple song to every one, until all four match.",
        },
        mmWeekEvent(90, 0x10),
    ),
];

const SWAMP: CollectibleEntry[] = [
    placed('swamp_road_tree', 1, {
        scene: 0x40,
        name: 'Tree on the road',
        where: 'Up the only big tree between Termina Field and the swamp. Its vines can be climbed, but the bats circling it knock you off: shoot them first.',
    }),
    given('swamp_shooting_gallery', 32, 0x02, {
        scene: 0x24,
        name: 'Swamp Shooting Gallery',
        where: 'A perfect round once you already have its quiver.',
        needItems: ['heros_bow'],
    }),
    placed('tourist_roof', 30, {
        scene: 0x45,
        name: "Tourist Information's roof",
        where: 'Trade the Business Scrub outside the Land Title Deed, then fly up from its Deku Flower.',
        needItems: ['deku_mask'],
    }),
    /* which of the two he sets goes by the conversation and the picture (z_en_shn.c) */
    givenBy('pictograph_contest', { any: [mmWeekEvent(87, 0x04), mmWeekEvent(87, 0x08)] }, {
        scene: TOURIST_INFORMATION,
        name: 'Pictograph contest',
        where: 'With the Pictograph Box, hand in a picture of the Deku King, or of Tingle, for first prize.',
    }),
    given('boat_archery', 26, 0x40, {
        scene: TOURIST_INFORMATION,
        name: 'Boat archery',
        where: "Once the swamp's water is clean, hit twenty targets on Koume's cruise, and hit her fewer than ten times.",
        needItems: ['heros_bow'],
    }),
    placed('deku_palace', 30, {
        scene: 0x2b,
        name: 'Palace garden',
        where: 'In the west garden, past the patrolling guards. Being seen puts you back at the gate.',
        needItems: ['deku_mask'],
    }),
    inChest('woodfall', 1, 10, {
        scene: 0x46,
        name: 'Woodfall chest',
        where: 'In a chest on one of the platforms around the water, guarded by a Mad Scrub. Hop between the Deku Flowers.',
        needItems: ['deku_mask'],
    }),
];

const MOUNTAINS: CollectibleEntry[] = [
    given('frog_choir', 35, 0x80, {
        scene: 0x50,
        name: 'Frog choir',
        where: "In spring, wear Don Gero's Mask by the pond with all five frogs gathered. Four wait elsewhere in Termina until you ask them, in the mask, to go home.",
        needItems: ['don_geros_mask'],
    }),
    inChest('twin_islands', 6, 7, {
        scene: 0x5d,
        name: 'Under the melted ice',
        where: 'In a chest on the bottom of the lake between the two villages, once spring has come.',
        needItems: ['zora_mask'],
    }),
    placed('goron_village', 30, {
        scene: 0x4d,
        name: 'Village ledge',
        where: 'High on a ledge. Trade the Business Scrub the Swamp Title Deed, then fly from its Deku Flower.',
        needItems: ['deku_mask'],
    }),
    placed('path_to_snowhead', 8, {
        scene: 0x5b,
        name: 'Unseen platforms',
        where: "Up hidden platforms the Lens of Truth shows. Play the Scarecrow's Song and Hookshot to him.",
        needItems: ['lens_of_truth', 'hookshot'],
    }),
];

const GREAT_BAY: CollectibleEntry[] = [
    placed('coast_ledge', 5, {
        scene: GREAT_BAY_COAST,
        name: 'Cliff ledge',
        where: "On the cliff. Plant a Magic Bean up there and ride the leaf; the Scarecrow's Song gets you up to the soil.",
        needItems: ['hookshot'],
    }),
    given('fisherman', 82, 0x10, {
        scene: GREAT_BAY_COAST,
        name: "Fisherman's jumping game",
        where: 'Once the bay is clear again, jump between the torches on his little island for a score of twenty.',
    }),
    given('marine_lab', 56, 0x02, {
        scene: 0x2f,
        name: "The laboratory's fish",
        where: 'Drop bottled fish into the tank until one of the two has eaten its fill.',
    }),
    given('seahorses', 32, 0x01, {
        scene: 0x25,
        name: 'The seahorses',
        where: 'Trade the Fisherman a picture of a Gerudo Pirate for his seahorse, bottle it, follow it to its mate at Pinnacle Rock, and beat every Deep Python in the holes.',
        needItems: ['zora_mask'],
    }),
    placed('fortress_sewer', 12, {
        scene: 0x23,
        name: 'Sewer cell',
        where: "In the barred cell in the fortress's flooded passages. A switch up the stairs opposite opens it.",
        needItems: ['zora_mask'],
    }),
    placed('zora_cape', 7, {
        scene: 0x38,
        name: 'Beside the waterfall',
        where: 'On a ledge by the waterfall. Leap out of the water to it.',
        needItems: ['zora_mask'],
    }),
    given('beavers', 25, 0x01, {
        scene: 0x4a,
        name: 'Beaver Brothers',
        where: 'Race them again after you have won their bottle.',
        needItems: ['zora_mask'],
    }),
    given('evan', 39, 0x20, {
        scene: ZORA_HALL_ROOMS,
        name: "Evan's tune",
        where: 'Play him the melody Japas and Mikau were working on, in Zora form in his room.',
        needItems: ['zora_mask'],
    }),
    placed('lulus_ledge', 30, {
        scene: ZORA_HALL_ROOMS,
        name: "Lulu's room",
        where: "On a high ledge. Trade the Business Scrub there the Mountain Title Deed as a Goron, then fly from its Deku Flower.",
        needItems: ['goron_mask', 'deku_mask'],
    }),
    inChest('oceanside_spider_house', 0, 31, {
        scene: 0x28,
        name: 'Oceanside Spider House',
        where: "Ask the Stalchildren there about the colours while wearing the Captain's Hat, then shoot the coloured masks in that order.",
        needItems: ['heros_bow', 'captains_hat'],
    }),
    given('dog_races', 8, 0x20, {
        scene: 0x41,
        name: 'Doggy Racetrack',
        where: 'Bet enough on a winner to take home 150 rupees. The Mask of Truth lets you hear which dog feels fast.',
    }),
];

const IKANA: CollectibleEntry[] = [
    placed('ikana_ledge', 30, {
        scene: 0x13,
        name: 'Canyon ledge',
        where: 'High on the canyon wall by the river. Trade the Business Scrub the Ocean Title Deed as a Zora, then fly from its Deku Flower.',
        needItems: ['zora_mask', 'deku_mask'],
    }),
    given('ghost_hut', 54, 0x40, {
        scene: 0x51,
        name: 'Ghost Hut',
        where: 'Beat all four Poe sisters inside the time limit.',
    }),
    inChest('graveyard', 0, 31, {
        scene: 0x0c,
        name: 'Beneath the Graveyard',
        where: "On the second night, wear the Captain's Hat and have the Stalchildren open a grave, then beat the Iron Knuckle inside.",
        needItems: ['captains_hat'],
    }),
    inChest('secret_shrine', 10, 10, {
        scene: 0x60,
        name: 'Secret Shrine',
        where: 'Beat all four of its rooms. Each asks for more hearts than the last.',
    }),
    placed('ikana_castle', 10, {
        scene: 0x1d,
        name: 'Castle rooftop',
        where: 'Above the courtyard, across the Deku Flowers on the roof. Hit the Crystal Switch to clear the way.',
        needItems: ['deku_mask'],
    }),
];

const MOON: CollectibleEntry[] = [
    placed('moon_deku', 1, {
        scene: 0x2a,
        name: 'Deku trial',
        where: 'Where the last flight between Deku Flowers lands.',
        needItems: ['deku_mask'],
        revealWhen: ON_THE_MOON,
    }),
    placed('moon_goron', 1, {
        scene: 0x3f,
        name: 'Goron trial',
        where: 'At the end of the rolling track.',
        needItems: ['goron_mask'],
        revealWhen: ON_THE_MOON,
    }),
    placed('moon_zora', 1, {
        scene: 0x47,
        name: 'Zora trial',
        where: 'At the end of the right run of tunnels.',
        needItems: ['zora_mask'],
        revealWhen: ON_THE_MOON,
    }),
    placed('moon_link', 1, {
        scene: 0x66,
        name: 'Link trial',
        where: 'Past the three duels, in the last room. It takes Bombchu too.',
        needItems: ['hookshot', 'heros_bow'],
        revealWhen: ON_THE_MOON,
    }),
];

export const PIECES_OF_HEART: CollectibleEntry[] = asMade([
    ...CLOCK_TOWN,
    ...TERMINA_FIELD,
    ...SWAMP,
    ...MOUNTAINS,
    ...GREAT_BAY,
    ...IKANA,
    ...MOON,
]);
