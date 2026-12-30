/* Hand-written Majora's Mask reference data (names, places, timings), shared by the catalogue and the schedule. */

import type { Condition } from '@mabelguide/sdk';
import { mmWeekEvent } from '../../zelda/live.js';

export const MM_TRANSFORMATION_MASKS = [
    'deku_mask',
    'goron_mask',
    'zora_mask',
    'fierce_deity_mask',
] as const;

export const MM_REGULAR_MASKS = [
    'postmans_hat',
    'all_night_mask',
    'blast_mask',
    'stone_mask',
    'great_fairys_mask',
    'keaton_mask',
    'bremen_mask',
    'bunny_hood',
    'don_geros_mask',
    'mask_of_scents',
    'romanis_mask',
    'circus_leaders_mask',
    'kafeis_mask',
    'couples_mask',
    'mask_of_truth',
    'kamaros_mask',
    'gibdo_mask',
    'garos_mask',
    'captains_hat',
    'giants_mask',
] as const;

/** Authentic 6x4 Majora's Mask Pause Menu Subscreen layout (5 Regular + 1 Transformation per row). */
export const MM_PAUSE_MASK_GRID_24 = [
    'postmans_hat',
    'all_night_mask',
    'blast_mask',
    'stone_mask',
    'great_fairys_mask',
    'deku_mask',
    'keaton_mask',
    'bremen_mask',
    'bunny_hood',
    'don_geros_mask',
    'mask_of_scents',
    'goron_mask',
    'romanis_mask',
    'circus_leaders_mask',
    'kafeis_mask',
    'couples_mask',
    'mask_of_truth',
    'zora_mask',
    'kamaros_mask',
    'gibdo_mask',
    'garos_mask',
    'captains_hat',
    'giants_mask',
    'fierce_deity_mask',
] as const;

export interface MmBossRemainsMeta {
    id: string;
    name: string;
    temple: string;
    /** the map with the way in to the boss */
    at: string;
}

export const MM_BOSS_REMAINS: MmBossRemainsMeta[] = [
    { id: 'remains_odolwa', name: "Odolwa's Remains", temple: 'Woodfall', at: 'woodfall_temple' },
    { id: 'remains_goht', name: "Goht's Remains", temple: 'Snowhead', at: 'snowhead_temple' },
    { id: 'remains_gyorg', name: "Gyorg's Remains", temple: 'Great Bay', at: 'great_bay_temple' },
    { id: 'remains_twinmold', name: "Twinmold's Remains", temple: 'Stone Tower', at: 'stone_tower_temple_inverted' },
];

export interface MmOwlStatueMeta {
    bit: number;
    locationId: string;
    name: string;
}

/** Compiler-verified `sOwlWarpEntrancesForMods` bit indices `0..9` (`gSaveContext + 0x46`). */
export const MM_OWL_STATUES: MmOwlStatueMeta[] = [
    { bit: 4, locationId: 'south_clock_town', name: 'Clock Town' },
    { bit: 5, locationId: 'milk_road', name: 'Milk Road' },
    { bit: 7, locationId: 'southern_swamp', name: 'Southern Swamp' },
    { bit: 6, locationId: 'woodfall', name: 'Woodfall' },
    { bit: 3, locationId: 'mountain_village', name: 'Mountain Village' },
    { bit: 2, locationId: 'snowhead', name: 'Snowhead' },
    { bit: 0, locationId: 'great_bay_coast', name: 'Great Bay Coast' },
    { bit: 1, locationId: 'zora_cape', name: 'Zora Cape' },
    { bit: 8, locationId: 'ikana_canyon', name: 'Ikana Canyon' },
    { bit: 9, locationId: 'stone_tower', name: 'Stone Tower' },
];

/* Her magic is the save's own, not a count of fairies: the Song of Time empties the count (MM-52). */
export interface MmGreatFairyMeta {
    id: string;
    /** the fountain's place, which the mission's title names, under the Great Fairy Fountains heading */
    place: string;
    /** where its Stray Fairies are */
    temple: string;
    /** where the fountain itself is, which no temple holds: the maps' "Exit to Great Fairy's Fountain" */
    where: string;
    /** where the way in to that temple is, in words: what the Map marks there (`fountain-pins.ts`) */
    wayIn?: string;
    /** the walkthrough's chapter for that temple: named with it */
    chapter?: string;
    statKey?: 'fairiesWoodfall' | 'fairiesSnowhead' | 'fairiesGreatBay' | 'fairiesStoneTower';
    target: number;
    iconId: string;
    reward: string;
    /** what she gave is held: kept for good */
    rewarded: Condition;
}

export const MM_GREAT_FAIRY_FOUNTAINS: MmGreatFairyMeta[] = [
    {
        id: 'clock_town',
        place: 'Clock Town',
        temple: 'North Clock Town',
        where: 'North Clock Town',
        target: 1,
        iconId: 'great_fairys_mask',
        reward: "Magic Meter & Great Fairy's Mask",
        rewarded: { has: 'great_fairys_mask' },
    },
    {
        id: 'woodfall',
        place: 'Woodfall',
        temple: 'Woodfall Temple',
        where: 'Woodfall, outside the temple',
        wayIn: 'in the middle of the lake',
        chapter: 'swamp_temple',
        statKey: 'fairiesWoodfall',
        target: 15,
        iconId: 'stray_fairy_woodfall',
        reward: 'Great Spin Attack',
        rewarded: mmWeekEvent(23, 0x02), // RECEIVED_GREAT_SPIN_ATTACK, kept by the Song of Time
    },
    {
        id: 'snowhead',
        place: 'Snowhead',
        temple: 'Snowhead Temple',
        where: 'Snowhead, outside the temple',
        wayIn: 'the door at the top of Snowhead',
        chapter: 'mountain_temple',
        statKey: 'fairiesSnowhead',
        target: 15,
        iconId: 'stray_fairy_snowhead',
        reward: 'Extended Magic Meter (2×)',
        rewarded: { flag: 'double_magic' },
    },
    {
        id: 'great_bay',
        place: 'Great Bay',
        temple: 'Great Bay Temple',
        where: 'Zora Cape',
        wayIn: 'out at sea, off the cape behind Zora Hall',
        chapter: 'sea_temple',
        statKey: 'fairiesGreatBay',
        target: 15,
        iconId: 'stray_fairy_great_bay',
        reward: 'Double Defense (Gold Rim Hearts)',
        rewarded: { flag: 'double_defense' },
    },
    {
        id: 'stone_tower',
        place: 'Stone Tower',
        temple: 'Stone Tower Temple',
        where: 'Ikana Canyon',
        wayIn: 'the door at the top of Stone Tower',
        chapter: 'tower_temple',
        statKey: 'fairiesStoneTower',
        target: 15,
        iconId: 'stray_fairy_stone_tower',
        reward: "Great Fairy's Sword",
        rewarded: { flag: 'has_great_fairys_sword' },
    },
];

/** Normalizes an enemy/NPC/POI label into a local `actors/<slug>.webp` identifier. */

export interface MmMaskGuideEntry {
    id: string;
    name: string;
    category: 'transformation' | 'regular';
    region: string;
    timing: string;
    /** what it takes, apart from when and where: items by catalogue id, or a form in words */
    needs?: string[];
    needsText?: string;
    /** what it does once it is worn */
    use: string;
    /** the pin of who gives it, or of its chest, where it is got in one place and the maps mark it */
    at?: { locationId: string; pinId: string };
    hint: string;
}

export const MM_MASK_GUIDE: Record<string, MmMaskGuideEntry> = {
    deku_mask: {
        id: 'deku_mask',
        name: 'Deku Mask',
        category: 'transformation',
        region: 'Clock Tower Interior',
        timing: 'Any Day',
        use: 'Turns you into a Deku Scrub: skip over water, burrow into Deku Flowers and fly from them, and blow bubbles.',
        at: { locationId: 'clock_tower_interior', pinId: 'act_r0_1' },
        hint: 'Win your ocarina back, and the song the Happy Mask Salesman teaches you turns the curse into this mask.',
    },
    goron_mask: {
        id: 'goron_mask',
        name: 'Goron Mask',
        category: 'transformation',
        region: 'Goron Graveyard',
        timing: 'Any Day',
        use: 'Turns you into a Goron: roll at speed, punch and pound the ground, walk on hot ground, and carry Powder Kegs.',
        at: { locationId: 'goron_graveyard', pinId: 'act_r0_4' },
        hint: 'Darmani’s ghost is in Mountain Village, for the Lens of Truth only. Follow him to his grave, where the Song of Healing gives him peace.',
        needs: ['lens_of_truth', 'song_healing'],
    },
    zora_mask: {
        id: 'zora_mask',
        name: 'Zora Mask',
        category: 'transformation',
        region: 'Great Bay Coast',
        timing: 'Any Day',
        use: 'Turns you into a Zora: swim fast, walk along the sea bed, throw both arm fins, and raise an electric shield.',
        at: { locationId: 'great_bay_coast', pinId: 'mikaus_grave' },
        hint: 'Mikau drifts off the Great Bay Coast, too weak to swim. Push him to the beach and heal his sorrow with the Song of Healing.',
        needs: ['song_healing'],
    },
    fierce_deity_mask: {
        id: 'fierce_deity_mask',
        name: "Fierce Deity's Mask",
        category: 'transformation',
        region: 'The Moon',
        timing: 'Final Confrontation',
        use: 'Turns you into the Fierce Deity, whose sword throws beams of light. It works only in a boss’s room.',
        at: { locationId: 'the_moon', pinId: 'act_r0_0' },
        hint: "Hand all 20 regular masks to the four Moon Children across their mini-dungeons, then speak to the child wearing Majora's Mask.",
    },
    postmans_hat: {
        id: 'postmans_hat',
        name: "Postman's Hat",
        category: 'regular',
        region: 'Post Office → East Clock Town',
        timing: 'Night 3 (6:00 PM – 6:00 AM)',
        use: 'Wear it and look into a postbox to take out what is inside.',
        /* the Milk Bar's door, which he waits outside */
        at: { locationId: 'east_clock_town', pinId: 'ex_13' },
        hint: 'Give the Special Delivery to Mama to the Postman on Final Night, then follow him outside the Milk Bar after he delivers it.',
    },
    all_night_mask: {
        id: 'all_night_mask',
        name: 'All-Night Mask',
        category: 'regular',
        region: 'Curiosity Shop (West Clock Town)',
        timing: 'Night 3 (10:00 PM – 6:00 AM)',
        use: 'Keeps you awake, so you can hear Anju’s grandmother’s stories to the end.',
        at: { locationId: 'curiosity_shop', pinId: 'act_r0_0' },
        hint: "500 Rupees at the Curiosity Shop on the Final Night (Giant's Wallet), but only if you stopped Sakon robbing the old lady on Night 1.",
    },
    blast_mask: {
        id: 'blast_mask',
        name: 'Blast Mask',
        category: 'regular',
        region: 'North Clock Town',
        timing: 'Night 1 (12:00 AM – 12:20 AM)',
        use: 'Press B and it goes off like a bomb, and hurts you too unless your shield is up. It takes about 15 seconds before it can again.',
        at: { locationId: 'north_clock_town', pinId: 'act_r0_18' },
        hint: 'Stop Sakon robbing the Old Lady just after midnight. Get close and use your sword: an arrow or the Hookshot sets off her bag.',
    },
    stone_mask: {
        id: 'stone_mask',
        name: 'Stone Mask',
        category: 'regular',
        region: 'Road to Ikana',
        timing: 'Any Day',
        use: 'Makes you as easy to overlook as a stone: the pirates and many enemies take no notice of you.',
        at: { locationId: 'road_to_ikana', pinId: 'act_r0_34' },
        hint: 'Take a Red or Blue Potion to the ring of stones on Road to Ikana. Shiro is there, hurt, but only the Lens of Truth shows him.',
        needs: ['lens_of_truth'],
    },
    great_fairys_mask: {
        id: 'great_fairys_mask',
        name: "Great Fairy's Mask",
        category: 'regular',
        region: 'North Clock Town Fairy Fountain',
        timing: 'Any Day',
        needsText: 'Human Form',
        use: 'Its hair shimmers when a temple’s Stray Fairy is near, and loose ones fly to you.',
        at: { locationId: 'north_clock_town', pinId: 'ex_4' },
        hint: 'A Stray Fairy is loose in town, at the Laundry Pool by day and in East Clock Town by night. Take it to the Fairy Fountain in human form.',
    },
    keaton_mask: {
        id: 'keaton_mask',
        name: 'Keaton Mask',
        category: 'regular',
        region: 'Curiosity Backroom (Laundry Pool)',
        timing: 'Day 3 (1:00 PM – 10:00 PM)',
        use: 'Cut the tufts of grass that move by themselves with it on, and the Keaton comes to quiz you.',
        at: { locationId: 'laundry_pool', pinId: 'ex_3' },
        hint: "Complete Anju & Kafei steps through Day 2, then speak to the Curiosity Shop owner in Kafei's Laundry Pool hideout on Final Day.",
    },
    bremen_mask: {
        id: 'bremen_mask',
        name: 'Bremen Mask',
        category: 'regular',
        region: 'Laundry Pool',
        timing: 'Night 1 or Night 2 (6:00 PM – 6:00 AM)',
        use: 'Hold B to march and play: young animals fall in behind you.',
        at: { locationId: 'laundry_pool', pinId: 'act_r0_12' },
        hint: 'Listen to Guru-Guru playing his phonograph at the Laundry Pool in Human form.',
    },
    bunny_hood: {
        id: 'bunny_hood',
        name: 'Bunny Hood',
        category: 'regular',
        region: 'Cucco Shack (Romani Ranch)',
        timing: 'Day 1–3 (6:00 AM – 8:00 PM)',
        use: 'You run faster and jump further.',
        at: { locationId: 'cucco_shack', pinId: 'act_r0_10' },
        hint: 'Play the Bremen Mask in the pen until all 10 chicks march behind you: they grow up, and their keeper thanks you with it.',
        needs: ['bremen_mask'],
    },
    don_geros_mask: {
        id: 'don_geros_mask',
        name: "Don Gero's Mask",
        category: 'regular',
        region: 'Mountain Village',
        timing: 'Any Day',
        needs: ['goron_mask'],
        use: 'Frogs talk to you, and you can call the scattered choir back to Mountain Village.',
        at: { locationId: 'mountain_village', pinId: 'act_r0_0' },
        hint: 'The shivering Goron on the ledge is hungry. A Rock Sirloin hangs in Goron Shrine’s chandelier: light every torch to set it turning, then roll into it.',
    },
    mask_of_scents: {
        id: 'mask_of_scents',
        name: 'Mask of Scents',
        category: 'regular',
        region: 'Deku Shrine (Deku Palace)',
        timing: 'After Woodfall Temple',
        use: 'Shows you the smell of mushrooms, so you can find where they grow.',
        at: { locationId: 'deku_shrine', pinId: 'act_r0_0' },
        hint: 'The Deku Butler gives it for keeping pace with him through the Deku Shrine. See the princess home first. The Bunny Hood makes it easier.',
        needs: ['deku_mask'],
    },
    romanis_mask: {
        id: 'romanis_mask',
        name: "Romani's Mask",
        category: 'regular',
        region: 'Romani Ranch → Milk Road',
        timing: 'Night 1 (2:30 AM) + Night 2 (6:00 PM)',
        use: 'Shows you are a member: it gets you into the Milk Bar after ten at night.',
        /* where she stands once the milk is through */
        at: { locationId: 'romani_ranch', pinId: 'act_r0_2' },
        hint: "Defend Romani's barn from ghosts on Night 1, then ride shotgun on Cremia's wagon at 6:00 PM on Night 2 and fend off the Gorman bandits.",
        needs: ['heros_bow'],
    },
    circus_leaders_mask: {
        id: 'circus_leaders_mask',
        name: "Troupe Leader's Mask",
        category: 'regular',
        region: 'Milk Bar (East Clock Town)',
        timing: 'Night 1 or Night 2 (10:00 PM – 5:00 AM)',
        use: 'The Gorman brothers think better of you, and leave the milk cart alone.',
        at: { locationId: 'milk_bar', pinId: 'act_r0_2' },
        hint: "Enter Milk Bar with Romani's Mask and perform Toto's sound check across Human, Deku, Goron, and Zora forms.",
        needs: ['romanis_mask', 'deku_mask', 'goron_mask', 'zora_mask'],
    },
    kafeis_mask: {
        id: 'kafeis_mask',
        name: "Kafei's Mask",
        category: 'regular',
        region: "Mayor's Residence (East Clock Town)",
        timing: 'Day 1 or Day 2 (10:00 AM – 8:00 PM)',
        use: 'Shows people whom you are looking for, and they tell you what they know of Kafei.',
        at: { locationId: 'mayors_residence', pinId: 'act_r2_0' },
        hint: 'Madame Aroma, in the room on the right, hands it over once you say you’ll look for her son Kafei.',
    },
    couples_mask: {
        id: 'couples_mask',
        name: "Couple's Mask",
        category: 'regular',
        region: 'Stock Pot Inn (Upstairs Employee Room)',
        timing: 'Night 3 (4:30 AM – 6:00 AM)',
        use: 'Wear it in the mayor’s office, and it ends the quarrel there.',
        at: { locationId: 'stock_pot_inn', pinId: 'act_r2_11' },
        hint: "Complete the full 3-day Anju & Kafei questline through Sakon's Hideout in Ikana Canyon, with Anju given Kafei’s keepsake by noon on the Final Day, then wait with her until Kafei arrives before dawn.",
    },
    mask_of_truth: {
        id: 'mask_of_truth',
        name: 'Mask of Truth',
        category: 'regular',
        region: 'Swamp Spider House',
        timing: 'Any Day',
        use: 'Gossip Stones tell you what they know, and you hear what dogs think.',
        at: { locationId: 'swamp_spider_house', pinId: 'act_r0_1' },
        hint: 'All 30 Gold Skulltula Spirits of the Swamp Spider House lift the curse on the man by its entrance, and he gives you this.',
    },
    kamaros_mask: {
        id: 'kamaros_mask',
        name: "Kamaro's Mask",
        category: 'regular',
        region: 'Termina Field (North)',
        timing: 'Night 1–3 (12:00 AM – 6:00 AM)',
        use: 'Press B to dance. The Rosa Sisters want to learn the steps.',
        at: { locationId: 'termina_field', pinId: 'act_r0_212' },
        hint: 'Kamaro’s ghost dances after midnight on the stone mushroom outside North Clock Town. Climb up: the Song of Healing is what he needs.',
        needs: ['song_healing'],
    },
    gibdo_mask: {
        id: 'gibdo_mask',
        name: 'Gibdo Mask',
        category: 'regular',
        region: 'Music Box House (Ikana Canyon)',
        timing: 'After Song of Storms',
        use: 'Gibdos talk to you instead of attacking, and ReDeads dance.',
        at: { locationId: 'music_box_house', pinId: 'act_r0_2' },
        hint: 'The Song of Storms in Sharp’s cave brings back the river, and the river turns the Music Box House. Once Pamela steps outside, slip in: her father needs the Song of Healing.',
        needs: ['song_storms', 'song_healing'],
    },
    garos_mask: {
        id: 'garos_mask',
        name: "Garo's Mask",
        category: 'regular',
        region: 'Gorman Track (Milk Road)',
        timing: 'Day 1–3 (6:00 AM – 6:00 PM)',
        use: 'Draws out the Garo that hide around Ikana, so you can fight them for what they know.',
        at: { locationId: 'gorman_track', pinId: 'act_r0_0' },
        hint: 'Summon Epona, speak to the Gorman Bros. while mounted, and win their horse race. It costs 10 Rupees to enter.',
        needs: ['song_epona'],
    },
    captains_hat: {
        id: 'captains_hat',
        name: "Captain's Hat",
        category: 'regular',
        region: 'Ikana Graveyard',
        timing: 'Any Day',
        needs: ['song_sonata', 'heros_bow'],
        use: 'Stalchildren take you for their captain and do as you say.',
        at: { locationId: 'ikana_graveyard', pinId: 'chest_0' },
        hint: 'Play Sonata of Awakening for sleeping giant skeleton Captain Keeta, stun him with arrows during the chase, and defeat him before he reaches the bridge.',
    },
    giants_mask: {
        id: 'giants_mask',
        name: "Giant's Mask",
        category: 'regular',
        region: 'Inverted Stone Tower Temple',
        timing: 'Dungeon Eyegore Miniboss',
        use: 'Makes you a giant while your magic lasts. It works only in the room of the boss it is found beside.',
        at: { locationId: 'stone_tower_temple_inverted', pinId: 'chest_26' },
        hint: "Defeat the armored Eyegore guarding the bridge before Twinmold's boss door inside Inverted Stone Tower Temple.",
    },
};
