import type { CollectibleEntry, CollectibleSet } from '@mabelguide/sdk';
import { mmLastingChestCollectedBy, mmWeekEvent } from '../zelda/live.js';
import { asMade, howMany } from '../zelda/moved.js';

/*
 * The game's six bottles, in our own words. The save tells them apart: whoever gives one sets a week
 * event of their own, and the one in a chest has that chest's lasting flag, all kept through the
 * Song of Time, as the bottles are (2 Ship 2 Harkinian 4.0.2, CC0-1.0: the giver's actor, and
 * z_sram_NES.c's sPersistentCycleWeekEventRegs).
 */
const DAMPES_HOUSE = 0x30;

const BOTTLES: CollectibleEntry[] = [
    {
        id: 'bottle_kotake',
        name: "Kotake's red potion",
        locationId: 'magic_hags_potion_shop',
        where: 'Find her hurt sister in the Woods of Mystery, then tell Kotake: at her counter on the First Day, in the woods on the others. The potion for her comes in a bottle you keep.',
        collectedBy: mmWeekEvent(12, 0x10), // EnTrt, EnTrt2
        pinId: 'act_r0_0',
    },
    {
        id: 'bottle_romani',
        name: "Romani's milk",
        locationId: 'romani_ranch',
        where: 'Keep the ghosts out of the barn on the first night, from 2:30 AM until dawn. A powder keg clears the boulder that shuts the ranch off on the First Day.',
        needItems: ['heros_bow', 'goron_mask'],
        collectedBy: mmWeekEvent(22, 0x02), // EnInvadepoh
        pinId: 'act_r0_5',
    },
    {
        id: 'bottle_gold_dust',
        name: 'Goron race: Gold Dust',
        locationId: 'goron_racetrack',
        where: "Win the race as a Goron. It runs in spring, once Snowhead's boss is beaten, and a powder keg opens the way in.",
        needItems: ['goron_mask'],
        collectedBy: mmWeekEvent(41, 0x08), // EnGk
        pinId: 'act_r0_0',
    },
    {
        id: 'bottle_beavers',
        name: 'Beaver Brothers',
        locationId: 'waterfall_rapids',
        where: 'Beat both brothers at swimming through the rings, one race after the other.',
        needItems: ['zora_mask'],
        collectedBy: mmWeekEvent(23, 0x80), // EnAz
        pinId: 'act_r0_3',
    },
    {
        id: 'bottle_dampe',
        name: "Dampé's dig",
        locationId: 'dampes_house',
        where: "On the last night, tell the Stalchildren in the graveyard to open their grave, in the Captain's Hat. Lead Dampé round to dig until a Big Poe comes out, and beat it: its chest holds the bottle.",
        needItems: ['captains_hat'],
        collectedBy: mmLastingChestCollectedBy(DAMPES_HOUSE, 0, 31),
        pinId: 'chest_0',
    },
    {
        id: 'bottle_aroma',
        name: "Madame Aroma's Chateau Romani",
        locationId: 'milk_bar',
        where: "Bring her Kafei's letter to his mother on the last night, between 6 PM and 9 PM: from 10 PM the door wants Romani's Mask. The letter comes from helping Kafei and Anju: the man at the Curiosity Shop's back door hands it over on the Final Day.",
        needItems: ['kafeis_mask'],
        collectedBy: mmWeekEvent(57, 0x08), // EnAl
        pinId: 'act_r0_6',
    },
];

export const BOTTLE_SET: CollectibleSet = {
    id: 'bottles',
    title: 'Bottles',
    noun: 'Bottle',
    icon: 'bottle',
    counter: 'bottlesOwned',
    entries: [...asMade(BOTTLES), ...howMany('bottle', 'bottlesOwned', BOTTLES.length)],
};
