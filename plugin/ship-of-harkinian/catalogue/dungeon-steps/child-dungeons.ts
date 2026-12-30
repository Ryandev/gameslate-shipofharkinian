import type { Condition } from '@mabelguide/sdk';
import { ootEventChkInf } from '../../../zelda/live.js';
import { bossMet } from '../reveals.js';
import { roomReached, switchSet, type Step } from './ticks.js';

/*
 * The three dungeons before the Temple of Time, room by room (OOT-196). They have no Small Keys: a step ends on a
 * switch the save keeps, or on a room that is only reached by what the step says.
 */

const [DEKU_TREE, DODONGOS_CAVERN, JABU_JABU] = [0, 1, 2];
const GOHMA_MET = ootEventChkInf(0x70); // z_boss_goma.c:935, or timesaver_hook_handlers.cpp:1140 with her scene skipped
const KING_DODONGO_MET = ootEventChkInf(0x71); // z_boss_dodongo.c:605
const BARINADE_MET = ootEventChkInf(0x76); // z_boss_va.c:1047, or timesaver_hook_handlers.cpp:1154 with its scene skipped

/** The basement's room of hanging eggs, past the spiked log and the torches. */
export const DEKU_TREE_EGGS = 7;
/** The switch on the ledge the first round comes out on, and the room over the traps, past the stairs. */
/** the big web on the Deku Tree's ground floor: BgYdanSp's params & 0x3F (z_bg_ydan_sp.c:260) */
export const BIG_WEB_SWITCH = 0x05;
export const DODONGO_LEDGE_SWITCH = 25;
export const DODONGO_TRAPS_ROOM = 9;
/** Both eyes lit (BgDodoago, params & 0x3f). */
export const DODONGO_SKULL_OPEN = 0x1a;
/** What Ruto's weight presses in the hall of the forks, what the last tentacle's end sets, and the room over the Octorok's. */
export const JABU_RUTO_SWITCH = 28;
export const JABU_LAST_TENTACLE = 10;
export const JABU_OVER_THE_OCTOROK = 4;

const DEKU_TREE_CLEAR: Condition = { flag: 'deku_tree_clear' };
const DODONGO_CLEAR: Condition = { flag: 'dodongo_clear' };
const BOMBS: Condition = { has: 'bombs' };
const BOOMERANG: Condition = { has: 'boomerang' };

export const DEKU_TREE_LOWER_STEPS: Step[] = [
    {
        id: 'basement',
        title: 'Find the way through the basement',
        text: 'You land in water on B1. Climb out in the north, on the low ledge with a floor switch, and step on it: the torch beside it lights. Light a Deku Stick there, run through the shallow water and burn the web over the door in the south. Bounce the scrub’s nuts back: it tells you the order to hit its three brothers: middle, right, left. Shoot the eye over the west door. A spiked log turns over the water in the next room: dive for the switch on the bottom, and the water sinks for a while, so that the raft passes under it. On the far side, move the block under the door and climb up. Then light the two torches with a Deku Stick: the north door opens, to a room with eggs on the ceiling.',
        done: { any: [roomReached(DEKU_TREE, DEKU_TREE_EGGS), GOHMA_MET, DEKU_TREE_CLEAR] },
        needs: ['slingshot', 'deku_stick'],
        pinId: 'step_basement',
    },
    {
        id: 'basement_web',
        title: 'Get down to the lowest floor',
        text: 'Shoot the eggs off the ceiling of this room on B1, or fight what hatches. Burn the web in the east wall with a Deku Stick, and go through behind it: you are back in the basement’s first room, high up. The torches here are too tall for a stick. Push the big block into the water and hop over it to the low ledge with the switch. Light a stick at the torch there, run back over the block and burn the web in the floor. Drop through to B2. Hit the three scrubs there: middle, right, left. The door opens.',
        done: { any: [GOHMA_MET, DEKU_TREE_CLEAR, { at: 'deku_tree_boss' }] },
        needs: ['slingshot', 'deku_stick'],
        pinId: 'ex_2',
    },
];

export const DODONGO_STEPS: Step[] = [
    {
        id: 'dodongo_east',
        title: 'Go round the east side',
        text: 'Pick a Bomb Flower and blow up the wall at the end of the entrance cave. In the great cave on 1F, hop over the platforms to the east side, and blow up the cracked wall in the south-east. Follow the passage to its end. Push a statue onto the blue switch: the door stays open. Beat the two Lizalfos in the room over the lava. In the next room are three Dodongos: strike their tails. Then light a Deku Stick at the burning torch and run it past the three others, before they go out: the west door opens. You are back in the great cave, on a ledge. Step on the switch there.',
        done: { any: [switchSet(DODONGOS_CAVERN, DODONGO_LEDGE_SWITCH), roomReached(DODONGOS_CAVERN, DODONGO_TRAPS_ROOM), BOMBS] },
        needs: ['gorons_bracelet', 'deku_stick'],
        pinId: 'step_dodongo_east',
    },
    {
        id: 'dodongo_stairs',
        title: 'Get up to 2F',
        text: 'The switch opened a door in the north-west of the great cave, on 1F. The room behind has rows of Bomb Flowers, with one gap in them. Put the lone Bomb Flower from the south of the room into the gap: they all blow up, and stairs come down. Climb them to 2F and go through the south door. Four statues stand round a column. Only the south one doesn’t wake: pull it away, climb the ladder behind it, and step on the switch. The east door opens, high up in the great cave. Cross the bridge there to the opening in the east wall.',
        done: { any: [roomReached(DODONGOS_CAVERN, DODONGO_TRAPS_ROOM), BOMBS] },
        needs: ['gorons_bracelet'],
        pinId: 'step_dodongo_stairs',
    },
    {
        id: 'bomb_bag',
        title: 'Find the Bomb Bag',
        text: 'On 2F, you stand over a room of sliding spike traps. Climb down, cross between the pillars, and go up the ladder with the grey block under it. Hop to the platform with a Bomb Flower, and throw it at the cracked wall in the east. In the next room, shoot the eye to put the fire out, and jump across at once. Two more Lizalfos wait above the lava. Two eyes put out the next two fires, one after the other. You come out above the room of the traps: hop over to the chest on the ledge in the north.',
        done: BOMBS,
        needs: ['slingshot', 'gorons_bracelet'],
        pinId: 'chest_4',
    },
    {
        id: 'skull_eyes',
        title: 'Light the giant skull’s eyes',
        text: 'Go on west to the great cave. The switch by the door makes one of the platforms rise all the way to 2F. From the bridge over the huge Dodongo skull, drop a bomb through each gap into the eye hole below. Its jaw opens on 1F, onto the way down.',
        done: { any: [switchSet(DODONGOS_CAVERN, DODONGO_SKULL_OPEN), KING_DODONGO_MET, DODONGO_CLEAR] },
        needs: ['bombs'],
        pinId: 'step_skull_eyes',
    },
    {
        id: 'dodongo_mouth',
        title: 'Go in through the skull’s mouth',
        text: 'Drop to 1F and walk into the skull’s mouth. In the room behind, a switch lies in a pit in the middle. It needs a weight. Go out by the east side and follow the passage round north: you come out above the same room, by a big block. Push the block down, then onto the switch. The bars in the west open. In the last room, bomb the odd round patch of the floor, and drop in.',
        done: { any: [KING_DODONGO_MET, DODONGO_CLEAR, { at: 'dodongos_cavern_boss' }] },
        needs: ['bombs'],
        pinId: 'ex_2',
    },
    {
        id: 'king_dodongo',
        revealWhen: bossMet('bombs'),
        title: 'Defeat King Dodongo',
        text: 'When he inhales, throw a bomb into his mouth, then slash him while he’s stunned. Stay clear when he rolls.',
        done: DODONGO_CLEAR,
        needs: ['bombs'],
        pinId: 'boss',
        locationId: 'dodongos_cavern_boss',
    },
];

export const JABU_JABU_STEPS: Step[] = [
    {
        id: 'jabu_ruto',
        title: 'Go after Princess Ruto',
        text: 'In the mouth, on 1F, shoot the switch on the ceiling: the door opens. Go north past the jellyfish, and don’t strike them with your sword. Princess Ruto walks off and falls down a hole: drop after her to B1. Talk to her until she lets you carry her. Take the east door, throw her up over the pool, and press the switch in the water to rise after her. Shoot the switch on the ceiling by the next door. A platform lifts you both back up to 1F. Go north again, round the holes, to the hall with the forks. Carry her to the end of the east path: the switch there needs both of you on it.',
        done: { any: [switchSet(JABU_JABU, JABU_RUTO_SWITCH), BOOMERANG] },
        needs: ['slingshot'],
        pinId: 'act_r3_5',
        locationId: 'jabu_jabu',
    },
    {
        id: 'boomerang',
        title: 'Carry Ruto to the Boomerang',
        text: 'The switch opens the door in the east of the hall with the forks, on 1F. Inside, four rays lie on the floor: step near, let them fly at you and strike. When all are gone, the chest appears.',
        done: BOOMERANG,
        needs: ['slingshot'],
        pinId: 'chest_1',
        locationId: 'jabu_jabu',
    },
    {
        id: 'jabu_tentacles',
        title: 'Clear the blocked doors',
        text: 'All on 1F, from the hall with the forks. Tentacles block some of its doors, and each one’s end hangs in another room. Carry Ruto down the west path and set her on the switch, so that the door stays open. Go in alone, and hit the thin part of the red tentacle with the Boomerang. That frees the doors on the left and right in the north. The right one has the blue tentacle. Then the middle door is free, with the green one. When that is cut, a hole opens in the room of holes, where Ruto fell.',
        done: { any: [switchSet(JABU_JABU, JABU_LAST_TENTACLE), BARINADE_MET] },
        needs: ['boomerang'],
        pinId: 'step_jabu_tentacles',
        locationId: 'jabu_jabu',
    },
    {
        id: 'jabu_octorok',
        title: 'Go on with Ruto',
        text: 'Carry Ruto south to the room of holes on 1F, and drop with her through the hole the green tentacle blocked, in the north-west. You land on a ledge on B1. Go through the west door, and put Ruto up on the round platform. She is carried off, and a big Octorok drops in. Run after it round the ring; the Boomerang stuns it. When it shows its green back, slash that. Then ride the platform up to 1F and take the south door.',
        done: { any: [roomReached(JABU_JABU, JABU_OVER_THE_OCTOROK), BARINADE_MET] },
        needs: ['boomerang'],
        pinId: 'act_r6_2',
        locationId: 'jabu_jabu',
    },
    {
        id: 'jabu_last_switch',
        title: 'Open the way to the boss',
        text: 'In the room above the big Octorok’s, on 1F, two living blocks bar the way: stun each with the Boomerang and climb over it. The east door leads back to the room of the first jellyfish, past the mouth, but high up. Jump the gap to the far side: it sinks and makes a bridge. In this same room, take a crate from the north-west of the room and set it on the switch by the east door. Go through that door, and climb the vines on the wall. Stand back from the glass and throw the Boomerang so that it curves round it, to the switch on the ceiling. The door in the north opens, to the boss.',
        done: { any: [BARINADE_MET, { flag: 'jabu_clear' }, { at: 'jabu_jabu_boss' }] },
        needs: ['boomerang'],
        pinId: 'ex_2',
        locationId: 'jabu_jabu',
    },
    {
        id: 'barinade',
        revealWhen: bossMet('boomerang'),
        title: 'Defeat Barinade',
        text: 'Cut the cords to the ceiling with the Boomerang, then knock out the jellyfish around it, then strike its body while it’s stunned.',
        done: { flag: 'jabu_clear' },
        needs: ['boomerang'],
        pinId: 'boss',
        locationId: 'jabu_jabu_boss',
    },
];
