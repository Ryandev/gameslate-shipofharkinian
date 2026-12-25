import type { CollectibleEntry, CollectibleSet } from '@gameslate/sdk';
import { ootCollectedBy } from '../../zelda/live.js';
import { HEART_CONTAINER_FLAG, HEARTS_AT_THE_START, HEARTS_FROM_PIECES, lairScene } from '../dungeons.js';
import { anywhere, asMade } from './shuffled.js';

/*
 * What the 20 hearts are made of, in our own words. A boss's Heart Container has a collectible flag of
 * its own, the last of the boss's room, in both quests (Ship of Harkinian 9.3.3's Item_B_Heart, facts only).
 */

/* a dungeon by its scene number, and what it takes to get to its boss and beat it */
const boss = (scene: number, id: string, name: string, ...needItems: string[]): CollectibleEntry => ({
    id: `heart_container_${id}`,
    name,
    locationId: id,
    where: 'Beat the boss, then pick up the Heart Container it leaves behind.',
    ...(needItems.length > 0 ? { needItems } : {}),
    collectedBy: ootCollectedBy(lairScene(scene), HEART_CONTAINER_FLAG),
    /* "Exit to the boss", in all eight */
    pinId: 'ex_2',
});

const BOSSES: CollectibleEntry[] = [
    boss(0, 'deku_tree', 'The Deku Tree’s boss', 'slingshot'),
    boss(1, 'dodongos_cavern', 'Dodongo’s Cavern’s boss', 'bombs'),
    boss(2, 'jabu_jabu', 'Jabu-Jabu’s Belly’s boss', 'boomerang'),
    boss(3, 'forest_temple', 'The Forest Temple’s boss', 'fairy_bow'),
    boss(4, 'fire_temple', 'The Fire Temple’s boss', 'megaton_hammer'),
    boss(5, 'water_temple', 'The Water Temple’s boss', 'hookshot'),
    boss(6, 'spirit_temple', 'The Spirit Temple’s boss', 'mirror_shield'),
    boss(7, 'shadow_temple', 'The Shadow Temple’s boss', 'lens_of_truth', 'hover_boots'),
];

const HEARTS = 'heartContainers';
const MOST_HEARTS = 20;

export const HEARTS_SET: CollectibleSet = {
    id: 'hearts',
    title: 'Hearts',
    noun: 'Heart Container',
    icon: 'heart_container',
    counter: HEARTS,
    entries: [
        {
            id: 'hearts_start',
            name: 'Three to begin with',
            locationName: 'From the start',
            where: 'Yours from the first day on.',
            collectedBy: { counter: HEARTS, gte: HEARTS_AT_THE_START },
        },
        ...asMade([
            ...BOSSES,
            {
                id: 'hearts_from_pieces',
                name: 'Nine from Pieces of Heart',
                locationName: 'All over Hyrule',
                where: 'Four pieces make a heart, and there are 36. The Pieces of Heart card on Items lists them all.',
                collectedBy: { counter: 'heartsFromPieces', gte: HEARTS_FROM_PIECES },
            },
        ]),
        anywhere('hearts', 'All 20', { counter: HEARTS, gte: MOST_HEARTS }),
    ],
};
