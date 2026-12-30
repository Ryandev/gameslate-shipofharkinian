import type { CollectibleEntry, CollectibleSet } from '@mabelguide/sdk';
import { ootCollectedBy } from '../../zelda/live.js';
import { HEART_CONTAINER_FLAG, HEARTS_AT_THE_START, HEARTS_FROM_PIECES, lairScene } from '../dungeons.js';
import { heartsFromPiecesRows } from '../../zelda/hearts-from-pieces.js';
import { bossKeyNeeds } from './keys.js';
import { anywhere, asMade } from '../../zelda/moved.js';

/*
 * What the 20 hearts are made of, in our own words. A boss's Heart Container has a collectible flag of
 * its own, the last of the boss's room, in both quests (Ship of Harkinian 9.3.3's Item_B_Heart, facts only).
 */

interface Boss {
    scene: number;
    id: string;
    name: string;
    /** what the way to the boss and the fight take, beside what its Boss Key does (keys.ts) */
    takes?: string[];
    /** and any one of these */
    needs?: string[][];
}

/* everything it takes from the dungeon's door on, as keys.ts reckons it: the Boss Key is on the way */
const boss = ({ scene, id, name, takes = [], needs }: Boss): CollectibleEntry => {
    const needItems = [...new Set([...bossKeyNeeds(scene), ...takes])];
    return {
        id: `heart_container_${id}`,
        name: `1 heart: ${name}`,
        locationId: id,
        where: 'Beat the boss, then pick up the Heart Container it leaves behind.',
        ...(needItems.length > 0 ? { needItems } : {}),
        ...(needs ? { needs } : {}),
        collectedBy: ootCollectedBy(lairScene(scene), HEART_CONTAINER_FLAG),
        /* "Exit to the boss", in all eight */
        pinId: 'ex_2',
    };
};

const BOSSES: CollectibleEntry[] = [
    boss({ scene: 0, id: 'deku_tree', name: 'The Deku Tree’s boss', takes: ['slingshot'] }),
    boss({ scene: 1, id: 'dodongos_cavern', name: 'Dodongo’s Cavern’s boss', takes: ['bombs'] }),
    boss({ scene: 2, id: 'jabu_jabu', name: 'Jabu-Jabu’s Belly’s boss', takes: ['boomerang'] }),
    boss({ scene: 3, id: 'forest_temple', name: 'The Forest Temple’s boss' }),
    boss({
        scene: 4,
        id: 'fire_temple',
        name: 'The Fire Temple’s boss',
        takes: ['goron_tunic'],
        /* to the great door: over the gap, or by the pillar knocked down from above */
        needs: [['Hover Boots'], ['Bombs', "Goron's Bracelet"]],
    }),
    boss({ scene: 5, id: 'water_temple', name: 'The Water Temple’s boss', takes: ['song_lullaby'] }),
    boss({ scene: 6, id: 'spirit_temple', name: 'The Spirit Temple’s boss', takes: ['bombs', 'mirror_shield'] }),
    boss({
        scene: 7,
        id: 'shadow_temple',
        name: 'The Shadow Temple’s boss',
        /* past the ship: the statue that falls for a bridge */
        needs: [['Fairy Bow'], ['Longshot', "Scarecrow's Song"]],
    }),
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
        ...asMade([
            {
                id: 'hearts_start',
                name: '3 hearts: yours to begin with',
                locationName: 'From the start',
                where: 'Yours from the first day on.',
                collectedBy: { counter: HEARTS, gte: HEARTS_AT_THE_START },
            },
            ...BOSSES,
            ...heartsFromPiecesRows({
                most: HEARTS_FROM_PIECES,
                locationName: 'All over Hyrule',
                where: 'Four pieces make a heart, and there are 36. Items has a card that lists them all.',
            }),
        ]),
        anywhere('hearts', 'All 20', { counter: HEARTS, gte: MOST_HEARTS }),
    ],
};
