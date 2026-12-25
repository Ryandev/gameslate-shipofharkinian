import { guardNotNull, type CollectibleEntry, type CollectibleSet, type Condition } from '@gameslate/sdk';
import { mmCollectedBy } from '../zelda/live.js';
import { anywhere, asMade } from '../zelda/moved.js';
import { PIECES_OF_HEART } from './hearts.js';

/*
 * What the 20 hearts are made of, in our own words, each row with how many it is. A boss's Heart Container has a collectible flag
 * of its own, the last of the boss's room, which that room keeps through the Song of Time (2 Ship 2
 * Harkinian 4.0.2, CC0-1.0: Item_B_Heart and the scene table's persistent flags).
 */
const HEART_CONTAINER_FLAG = 0x1f;
const HEARTS_AT_THE_START = 3;
const MOST_HEARTS = 20;

interface Boss {
    id: string;
    lairScene: number;
    /** the temple's map, which has the way in to the boss's room */
    at: string;
    name: string;
    needItems: string[];
}

const BOSSES: Boss[] = [
    {
        id: 'woodfall',
        lairScene: 0x1f,
        at: 'woodfall_temple',
        name: "1 heart: Woodfall Temple's boss",
        needItems: ['boss_key', 'heros_bow', 'deku_mask'],
    },
    {
        id: 'snowhead',
        lairScene: 0x44,
        at: 'snowhead_temple',
        name: "1 heart: Snowhead Temple's boss",
        needItems: ['boss_key', 'fire_arrows', 'goron_mask'],
    },
    {
        id: 'great_bay',
        lairScene: 0x5f,
        at: 'great_bay_temple',
        name: "1 heart: Great Bay Temple's boss",
        needItems: ['boss_key', 'ice_arrows', 'fire_arrows', 'zora_mask', 'hookshot'],
    },
    {
        id: 'stone_tower',
        lairScene: 0x36,
        at: 'stone_tower_temple_inverted',
        name: "1 heart: Stone Tower Temple's boss",
        needItems: ['boss_key', 'light_arrows', 'hookshot'],
    },
];

const container = (b: Boss): CollectibleEntry => ({
    id: `heart_container_${b.id}`,
    name: b.name,
    locationId: b.at,
    where: 'Beat the boss, then pick up the Heart Container it leaves behind.',
    needItems: b.needItems,
    collectedBy: mmCollectedBy(b.lairScene, HEART_CONTAINER_FLAG),
    /* "Exit to …'s Lair", in all four */
    pinId: 'ex_2',
});

const everyPiece: Condition = {
    all: PIECES_OF_HEART.map(({ id, collectedBy }) => {
        guardNotNull(collectedBy, () => `${id} has no flag`);
        return collectedBy;
    }),
};

export const HEARTS_SET: CollectibleSet = {
    id: 'hearts',
    title: 'Hearts',
    noun: 'Heart Container',
    icon: 'heart_container',
    counter: 'heartContainers',
    entries: [
        ...asMade([
            {
                id: 'hearts_start',
                name: '3 hearts: yours to begin with',
                locationName: 'From the start',
                where: 'Yours from the first day on.',
                collectedBy: { counter: 'heartContainers', gte: HEARTS_AT_THE_START },
            },
            ...BOSSES.map(container),
            {
                id: 'hearts_from_pieces',
                name: '13 hearts: from Pieces of Heart',
                locationName: 'All over Termina',
                where: 'Four pieces make a heart, and there are 52. The Pieces of Heart card on Items lists them all.',
                collectedBy: everyPiece,
                /* names no place or boss: shown at every spoiler level, so the rows can be added up */
                revealWhen: { counter: 'heartContainers', gte: 0 },
            },
        ]),
        anywhere('hearts', 'All 20', { counter: 'heartContainers', gte: MOST_HEARTS }),
    ],
};
