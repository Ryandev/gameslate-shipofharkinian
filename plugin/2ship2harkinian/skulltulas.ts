import type { CollectibleEntry, CollectibleSet, Condition } from '@mabelguide/sdk';
import { mmChestCollectedBy } from '../zelda/live.js';
import { asMade } from '../zelda/moved.js';

/*
 * The 30 Gold Skulltulas of each Spider House, in our own words. The flags, the rooms and what each one
 * takes are read from 2 Ship 2 Harkinian 4.0.2 (CC0-1.0): its check list and its logic. A row's flag and
 * pin are the map's own (archive.test.ts holds them together). The Song of Time clears the flags, as it
 * empties the count.
 */

type Told = Pick<CollectibleEntry, 'name' | 'where' | 'needItems'>;

const tokensOf = (at: string, scene: number, tokens: ReadonlyArray<readonly [number, Told]>): CollectibleEntry[] => {
    /* the count on Items is one house's, so its list is that house's too */
    const here: Condition = { at };
    return tokens.map(([flag, told]) => ({
        id: `skulltula_${at}_${flag}`,
        locationId: at,
        pinId: `gs_${flag}`,
        ...told,
        when: here,
        collectedBy: mmChestCollectedBy(scene, flag),
    }));
};

const SOIL = 'Pour bugs from a bottle over it and the spider comes out. There are bugs to catch by the way in.';
const REACH = 'Use the Hookshot, or the Zora fins.';
const UPSTAIRS =
    'High up, over the upper floor. Go up by the monument room, or wake the Sleeping Scrub with the Sonata, as a Deku Scrub yourself.';

/* webs shut the library and the storage room */
const FLAME = 'The room takes a flame to get into: a lit Deku Stick or a Fire Arrow.';

const SWAMP = tokensOf('swamp_spider_house', 0x27, [
    [0x1e, { name: 'Main room: pot', where: 'Inside a pot on the ground floor.' }],
    [0x09, { name: 'Main room: soft soil, lower left', where: SOIL }],
    [0x0c, { name: 'Main room: soft soil, lower right', where: SOIL }],
    [0x0f, { name: 'Main room: pillar', where: 'Low on a pillar on the ground floor.' }],
    [0x08, { name: 'Main room: by the water', where: 'Low down at the pool in the middle.' }],
    [0x13, { name: 'Main room: high on a pillar', where: 'On a pillar, level with the upper floor.' }],
    [0x0b, { name: 'Main room: soft soil, upper floor', where: SOIL }],
    [0x00, { name: 'Main room: near the ceiling', where: `High up, best seen from the upper floor. ${REACH}` }],
    [0x0a, { name: 'Monument room: first crate', where: 'Inside a crate. Roll into it.' }],
    [0x1b, { name: 'Monument room: second crate', where: 'Inside the other crate that has one. Roll into it.' }],
    [0x0e, { name: 'Monument room: on the monument', where: 'On the monument itself.' }],
    [0x02, { name: 'Monument room: torch', where: 'High up by a torch.' }],
    [0x0d, { name: 'Monument room: wall', where: REACH }],
    [0x04, { name: 'Gold room: pillar', where: 'On a pillar in the room with the golden walls.' }],
    [0x12, { name: 'Gold room: beehive', where: 'Break the hive from afar: an arrow, the Hookshot, a Deku bubble or the Zora fins.' }],
    [0x19, { name: 'Gold room: wall', where: REACH }],
    [0x01, { name: 'Gold room: near the ceiling', where: `${REACH} A Magic Bean grown in the soil lifts you up to it as well.` }],
    [0x05, { name: 'Pot room: small pot', where: 'Inside a pot among the huge ones.' }],
    [0x10, { name: 'Pot room: first huge pot', where: 'On one of the huge pots.' }],
    [0x11, { name: 'Pot room: second huge pot', where: 'On another of the huge pots, not far from the first.' }],
    [0x14, { name: 'Pot room: behind the vines', where: 'Cut the vines with a sword.' }],
    [0x17, { name: 'Pot room: first beehive', where: 'Break the hive from afar.' }],
    [0x1c, { name: 'Pot room: second beehive', where: 'Break the hive from afar. It hangs near the first.' }],
    [0x16, { name: 'Pot room: high on the wall', where: UPSTAIRS }],
    [0x06, { name: 'Tree room: first patch of grass', where: 'In the grass. Cut it.' }],
    [0x07, { name: 'Tree room: second patch of grass', where: 'In the grass. Cut it.' }],
    [0x15, { name: 'Tree room: first tree', where: 'Roll into the tree to shake it down.' }],
    [0x18, { name: 'Tree room: second tree', where: 'Roll into the tree to shake it down.' }],
    [0x1d, { name: 'Tree room: third tree', where: 'Roll into the tree to shake it down.' }],
    [0x1a, { name: 'Tree room: beehive', where: 'Break the hive from afar.' }],
]);

/* the Hookshot is the only way from the entrance to the rooms beyond it */
const OCEAN = tokensOf('oceanside_spider_house', 0x28, [
    [0x0d, { name: 'Entrance: left wall', where: `Past the floor you blow open. ${REACH}` }],
    [0x0c, { name: 'Entrance: right wall', where: `Past the floor you blow open. ${REACH}` }],
    [0x0f, { name: 'Entrance: web', where: 'At a web up high. Use the Hookshot.', needItems: ['hookshot'] }],
    [0x1d, { name: 'Main room: behind a skull', where: 'Behind one of the skulls on the wall.', needItems: ['hookshot'] }],
    [0x1e, { name: 'Main room: behind another skull', where: 'Behind another of the skulls.', needItems: ['hookshot'] }],
    [0x05, { name: 'Main room: ceiling edge', where: REACH, needItems: ['hookshot'] }],
    [0x06, { name: 'Main room: ceiling beam', where: REACH, needItems: ['hookshot'] }],
    [0x0b, { name: 'Main room: small pot', where: 'Inside a pot.', needItems: ['hookshot'] }],
    [0x1b, { name: 'Main room: lower big pot', where: 'By a big pot, on the lower level.', needItems: ['hookshot'] }],
    [0x18, { name: 'Main room: upper big pot', where: 'By a big pot, up on the ledge.', needItems: ['hookshot'] }],
    [0x17, { name: 'Main room: webbed pot', where: 'By a big pot with a web over it. Burn the web with a lit Deku Stick or a Fire Arrow.', needItems: ['hookshot'] }],
    [0x0e, { name: 'Main room: webbed hole', where: 'Burn the web off the hole in the wall, then use the Hookshot.', needItems: ['hookshot'] }],
    [0x15, { name: 'Library: behind a bookcase', where: `Pull the bookcase away from the wall. ${FLAME}`, needItems: ['hookshot'] }],
    [0x1c, { name: 'Library: behind another bookcase', where: `Pull this bookcase away too. ${FLAME}`, needItems: ['hookshot'] }],
    [0x04, { name: 'Library: corner bookshelf', where: `On top of the bookshelf in the corner. ${FLAME}`, needItems: ['hookshot'] }],
    [0x14, { name: 'Library: behind a picture', where: `Knock the picture down with an arrow, the Hookshot, a Deku bubble or the Zora fins. ${FLAME}`, needItems: ['hookshot'] }],
    [0x08, { name: 'Library: ceiling edge', where: `${REACH} ${FLAME}`, needItems: ['hookshot'] }],
    [0x03, { name: 'Library: hole behind the cabinet', where: `Move the cabinet, then use the Hookshot. ${FLAME}`, needItems: ['hookshot'] }],
    [0x02, { name: 'Library: hole behind a picture', where: `Knock the picture down, then use the Hookshot on what sits in the hole. ${FLAME}`, needItems: ['hookshot'] }],
    [0x10, { name: 'Coloured skulls room: chandelier', where: 'On the chandelier, one of three.', needItems: ['hookshot'] }],
    [0x11, { name: 'Coloured skulls room: chandelier, second', where: 'On the same chandelier.', needItems: ['hookshot'] }],
    [0x12, { name: 'Coloured skulls room: chandelier, third', where: 'On the same chandelier.', needItems: ['hookshot'] }],
    [0x19, { name: 'Coloured skulls room: big pot', where: 'By the big pot.', needItems: ['hookshot'] }],
    [0x13, { name: 'Coloured skulls room: behind a picture', where: `Behind a picture. ${REACH}`, needItems: ['hookshot'] }],
    [0x07, { name: 'Coloured skulls room: ceiling edge', where: REACH, needItems: ['hookshot'] }],
    [0x01, { name: 'Storage room: behind the boat', where: `Round the back of the boat. ${FLAME}`, needItems: ['hookshot'] }],
    [0x16, { name: 'Storage room: crate', where: `Inside a crate. Roll into it. ${FLAME}`, needItems: ['hookshot'] }],
    [0x0a, { name: 'Storage room: behind a crate', where: `Behind the stacked crates. ${REACH} ${FLAME}`, needItems: ['hookshot'] }],
    [0x1a, { name: 'Storage room: pot', where: `In a pot set out of reach. Use the Hookshot. ${FLAME}`, needItems: ['hookshot'] }],
    [0x09, { name: 'Storage room: web on the ceiling', where: `Burn the web with a Fire Arrow. ${REACH} ${FLAME}`, needItems: ['hookshot', 'fire_arrows'] }],
]);

export const SKULLTULA_SET: CollectibleSet = {
    id: 'gold_skulltulas',
    title: 'Gold Skulltulas here',
    noun: 'Gold Skulltula',
    icon: 'gold_skulltula',
    counter: 'skulltulas',
    entries: asMade([...SWAMP, ...OCEAN]),
};
