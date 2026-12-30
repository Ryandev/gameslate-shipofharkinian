import { ootSwitchSetBy } from '../../../zelda/live.js';
import { bossMet } from '../reveals.js';
import { bossKeyOf, foundIn, lockOpened, type Step } from './ticks.js';

/*
 * The Fire Temple, room by room (OOT-196): eight Small Keys for eight locks, each found before the lock it is spent
 * on (HIDAN's doors, ENDOOR_PARAMS_LOCKED).
 */

export const FIRE_TEMPLE = 4;
const HAMMER = { has: 'megaton_hammer' };

/** The locks by their switch, in the order the way comes to them. */
export const FIRE_LOCKS = { entranceEast: 29, lavaRoomEast: 30, risenRoom: 24, bouldersWest: 27, ledgeSouth: 26, gratesWest: 31, mazeBlock: 25, besideStairs: 23 } as const;
const opened = (lock: keyof typeof FIRE_LOCKS) => lockOpened(FIRE_TEMPLE, FIRE_LOCKS[lock]);

/** BgHidanHrock over the boss's hall: its kind is params >> 8 (0 the pillar), its switch the low six bits, set as it falls. */
const PILLAR_DOWN = ootSwitchSetBy(FIRE_TEMPLE, 0x0e);

export const FIRE_TEMPLE_STEPS: Step[] = [
    {
        id: 'fire_ground_keys',
        title: 'Search the cells on the ground floor',
        text: 'Keep the Goron Tunic on. In the entrance hall on 1F, climb the stairs and take the west door. Inside, turn left and hop across the platforms to the south side. Step on the switch by the cell: the Goron goes free, and his chest has a Small Key. Spend it at the entrance hall’s east door. The big lava room has two more cells. The one in the north stands open. The one in the south is behind a wall: bomb the odd patch of bricks. Each has a Small Key.',
        done: foundIn(FIRE_TEMPLE, [1, 4, 2], opened('risenRoom')),
        needs: ['goron_tunic', 'bombs'],
        pinId: 'chest_2',
    },
    {
        id: 'fire_boulder_keys',
        title: 'Ride up to the rolling boulders',
        text: 'On 1F, spend a Small Key at the lava room’s far east door. Climb the fence, push the block at the top onto the jet of fire and jump on it at once: it lifts you to 2F. Spend the other key at the door there. In the next room, climb the ledges in the south and push the stone block down to the floor. Pull it to the foot of the fence and climb up from it. Hook the crystal: the fire at the top goes out for a short time, so climb on fast to 3F. Two Gorons are caged in the maze of boulders, one through a door in the north, one in the south-east. Each has a switch, and a Small Key.',
        done: foundIn(FIRE_TEMPLE, [8, 3], opened('ledgeSouth')),
        needs: ['goron_tunic', 'hookshot'],
        pinId: 'chest_3',
    },
    {
        id: 'fire_high_keys',
        title: 'Get on top of the boulders’ walls',
        text: 'Spend a Small Key at the west door of the boulders’ maze, on 3F. Follow the ledge round the pit to a door in the south, and spend the other. Walk the thin beam over the lava. From there a wall of fire chases you: run to the door at the north end. You come out on top of the maze’s walls. In the east, bomb the cracked floor and drop in. Free the Goron for a Small Key, and climb the fence back up. Then jump over to the floor switch on top of the walls: it opens a cell in the south-west. Walk over there along the walls for another Small Key.',
        done: foundIn(FIRE_TEMPLE, [11, 6], opened('mazeBlock')),
        needs: ['goron_tunic', 'bombs'],
        pinId: 'chest_6',
    },
    {
        id: 'fire_maze',
        title: 'Find your way into the maze of fire',
        text: 'Leave the top of the walls by the door you came in by, in the west. The wall of fire chases you again: jump west over the grates to the locked door on the far side, and spend a Small Key. Behind it is a maze, still on 3F. Flames shoot up when you come near, and some doors are fakes that fall on you. Work round to the block of rooms in the middle, and go in by its south door, with your other key. The Goron caged there has to wait: you need a tool from higher up.',
        done: { any: [opened('mazeBlock'), HAMMER] },
        needs: ['goron_tunic'],
        pinId: 'chest_9',
    },
    {
        id: 'megaton_hammer',
        title: 'Free the Gorons, find the Megaton Hammer',
        text: 'On 3F, leave the maze’s middle block by its north door. A floor switch in the north-west corner puts out the tall fire at the maze’s west door, but not for long: plan the way, press it and run. That door is a fake. Bomb it, and use the real one behind. A dancer made of fire guards the next room: a bomb knocks a small black thing out of it, so chase that with your sword. Ride the middle platform up to 4F. Climb the fence, hook the crystal to put the fire out, and go on to 5F, a ring high above the maze. Press the switch and run round the ring, up to the big chest: the Megaton Hammer.',
        done: HAMMER,
        needs: ['goron_tunic', 'hookshot', 'bombs'],
        pinId: 'chest_5',
    },
    {
        id: 'fire_last_goron',
        title: 'Free the Goron in the maze',
        text: 'In the west of the ring on 5F, a stone block with a face stands by a switch. Hammer it and drop after it to 4F. Smash the statue and take the door behind it. Hammer the stone face at the edge of the pit: it turns into stairs. Down there, put one of the small crates on the blue switch: it holds the door beside it open. You are high over the maze. Stand on the next stone face and hammer it: it sinks with you. Hammer the rusted switch by the barred door, and go in to the top of the middle block. The Song of Time moves the blue block there, to climb across on. Hammer the rusted switch beyond: the Goron below goes free, and has a Small Key.',
        done: foundIn(FIRE_TEMPLE, [9], bossKeyOf(FIRE_TEMPLE)),
        needs: ['megaton_hammer', 'song_time', 'goron_tunic'],
        pinId: 'chest_9',
    },
    {
        id: 'fire_pillar',
        title: 'Open the way to the boss’s door',
        text: 'From the Goron’s cell, climb back up by the blue block and go out by the door you came in by, high on the east side. Ahead stands the top of a great pillar, with a stone face on it. Jump over to it and hammer the face. The pillar falls with you on it, down to 1F: now it bridges the lava to the boss’s door. That door still wants its key. Go east, back to the entrance hall.',
        done: { any: [PILLAR_DOWN, bossKeyOf(FIRE_TEMPLE)] },
        needs: ['megaton_hammer', 'goron_tunic'],
        pinId: 'ex_2',
    },
    {
        id: 'fire_boss_key',
        title: 'Get the Boss Key',
        text: 'In the entrance hall on 1F, face the stairs from the way in. Down on the floor to their right, a statue hides a door: hammer the statue away and spend your last Small Key. Beat everything in the first room to open the next door. Then run: floor tiles fly at you, and the Like Like eats tunics and shields. In the round room is another dancer made of fire: strike the floor beside it with the hammer, then chase what falls out. Go through the south door. Hammer the switch there, and the last Goron’s cell has the Boss Key. The door beyond leads back to the hall.',
        done: bossKeyOf(FIRE_TEMPLE),
        needs: ['megaton_hammer'],
        pinId: 'chest_12',
    },
    {
        id: 'volvagia',
        revealWhen: bossMet('megaton_hammer'),
        title: 'Defeat Volvagia',
        text: 'From the entrance hall on 1F, take the west door. Cross by the fallen pillar to the big door at the west end. Inside, hop to the island in the middle. When the dragon’s head rises from a lava pit, hit it with the hammer, then slash.',
        done: { has: 'medallion_fire' },
        needs: ['megaton_hammer', 'boss_key', 'goron_tunic'],
        pinId: 'boss',
        locationId: 'fire_temple_boss',
    },
];
