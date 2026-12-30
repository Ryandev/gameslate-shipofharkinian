import type { CatalogueCounter, CollectibleSet } from '@mabelguide/sdk';
import { mmChestCollectedBy, mmCollectedBy, mmSavedSwitchSetBy } from '../zelda/live.js';
import { asMade } from '../zelda/moved.js';
import { fairiesHeldCounter, fairiesHereCounter, MM_TEMPLES, templeRows, type Find, type Temple } from './temples.js';

/*
 * The 15 Stray Fairies of each temple, in our own words. The flag numbers, and what each one takes,
 * are read from 2 Ship 2 Harkinian 4.0.2 (CC0-1.0): its check list, its logic and the actors that
 * hold them. A row's flag and pin are the map's own (archive.test.ts holds them together). The Song
 * of Time clears the flags, as it empties the count.
 */

type Told = Pick<Find, 'name' | 'where' | 'needItems' | 'roomOnly' | 'turned'>;

/** Finds of one scene: in a chest, or by its collectible or switch flag. */
const findsIn = (scene: number) => ({
    chest: (flag: number, told: Told): Find => ({
        pinId: `chest_${flag}`,
        collectedBy: mmChestCollectedBy(scene, flag),
        ...told,
    }),
    /** in something that breaks (a pot, a crate, a barrel, a beehive) */
    broken: (flag: number, told: Told): Find => ({
        pinId: `fairy_c${flag}`,
        collectedBy: mmCollectedBy(scene, flag),
        ...told,
    }),
    /** floating free, in a bubble or held by an enemy */
    loose: (flag: number, told: Told): Find => ({
        pinId: `fairy_s${flag}`,
        collectedBy: mmSavedSwitchSetBy(scene, flag),
        ...told,
    }),
});

const woodfall = findsIn(0x1b);
const WOODFALL: Find[] = [
    woodfall.loose(43, {
        name: 'Entrance room: in the open',
        where: "It floats in mid-air. Pass through it as you glide across, or wear the Great Fairy's Mask and it comes to you.",
    }),
    woodfall.chest(24, {
        name: 'Entrance room: side platform',
        where: 'In a small chest on the platform to the right. Glide there from the Deku Flowers, or hook the chest.',
    }),
    woodfall.loose(46, {
        name: 'Main hall: Deku Baba',
        where: 'A Deku Baba at the foot of the big branch, on the west side, is holding it. Beat the plant.',
    }),
    woodfall.broken(28, {
        name: 'Main hall: pots',
        where: 'In one of the pots on the low platform in the south-east corner, over the lilies.',
    }),
    woodfall.loose(48, {
        name: 'Main hall: upper ledge',
        where: 'In a bubble on the upper walkway, near the north side. Walk into it once you are up there, or pop it from below with an arrow or the Hookshot.',
    }),
    woodfall.chest(23, {
        name: 'Main hall: switch in the corner',
        where: 'Glide from the north ledge to the branch in the corner and step on its switch. The chest comes up on the south ledge.',
        needItems: ['deku_mask'],
    }),
    woodfall.broken(30, {
        name: 'East water room: beehive',
        where: "Shoot down the hive near the west door with an arrow or a Deku bubble. If the fairy stays up in the air, the Great Fairy's Mask brings it down.",
    }),
    woodfall.loose(49, {
        name: 'Block maze: Skulltula',
        where: 'Past the locked west door. The Skulltula in the corner holds it: strike when it shows its belly.',
    }),
    woodfall.loose(47, {
        name: 'Block maze: low bubble',
        where: 'In a bubble down among the walkways, past the locked west door.',
    }),
    woodfall.broken(29, {
        name: 'Block maze: beehive',
        where: 'In a hive on the ceiling. A Deku bubble, an arrow or an explosion breaks it.',
    }),
    woodfall.chest(25, {
        name: 'Dark room upstairs',
        where: "Up the stairs from the block maze. Beat every Black Boe: the Deku Scrub's spin sweeps them up. Then the chest appears.",
    }),
    woodfall.loose(44, {
        name: 'Room before the boss: left',
        where: 'In a bubble in an alcove on the left. Go up from alcove to alcove by the Deku Flowers.',
        needItems: ['deku_mask'],
    }),
    woodfall.loose(42, {
        name: 'Room before the boss: low right',
        where: 'In a bubble in the lower alcove on the right, reached by Deku Flower.',
        needItems: ['deku_mask'],
    }),
    woodfall.loose(50, {
        name: 'Room before the boss: high right',
        where: 'In a bubble right above the lower one, one flower further up.',
        needItems: ['deku_mask'],
    }),
    woodfall.loose(45, {
        name: 'Room before the boss: burning pillar',
        where: "In a bubble inside the ring of fire on a pillar. Glide there once the crystal switch has put the fire out, or shoot the bubble and let the Great Fairy's Mask draw the fairy to you.",
        needItems: ['heros_bow'],
    }),
];

const snowhead = findsIn(0x21);
const SNOWHEAD: Find[] = [
    snowhead.loose(48, {
        name: 'Broken bridge room: in the pillar',
        where: "In a bubble in a hollow of the pillar under the bridge. Shoot it and draw the fairy up in the Great Fairy's Mask.",
        needItems: ['great_fairys_mask'],
    }),
    snowhead.loose(47, {
        name: 'Broken bridge room: under a ledge',
        where: "In a bubble below the small platform on the north side. Shoot it and draw the fairy up in the Great Fairy's Mask.",
        needItems: ['great_fairys_mask'],
    }),
    snowhead.loose(50, {
        name: 'Map room: in the open',
        where: 'It floats near the Dungeon Map chest. Walk into it.',
    }),
    snowhead.chest(19, {
        name: 'Map room: hidden alcove',
        where: 'High in the north wall. Go in by the upper door and melt the ice off the eye switch, then find the unseen steps with the Lens of Truth.',
        needItems: ['lens_of_truth', 'fire_arrows'],
    }),
    snowhead.chest(20, {
        name: 'Tall hall: lava floor',
        where: "At the very bottom. Pound the large switch there as a Goron, whom the lava can't hurt, and the chest comes up in the next hollow.",
        needItems: ['goron_mask'],
    }),
    snowhead.chest(23, {
        name: 'Tall hall: hidden alcove',
        where: 'Behind a false wall that only the Lens of Truth shows, below the narrow bridge high up. Drop to its snowy sill or hook across.',
    }),
    snowhead.chest(21, {
        name: 'Stacked blocks room: ledge',
        where: 'The chest comes up on the high ledge when both blocks stand at the west end. Hook up to it, or come in from the compass room above and cross on the blocks.',
    }),
    snowhead.broken(30, {
        name: 'Compass room: crate',
        where: "A crate stands on a pillar out of reach. Throw a bomb so it goes off up there, and call the fairy down in the Great Fairy's Mask.",
        needItems: ['great_fairys_mask', 'bombs'],
    }),
    snowhead.chest(25, {
        name: 'Compass room: ledge',
        where: 'Melt the ice to free a floor switch and a block. Stand on the switch to bring the chest, then slide the block round to climb up.',
        needItems: ['fire_arrows'],
    }),
    snowhead.chest(24, {
        name: 'Green door room: Freezards',
        where: 'Beat every Freezard among the thin platforms, best with Fire Arrows. The chest appears on the north side.',
    }),
    snowhead.chest(22, {
        name: 'Icicle room: false wall',
        where: 'Part of the south wall is a trick. Look through the Lens of Truth and jump over the pillars into the alcove behind it.',
        needItems: ['lens_of_truth'],
    }),
    snowhead.loose(44, {
        name: 'Coloured switches room: ceiling',
        where: "In a bubble in a ceiling hollow that only the Lens of Truth shows. Shoot it, then wear the Great Fairy's Mask.",
        needItems: ['lens_of_truth', 'great_fairys_mask'],
    }),
    snowhead.loose(43, {
        name: 'Eeno room: icy ledge',
        where: "In a bubble in the south-west wall above an icy sill, seen through the Lens of Truth. Shoot it, then wear the Great Fairy's Mask.",
        needItems: ['lens_of_truth', 'great_fairys_mask'],
    }),
    snowhead.loose(45, {
        name: 'Top floor: first Dinolfos',
        where: 'One of the two Dinolfos holds it. Beat it.',
    }),
    snowhead.loose(49, {
        name: 'Top floor: second Dinolfos',
        where: 'The other Dinolfos holds this one.',
    }),
];

const greatBay = findsIn(0x49);
const GREAT_BAY: Find[] = [
    greatBay.chest(24, {
        name: 'Entrance: torches',
        where: 'Light the unlit torches, carrying the flame on a Deku Stick or with Fire Arrows. The chest appears between them.',
    }),
    greatBay.loose(50, {
        name: 'Waterwheel room: Skulltula',
        where: 'A Skulltula hanging near the wheel holds it. Beat it.',
    }),
    greatBay.loose(48, {
        name: 'Waterwheel room: under the wheel',
        where: "In a bubble below the platforms by the wheel. Swim to it as a Zora, or shoot it and wear the Great Fairy's Mask.",
    }),
    greatBay.broken(28, {
        name: 'Whirlpool room: barrel',
        where: 'In a barrel on the walkway at the west side.',
    }),
    greatBay.broken(27, {
        name: 'Whirlpool room: on the bottom',
        where: 'In a pot on the floor in the middle, deep under the whirlpool.',
        needItems: ['zora_mask'],
    }),
    greatBay.broken(30, {
        name: 'Map room: pots',
        where: 'In a pot on the platform across from the Dungeon Map. Leap out of the water as a Zora, or make ice steps.',
    }),
    greatBay.chest(25, {
        name: 'Bio Deku Baba room',
        where: 'Knock every hanging plant off the ceiling and beat it. Then the chest appears.',
    }),
    greatBay.broken(29, {
        name: 'Compass room: pipe tunnel',
        where: 'In a pot in the tunnel out to the whirlpool. Swim in from the compass room; from the whirlpool side the current keeps you out until the water runs the other way.',
        needItems: ['zora_mask'],
    }),
    greatBay.chest(21, {
        name: 'North green pipe room',
        where: 'Up high, by the Hookshot. The door is over the whirlpool on ice steps.',
        needItems: ['hookshot', 'ice_arrows'],
    }),
    greatBay.chest(23, {
        name: 'Lifts and waterfall room: low',
        where: 'Past the tunnel from the compass room. Hook across the water to it.',
        needItems: ['hookshot'],
    }),
    greatBay.chest(20, {
        name: 'Lifts and waterfall room: high',
        where: 'Up near the top of the same room. It takes ice on the falling water, then the Hookshot.',
        needItems: ['hookshot', 'ice_arrows'],
    }),
    greatBay.chest(22, {
        name: 'Seesaw room: chest',
        where: 'On a ledge past the seesaws. A Fire Arrow thaws the spout that tips them your way.',
        needItems: ['fire_arrows'],
    }),
    greatBay.broken(26, {
        name: 'Seesaw room: barrel',
        where: 'In a barrel low down, under the seesaws.',
        needItems: ['zora_mask', 'fire_arrows'],
    }),
    greatBay.loose(47, {
        name: 'Room before the boss: under water',
        where: 'In a bubble near the bottom. Swim into it.',
        needItems: ['zora_mask'],
    }),
    greatBay.loose(49, {
        name: 'Room before the boss: above water',
        where: "In a bubble in the air. Shoot it and wear the Great Fairy's Mask.",
        needItems: ['great_fairys_mask'],
    }),
];

const stoneTower = findsIn(0x16);
const STONE_TOWER: Find[] = [
    stoneTower.chest(22, {
        name: 'Entrance hall: eye switch',
        where: 'Temple the right way up. Shoot an arrow into the eye high in the hall and the chest appears.',
        needItems: ['heros_bow'],
    }),
    stoneTower.chest(18, {
        name: 'Entrance hall: guarded switch',
        where: 'Its switch is on the corner ledge in the upside-down temple, under a Death Armos. Then turn the temple back and open the chest.',
        needItems: ['light_arrows'],
    }),
    stoneTower.chest(16, {
        turned: true,
        name: 'Entrance hall: sun switch',
        where: 'Hit the sun in the hall with a Light Arrow while the temple is the right way up. The chest is there once it is upside down.',
        needItems: ['light_arrows'],
    }),
    stoneTower.chest(21, {
        name: 'Armos basement: ledge',
        where: 'Temple the right way up. On a ledge above the lava: hook the chest.',
        needItems: ['hookshot'],
    }),
    stoneTower.chest(24, {
        name: 'Shallow pool: sun block',
        where: 'Temple the right way up. A sun block shuts off a crystal switch: clear it with a Light Arrow, hit the crystal and the chest appears.',
        needItems: ['zora_mask', 'light_arrows'],
    }),
    stoneTower.chest(12, {
        name: 'Bridge over the pool: Eyegore',
        where: 'Temple the right way up. Beat the one-eyed statue on the bridge: step close, back off, and shoot the eye when it opens.',
        needItems: ['heros_bow'],
    }),
    stoneTower.chest(23, {
        name: 'Deep pool: sun switch',
        where: 'Under water, temple the right way up. A Light Arrow at the sun in this room brings the chest; it is easier to hit with the temple upside down.',
        needItems: ['zora_mask', 'light_arrows'],
    }),
    stoneTower.chest(15, {
        name: 'Mirror room: middle',
        roomOnly: 'upright',
        where: 'Temple the right way up. Turn the light onto the sun on the wall, mirror by mirror, or hit it with a Light Arrow, and the chest appears.',
    }),
    stoneTower.chest(11, {
        name: 'Mirror room: right side',
        roomOnly: 'upright',
        where: 'Temple the right way up. Behind a sun block on the right: clear it with turned light or a Light Arrow.',
    }),
    stoneTower.chest(25, {
        name: 'Lava and updraughts: ledge',
        roomOnly: 'upright',
        where: 'Temple the right way up. Ride the updraughts to the ledge by Deku Flower.',
        needItems: ['deku_mask'],
    }),
    stoneTower.chest(13, {
        name: 'Lava and updraughts: cage',
        roomOnly: 'upright',
        where: 'Temple the right way up. It is shut in until the switch down in the lava is pressed, and only a Goron can stand there.',
        needItems: ['goron_mask'],
    }),
    stoneTower.chest(20, {
        name: 'Spiked roller room',
        where: 'Temple the right way up. Just before the bridge over the pool. Set off the crystal switch with a blast and the chest appears.',
    }),
    stoneTower.chest(14, {
        turned: true,
        name: 'Tall updraught room: top',
        where: 'Temple upside down. Glide to the highest walkway, leave a statue on its switch with the Elegy of Emptiness, and the chest appears.',
        needItems: ['deku_mask', 'song_elegy'],
    }),
    stoneTower.chest(19, {
        turned: true,
        name: 'Tall updraught room: low',
        where: 'Temple upside down. Its eye switch is iced over: a Fire Arrow frees it and sets it off, then glide to the low ledge.',
        needItems: ['deku_mask', 'fire_arrows'],
    }),
    stoneTower.chest(17, {
        turned: true,
        name: "Wizzrobe's room",
        where: 'Temple upside down. Beat the Wizzrobe, then hook up to the chest that appears above.',
        needItems: ['hookshot'],
    }),
];

const FINDS: Record<Temple['id'], readonly Find[]> = {
    woodfall: WOODFALL,
    snowhead: SNOWHEAD,
    great_bay: GREAT_BAY,
    stone_tower: STONE_TOWER,
};

/** A temple's fairies, in its list's order. */
export const fairiesOf = (t: Temple): readonly Find[] => FINDS[t.id];

const FAIRIES_PER_TEMPLE = 15;
const setIdOf = (t: Temple) => `stray_fairies_${t.id}`;

/* one counter a temple, so each has its own colour of fairy: only the one Link is in is read */
export const FAIRY_COUNTERS: CatalogueCounter[] = MM_TEMPLES.flatMap(t => {
    const card = { label: 'Stray Fairies', icon: t.fairyIcon, max: FAIRIES_PER_TEMPLE };
    return [
        /* the list counts its own rows: a Great Fairy who has been given hers empties the count, while
         * the temple's fairies stay caught */
        { id: fairiesHereCounter(t), ...card, opens: { checklist: setIdOf(t) } },
        { id: fairiesHeldCounter(t), ...card, amount: true },
    ];
});

export const FAIRY_SETS: CollectibleSet[] = MM_TEMPLES.map(t => ({
    id: setIdOf(t),
    title: `${t.name} Stray Fairies`,
    noun: `${t.name} Stray Fairy`,
    icon: t.fairyIcon,
    entries: asMade(templeRows('fairy', t, FINDS[t.id], undefined)),
}));
