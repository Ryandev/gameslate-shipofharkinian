import { bossMet } from '../reveals.js';
import { bossKeyOf, foundIn, lockOpened, type Step } from './ticks.js';

/* The Shadow Temple, room by room (OOT-196): five Small Keys, one of them in a pot, for five locks. */

export const SHADOW_TEMPLE = 7;

/** The locks by their switch, in the order the way comes to them (HAKAdan's doors). */
export const SHADOW_LOCKS = { behindBones: 22, cavernNorth: 23, spikesLedge: 24, toTheShip: 21, acrossTheStatue: 25 } as const;
const opened = (lock: keyof typeof SHADOW_LOCKS) => lockOpened(SHADOW_TEMPLE, SHADOW_LOCKS[lock]);

export const SHADOW_TEMPLE_STEPS: Step[] = [
    {
        id: 'hover_boots',
        title: 'Get the Hover Boots',
        text: 'Din’s Fire lights every torch in front of the temple at once. Inside, on B1, Longshot over the gap and walk through the false wall at the end. You are in the hall of the bird statue. Turn back to the wall you came through and use the Lens: there is a second false wall, further north. Behind it a door leads west to two square passages, one after the other, each round a block of stone. Keep the Lens on: the ways in and out are false walls. Go on through the first one’s west wall, half way along it, then through the second one’s at its north end. The door there leads to the last room. White hands stand in the floor there. Let one grab you: the monster comes up, and bends down to bite. Slash its head then. Its chest has the boots.',
        done: { has: 'hover_boots' },
        needs: ['dins_fire', 'lens_of_truth', 'longshot'],
        pinId: 'chest_7',
    },
    {
        id: 'shadow_scythe_key',
        title: 'Go on past the bird statue',
        text: 'In the hall of the bird statue, on B1, skulls stand in a ring, and only one is real: the Lens shows which. Push the statue round until its beak points at that one. A wrong guess drops the floor. A gate opens over the chasm in the east: run straight at it in the Hover Boots. Follow the way down to B2, to a room with a great turning Beamos: two bombs destroy it. The Lens shows a false wall in the north. A scythe spins in the room behind: crouch behind your shield when it comes round. Take all five silver rupees; the one high in the north-west corner needs the Longshot. Then the bars in the east open: the chest behind them has a Small Key.',
        done: foundIn(SHADOW_TEMPLE, [2], opened('behindBones')),
        needs: ['hover_boots', 'lens_of_truth', 'longshot', 'bombs'],
        pinId: 'chest_2',
    },
    {
        id: 'shadow_spikes_key',
        title: 'Go down past the falling blades',
        text: 'In the Beamos’s room on B2, bomb the wall of bones in the east and spend the Small Key at the door behind. Follow the long passage down past the big spiders and the blades: run just after each one falls. On B3 you come out over a deep cavern. Go south from platform to platform, past more blades, to the one with a Stalfos. West of it a lift goes up and down: ride it down. Traps slide round a Beamos there. Take the five silver rupees; the one in the middle needs a bomb. The west door opens. Behind it, on B4, spikes drop from the ceiling. The Lens shows a big block in the north wall: pull it out and push it under the spikes. Climb it, walk over the spikes to the switch on the cage in the south, and a chest drops in the east, with a Small Key.',
        done: foundIn(SHADOW_TEMPLE, [4], opened('cavernNorth')),
        needs: ['hover_boots', 'lens_of_truth', 'longshot', 'bombs', 'gorons_bracelet'],
        pinId: 'chest_4',
    },
    {
        id: 'shadow_pot_key',
        title: 'Search the room of unseen spikes',
        text: 'Leave the spikes’ room by its east door, back to the Beamos with the sliding traps. From there the ledge goes north to one more blade. The Lens shows platforms beyond it: cross them to the door in the north, and spend the Small Key. You are on B4. The two ReDeads in this room stand still for the Sun’s Song. Spikes you can’t see stick up from the floor, so keep the Lens on. Take the five silver rupees: the Lens shows targets for the Longshot too. The west door opens, and bars itself behind you: beat the bats to get out again. Climb the stairs in there, pick a Bomb Flower at the top and throw it into the great spinning pot: a Small Key flies out. Back in the last room, the Lens shows a target on the ceiling. Hook up to the door high in the north, and spend the key.',
        done: opened('spikesLedge'),
        needs: ['hover_boots', 'lens_of_truth', 'longshot', 'gorons_bracelet'],
        pinId: 'step_shadow_pot_key',
    },
    {
        id: 'shadow_bones_key',
        title: 'Get through the windy passage',
        text: 'Behind the high door, still on B4, fans blow across a long passage. Wait for the wind to drop, or stand firm in the Iron Boots. Cross the pit with the Longshot: there is a wooden beam above the far side. At the end, drop down to a strip of floor with fans on both sides. The Lens shows a hidden door in the north wall. Put on the Hover Boots and run for it as the fan at your back blows. Two Gibdos wait in the room there. Bomb the pile of bones in the south-east corner: the Lens shows a chest in it, with a Small Key.',
        done: foundIn(SHADOW_TEMPLE, [20], opened('toTheShip')),
        needs: ['hover_boots', 'lens_of_truth', 'longshot', 'bombs'],
        pinId: 'chest_20',
    },
    {
        id: 'shadow_ship_key',
        title: 'Cross to the west side',
        text: 'Spend the Small Key at the north door of the Gibdos’ room, on B4. Pull the big block on your left out of the wall and push it along its groove, to the foot of the ladder. Climb up and jump down onto the ship. Stand on its crest and play Zelda’s Lullaby: it sails west. Two Stalfos drop in on the way. When it stops, it sinks: jump off to the ledge at once. The door at the ledge’s west end leads to a maze of walls that only the Lens shows, with a door in each side. Take the south one. Keep the Lens on: the Floormaster in there can’t be seen without it. Beat it for a Small Key.',
        done: foundIn(SHADOW_TEMPLE, [13], opened('acrossTheStatue')),
        needs: ['lens_of_truth', 'song_lullaby', 'gorons_bracelet'],
        pinId: 'chest_13',
    },
    {
        id: 'shadow_boss_key',
        title: 'Get the Boss Key',
        text: 'Back in the maze on B4, find your way to the north door with the Lens. As you go in, two walls of spikes close in on you. They are only wood: Din’s Fire burns them away. Two ReDeads stand behind them. The chest in the east has the Boss Key.',
        done: bossKeyOf(SHADOW_TEMPLE),
        needs: ['dins_fire', 'lens_of_truth'],
        pinId: 'chest_11',
    },
    {
        id: 'shadow_statue',
        title: 'Get over the pit',
        text: 'Leave the maze by its east door, back to the ledge on B4 where the ship went down. Look south over the pit: a tall bird statue stands on the other side, with Bomb Flowers at its foot. Shoot one with the bow. They all blow up, and the statue falls across the pit. Walk over it, and spend your last Small Key at the door in the south.',
        done: opened('acrossTheStatue'),
        needs: ['fairy_bow'],
        pinId: 'ex_2',
    },
    {
        id: 'bongo_bongo',
        revealWhen: bossMet('hover_boots'),
        title: 'Defeat Bongo Bongo',
        text: 'Behind the last lock, on B4, the floor can’t be seen. Look through the Lens and cross in the Hover Boots, from one platform to the next, to the big door in the south. The Boss Key opens it. Drop down the hole inside. Stun both hands with arrows or the Hookshot, then shoot the eye (Lens on) and slash.',
        done: { has: 'medallion_shadow' },
        needs: ['lens_of_truth', 'hover_boots', 'boss_key'],
        pinId: 'boss',
        locationId: 'shadow_temple_boss',
    },
];
