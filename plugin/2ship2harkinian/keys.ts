import type { CollectibleSet, Condition } from '@mabelguide/sdk';
import { MM_COMPASS_BIT, MM_DUNGEON_MAP_BIT, mmChestCollectedBy, mmDungeonItemHeld } from '../zelda/live.js';
import { asMade } from '../zelda/moved.js';
import { MM_TEMPLES, templeRows, type Find, type Temple } from './temples.js';

/*
 * The small keys, boss keys, maps and compasses of the four temples, in our own words: facts as in
 * fairies.ts. The Song of Time shuts the chests again, as it takes the keys. It leaves the maps and
 * compasses, so those are ticked by the save's word that one is held, never by its chest.
 */

interface KeyChest {
    scene: number;
    flag: number;
    find: Find;
}

const keyIn =
    (scene: number) =>
    (flag: number, told: Pick<Find, 'name' | 'where' | 'needItems' | 'roomOnly'>): KeyChest => ({
        scene,
        flag,
        find: { pinId: `chest_${flag}`, collectedBy: mmChestCollectedBy(scene, flag), ...told },
    });
const woodfall = keyIn(0x1b);
const snowhead = keyIn(0x21);
const greatBay = keyIn(0x49);
const stoneTower = keyIn(0x16);

const SMALL_KEYS: Record<Temple['id'], readonly KeyChest[]> = {
    woodfall: [
        woodfall(1, {
            name: 'East water room',
            where: 'In a small chest across the poison water. Hop over the lilies as a Deku Scrub, or hook the chest.',
        }),
    ],
    snowhead: [
        snowhead(3, {
            name: 'Stacked blocks room',
            where: 'In a chest in the alcove behind the two stacked blocks. Push them aside.',
        }),
        snowhead(4, {
            name: 'Icicle room',
            where: 'Under the big snowball on the north ledge. Shoot the icicles down to free the pillars, cross them and break the ball. A Goron can roll there and punch it.',
        }),
        snowhead(1, {
            name: 'Broken bridge room',
            where: 'Beat the Freezards and the chest is there, in ice on the west side. A Fire Arrow melts it, or get round it with the Hookshot or as a Zora.',
        }),
    ],
    great_bay: [
        greatBay(1, {
            name: 'Compass room: under water',
            where: 'In a chest on the bottom, guarded by a Dexihand. Dive as a Zora.',
            needItems: ['zora_mask'],
        }),
    ],
    stone_tower: [
        stoneTower(2, {
            name: 'Armos basement: in the lava',
            where: 'Temple the right way up. Wake the living Armos as a Goron and let all four blow up. The chest appears in the lava.',
            needItems: ['goron_mask'],
        }),
        stoneTower(1, {
            name: 'Shallow pool: far ledge',
            where: 'Temple the right way up. Swim across as a Zora and leap out onto the ledge.',
            needItems: ['zora_mask'],
        }),
        stoneTower(4, {
            name: 'Tall updraught room: middle',
            where: 'Temple upside down. Glide to the passage half-way up and step on its switch: the chest appears back in the room.',
            needItems: ['deku_mask'],
        }),
        stoneTower(5, {
            name: 'Death Armos passage',
            where: 'Temple upside down, in the room with the Poes. Fire rings the chest until the floor switch is held down: the Elegy of Emptiness leaves a statue on it.',
            needItems: ['deku_mask', 'song_elegy'],
        }),
    ],
};

const BOSS_KEYS: Record<Temple['id'], KeyChest> = {
    woodfall: woodfall(30, {
        name: 'Woodfall Temple',
        where: "In the frog's room, off the upper ledge of the east water room. Beat the Gekko and the Snapper it rides.",
        needItems: ['heros_bow', 'deku_mask'],
    }),
    snowhead: snowhead(30, {
        name: 'Snowhead Temple',
        where: 'At the top of the tall hall, past the second Wizzrobe.',
        needItems: ['fire_arrows', 'goron_mask'],
    }),
    great_bay: greatBay(30, {
        name: 'Great Bay Temple',
        where: 'On a ledge of the compass room that you reach through the frozen passage. Beat the Gekko in its jelly on the way.',
        needItems: ['ice_arrows', 'fire_arrows', 'zora_mask'],
    }),
    stone_tower: stoneTower(30, {
        name: 'Stone Tower Temple',
        roomOnly: 'inverted',
        where: 'Temple upside down, past Gomess the reaper: a Light Arrow scatters his bats, then strike.',
        needItems: ['light_arrows', 'deku_mask'],
    }),
};

const DUNGEON_MAPS: Record<Temple['id'], KeyChest> = {
    woodfall: woodfall(29, {
        name: 'Snapper room',
        where: 'East of the water room, once its three Snappers are beaten. Launch from a Deku Flower right under one to beat it at a stroke. A blast or a Goron’s pound tips it over, and then a sword hurts it.',
        needItems: ['deku_mask'],
    }),
    snowhead: snowhead(29, {
        name: 'Map room',
        where: 'In plain sight, with a Freezard by it.',
    }),
    great_bay: greatBay(29, {
        name: 'Map room',
        where: 'On a platform above the water, on the north side. Hook the chest, or freeze steps up to it.',
        needItems: ['zora_mask'],
    }),
    stone_tower: stoneTower(29, {
        name: 'Armos basement: behind a sun block',
        where: 'Temple the right way up. Clear the block with turned light or a Light Arrow, then cross the lava as a Goron.',
        needItems: ['goron_mask'],
    }),
};

const COMPASSES: Record<Temple['id'], KeyChest> = {
    woodfall: woodfall(28, {
        name: 'Dragonfly room',
        where: 'Off the block maze, once its Dragonflies are beaten. A web shuts the door until you burn it.',
    }),
    snowhead: snowhead(28, {
        name: 'Compass room',
        where: 'In plain sight, but the usual way in costs a small key: a door off the entrance room, on the west. Expect White Wolfos.',
    }),
    great_bay: greatBay(28, {
        name: 'Compass room',
        where: 'On a ledge that the lilies lead up to. It takes no item.',
    }),
    stone_tower: stoneTower(28, {
        name: 'Deep pool: behind a sun block',
        where: 'Temple the right way up. Behind a sun block, with a Real Bombchu shut in beside it: turn the light onto the block, or use a Light Arrow.',
    }),
};

const heldIn = (chest: KeyChest, item: number): Find => ({
    ...chest.find,
    collectedBy: mmDungeonItemHeld(chest.scene, item),
});

/* the temple Link is in, its boss's room too; outside them all, every temple's, by temple */
const placesOf = (t: Temple): Condition[] =>
    [t.at, t.lair, ...(t.inverted === undefined ? [] : [t.inverted])].map(at => ({ at }));
const OUTSIDE: Condition = { not: { any: MM_TEMPLES.flatMap(placesOf) } };
const hereOrOutside = (t: Temple): Condition => ({ any: [...placesOf(t), OUTSIDE] });

const keyRows = (prefix: string, findsOf: (t: Temple) => readonly Find[]) =>
    MM_TEMPLES.flatMap(t =>
        asMade(templeRows(prefix, t, findsOf(t), hereOrOutside(t))),
    );

const ALL_SMALL_KEYS = Object.values(SMALL_KEYS).flat();
const ALL_BOSS_KEYS = Object.values(BOSS_KEYS);
/** How many of each there are to find, over the four temples. */
export const SMALL_KEYS_TOTAL = ALL_SMALL_KEYS.length;
export const BOSS_KEYS_TOTAL = ALL_BOSS_KEYS.length;

/** The keys found over all four temples, by every scene's chest words: what Items says outside them. */
export function keysFound(chests: readonly number[]): { smallKeysFound: number; bossKeysFound: number } {
    const opened = (c: KeyChest): boolean => (((chests[c.scene] ?? 0) >>> c.flag) & 1) === 1;
    return {
        smallKeysFound: ALL_SMALL_KEYS.filter(opened).length,
        bossKeysFound: ALL_BOSS_KEYS.filter(opened).length,
    };
}

export const SMALL_KEYS_LIST = 'small_keys';
export const BOSS_KEYS_LIST = 'boss_keys';
export const DUNGEON_MAPS_LIST = 'dungeon_maps';
export const COMPASSES_LIST = 'compasses';

/* The cards open these (`opens`) and don't total them: a card says the keys held, which a door
 * takes, and the list counts the keys found. */
export const KEY_SETS: CollectibleSet[] = [
    {
        id: SMALL_KEYS_LIST,
        title: 'Small Keys found',
        noun: 'Small Key',
        icon: 'small_key',
        entries: keyRows('small_key', t => SMALL_KEYS[t.id].map(c => c.find)),
    },
    {
        id: BOSS_KEYS_LIST,
        title: 'Boss Keys found',
        noun: 'Boss Key',
        icon: 'boss_key',
        entries: keyRows('boss_key', t => [BOSS_KEYS[t.id].find]),
    },
    {
        id: DUNGEON_MAPS_LIST,
        title: 'Dungeon Maps found',
        noun: 'Dungeon Map',
        icon: 'dungeon_map',
        entries: keyRows('dungeon_map', t => [heldIn(DUNGEON_MAPS[t.id], MM_DUNGEON_MAP_BIT)]),
    },
    {
        id: COMPASSES_LIST,
        title: 'Compasses found',
        noun: 'Compass',
        icon: 'compass',
        entries: keyRows('compass', t => [heldIn(COMPASSES[t.id], MM_COMPASS_BIT)]),
    },
];
