import { wayOnSection, type WayOnCard } from '../../zelda/way-on.js';
import { EQUIPMENT } from './chests.js';
import { items } from './items.js';
import { TIME_SKIPPED } from './reveals.js';

/*
 * What stands in Link's way in Ocarina of Time (OOT-144), in the order most players meet it: our own words, checked with
 * `gameslate-plugin overlap`. What each takes is zeldaret/oot's, by the actor named beside it: facts, none of its words.
 */

const MAGIC = { flag: 'magic_acquired' };
const BOW = { has: 'fairy_bow' };

const CARDS: readonly WayOnCard[] = [
    {
        /* Bg_Ydan_Sp: a fire arrow, Din's Fire or a burning stick; over a hole, a fall of 750 units */
        id: 'gate_webs',
        title: 'Webs',
        summary: 'Fire burns a web away, on a wall or over a hole.',
        notes: ['One over a hole also breaks if you drop onto it from high enough up.', 'A torch that burns gives you a flame to carry.'],
        needsText: 'A burning stick, or other fire',
        opens: 'ways',
        ways: [
            { item: 'deku_stick', says: 'Light it at a flame first.', by: 'child' },
            { item: 'dins_fire', says: 'Cast it close by, with magic to spare.', also: [MAGIC] },
            { item: 'fire_arrows', says: 'Shoot one at it, with magic to spare.', by: 'adult', also: [BOW, MAGIC] },
        ],
    },
    {
        /* Door_Shutter: a room cleared, or a switch */
        id: 'gate_barred_doors',
        title: 'Doors with bars across them',
        summary: 'No key fits these. Beat everything in the room, or find the switch that lifts the bars.',
        notes: ['Look up and around: the switch may be an eye to shoot, or torches to light.'],
        needsText: 'What the room asks, not a key',
        opens: 'words',
    },
    {
        /* Obj_Switch, the eye: slingshot seeds and arrows */
        id: 'gate_eyes',
        title: 'An eye on the wall',
        summary: 'Shoot it while it’s open. It shuts, and something opens or moves.',
        notes: ['Some give you only a moment, so know where you’re going before you shoot.'],
        needsText: 'Something to shoot with',
        opens: 'ways',
        ways: [
            { item: 'slingshot', says: 'Its seeds do it.', by: 'child' },
            { item: 'fairy_bow', says: 'Any arrow does it.', by: 'adult' },
        ],
    },
    {
        /* Obj_Bombiwa, Bg_Breakwall and the other bomb walls; Obj_Hamishi takes the Hammer alone. The Hammer is no way
         * here: several walls take only a blast */
        id: 'gate_boulders',
        title: 'Boulders and cracked walls',
        summary: 'Set off a blast right beside one.',
        notes: [
            'A Bomb Flower growing close by will do, once you’re strong enough to pick it.',
            'A few rocks take no harm from a blast: those need a very heavy blow.',
        ],
        needsText: 'Either of these',
        opens: 'anyOf',
        these: [
            { item: 'bombs' },
            { item: 'bombchu' },
        ],
    },
    {
        id: 'gate_crest',
        title: 'A Triforce mark on the ground',
        summary: 'Stand on it and play the royal family’s own song.',
        notes: ['One waterfall answers to it too.'],
        opens: 'all',
        needs: ['ocarina_fairy', 'song_lullaby'],
    },
    {
        /* the scales and the Iron Boots don't reach the same places, so no item says it's open */
        id: 'gate_deep_water',
        title: 'Something too deep to reach',
        summary: 'You run out of dive before you touch it. Some finds let you dive deeper; another lets you sink and walk along the bottom.',
        notes: ['To stay down there for long, you also need a way to breathe.'],
        needsText: 'How deep it lies decides which',
        opens: 'words',
    },
    {
        id: 'gate_hook',
        title: 'A gap with a target beyond it',
        summary: 'Too far to jump. Aim at the target, or at bare wood, and be pulled over to it.',
        notes: ['A target just out of range may need a longer reach.'],
        needsText: 'Something that pulls you across',
        opens: 'ways',
        ways: [{ item: 'hookshot', says: 'Aim it at the target and fire.', by: 'adult' }],
    },
    {
        id: 'gate_locked_doors',
        title: 'Locked doors',
        summary: 'Each takes one Small Key from the same dungeon, and uses it up.',
        notes: ['The big door to a dungeon’s boss has a key of its own.'],
        needsText: 'A Small Key',
        opens: 'words',
    },
    {
        /* Obj_Timeblock */
        id: 'gate_time_blocks',
        title: 'Blue blocks of stone',
        summary: 'Stand near one and play the right song. The block vanishes, or turns up where you need it.',
        opens: 'all',
        needs: ['ocarina_fairy', 'song_time'],
    },
    {
        /* z_parameter.c: the hot room's timer stands still in the Goron Tunic, and takes every heart at nought */
        id: 'gate_heat',
        title: 'Rooms too hot to stay in',
        summary: 'A clock starts as you walk in, and it kills you when it runs out. In the right clothes it never starts.',
        needsText: 'Clothes made for the heat',
        opens: 'ways',
        ways: [{ item: 'goron_tunic', says: 'Put it on before you go in.', by: 'adult' }],
    },
    {
        /* Obj_Switch, the rusty one, and Bg_Hidan_Hrock: the Hammer alone */
        id: 'gate_rusty_switches',
        title: 'Rusty switches',
        summary: 'Your weight won’t push one down. Hit it with something much heavier.',
        notes: ['Some stone pillars go down the same way.'],
        needsText: 'The heaviest blow you can find',
        opens: 'ways',
        ways: [{ item: 'megaton_hammer', says: 'One swing down on it.', by: 'adult' }],
        revealWhen: TIME_SKIPPED,
    },
    {
        /* Bg_Ice_Shelter: the blue flame's actor alone. An empty bottle isn't enough, so both are listed */
        id: 'gate_red_ice',
        title: 'Red ice',
        summary: 'Only flames that burn blue melt it. Find where they burn, and carry some back.',
        notes: ['Fill everything you can carry them in before you leave.'],
        opens: 'all',
        needs: ['bottle', 'blue_fire'],
        revealWhen: TIME_SKIPPED,
    },
    {
        /* walking through takes nothing: the Lens only shows which */
        id: 'gate_false_walls',
        title: 'Walls that aren’t there',
        summary: 'Some walls only look solid, and you can walk straight through.',
        notes: ['One find shows you which, and shows hidden holes and foes too, for as long as your magic lasts.'],
        needsText: 'Only to see them: walking through takes nothing',
        opens: 'all',
        needs: ['lens_of_truth'],
    },
    {
        /* z_player.c and Obj_Oshihiki: silver strength, which Player_GetStrength never gives a child */
        id: 'gate_silver_blocks',
        title: 'Great silver rocks and blocks',
        summary: 'Too heavy for you as you are. With far more strength you can lift the rocks and push the blocks.',
        notes: ['Black pillars are heavier still, and take more strength again.'],
        needsText: 'Far more strength',
        opens: 'ways',
        ways: [{ item: 'silver_gauntlets', says: 'Wear them, then lift or push.', by: 'adult' }],
        revealWhen: TIME_SKIPPED,
    },
];

export const WAY_ON = wayOnSection({ items: [...items, ...EQUIPMENT], agesKnown: TIME_SKIPPED, cards: CARDS });
