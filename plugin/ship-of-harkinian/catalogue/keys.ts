import type { CollectibleEntry, CollectibleSet, Condition } from '@mabelguide/sdk';
import {
    ootChestCollectedBy,
    ootCollectedBy,
    ootDungeonItemHeld,
    OOT_BOSS_KEY_BIT,
    OOT_COMPASS_BIT,
    OOT_DUNGEON_MAP_BIT,
} from '../../zelda/live.js';
import { NOT_MOVED } from '../../zelda/moved.js';
import { findDungeonScene, lairsOf } from '../dungeons.js';
import { OOT_SCENE_IDS } from '../ids.js';
import { MASTER_QUEST_DUNGEONS, PLAIN_QUEST } from './master-quest.js';

/*
 * The small keys, Boss Keys, maps and compasses of the plain game's dungeons, in our own words. A name
 * is the words the chest's pin has (tools/data/check-names.ts; keys.test.ts holds them together).
 * Which chest or flag is each one's: Ship of Harkinian 9.3.3's source, facts only, checked against
 * the archive's room files. Master Quest moves all of them but the hideout's and the tower's.
 *
 * `needItems` is everything the way described takes from the dungeon's door on, what is found further in
 * too (by the rules 9.1.2's own randomizer goes by, with no tricks). What nearly any weapon does isn't
 * named, nor a second way round, nor the small keys, whose own rows say what each takes. A tunic is
 * named wherever the way crosses a room too hot or too deep to stay in without it.
 *
 * The chest's card on the Map says the same (key-needs.ts), and "nothing special" where a row names nothing: a
 * row that is short tells the player something false there.
 */

type Told = Pick<CollectibleEntry, 'name' | 'where' | 'needs' | 'needItems'>;
interface Key extends Told {
    flag: number;
    /** in no chest: it lies loose or somebody drops it, by a collectible flag */
    loose?: true;
}

const keyIn =
    (extra: Pick<Key, 'loose'>) =>
    (flag: number, name: string, where: string, ...needItems: string[]): Key => ({
        flag,
        name,
        where,
        ...(needItems.length > 0 ? { needItems } : {}),
        ...extra,
    });
const chest = keyIn({});
const loose = keyIn({ loose: true });

/* and any one of these ways besides, each all it takes */
const byAnyOf = (key: Key, ...needs: string[][]): Key => ({ ...key, needs });
const withOneOf = (key: Key, ...any: string[]): Key => ({ ...key, needs: any.map(one => [one]) });
/* the Spirit Temple is the one dungeon both ages go to */
const as = (age: 'Child' | 'Adult', key: Key): Key => ({
    ...key,
    needs: key.needs ? key.needs.map(any => [age, ...any]) : [[age]],
});

/* by scene number */
const SMALL_KEYS: ReadonlyMap<number, readonly Key[]> = new Map([
    [
        0x03,
        [
            chest(3, 'First room, up the vines', 'Up in the treetops, right as you come in. Climb the vines on the eastern side.'),
            chest(0, 'North room, guarded by two Stalfos', 'Beat both Stalfos and the chest is there.'),
            chest(9, 'At the bottom of the courtyard well', 'A switch on a balcony of the north-east courtyard drains the well. The Blue Bubble’s room leads out onto it, from the north-west courtyard: the Song of Time clears the way there.', 'song_time'),
            chest(2, 'Floormaster’s room', 'Drop down the hole beyond the straightened corridor, then beat the Floormaster.', 'fairy_bow', 'gorons_bracelet'),
            chest(13, 'Joelle’s prize, the red Poe sister', 'Shoot each of her portraits before she moves on, then beat her.', 'fairy_bow', 'gorons_bracelet'),
        ],
    ],
    [
        0x04,
        [
            chest(1, 'By the boss’s door, in the first Goron’s cell', 'Hop across the platforms to the left of the great door. The switch there opens the cell.', 'goron_tunic'),
            chest(2, 'Lava room, in the cell behind a wall you can blow open', 'South of the lava. Blow the wall open, then free the Goron.', 'goron_tunic', 'bombs'),
            chest(4, 'Lava room, in the cell with the open door', 'North of the lava. Its doorway stands open.', 'goron_tunic'),
            chest(3, 'Up among the boulders, in the eastern cell', 'Dodge the boulders on the lower level. A switch opens the cell.', 'goron_tunic', 'gorons_bracelet'),
            chest(6, 'Up among the boulders, in the western cell', 'On the upper level of the boulders. A switch opens the cell.', 'goron_tunic', 'gorons_bracelet'),
            chest(8, 'Up among the boulders, in a cell off to the north', 'In a room off the lower level. A switch opens the cell.', 'goron_tunic', 'gorons_bracelet'),
            chest(11, 'Under the boulder rooms', 'A cracked floor on the boulders’ upper level hides the way down to him.', 'goron_tunic', 'gorons_bracelet', 'bombs'),
            chest(9, 'Highest Goron’s cell', 'Near the top of the west tower, past the block that heeds the Song of Time.', 'goron_tunic', 'gorons_bracelet', 'megaton_hammer', 'song_time'),
        ],
    ],
    [
        0x05,
        [
            chest(1, 'Shellblades’ room, past the three torches', 'With the water at its lowest, light the torches at the foot of the east side and beat what is behind the gate.', 'iron_boots', 'zora_tunic', 'song_lullaby', 'fairy_bow'),
            chest(10, 'In the dragon statue’s water', 'A gate shuts the way to it, on the west side with the water at its lowest. The crystal that opens it is in the dragon’s mouth.', 'iron_boots', 'zora_tunic', 'song_lullaby', 'gorons_bracelet', 'hookshot'),
            chest(8, 'Middle floor, behind the bow target', 'With the water at its middle height, shoot the eye and be over the gap before the gate drops again.', 'iron_boots', 'zora_tunic', 'song_lullaby', 'gorons_bracelet', 'fairy_bow', 'longshot'),
            chest(6, 'Under the central tower', 'Raise the water to the middle from within the tower. A block floats up and leaves a hole: sink down it and clear the room.', 'iron_boots', 'zora_tunic', 'song_lullaby', 'hookshot'),
            withOneOf(chest(0, 'Middle floor, behind a cracked wall', 'On the east side, a level above where Ruto met you, with the water at its middle height.', 'iron_boots', 'zora_tunic', 'song_lullaby', 'bombs'), 'Fairy Bow', 'Hookshot', "Din's Fire"),
            chest(3, 'At the end of the river', 'Past the whirlpools. An eye by the water opens the gate for a moment.', 'iron_boots', 'zora_tunic', 'song_lullaby', 'hookshot', 'song_time', 'fairy_bow'),
        ],
    ],
    [
        0x06,
        [
            as('Child', withOneOf(chest(0, 'Child’s side, between the two torches', 'The silver rupees lower a bridge to a flame, and a Deku Stick carries it to both torches.', 'deku_stick'), 'Boomerang', 'Fairy Slingshot')),
            as('Adult', withOneOf(chest(7, 'Adult’s side, in the first room to the right', 'The silver rupees among the boulders open the door, and a Like Like waits behind it.', 'silver_gauntlets'), 'Fairy Bow', 'Hookshot')),
            as('Child', chest(1, 'Where a block with a sun on it slides, once the torches burn', 'The silver rupees light one torch. Carry its fire to the others with a Deku Stick.', 'bombs', 'deku_stick')),
            as('Adult', chest(2, 'On the hand of the statue indoors', 'It isn’t there until Zelda’s Lullaby is played, from the crest on the opposite hand. Only a hook crosses between the two.', 'silver_gauntlets', 'hookshot', 'song_lullaby')),
            as('Adult', chest(5, 'Past the four Armos', 'Turn the light onto the sun on the wall to open the door. A Like Like is in the room behind.', 'silver_gauntlets', 'bombs', 'mirror_shield')),
        ],
    ],
    [
        0x07,
        [
            chest(2, 'For the silver rupees around the spinning scythe', 'The rupees open a barred room off the scythe’s, and the chest is in there.', 'lens_of_truth', 'hover_boots'),
            chest(4, 'Over the falling spikes, on the high eastern ledge', 'It hangs out of reach until the switch on the cage’s roof is pressed. The spikes are safe to stand on, once a block props them up.', 'lens_of_truth', 'hover_boots', 'bombs', 'gorons_bracelet'),
            loose(1, 'In the great spinning pot', 'The pot only gives it up to an explosion inside. Bomb Flowers grow on the ledge over it.', 'lens_of_truth', 'hover_boots', 'bombs', 'hookshot'),
            chest(20, 'Past the wind tunnel, under the pile of bones', 'The chest can’t be seen without the Lens, and the bones have to go first.', 'lens_of_truth', 'hover_boots', 'bombs', 'hookshot'),
            chest(13, 'Room of the unseen Floormaster', 'Look through the Lens to find it, and beat it.', 'lens_of_truth', 'hover_boots', 'bombs', 'hookshot', 'song_lullaby'),
        ],
    ],
    [
        0x08,
        [
            chest(8, 'Behind a wall that isn’t there, just west of the entrance hall', 'Walk through the wall. The Lens shows which one.'),
            chest(5, 'Behind a false wall, on the right', 'Walk through the wall, just east of the entrance hall.'),
            withOneOf(loose(1, 'In a coffin of the western room', 'Light the torch by a coffin and its lid opens.'), 'Deku Stick', "Din's Fire"),
        ],
    ],
    [
        0x0b,
        [
            chest(0, 'Won from the Stalfos on the sand', 'Beat both before the time is up.'),
            chest(1, 'Won in the Beamos’s room', 'Beat both Dinolfos before the time is up.', 'bombs'),
            chest(11, 'Maze, above an unseen gap in the ceiling', 'Early in the maze, look up through the Lens and hook the chest.', 'hookshot', 'lens_of_truth'),
            loose(1, 'On a ledge of the maze’s eastern side', 'You come to it round the back, from the lava room, by the Song of Time.', 'hookshot', 'song_time'),
            chest(16, 'Hammer room, in the flames by the switch', 'Strike the rusted switch and the flames die down.', 'hookshot', 'megaton_hammer'),
            withOneOf(chest(3, 'Room of the turning eye statue', 'Shoot its eyes as it turns, before the time is up.', 'hookshot', 'fairy_bow'), 'Megaton Hammer', 'Lens of Truth'),
            chest(4, 'Eye statue’s room, on the high ledge', 'Come in by the upper way, from the room of the great silver block, once the statue is beaten.', 'fairy_bow', 'hookshot', 'lens_of_truth'),
            chest(20, 'Past the silver block, in the north-east', 'In the room behind the great silver block.', 'silver_gauntlets', 'hookshot', 'lens_of_truth'),
            chest(13, 'For the silver rupees under water', 'Sink for all of them before your air or the time is gone.', 'iron_boots', 'zora_tunic', 'hookshot', 'song_time'),
        ],
    ],
    [
        0x0c,
        [
            loose(10, 'North-eastern cell', 'Talk to the carpenter behind the bars. A Gerudo fighter comes: beat her and she drops the key to his cell.'),
            loose(12, 'North-western cell', 'Talk to the carpenter, then beat the fighter who comes for you.'),
            loose(14, 'Western cell', 'Talk to the carpenter, then beat the fighter who comes for you.'),
            loose(15, 'Southern cell', 'Talk to the carpenter, then beat the fighter who comes for you.'),
        ],
    ],
    [
        0x0d,
        [
            chest(16, 'Light trial, inside the ring, once what you can’t see is beaten', 'The Lens shows what is in the room with you.', 'golden_gauntlets', 'lens_of_truth'),
            chest(17, 'Light trial, answers Zelda’s Lullaby', 'Play it on the crest, in the room after the first key’s.', 'golden_gauntlets', 'song_lullaby'),
        ],
    ],
]);

const BOSS_KEYS: ReadonlyMap<number, Key> = new Map([
    [0x03, chest(14, 'In the twisted corridor, once it is straight', 'Shoot the eye above the corridor’s far end. The corridor turns, and the chest is on its floor.', 'fairy_bow', 'gorons_bracelet')],
    [0x04, chest(12, 'Goron’s cell past the Flare Dancer', 'East of the entrance hall. Beat the Flare Dancer, then strike the rusted switch.', 'megaton_hammer')],
    [0x05, chest(5, 'Past the rolling boulders', 'At the back of the north side: past the boulders and through the flooded tunnel after them.', 'iron_boots', 'zora_tunic', 'longshot', 'bombs', 'gorons_bracelet')],
    [0x06, as('Adult', chest(10, 'Adult’s climb, in the room behind the lullaby door', 'Fire rings the chest. The switch that puts it out is a hook away, over the ice.', 'silver_gauntlets', 'song_lullaby', 'hookshot', 'fairy_bow'))],
    [0x07, chest(11, 'Where the spiked walls close in, at the eastern end', 'The walls are wood: burn them.', 'lens_of_truth', 'hover_boots', 'bombs', 'hookshot', 'song_lullaby', 'dins_fire')],
    [0x0a, chest(11, 'Won from the two Stalfos on the stairs', 'Part of the way up the tower. They fight side by side.')],
]);

const DUNGEON_MAPS: ReadonlyMap<number, Key> = new Map([
    [0x00, chest(3, 'Main room, on the way up', 'Up the vines, on the ledge that rings the room.')],
    [0x01, withOneOf(chest(8, 'Main room, behind a wall you can blow open', 'On the west side. A Bomb Flower will do.'), "Goron's Bracelet", 'Bombs', 'Megaton Hammer')],
    [0x02, chest(2, 'Past the red tentacle’s door', 'The tentacle hangs in the room, and leaves the chest once beaten.', 'boomerang')],
    [0x03, chest(1, 'Blue Bubble’s room', 'Off the north-west courtyard: the Song of Time clears the way there. Beat the Bubble that guards it.', 'song_time')],
    [0x04, chest(10, 'Behind the eye switch’s door', 'On from the boulders, off a narrow ledge. Shoot the eye to raise the bars.', 'goron_tunic', 'gorons_bracelet', 'fairy_bow')],
    [0x05, chest(2, 'East side, once the Spikes are beaten', 'Float up where Ruto led you, then beat the Spikes in the next room.', 'iron_boots', 'zora_tunic', 'song_lullaby')],
    [0x06, byAnyOf(chest(3, 'Statue room, once its torches burn', 'Light the torches before the great statue: with Din’s Fire, or as a child with a Deku Stick.'), ['Child', 'Bombs', 'Deku Stick'], ['Adult', 'Silver Gauntlets', "Din's Fire"], ['Adult', 'Silver Gauntlets', 'Fairy Bow', 'Fire Arrows'])],
    [0x07, withOneOf(chest(1, 'Off the first passage, in a side room', 'Behind a wall that is not there. Beat the ReDead and the Keese.', 'lens_of_truth'), 'Hover Boots', 'Hookshot')],
    [0x08, chest(7, 'In the basement', 'Drop through a hole in the middle room, and take the way between the torches.', 'bombs')],
    [0x09, chest(0, 'In red ice, off the spinning blade’s room', 'Blue Fire melts it: fill a bottle where it burns.', 'bottle')],
]);

const COMPASSES: ReadonlyMap<number, Key> = new Map([
    [0x00, chest(2, 'Compass room, across the platforms', 'Above the level the Slingshot is on. A switch raises the platforms, but not for long.')],
    [0x01, byAnyOf(chest(5, 'In the room of statues', 'A wall you can blow open hides the room. The statue in front of the chest is an Armos.'), ['Child', 'Deku Stick', "Goron's Bracelet"], ['Adult', "Goron's Bracelet"], ['Adult', 'Bombs'])],
    [0x02, chest(4, 'In the room of Shaboms', 'The room opens once the red tentacle is beaten. Pop every Shabom before the time is up.', 'boomerang')],
    [0x03, chest(15, 'Beth’s prize, the blue Poe sister', 'Shoot each of her portraits before she moves on, then beat her.', 'fairy_bow', 'gorons_bracelet')],
    [0x04, chest(7, 'Side room of the fire maze', 'The door is in the north-east of the maze.', 'goron_tunic', 'gorons_bracelet')],
    [0x05, chest(9, 'East side, in the lower room', 'A crystal in the same room drains the water off it. The way in is a passage above the middle water, down by hook.', 'iron_boots', 'zora_tunic', 'hookshot')],
    [0x06, as('Adult', chest(4, 'Adult’s side, answers Zelda’s Lullaby', 'Play it, then hook the chest that appears.', 'silver_gauntlets', 'song_lullaby', 'hookshot'))],
    [0x07, chest(3, 'Off the first passage, once the Gibdos fall', 'Past the great Beamos, behind a wall that is not there.', 'lens_of_truth', 'hover_boots')],
    [0x08, chest(1, 'Behind a false wall, in a middle cell', 'One wall of the cell lets you through. The Lens shows which.')],
    [0x09, chest(1, 'In red ice, past the spinning blade', 'Blue Fire melts it: fill a bottle where it burns.', 'bottle')],
]);

const idOf = (scene: number): string => OOT_SCENE_IDS[scene] ?? `scene_0x${scene.toString(16)}`;

const scenes = Object.keys(OOT_SCENE_IDS).map(Number);
const at = (scene: number): Condition => ({ at: idOf(scene) });
const OUTSIDE: Condition = { not: { any: scenes.filter(s => findDungeonScene(s) !== undefined).map(at) } };
const movedByMasterQuest = (scene: number): boolean => MASTER_QUEST_DUNGEONS.some(id => id === idOf(scene));

/* the dungeon Link is in, its boss's room too; outside them all, every one's. Never where the game
 * put them elsewhere: Master Quest's dungeons and a randomizer */
const rowsWhen = (scene: number): Condition => ({
    all: [
        movedByMasterQuest(scene) ? PLAIN_QUEST : NOT_MOVED,
        { any: [at(scene), ...lairsOf(scene).map(at), OUTSIDE] },
    ],
});

const pinOf = ({ flag, loose: dropped }: Key): string => `${dropped ? 'key_c' : 'chest_'}${flag}`;

const row = (prefix: string, scene: number, key: Key, collectedBy: Condition): CollectibleEntry => {
    const { flag: _flag, loose: _loose, ...told } = key;
    return {
        id: `${prefix}_${idOf(scene)}_${pinOf(key)}`,
        locationId: idOf(scene),
        pinId: pinOf(key),
        ...told,
        collectedBy,
        when: rowsWhen(scene),
    };
};

const takenBy = (scene: number, { flag, loose: dropped }: Key): Condition =>
    dropped ? ootCollectedBy(scene, flag) : ootChestCollectedBy(scene, flag);

/* the card and the list read one thing: the save's word that it is held, which it never loses */
const heldRows = (prefix: string, keys: ReadonlyMap<number, Key>, bit: number): CollectibleEntry[] =>
    [...keys].map(([scene, key]) => row(prefix, scene, key, ootDungeonItemHeld(scene, bit)));

/** Whether a dungeon's lists are true on this file: the plain game's all are, and on Master Quest those of
 * the dungeons it left alone. `quest` is the state's `difficulty`, which a randomizer hasn't got. */
export const listIsTrue = (scene: number, quest: string | undefined): boolean =>
    quest === 'normal' || (quest === 'master_quest' && !movedByMasterQuest(scene));

export const hasSmallKeys = (scene: number): boolean => SMALL_KEYS.has(scene);
/** What it takes to get a dungeon's Boss Key: nothing where it has none. */
export const bossKeyNeeds = (scene: number): readonly string[] => BOSS_KEYS.get(scene)?.needItems ?? [];

export const hasBossKey = (scene: number): boolean => BOSS_KEYS.has(scene);
export const hasMapAndCompass = (scene: number): boolean => DUNGEON_MAPS.has(scene);

const ALL_SMALL_KEYS = [...SMALL_KEYS].flatMap(([scene, keys]) => keys.map(key => ({ scene, key })));
export const SMALL_KEYS_TOTAL = ALL_SMALL_KEYS.length;
export const BOSS_KEYS_TOTAL = BOSS_KEYS.size;

/** The small keys found over every dungeon, those spent on a door too. */
export const smallKeysFound = (chests: readonly number[], collect: readonly number[]): number =>
    ALL_SMALL_KEYS.filter(({ scene, key }) => ((((key.loose ? collect : chests)[scene] ?? 0) >>> key.flag) & 1) === 1)
        .length;
export const bossKeysFound = (dungeonItems: readonly number[]): number =>
    [...BOSS_KEYS.keys()].filter(scene => (((dungeonItems[scene] ?? 0) >>> OOT_BOSS_KEY_BIT) & 1) === 1).length;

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
        entries: ALL_SMALL_KEYS.map(({ scene, key }) => row('small_key', scene, key, takenBy(scene, key))),
    },
    {
        id: BOSS_KEYS_LIST,
        title: 'Boss Keys found',
        noun: 'Boss Key',
        icon: 'boss_key',
        entries: heldRows('boss_key', BOSS_KEYS, OOT_BOSS_KEY_BIT),
    },
    {
        id: DUNGEON_MAPS_LIST,
        title: 'Dungeon Maps found',
        noun: 'Dungeon Map',
        icon: 'dungeon_map',
        entries: heldRows('dungeon_map', DUNGEON_MAPS, OOT_DUNGEON_MAP_BIT),
    },
    {
        id: COMPASSES_LIST,
        title: 'Compasses found',
        noun: 'Compass',
        icon: 'compass',
        entries: heldRows('compass', COMPASSES, OOT_COMPASS_BIT),
    },
];
