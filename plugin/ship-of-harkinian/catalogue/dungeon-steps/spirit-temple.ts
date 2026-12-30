import { bossMet } from '../reveals.js';
import { bossKeyOf, foundIn, lockOpened, switchSet, type Step } from './ticks.js';

/* The Spirit Temple, room by room (OOT-196): two Small Keys as a child, three as an adult, for five locks. */

export const SPIRIT_TEMPLE = 6;
const HAS_GAUNTLETS = { any: [{ has: 'silver_gauntlets' }, { has: 'golden_gauntlets' }] };
const MIRROR_SHIELD = { has: 'mirror_shield' };

/** The locks by their switch: the child's two, then the adult's three (jyasinzou's doors). */
export const SPIRIT_LOCKS = { childClimb: 30, childThrone: 21, adultClimb: 13, adultUpper: 27, adultWall: 28 } as const;
const opened = (lock: keyof typeof SPIRIT_LOCKS) => lockOpened(SPIRIT_TEMPLE, SPIRIT_LOCKS[lock]);

/** The great statue's face (BgJyaMegami, params & 0x3f), broken by the light. */
export const SPIRIT_FACE_BROKEN = 4;

export const SPIRIT_CHILD_STEPS: Step[] = [
    {
        id: 'spirit_bridge_key',
        title: 'As a child: through the crawlspace',
        text: 'Warp here as a child with the Requiem. In the temple’s entrance hall on 1F, talk to the woman by the west wall and promise to help her: she lets you into the crawlspace. Beat everything in the first room, and stay clear of the spinning trap. Take the north-west door. Beat the Stalfos, and hit the crystal behind the raised bridge: a Slingshot shot through its bars does it. Over the bridge, the next room has a mummy that always floats opposite you. Stand so that it hangs in front of the far door, and shoot the crystal: fire leaps up there and burns it. In the last room, five silver rupees lower a bridge. Light a Deku Stick at the torch, carry the flame over and light the two torches there: a chest appears, with a Small Key.',
        done: foundIn(SPIRIT_TEMPLE, [0], opened('childClimb'), HAS_GAUNTLETS),
        needs: ['song_requiem', 'slingshot', 'deku_stick'],
        pinId: 'chest_0',
    },
    {
        id: 'spirit_sun_key',
        title: 'As a child: climb to 3F',
        text: 'In the first room on 1F, crawl through the hole in the north wall and spend the Small Key. Shoot the spiders off the wall and climb to 2F. Beat the two Lizalfos, and hit the crystal: a chest drops, with Bombchus. Send one up the west wall to the boulder there. The sun shines in and opens the east door, to the hall of the great statue. Push the small statue at the ledge off it: it lands on the switch below. Go up the stairs in the south-west of the hall, through the door at the top on 3F, and on into the next room west. Take the five silver rupees among the moving traps: one torch lights. Carry its flame with a Deku Stick to the three others: a chest drops, with a Small Key. Then push the sun-faced block west, into the light.',
        done: foundIn(SPIRIT_TEMPLE, [1], opened('childThrone'), HAS_GAUNTLETS),
        needs: ['slingshot', 'deku_stick'],
        pinId: 'chest_1',
    },
    {
        id: 'silver_gauntlets',
        title: 'As a child: the Silver Gauntlets',
        text: 'The sun opens the door in the south of that room, on 3F. Go up the passage and spend the Small Key. Someone in heavy armour sits on a throne. One blow of the axe can kill you, so keep your distance: let it swing and miss, strike once and step back. When it falls, the door behind opens, out onto one of the great statue’s hands. The gauntlets are in the chest there.',
        done: HAS_GAUNTLETS,
        needs: ['song_requiem'],
        pinId: 'chest_11',
        locationId: 'desert_colossus',
    },
];

export const SPIRIT_ADULT_STEPS: Step[] = [
    {
        id: 'spirit_boulder_key',
        title: 'As an adult: search the east side',
        text: 'Grown, go to the east side of the entrance hall on 1F and push the big silver block until it falls into the pit. In the room beyond, hit the crystal on the ceiling with the Hookshot. Take the north-east door. Boulders roll round here: take the five silver rupees, the one in the air with the Hookshot. The door in the north opens. Beat the Like Like behind it for the chest with a Small Key.',
        done: foundIn(SPIRIT_TEMPLE, [7], opened('adultClimb'), MIRROR_SHIELD),
        needs: ['silver_gauntlets', 'hookshot'],
        pinId: 'chest_7',
    },
    {
        id: 'spirit_hand_key',
        title: 'Climb to the great statue',
        text: 'Back in the room of the ceiling crystal on 1F, spend the Small Key at the locked door in the north, between the two others, and climb the wall to 2F. Look round with the Lens: a Floormaster hides here. A cobra statue holds the sunlight. Turn it until the light falls on the sun straight across from it, on the south wall. The west door opens, to the hall of the great statue. Climb to 3F and jump down to the statue’s near hand. Play Zelda’s Lullaby on the crest: a chest drops onto the other hand. Hook across to it for a Small Key.',
        done: foundIn(SPIRIT_TEMPLE, [2], opened('adultUpper'), MIRROR_SHIELD),
        needs: ['silver_gauntlets', 'hookshot', 'song_lullaby', 'lens_of_truth'],
        pinId: 'chest_2',
    },
    {
        id: 'mirror_shield',
        title: 'As an adult: the Mirror Shield',
        text: 'In the hall of the great statue, hook the target on the ceiling by the way in, to get back up to 3F. Spend the Small Key at the door in the south-east. Go east to a room of floating mummies. Only fire beats them: the switch in the east of the room lights some in the middle for a few seconds, so stand where a mummy floats into it. Bomb the Beamos too, and the east door opens. The room after it has four statues and a switch. Wake one and lead it onto the switch: the south door opens while it stands there, so run through. Up the stairs, another suit of armour sits on a throne. Beat it as you did the first. The way behind leads out to the great statue’s other hand, and the shield.',
        done: MIRROR_SHIELD,
        needs: ['silver_gauntlets', 'hookshot', 'bombs'],
        pinId: 'chest_9',
        locationId: 'desert_colossus',
    },
    {
        id: 'spirit_light_key',
        title: 'Try the new shield',
        text: 'Go back down to the room of the four statues, on 3F. Stand where the light falls on the floor, hold up the Mirror Shield, and send the light to the sun on the north wall. The door there opens, to a chest with a Small Key.',
        done: foundIn(SPIRIT_TEMPLE, [5], opened('adultWall')),
        needs: ['mirror_shield'],
        pinId: 'chest_5',
    },
    {
        id: 'spirit_boss_key',
        title: 'Get the Boss Key',
        text: 'Go west to the room of the mummies, on 3F, and spend the Small Key at the southern of its two west doors; you came in by the other. Shoot the spider off the wall. Parts of it slide from side to side and throw you off: hook on to a part that stays still, as high as you can reach, and climb the rest to 4F. Go past the Beamos and through the door. Play Zelda’s Lullaby on the crest to open the north door, and go in. Most doors in there are fakes that fall on you. Bomb the fake one in the north wall, on the west side, and shoot the eye behind it: a platform of ice appears. Hook the target over it, jump to the next platform and step on the switch. The fire round the big chest goes out: the Boss Key.',
        done: bossKeyOf(SPIRIT_TEMPLE),
        needs: ['song_lullaby', 'hookshot', 'bombs', 'fairy_bow'],
        pinId: 'chest_10',
    },
    {
        id: 'spirit_face',
        title: 'Open the way to the boss',
        text: 'From the crest’s room on 4F, take the west door. Flying pots attack in here. A crystal sits behind bars in the south: a spin attack reaches it, and opens the west door. Go through, beat the two Lizalfos, and walk round to the south end of that long room. Bomb the odd piece of its east wall. Turn the first cobra statue so that its light goes through the gap, and the second so that it goes on to the big mirror. Go back to the room of the pots: light falls on the floor. Send it to the sun on the west wall with the Mirror Shield, and the platform sinks into the great hall. Now shine the light on the great statue’s face until it breaks. Behind it is the boss’s door.',
        done: switchSet(SPIRIT_TEMPLE, SPIRIT_FACE_BROKEN),
        needs: ['mirror_shield', 'bombs'],
        pinId: 'ex_2',
    },
    {
        id: 'twinrova',
        revealWhen: bossMet('mirror_shield'),
        title: 'Defeat Twinrova',
        text: 'From the platform before the great statue, hook onto the grating behind its broken face, and open the big door. One more suit of armour comes first. Then two witches: catch one’s blast on the Mirror Shield and turn it on the other. Merged, soak up three of one element and release it at her.',
        done: { has: 'medallion_spirit' },
        needs: ['mirror_shield', 'hookshot', 'boss_key'],
        pinId: 'boss',
        locationId: 'spirit_temple_boss',
    },
];
