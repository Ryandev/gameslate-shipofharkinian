import { bossMet } from '../reveals.js';
import { bossKeyOf, foundIn, lockOpened, switchSet, type Step } from './ticks.js';

/* The Forest Temple, room by room (OOT-196): five Small Keys for five locks. */

export const FOREST_TEMPLE = 3;
const BOW = { has: 'fairy_bow' };

/** The locks by their switch, in the order the way comes to them (Bmori1's doors). */
export const FOREST_LOCKS = { hallWest: 1, blocksTop: 2, twistEast: 3, eastStairsTop: 0, eastTwistSouth: 4 } as const;
const opened = (lock: keyof typeof FOREST_LOCKS) => lockOpened(FOREST_TEMPLE, FOREST_LOCKS[lock]);

/** The hall's torches (BgPoSyokudai, params & 0xff), each lit for good when its sister is beaten. */
export const FOREST_FLAMES = { meg: 0x1c, joelle: 0x1d, beth: 0x1e, amy: 0x1f } as const;
const lit = (sister: keyof typeof FOREST_FLAMES) => switchSet(FOREST_TEMPLE, FOREST_FLAMES[sister]);

/** The floor switch in the south of the turning room, which opens the boss's side. */
export const FOREST_LAST_BARS = 0x11;

export const FOREST_TEMPLE_STEPS: Step[] = [
    {
        id: 'forest_first_keys',
        title: 'Search the halls and the courtyards',
        text: 'All on 1F. In the entrance hall, beat the wolves and climb the vines on the east wall. Cross the treetops to the west for a Small Key. Go through the north door, along the corridor and straight across the great hall to the room in the north: two Stalfos there guard another. Back in the hall, play the Song of Time to the blue block in the north-west and go through the door behind it. In this courtyard, shoot the spiders off the vines on the east wall with the Hookshot. Climb on to the high door, beat the Bubble and go on to a balcony over the east courtyard. Hook the target on the wall to the north, and step on the switch: it empties the wells of both courtyards. Drop into the one below you. A tunnel leads west to the other well, where the third key is. Climb out there.',
        done: foundIn(FOREST_TEMPLE, [3, 0, 9], opened('blocksTop'), BOW),
        needs: ['hookshot', 'song_time'],
        pinId: 'chest_9',
    },
    {
        id: 'forest_blocks',
        title: 'Climb to 2F in the west',
        text: 'Spend a Small Key at the west door of the great hall, on 1F. Go on through to a tall room and climb the ladders. Move the first big block along the yellow marks on the floor, until it drops in place. Climb the ladder it stood in front of, and push the second block until it stops. Go back round, climb over the first block, and push the second on until it drops too. Climb it to the top, on 2F, and spend a key at the north door.',
        done: { any: [opened('blocksTop'), BOW] },
        needs: ['gorons_bracelet'],
        pinId: 'step_forest_blocks',
    },
    {
        id: 'fairy_bow',
        title: 'Find the Fairy Bow',
        text: 'The corridor behind that door, on 2F, twists like a screw: walk on along the wall. If a shadow grows round you, step away: a hand drops from the ceiling. Spend your last Small Key at the door in the east, and go down the stairs. You are in the Stalfos’ room again, one floor higher up. Here one comes alone, then two together. Beat those two quickly, one right after the other, and the bow’s chest drops.',
        done: BOW,
        pinId: 'chest_12',
    },
    {
        id: 'forest_sisters',
        title: 'Search the two stairways',
        text: 'Four ghost sisters stole the great hall’s flames, and two hide in paintings on the stairs. Climb the west stairs you came down. Three paintings hang there, and a face shows in one: shoot it with the bow, then the next one she moves to, then the last. She comes out: strike her when she isn’t spinning. Her chest has a Small Key. Do the same on the east stairs, on the far side of the Stalfos’ room: her chest has the Compass. Two of the hall’s torches burn again.',
        done: { any: [{ all: [foundIn(FOREST_TEMPLE, [13]), lit('beth')] }, opened('eastStairsTop')] },
        needs: ['fairy_bow'],
        pinId: 'chest_13',
    },
    {
        id: 'forest_boss_key',
        title: 'Get the Boss Key',
        text: 'From the top of the west stairs, on 2F, go back through the twisted corridor to the blocks’ room. Turn round and shoot the eye over the door you came by. The corridor is straight now, and the chest on its floor has the Boss Key. Drop down the hole at its far end to 1F and beat the two Bubbles. The south door leads to a ledge over the west courtyard. Take the door on its west side: a Floormaster in there guards a Small Key. The ledge’s south door leads back to the blocks’ room.',
        done: { any: [{ all: [bossKeyOf(FOREST_TEMPLE), foundIn(FOREST_TEMPLE, [2])] }, opened('eastTwistSouth')] },
        needs: ['fairy_bow', 'gorons_bracelet'],
        pinId: 'chest_14',
    },
    {
        id: 'forest_twist',
        title: 'Go east through the upper corridors',
        text: 'Climb the blocks to 2F again and shoot the same eye: the corridor has to twist again. Cross it, go down the west stairs, through the Stalfos’ room and up the east stairs. Spend a Small Key at the door at the top. In the next corridor, hop over the hole and walk south past the Bubbles with green flames, while the flames are out. Spend the last key at the south door. In this room, an eye is frozen in the west wall. Stand so that the torch in the middle is between you and it, and shoot through the flame: the ice melts, and the corridor behind you twists.',
        done: { any: [opened('eastTwistSouth'), lit('amy')] },
        needs: ['fairy_bow'],
        pinId: 'step_forest_twist',
    },
    {
        id: 'forest_amy',
        title: 'Search the rooms in the east',
        text: 'Go back north to the corridor, now twisted, and drop down the hole at its end, to 1F. The ceiling here comes down on you: stand under one of its gaps each time, and step on the switch: the south door opens. Shoot the big painting in the next room. It falls as blocks, and you have one minute: push and pull them until they show the whole painting. One block is left over. Then beat the third sister. If the time runs out, shoot the painting again.',
        done: lit('amy'),
        needs: ['fairy_bow'],
        pinId: 'step_forest_amy',
    },
    {
        id: 'forest_basement',
        title: 'Open the way to the boss',
        text: 'Leave by the west door, back to the great hall on 1F. The last sister waits in the middle and splits into four: the real one turns once as they form. Beat her, and the lift comes up. Ride it down to B2. The walls here turn when you push their arms: turn them until a gap opens on a side room with a switch. Do the north-west one first: its switch opens the bars in the east. The switch in the east opens the bars in the south, and the switch in the south those in the north, on the way to the boss’s door.',
        done: switchSet(FOREST_TEMPLE, FOREST_LAST_BARS),
        needs: ['fairy_bow'],
        pinId: 'ex_2',
    },
    {
        id: 'phantom_ganon',
        revealWhen: bossMet('fairy_bow'),
        title: 'Defeat Phantom Ganon',
        text: 'On B2, turn the walls once more, until the gap is in the north, and open the boss’s door. Only one rider from the paintings is real: shoot that one. On foot, bat his energy ball back with your sword until it hits him. Back at the Temple of Time, Sheik teaches the Prelude of Light, a way back there from anywhere.',
        done: { has: 'medallion_forest' },
        needs: ['fairy_bow', 'boss_key'],
        pinId: 'boss',
        locationId: 'forest_temple_boss',
    },
];
