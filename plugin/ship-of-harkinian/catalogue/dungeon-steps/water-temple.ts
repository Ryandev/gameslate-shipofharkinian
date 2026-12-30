import { ootSwitchSetBy } from '../../../zelda/live.js';
import { bossMet } from '../reveals.js';
import { bossKeyOf, foundIn, type Step } from './ticks.js';

/*
 * The Water Temple, room by room (OOT-196). Every step says how high the water is as it starts, and every change
 * says to what and from which crest (z_bg_mizu_water.c: switches 0x1C low, 0x1D middle, 0x1E high; MIZUsin's three
 * EnOkarinaTag). Six Small Keys for six locks, each found before the lock it is spent on. A new game starts it high
 * (z_sram.c, sceneFlags[SCENE_WATER_TEMPLE].swch).
 */

export const WATER_TEMPLE = 5;
const LONGSHOT = { has: 'longshot' };
const DIVING = ['iron_boots', 'zora_tunic'];

/** The locks by their switch: the great hall's four, the one among the falling blocks, and the one beside the Boss Key's chest. */
export const WATER_LOCKS = { towerFoot: 6, hallWestMiddle: 21, hallWestTop: 5, fallingBlocks: 2, hallNorth: 1, besideBossKey: 9 } as const;

/** The big block of the southern pit, as ObjMakeoshihiki keeps it (sFlags): pulled to the crossing, then pushed into its place, one switch each. */
export const PIT_BLOCK_MOVED = [0x0b, 0x0a] as const;

export const WATER_TEMPLE_STEPS: Step[] = [
    {
        id: 'water_low_key',
        title: 'Follow the lit passage',
        text: 'The water starts at its highest, 3F. Swim into the great hall, put the Iron Boots on and sink to the floor, 1F. On the east side, walk in between the two torches to where someone waits for you. Take the boots off and float up after her to 3F. Climb out at the crest and play Zelda’s Lullaby: the water falls to its lowest, 1F. Drop back down to where you met her. One torch burns there, and the two in the east wall are out: shoot an arrow through the flame at each. The door between them opens. Beat what is inside, for a Small Key.',
        done: foundIn(WATER_TEMPLE, [1], LONGSHOT),
        needs: [...DIVING, 'song_lullaby', 'fairy_bow'],
        pinId: 'chest_1',
    },
    {
        id: 'water_dragon_key',
        title: 'Look inside the dragon statue’s pool',
        text: 'The water is at its lowest, 1F. On the great hall’s west side, push the big block in until it falls, then sink after it in the boots. Follow the tunnel north and float up. Strike the crystal: a jet of water rises, to cross the gap on. Behind the door is a whirlpool round a dragon statue. Swim until you are over its tail and put the boots on, to land on it. Hook the crystal in its mouth: a gate opens under water. Hook through it before it shuts, and float up for a Small Key. Go back the same way, and hook up out of the hole to the great hall.',
        done: foundIn(WATER_TEMPLE, [10], LONGSHOT),
        needs: [...DIVING, 'song_lullaby', 'hookshot'],
        pinId: 'chest_10',
    },
    {
        id: 'water_middle_keys',
        title: 'Search the tower in the great hall',
        text: 'The water is at its lowest, 1F. A tower stands in the middle of the great hall: spend a Small Key at the door in its foot, on the south side. Inside, turn round at the far wall and hook up to the crest. Zelda’s Lullaby raises the water to the middle, 2F, and a block floats up off a hole in the floor. Sink into the hole, strike the crystal, beat everything, and float up past the gate for a Small Key. Go back out to the hall and sink to 1F. Walk in between the two torches in the east once more, and float up. At the surface, now 2F, bomb the cracked wall: another Small Key.',
        done: foundIn(WATER_TEMPLE, [6, 0], LONGSHOT),
        needs: [...DIVING, 'song_lullaby', 'hookshot', 'bombs'],
        pinId: 'chest_0',
    },
    {
        id: 'water_high',
        title: 'Reach the third crest',
        text: 'The water is in the middle, 2F. At that height on the great hall’s west side is a locked door: spend a Small Key. Strike the crystal inside, and ride the jet of water up. The door at the top leads out to a crest: Zelda’s Lullaby raises the water to its highest, 3F. Before you go on, make way for a later key. Swim in at the opening on the hall’s east side, turn right to the southern pit, and sink in the boots. Pull the big block north as far as it goes, and leave it there.',
        done: { any: [...PIT_BLOCK_MOVED.map(flag => ootSwitchSetBy(WATER_TEMPLE, flag)), foundIn(WATER_TEMPLE, [8])] },
        needs: [...DIVING, 'song_lullaby', 'hookshot'],
        pinId: 'chest_8',
    },
    {
        id: 'longshot',
        title: 'Beat your shadow, take the Longshot',
        text: 'The water is at its highest, 3F. At that height on the great hall’s west side is one more locked door: spend a Small Key. Ride the moving platform, then hook from one falling block to the next, up to a locked door for your last key. The room of dragon heads has water of its own: each hit on the crystal raises or lowers it, with the heads. Hook across to the head by the north ledge. Stand on it with the water low, shoot the crystal to ride up, and hook over the spikes. In the misty room, walk to the far door and turn round: a dark copy of you is there. The Hammer or Din’s Fire land hits on it. The next room has the Longshot.',
        done: LONGSHOT,
        needs: ['hookshot', 'fairy_bow'],
        pinId: 'chest_7',
    },
    {
        id: 'water_river_key',
        title: 'Follow the river out',
        text: 'The great hall’s water stays at its highest, 3F. Behind the chest the Longshot was in, the Song of Time moves a blue block off a hole. Drop into the river there. Keep to its edges, and wear the Iron Boots near the whirlpools. At the end, hook the target in the ceiling to land on a small square island. Shoot the eye in the south wall, turn left and jump through the gate before it shuts: the chest behind it has a Small Key. Walk on, and you drop in by the dragon statue you know. Longshot to the ledge in the south-east, take its door, cross the gap behind it, and sink through the tunnel to the great hall.',
        done: foundIn(WATER_TEMPLE, [3], bossKeyOf(WATER_TEMPLE)),
        needs: [...DIVING, 'song_time', 'longshot', 'fairy_bow'],
        pinId: 'chest_3',
    },
    {
        id: 'water_gate_key',
        title: 'Get past the southern gate',
        text: 'The water is at its highest, 3F. Lower it first: on the hall’s east side, sink to 1F, walk in between the torches, float up to the crest on 3F and play Zelda’s Lullaby for the lowest, 1F. Then go in at the tower’s foot, hook up to its crest and play again, for the middle, 2F. Leave by the tower’s upper door, and walk round the tower to its south side. The hall’s south wall has a gate, with an eye under it. Shoot the eye, and Longshot to the target behind the gate before it shuts. Follow the passage and push the big block east until it sticks. The Small Key is in the room south of there. The passage north takes you out: hook up at its end.',
        done: foundIn(WATER_TEMPLE, [8], bossKeyOf(WATER_TEMPLE)),
        needs: [...DIVING, 'song_lullaby', 'longshot', 'fairy_bow'],
        pinId: 'chest_8',
    },
    {
        id: 'water_boss_key',
        title: 'Get the Boss Key',
        text: 'The water stays in the middle, 2F. Sink to the great hall’s floor, 1F. At its north end, Longshot over the spikes and spend a Small Key. Swim across the whirlpool room to its north door. The next room’s north wall is cracked in two places: bomb both. Push the block east, then north through the gap, until it drops on the switch behind: the water lifts you to a door in the west. Press the switch there and jump over the three jets to the south door. Let the boulder roll by and go where it came from, in the west. Sink in the deep water and follow the tunnel north. Spend your last Small Key at its end: the chest there has the Boss Key.',
        done: bossKeyOf(WATER_TEMPLE),
        needs: [...DIVING, 'longshot', 'bombs'],
        pinId: 'chest_5',
    },
    {
        id: 'morpha',
        revealWhen: bossMet('longshot'),
        title: 'Defeat Morpha',
        text: 'Go back past the boulder and jump into the water: the current takes you to the whirlpool room, and the great hall is south of that. The water is in the middle, 2F. Take the west door at that height, ride the jet up and play Zelda’s Lullaby at the crest: the highest, 3F. A stone dragon looks out over the great hall’s north end. Stand on the tower’s north side, Longshot to it and go in. Run up the slope between the blades to the big door. In the fight, Longshot the core out of the water, then strike it. Once it is beaten, Lake Hylia fills again.',
        done: { has: 'medallion_water' },
        needs: ['longshot', 'boss_key', 'song_lullaby', ...DIVING],
        pinId: 'boss',
        locationId: 'water_temple_boss',
    },
];
