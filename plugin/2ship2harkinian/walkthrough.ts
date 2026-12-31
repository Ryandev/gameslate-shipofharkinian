import { guard, type Condition, type Walkthrough } from '@mabelguide/sdk';
import { closedByTheirEnds } from '../zelda/chapter-ends.js';
import { DUNGEON_ITEMS_SET, FINISHED, mmSavedSwitchSetBy, mmWeekEvent } from '../zelda/live.js';

/*
 * Majora's Mask in chapters (MM-40 to MM-45): enough to get unstuck, not a full route. Our own
 * words, checked with `mabel-plugin overlap`. Masks, Stray Fairies and the Notebook are left
 * out: none of them is needed to finish.
 *
 * The Song of Time wipes much of the save, so a step's `done` is one of two kinds:
 *  - a plain condition: something the song keeps (a mask, a song, an Owl Statue, a place entered);
 *  - `thisCycle(now, ...later)`: `now` is wiped by the song, so the step comes back after it, until
 *    one of `later`, which the song keeps, says the player never has to do it again.
 * A temple's last two steps are the way to its boss and the fight. The way is done by standing in the
 * lair (or holding the remains), so Next draws the fight, with the boss's picture, only to somebody
 * who has met him (MM-184); out of the lair again, it is the way once more, so its words must be true for
 * somebody who has walked it before: the temple keeps its switches until the song (Play_SaveCycleSceneFlags),
 * and Great Bay's last red valve and its yellow one turn back when pushed again (BgDblueMovebg's two-way
 * switches 0x36 and 0x33). The song wipes those switches but not the weapon or the mask of an earlier step, so
 * what only such a step switched is said again under an "if": the bay's first yellow valve (0x3a, its jet) and
 * the tower's first hanging chest (0x0c). Woodfall's ladders (0x09) go too, but nothing after the bow needs them: the
 * east room's flower lift rises from its water (path 0, y -1498 to -1185) once its eye (0x40) is shot, from any level, and
 * its upper west door opens on the hall's upper ledge. The way has the id the one step had, so a Reveal kept from then shows no boss.
 * What is kept: `sPersistentCycleWeekEventRegs` and `Sram_SaveEndOfCycle` (zeldaret/mm,
 * z_sram_NES.c). A chapter ends on the step that puts it behind the player (`findNextStep`).
 */
const has = (id: string): Condition => ({ has: id });
const any = (...of: Condition[]): Condition => ({ any: of });
const at = (locationId: string): Condition => ({ at: locationId });
const thisCycle = (now: Condition, ...later: Condition[]): Condition => ({ any: [now, ...later] });

const owlStruck = (bit: number): Condition => ({
    bit: { set: 'owls', index: bit >> 3, mask: 1 << (bit & 7) },
});
/** A temple's boss key: the song takes it back; the remains say it is no longer needed. */
const bossKey = (temple: number, remains: string): Condition =>
    thisCycle({ bit: { set: DUNGEON_ITEMS_SET, index: temple, mask: 0x01 } }, has(remains));

const OCARINA = has('ocarina_of_time');
const SONATA = has('song_sonata');
const ODOLWA = has('remains_odolwa');
const GOHT = has('remains_goht');
const GYORG = has('remains_gyorg');
const TWINMOLD = has('remains_twinmold');
/* the first place of each chapter, by what can only be won or struck beyond its way in (MM-189) */
const SWAMP_KNOWN = [owlStruck(7), SONATA, has('song_soaring'), ODOLWA];
const MOUNTAINS_KNOWN = [owlStruck(3), has('lens_of_truth'), has('goron_mask'), GOHT];
const COAST_KNOWN = [owlStruck(0), has('zora_mask'), GYORG];
const ALL_REMAINS = ['remains_odolwa', 'remains_goht', 'remains_gyorg', 'remains_twinmold'];
/* 2 Ship 2 Harkinian's own note, made as Majora falls (Boss07_Wrath_SetupDeathCutscene, z_boss_07.c:1777) and saved with
 * the file on the Dawn of the New Day (z_demo.c:410); the song keeps it. A timed run makes it at the end of its own
 * list of splits too, so it counts with all four remains alone */
const LAST_FIGHT_WON: Condition = { all: [...ALL_REMAINS.map(has), FINISHED] };

/* Week events, by zeldaret/mm's names (z64save.h) or what sets them. Kept by the song: */
export const TOWN_REACHED = mmWeekEvent(59, 0x04); // the doors' scene in South Clock Town (ObjTokeiTobira)
export const ENTERED_SWAMP = mmWeekEvent(1, 0x01);
export const ENTERED_WOODFALL_TEMPLE = mmWeekEvent(2, 0x40);
export const ENTERED_MOUNTAIN_VILLAGE = mmWeekEvent(0, 0x20);
export const ENTERED_SNOWHEAD_TEMPLE = mmWeekEvent(2, 0x80);
export const ENTERED_GREAT_BAY_COAST = mmWeekEvent(1, 0x08);
export const ENTERED_IKANA_GRAVEYARD = mmWeekEvent(0, 0x04);
export const ENTERED_STONE_TOWER_TEMPLE = mmWeekEvent(3, 0x02);
const HEARD_GORON_CHILD = mmWeekEvent(24, 0x80); // EnGk or the EnGo beside him; EnJg asks for it
/* Wiped by the song: */
const TOWN_FAIRY_CAUGHT = mmWeekEvent(8, 0x80); // EnElforg
const CLOCK_TOWER_OPENED = mmWeekEvent(8, 0x40);
const BOMBERS_CODE_TOLD = mmWeekEvent(73, 0x20); // all five caught as a Deku Scrub
const MOONS_TEAR_FELL = mmWeekEvent(74, 0x80); // EnFall
const MOONS_TEAR_TAKEN = mmWeekEvent(74, 0x40); // ObjMoonStone
const TOWN_DEED_TRADED = mmWeekEvent(17, 0x80);
export const GIANTS_CALLED = mmWeekEvent(25, 0x02); // EnTimeTag: the Oath on the roof with all four remains
const KOUME_FOUND = mmWeekEvent(16, 0x10); // TALKED_KOUME_INJURED
export const KOUME_POTION = mmWeekEvent(84, 0x40); // RECEIVED_RED_POTION_FOR_KOUME
export const KOUME_SAVED = mmWeekEvent(12, 0x08); // SAVED_KOUME
const DEKU_KING_MET = mmWeekEvent(18, 0x01); // EnDnq
const MONKEY_MET = mmWeekEvent(88, 0x01); // EnMnk, tied up in the king's chamber
/* the palace is reached by the boat, so the guide is back at it: whoever was there this time needn't heal her */
const PALACE_REACHED = any(DEKU_KING_MET, MONKEY_MET);
/* what each needs of the one before, down to the flower by the tower (MM-189) */
const TEAR_TAKEN = any(MOONS_TEAR_TAKEN, TOWN_DEED_TRADED);
const TEAR_FELL = any(MOONS_TEAR_FELL, TEAR_TAKEN);
const WOODFALL_RAISED = mmWeekEvent(20, 0x01);
const BIGGORON_ASLEEP = mmWeekEvent(30, 0x01); // EnDai
const EGGS_HATCHED = mmWeekEvent(19, 0x40); // EnZoraegg
const TURTLE_AWAKE = mmWeekEvent(53, 0x20); // DmChar08
const IKANA_SPRING_RESTORED = mmWeekEvent(14, 0x04);

const switches = (scene: number, flags: number[]): Condition => ({
    all: flags.map(flag => mmSavedSwitchSetBy(scene, flag)),
});
/* the switch that sets each egg's flag as it is bottled (EnZoraegg), by scene */
const FORTRESS_EGGS_BOTTLED = switches(0x23, [0x0d, 0x0e, 0x0f, 0x10]);
const PINNACLE_EGGS_BOTTLED = switches(0x25, [0x0a, 0x0b, 0x0c]);
/* the red gem's switch, on while the tower is upside down (ObjWturn) */
const TOWER_TURNED = mmSavedSwitchSetBy(0x58, 0x14);

export const walkthrough: Walkthrough = closedByTheirEnds({
    chapters: [
        {
            id: 'first_three_days',
            title: 'The First Three Days',
            locationId: 'south_clock_town',
            steps: [
                {
                    id: 'reach_town',
                    title: 'Follow the Skull Kid to town',
                    text: 'As a Deku Scrub, press A on a Deku Flower to burrow in and let go to shoot out, then glide from flower to flower. Follow the cave on through the big doors, and leave the tower by its front door.',
                    done: any(TOWN_REACHED, TOWN_FAIRY_CAUGHT, { flag: 'magic_power' }, OCARINA),
                    locationId: 'before_clock_town',
                    pinId: 'ex_2',
                },
                {
                    id: 'town_fairy',
                    title: 'Catch the town’s Stray Fairy',
                    text: 'By day it floats over the Laundry Pool, through the passage in the south-west corner of South Clock Town. At night look in East Clock Town instead.',
                    done: thisCycle(TOWN_FAIRY_CAUGHT, { flag: 'magic_power' }, OCARINA),
                    locationId: 'laundry_pool',
                    pinId: 'act_r0_4',
                },
                {
                    id: 'town_fountain',
                    title: 'Take the fairy home',
                    text: 'Carry it to the cave above the slope in North Clock Town and walk up to the fountain. You get magic, and with it a bubble to blow: hold B, then let go.',
                    done: any({ flag: 'magic_power' }, OCARINA),
                    locationId: 'fairy_fountain',
                    pinId: 'act_r0_1',
                },
                {
                    id: 'bombers_code',
                    title: 'Win the Bombers’ hide-and-seek',
                    text: 'Their code opens the way to the Observatory, and it differs in every game, so note it down when you get it. In North Clock Town, burst the balloon with a bubble and talk to Jim, the boy in the red cap. You have until the next morning to catch his five friends: some hide here, the rest in East and West Clock Town, up on ledges too.',
                    done: thisCycle(any(BOMBERS_CODE_TOLD, TEAR_FELL), OCARINA),
                    locationId: 'north_clock_town',
                    pinId: 'act_r0_14',
                },
                {
                    id: 'telescope',
                    title: 'Look through the telescope',
                    text: 'Give the code to the boy guarding the alley in the north-east of East Clock Town. Follow the tunnel, burst the balloon at its end with a bubble and climb to the Observatory. Ask the professor for a look, aim at the Clock Tower’s roof and zoom in on the Skull Kid: a tear drops from the moon.',
                    done: thisCycle(TEAR_FELL, OCARINA),
                    locationId: 'east_clock_town',
                    pinId: 'ex_3',
                },
                {
                    id: 'moons_tear',
                    title: 'Pick up what fell',
                    text: 'Take the door out of the Observatory, on the telescope’s floor. The Moon’s Tear glows on the ground just outside, inside the fence.',
                    done: thisCycle(TEAR_TAKEN, OCARINA),
                    locationId: 'astral_observatory',
                    pinId: 'ex_2',
                },
                {
                    id: 'town_deed',
                    title: 'Trade the tear for the flower',
                    text: 'Go back through the tunnel to South Clock Town and step up to the Deku Flower below the Clock Tower. Its owner flies in: show the scrub the Moon’s Tear, and the deed and the flower are yours.',
                    done: thisCycle(TOWN_DEED_TRADED, OCARINA),
                    pinId: 'act_r0_0',
                    needs: ['moons_tear'],
                },
                {
                    id: 'first_midnight',
                    title: 'Wait for midnight on the last night',
                    text: 'The door high on the Clock Tower opens at midnight of the third night. To get there sooner, dance with a scarecrow, up in the Observatory or at West Clock Town’s Trading Post: each dance skips to the next dawn or dusk.',
                    done: thisCycle(any(CLOCK_TOWER_OPENED, at('clock_tower_rooftop')), OCARINA),
                    pinId: 'ex_9',
                },
                {
                    id: 'first_roof',
                    title: 'Fly up to the open door',
                    text: 'After midnight, dive into the flower you traded for and glide to the platform on the Clock Tower’s front. Climb to the open door. You have until six in the morning.',
                    done: thisCycle(at('clock_tower_rooftop'), OCARINA),
                    pinId: 'ex_9',
                },
                {
                    id: 'take_ocarina',
                    title: 'Knock the ocarina loose',
                    text: 'Blow a bubble at the Skull Kid as he floats over the roof: hold B until it is big, then let go. He drops your ocarina: walk over and take it.',
                    done: OCARINA,
                    locationId: 'clock_tower_rooftop',
                    pinId: 'ocarina',
                },
                {
                    id: 'first_song_of_time',
                    title: 'Turn back time',
                    text: 'Before the clock runs out, play the song you have just remembered on your ocarina: Right, A, Down, twice over. You wake on the First Day again. From now on this song is also how you save.',
                    /* learnt and played on the last night; on any other the clock has gone back */
                    done: any(has('song_healing'), {
                        all: [has('song_time'), { not: { difficulty: 'night_3' } }],
                    }),
                    locationId: 'clock_tower_rooftop',
                    needs: ['ocarina_of_time'],
                    pinId: 'step_first_song_of_time',
                },
            ],
        },
        {
            id: 'human_again',
            title: 'Back in the Clock Tower',
            revealWhen: OCARINA,
            locationId: 'clock_tower_interior',
            steps: [
                {
                    id: 'song_of_healing',
                    title: 'Show the salesman your ocarina',
                    text: 'Talk to the Happy Mask Salesman inside the Clock Tower and play the song he teaches you. It turns you back into yourself and leaves you a mask that makes you a Deku Scrub whenever you wear it.',
                    done: has('song_healing'),
                    needs: ['ocarina_of_time'],
                    pinId: 'act_r0_1',
                },
            ],
        },
        {
            id: 'to_the_swamp',
            title: 'South to the Swamp',
            revealWhen: any(has('song_healing'), ENTERED_SWAMP),
            locationId: 'southern_swamp',
            steps: [
                {
                    id: 'enter_swamp',
                    title: 'Go south to the swamp',
                    text: 'Follow the path south from Clock Town across Termina Field to the Southern Swamp. Short of time? The Song of Time’s notes in reverse make the clock run slower until you next go back.',
                    done: { any: [ENTERED_SWAMP, ...SWAMP_KNOWN] },
                    pinId: 'ex_2',
                    locationId: 'termina_field',
                },
                {
                    id: 'find_koume',
                    title: 'Find the missing boat guide',
                    text: 'Strike the Owl Statue here with your sword, to be able to come back to it. The boat hut is empty. Visit the potion shop deeper in the swamp, then enter the Woods of Mystery beside it and follow the monkey from glade to glade: she lies hurt on the ground. Talk to her.',
                    done: thisCycle(any(KOUME_FOUND, KOUME_POTION, KOUME_SAVED, PALACE_REACHED), SONATA, ODOLWA),
                    locationId: 'southern_swamp',
                    pinId: 'ex_8',
                },
                {
                    id: 'koume_potion',
                    title: 'Fetch a potion for the guide',
                    text: 'On the First Day, tell the witch at the potion shop’s counter what happened. On the Second and Third her shop is empty: she is in the Woods of Mystery, and talks to you only as yourself, not in a mask that changes you. The red potion costs nothing, and the first time the bottle is yours too; after that, bring an empty one.',
                    done: thisCycle(any(KOUME_POTION, KOUME_SAVED, PALACE_REACHED), SONATA, ODOLWA),
                    locationId: 'magic_hags_potion_shop',
                    pinId: 'act_r0_0',
                },
                {
                    id: 'save_koume',
                    title: 'Heal the boat guide',
                    text: 'Follow the monkey through the Woods of Mystery again and use the bottle in front of her. She flies home to her boats, and you keep the bottle.',
                    done: thisCycle(any(KOUME_SAVED, PALACE_REACHED), SONATA, ODOLWA),
                    locationId: 'southern_swamp',
                    pinId: 'ex_8',
                },
                {
                    id: 'deku_palace',
                    title: 'Take the boat to the palace',
                    text: 'Talk to the guide in the boat hut: the ride is free and clears the big Octorok out of the way. Get off at the Deku Palace, become a Deku Scrub so the guards let you in, walk straight on to the king’s chamber and talk to the king or the monkey tied up there.',
                    done: thisCycle(
                        any(at('deku_kings_chamber'), PALACE_REACHED),
                        SONATA,
                        ODOLWA,
                    ),
                    locationId: 'tourist_information',
                    needs: ['deku_mask'],
                    pinId: 'act_r0_0',
                },
                {
                    id: 'monkeys_song',
                    title: 'Reach the caged monkey',
                    text: 'Slip past the guards in the palace’s right-hand garden to the hole at its far end: get a Magic Bean there, the first one free, and fill your bottle with spring water. Outside the palace wall, over the lily pads, plant and water the bean and ride its leaf up. Glide through the upper gardens to the cell, then play the monkey’s song back as a Deku Scrub.',
                    done: SONATA,
                    locationId: 'deku_palace',
                    needs: ['deku_mask', 'ocarina_of_time'],
                    pinId: 'ex_3',
                },
                {
                    id: 'song_of_soaring',
                    title: 'Read the song on the stone',
                    text: 'Outside the palace, hop right over the first lily pad and keep right to a small island: the Deku Flower on it shoots you up into the cave above. Glide from tree to tree to the ledge where the owl waits, and read the stone behind it. Its song takes you to any Owl Statue you have struck.',
                    done: has('song_soaring'),
                    needs: ['deku_mask'],
                    pinId: 'act_r1_32',
                },
                {
                    id: 'raise_temple',
                    title: 'Wake the temple',
                    text: 'Past the stone, glide over the falls and go through to the lake. Climb the ramps, beat the Mad Scrubs for their flowers and glide to the platform in the middle. Strike the Owl Statue, then stand on the symbol as a Deku Scrub and play the monkey’s song. Little time left? Go back to the First Day first, then return by the statue and play it again.',
                    done: thisCycle(WOODFALL_RAISED, ODOLWA),
                    locationId: 'woodfall',
                    needs: ['deku_mask', 'song_sonata'],
                    pinId: 'act_r0_23',
                },
            ],
        },
        {
            id: 'swamp_temple',
            title: 'The Temple in the Swamp',
            revealWhen: any(SONATA, ENTERED_WOODFALL_TEMPLE, ODOLWA),
            locationId: 'woodfall_temple',
            steps: [
                {
                    id: 'woodfall_bow',
                    title: 'Win the temple’s weapon',
                    text: 'From the main hall, hop over the poison water to the east room for a small key, then open the west door. Carry fire on a Deku Stick to the torches and the web, light the three torches in the dark room upstairs, and glide over the moving flowers to the hall’s upper ledge. The switch there drops two ladders. Take the east door and beat the lizard behind the next one.',
                    done: has('heros_bow'),
                    needs: ['deku_mask', 'deku_stick'],
                    pinId: 'chest_27',
                },
                {
                    id: 'woodfall_boss_key',
                    title: 'Get the boss key',
                    text: 'If the main hall’s two ladders are gone, you can do without them: hop to its lower east door. In the room behind it, shoot the eye in the north ledge’s edge, across from the bow’s room: the flower on the water now goes up and down. Ride it up and glide to the north door, where a frog and a turtle fight as a pair. Knock the frog off the ceiling with an arrow; when it rides the turtle, burst out of a Deku Flower under them. The key is in the next room.',
                    done: bossKey(0, 'remains_odolwa'),
                    needs: ['heros_bow', 'deku_mask'],
                    pinId: 'chest_30',
                },
                {
                    id: 'woodfall_boss',
                    title: 'Reach the boss’s door',
                    text: 'If the main hall’s water is still poisoned, leave the east room by its upper west door and, from the ledge there, shoot an arrow through the lit torch at the one on the turning platform: the water clears. If the torch by the north door is out, light it the same way from that platform. Beyond the door, glide over the pillars to the big door.',
                    done: thisCycle(at('odolwas_lair'), ODOLWA),
                    needs: ['boss_key', 'heros_bow', 'deku_mask'],
                    pinId: 'ex_2',
                },
                {
                    id: 'woodfall_boss_fight',
                    title: 'Beat the temple’s boss',
                    text: 'Stun the boss with arrows, or drop Deku Nuts from the air, and strike while it is down.',
                    done: ODOLWA,
                    locationId: 'odolwas_lair',
                    needs: ['heros_bow', 'deku_mask'],
                    pinId: 'boss',
                },
            ],
        },
        {
            id: 'to_the_mountains',
            title: 'North to the Mountains',
            revealWhen: any(ODOLWA, ENTERED_MOUNTAIN_VILLAGE),
            locationId: 'mountain_village',
            steps: [
                {
                    id: 'bomb_bag',
                    title: 'Buy a Bomb Bag',
                    text: 'The Bomb Shop in West Clock Town never closes. Its bag costs 50 rupees and comes with 20 bombs in it. If the shop has a bigger bag instead, that one costs 90. You keep the bag for good. The big snowballs up north need a blast.',
                    /* the song keeps the bag, not what is in it */
                    done: { any: [has('bombs'), ENTERED_MOUNTAIN_VILLAGE, ...MOUNTAINS_KNOWN] },
                    locationId: 'bomb_shop',
                    pinId: 'act_r0_0',
                },
                {
                    id: 'enter_mountains',
                    title: 'Break through the ice',
                    text: 'Leave town by the north gate. Shoot down the icicle that hangs over the ice blocks on the northern path, then bomb the big snowballs in the pass beyond. If you have turned back time, your Bomb Bag is empty: the Bomb Shop sells more.',
                    done: { any: [ENTERED_MOUNTAIN_VILLAGE, ...MOUNTAINS_KNOWN] },
                    needs: ['heros_bow', 'bombs'],
                    pinId: 'ex_4',
                    locationId: 'termina_field',
                },
                {
                    id: 'lens_of_truth',
                    title: 'Cross where only feathers show',
                    text: 'Strike the Owl Statue in Mountain Village, then take the path right of the smithy to Goron Village. The owl there flies out over the drop, and each feather it leaves marks a step you can’t see. Follow them to the cave on the far side and open its chest.',
                    done: has('lens_of_truth'),
                    locationId: 'goron_village',
                    pinId: 'ex_4',
                },
                {
                    id: 'goron_mask',
                    title: 'Lay the Goron ghost to rest',
                    text: 'Look through the Lens of Truth outside the cave to see the ghost, and follow it back to Mountain Village. Over the icy pool the Lens shows a ladder up the cliff. Play the ghost your healing song in the grave up there: his spirit becomes a mask.',
                    done: has('goron_mask'),
                    locationId: 'goron_graveyard',
                    needs: ['lens_of_truth', 'song_healing'],
                    pinId: 'act_r0_4',
                },
                {
                    id: 'crying_child',
                    title: 'Hear why the child is crying',
                    text: 'In Goron Village, talk to the Goron standing out in the snow: he pounds the ground and the shrine’s door on the level below opens for a moment. Inside, go up the ramp and talk to the crying child as a Goron.',
                    done: any(HEARD_GORON_CHILD, { flag: 'lullaby_begun' }, has('song_goron_lullaby')),
                    locationId: 'goron_shrine',
                    needs: ['goron_mask'],
                    pinId: 'act_r0_21',
                },
                {
                    /* after the child, whom the elder asks about before he teaches anything: the water keeps for 60 seconds
                     * of play (Interface_StartBottleTimer). Fire Arrows thaw him as well */
                    id: 'hot_spring_water',
                    title: 'Bottle hot water at the Goron’s grave',
                    text: 'The child’s father is frozen, and hot water thaws him. In Mountain Village, climb the ladder over the icy pool that only the Lens shows, up to the Goron Graveyard. Pull the gravestone back as a Goron, step into the spring under it and dip an empty bottle: the one the witch’s potion came in will do. It is cold after a minute of play, so go straight on to him. He is closest on the Third Day, in Mountain Village itself.',
                    done: thisCycle(has('hot_spring_water'), has('fire_arrows'), { flag: 'lullaby_begun' }, has('song_goron_lullaby')),
                    locationId: 'goron_graveyard',
                    needs: ['goron_mask', 'lens_of_truth'],
                    pinId: 'act_r0_4',
                },
                {
                    id: 'frozen_elder',
                    title: 'Thaw the child’s father',
                    text: 'He is frozen in a huge snowball that moves every day: near Goron Village on the first, on the same path towards Mountain Village on the second, in Mountain Village itself on the third. Roll into it or punch it as a Goron, pour the hot spring water on the ice inside, and talk to him at once: he soon freezes again. He teaches you the start of a song. Water gone cold? The spring in the Goron Graveyard has more.',
                    done: any({ flag: 'lullaby_begun' }, has('song_goron_lullaby')),
                    locationId: 'path_to_goron_village',
                    needs: ['goron_mask', 'hot_spring_water'],
                    pinId: 'step_frozen_elder',
                },
                {
                    id: 'goron_lullaby',
                    title: 'Play the song to the child',
                    text: 'Return to the shrine and play the elder’s notes to the child as a Goron. He gives you the rest, and falls asleep.',
                    done: has('song_goron_lullaby'),
                    locationId: 'goron_shrine',
                    needs: ['goron_mask'],
                    pinId: 'act_r0_21',
                },
                {
                    id: 'sleeping_giant',
                    title: 'Quiet the wind on the path',
                    text: 'From Mountain Village, roll as a Goron up the snowy path: at full speed you jump the gaps. At the narrow bridge, strike the Owl Statue, then play the child’s song, still as a Goron. The huge Goron you can only see through the Lens nods off, the wind drops, and the way up is clear.',
                    done: thisCycle(BIGGORON_ASLEEP, GOHT),
                    locationId: 'snowhead',
                    needs: ['goron_mask', 'song_goron_lullaby'],
                    pinId: 'act_r0_39',
                },
            ],
        },
        {
            id: 'mountain_temple',
            title: 'The Temple in the Snow',
            revealWhen: any(has('song_goron_lullaby'), ENTERED_SNOWHEAD_TEMPLE, GOHT),
            locationId: 'snowhead_temple',
            steps: [
                {
                    id: 'snowhead_fire',
                    title: 'Win the arrows that melt ice',
                    text: 'Push the block in the entrance as a Goron. The way ahead is iced over, so take the east door and roll at full speed over the broken bridge to the big hall. Its yellow door has a small key behind stacked blocks, for the west door off the entrance. Bomb the cracked wall there, go up, and find another key under the snowball. Past the coloured switches, roll over both gaps to the wizard’s door. Hit it only when it stands still to cast.',
                    done: has('fire_arrows'),
                    needs: ['goron_mask', 'heros_bow', 'bombs'],
                    pinId: 'chest_27',
                },
                {
                    id: 'snowhead_boss_key',
                    title: 'Climb the hall to the boss key',
                    text: 'Melt the hall’s green door, light the three torches with Fire Arrows and pound the switch behind them: the pillar rises. If you are a small key short, tap Small Keys in Items to see which are left. Now climb the hall floor by floor, punching the ice slabs out of the pillar to lower it. At the top, glide from the flower to the east door and beat the wizard once more.',
                    done: bossKey(1, 'remains_goht'),
                    needs: ['fire_arrows', 'goron_mask', 'deku_mask'],
                    pinId: 'chest_30',
                },
                {
                    id: 'snowhead_boss',
                    title: 'Roll to the boss’s door',
                    text: 'The big door is over the gap at the top of the hall’s south stairs: a Goron at full roll clears it.',
                    done: thisCycle(at('gohts_lair'), GOHT),
                    needs: ['boss_key', 'goron_mask'],
                    pinId: 'ex_2',
                },
                {
                    id: 'snowhead_boss_fight',
                    title: 'Beat the temple’s boss',
                    text: 'Thaw it with a Fire Arrow, then chase it round the track as a Goron. Enough knocks to the legs bring it down: hit it then. Rolling burns magic, so break the green jars you pass.',
                    done: GOHT,
                    locationId: 'gohts_lair',
                    needs: ['fire_arrows', 'goron_mask'],
                    pinId: 'boss',
                },
            ],
        },
        {
            id: 'to_the_sea',
            title: 'West to the Sea',
            revealWhen: any(GOHT, ENTERED_GREAT_BAY_COAST),
            locationId: 'great_bay_coast',
            steps: [
                {
                    id: 'powder_keg',
                    title: 'Pass the powder keg test',
                    text: 'With spring in the mountains, enter the cave in the north-west of Goron Village as a Goron and talk to the giant Goron at the bottom. Take the keg he lights and carry it to the boulder outside the Goron racetrack, on the path between the villages, before it blows. Go back to him: he gives you one, and sells you more. If winter is back, melt the ice at the cave mouth with a Fire Arrow.',
                    done: any({ flag: 'powder_keg_held' }, has('song_epona')),
                    locationId: 'goron_village',
                    needs: ['goron_mask'],
                    pinId: 'act_r1_1',
                },
                {
                    id: 'eponas_song',
                    title: 'Find Epona on the ranch',
                    text: 'Early on the First Day, buy a keg as a Goron, from the Goron in the Bomb Shop or from the giant one. Set it by the boulder on Milk Road, south-west of town, and stand back: it blocks the ranch until the third day. Beyond it, talk to the girl with the bow at Romani Ranch as yourself before six in the evening and play her game. She teaches you to call Epona.',
                    done: has('song_epona'),
                    locationId: 'romani_ranch',
                    needs: ['goron_mask', 'powder_keg'],
                    pinId: 'act_r0_5',
                },
                {
                    id: 'enter_coast',
                    title: 'Ride over the western fences',
                    text: 'Outside the town walls, play Epona’s Song and mount. Ride west from Clock Town and jump the fences down to the sea.',
                    done: { any: [ENTERED_GREAT_BAY_COAST, ...COAST_KNOWN] },
                    needs: ['song_epona'],
                    pinId: 'ex_3',
                    locationId: 'termina_field',
                },
                {
                    id: 'zora_mask',
                    title: 'Help the wounded Zora',
                    text: 'Gulls circle over someone floating off the beach. Swim out, push him ashore, hear his story out, then heal him with your song. His mask lets you swim fast and walk on the seabed.',
                    done: has('zora_mask'),
                    needs: ['song_healing'],
                    pinId: 'act_r0_3',
                },
                {
                    id: 'hookshot',
                    title: 'Rob the pirates’ chest',
                    text: 'As a Zora, dive to the foot of the bay’s north wall and ram the skull boards second from the left. Behind them, pound the big switch as a Goron to clear the gate, and sneak through the pirates’ yard. Up in the main building, shoot the bees’ nest over their leader’s hall, then drop in and open the chest.',
                    done: has('hookshot'),
                    locationId: 'pirates_fortress_interior',
                    needs: ['zora_mask', 'goron_mask', 'heros_bow'],
                    pinId: 'chest_2',
                },
                {
                    id: 'fortress_eggs',
                    title: 'Bottle the pirates’ four eggs',
                    text: 'One is in the tank beside the chest: hook the plank above to get in. The other three are in tanks off the yard, each past a guarded room; the Hookshot takes you up to their doors. Each egg needs an empty bottle, so with fewer than four, empty them at the lab and come back.',
                    done: thisCycle(FORTRESS_EGGS_BOTTLED, EGGS_HATCHED, has('song_bossa_nova'), GYORG),
                    locationId: 'pirates_fortress_interior',
                    needs: ['hookshot', 'zora_mask'],
                    pinId: 'egg_s16',
                },
                {
                    id: 'pinnacle_eggs',
                    title: 'Bottle the three eggs in the rocks',
                    text: 'Photograph a pirate and show the picture to the fisherman on the coast: he gives you his seahorse. Let it out at Pinnacle Rock and follow it, or swim from signpost to signpost. In the pit, three of the sea snakes guard an egg each: kill them with the Zora’s electric shield.',
                    done: thisCycle(PINNACLE_EGGS_BOTTLED, EGGS_HATCHED, has('song_bossa_nova'), GYORG),
                    locationId: 'great_bay_coast',
                    needs: ['zora_mask', 'pictograph_box'],
                    pinId: 'ex_4',
                },
                {
                    id: 'eggs_to_lab',
                    title: 'Bring all seven eggs to the lab',
                    text: 'Four are in the Pirates’ Fortress and three in the snakes’ holes at Pinnacle Rock. Empty each bottle into the tank at the Marine Research Lab, the house on stilts in the bay, in the same three days: turning back time sends them home. With all seven in, they hatch and line up as notes.',
                    done: thisCycle(EGGS_HATCHED, has('song_bossa_nova'), GYORG),
                    locationId: 'great_bay_coast',
                    needs: ['zora_mask', 'hookshot'],
                    pinId: 'ex_8',
                },
                {
                    id: 'bossa_nova',
                    title: 'Learn the song the eggs spell',
                    text: 'By the tank, take out your instrument as a Zora and play the notes the little ones make.',
                    done: has('song_bossa_nova'),
                    locationId: 'marine_research_lab',
                    needs: ['zora_mask'],
                    pinId: 'act_r0_11',
                },
                {
                    id: 'wake_turtle',
                    title: 'Give the singer her voice back',
                    text: 'Lulu stands behind Zora Hall, looking out to sea. Play her the eggs’ song as a Zora: a giant turtle wakes. Take the mask off and hook a tree on its back, and it carries you to the temple. Strike the Owl Statue on the cape first.',
                    done: thisCycle(TURTLE_AWAKE, GYORG),
                    locationId: 'zora_cape',
                    needs: ['zora_mask', 'song_bossa_nova', 'hookshot'],
                    pinId: 'act_r0_20',
                },
            ],
        },
        {
            id: 'sea_temple',
            title: 'The Temple in the Bay',
            revealWhen: any(has('song_bossa_nova'), GYORG),
            locationId: 'great_bay_temple',
            steps: [
                {
                    id: 'great_bay_ice',
                    title: 'Win the arrows that freeze',
                    text: 'Turn the yellow valve deep in the waterwheel room, ride the lift and the water jet up, and go on to the whirlpool. Every tunnel leaves it by its coloured pipes. Swim down the red and green one and on along the red pipe for a small key, then take the lowest tunnel, climb the red pipe to the locked door, and hook the eyes off the monster on the ceiling.',
                    done: has('ice_arrows'),
                    needs: ['zora_mask', 'hookshot', 'heros_bow'],
                    pinId: 'chest_27',
                },
                {
                    id: 'great_bay_boss_key',
                    title: 'Get the boss key',
                    text: 'If no water jet lifts you up out of the waterwheel room, turn the yellow valve deep in it first. Where the lowest tunnel leads, freeze the Octorok and jump from it to the red valve. Back down the red and green tunnel, make ice steps to the south door, and freeze the jumping blob there to reach the next red valve. In the small key’s room, step over ice to the frozen passage, melt it with a Fire Arrow and beat the frog: freeze the blobs when they cling to the ceiling.',
                    done: bossKey(2, 'remains_gyorg'),
                    needs: ['ice_arrows', 'fire_arrows', 'zora_mask'],
                    pinId: 'chest_30',
                },
                {
                    id: 'great_bay_boss',
                    title: 'Reach the boss’s door',
                    text: 'If the whirlpool still runs the way it did when you first came, turn the last red valve in the waterwheel room, then the yellow one at the surface. Once it runs the other way, leave both alone: another push turns them back. Then come the three green valves: through the north door, past the seesaws, and up the pipe at the end of the all-green tunnel. The last sends up a jet to the big door.',
                    done: thisCycle(at('gyorgs_lair'), GYORG),
                    needs: ['boss_key', 'ice_arrows', 'fire_arrows', 'zora_mask', 'hookshot'],
                    pinId: 'ex_2',
                },
                {
                    id: 'great_bay_boss_fight',
                    title: 'Beat the temple’s boss',
                    text: 'Shoot the fish from the platform, then dive as a Zora and ram it with the electric shield while it is stunned.',
                    done: GYORG,
                    locationId: 'gyorgs_lair',
                    needs: ['heros_bow', 'zora_mask'],
                    pinId: 'boss',
                },
            ],
        },
        {
            id: 'to_the_canyon',
            title: 'East to the Canyon',
            revealWhen: any(GYORG, ENTERED_IKANA_GRAVEYARD),
            locationId: 'ikana_canyon',
            steps: [
                {
                    id: 'captains_hat',
                    title: 'Wake the giant skeleton',
                    text: 'Ride Epona east from Clock Town over the fences and turn north to the graveyard. Wake the huge skeleton at its top end with the Sonata of Awakening, then chase it: slow it with arrows, kill the small ones that bar the way, and beat it before it gets out. Open its chest.',
                    done: has('captains_hat'),
                    locationId: 'ikana_graveyard',
                    needs: ['song_epona', 'song_sonata', 'heros_bow'],
                    pinId: 'chest_0',
                },
                {
                    id: 'song_of_storms',
                    title: 'Give the skeletons an order',
                    text: 'On the first night, wear the Captain’s Hat and talk to the Stalchildren round a grave: tell them to open it. Down there, light the torches with Fire Arrows and beat the knight in armour. Read the grave behind the curtain for a song.',
                    done: has('song_storms'),
                    locationId: 'beneath_the_graveyard',
                    needs: ['captains_hat', 'fire_arrows'],
                    pinId: 'act_r2_0',
                },
                {
                    id: 'garos_mask',
                    title: 'Beat the Gormans in a race',
                    text: 'In daylight on any of the three days, ride Epona to the track off Milk Road and talk to the brothers from the saddle. A race costs 10 Rupees: win and they hand over a mask. If you have ridden along with Cremia’s milk cart, they are gone until you turn back time.',
                    done: has('garos_mask'),
                    locationId: 'gorman_track',
                    needs: ['song_epona'],
                    pinId: 'act_r0_1',
                },
                {
                    id: 'climb_canyon',
                    title: 'Climb into the canyon',
                    text: 'Where the road east forks, wear Garo’s Mask and talk to the hooded figure up on the ledge: a stump appears to hook. Further on, freeze the two Octoroks in the river with Ice Arrows and cross on them, then hook from stump to stump up the cliff. Strike the Owl Statue at the top.',
                    done: any(owlStruck(8), IKANA_SPRING_RESTORED, has('gibdo_mask'), has('mirror_shield'), has('song_elegy')),
                    needs: ['garos_mask', 'hookshot', 'ice_arrows'],
                    pinId: 'act_r0_57',
                },
                {
                    id: 'ikana_spring',
                    title: 'Bring the river back',
                    text: 'A ghost in the cave at the river’s source has stopped the water. Go in as far as the pool, and answer his deadly tune with the Song of Storms before it drains your hearts.',
                    done: thisCycle(IKANA_SPRING_RESTORED, has('gibdo_mask')),
                    needs: ['song_storms'],
                    pinId: 'act_r1_2',
                },
                {
                    id: 'gibdo_mask',
                    title: 'Heal the man in the music house',
                    text: 'The water turns the wheel and the music drives the mummies off. Keep out of sight until the girl comes out to look at the river, then slip in through the door behind her. Downstairs, play your healing song when something comes out of the cupboard.',
                    done: has('gibdo_mask'),
                    locationId: 'music_box_house',
                    needs: ['song_healing'],
                    pinId: 'act_r0_2',
                },
                {
                    id: 'mirror_shield',
                    title: 'Trade your way through the well',
                    text: 'Each mummy in the well wants one thing for its door: wear the Gibdo Mask to hear it. Right-hand door: 5 Magic Beans, sold in the hole in the Deku Palace’s garden. Beyond it, give the fish first, which empties a bottle, then 10 Deku Nuts, then 10 bombs, and catch the Big Poe. The fish’s door takes the Poe, then milk: a cow gives a bottle of it for Epona’s Song. Doors stay open for these three days. Light all four torches at the end with Fire Arrows for the chest.',
                    done: has('mirror_shield'),
                    locationId: 'beneath_the_well',
                    needs: ['gibdo_mask', 'fire_arrows', 'heros_bow', 'magic_beans', 'deku_nut', 'bombs'],
                    pinId: 'chest_27',
                },
                {
                    id: 'elegy',
                    title: 'Beat the king in the castle',
                    text: 'At the well’s end, turn its light on the sun block to come up in the castle. After a Song of Time, use the front gate instead: a floor switch there lets in light for its sun block. Go through and over the roof, and set a powder keg on the cracked patch: light falls into the hall, for you to turn on the block. Burn the king’s curtains with Fire Arrows, fell him and his guards, and shine light on them while they lie there. He teaches you a song.',
                    done: has('song_elegy'),
                    locationId: 'ancient_castle_of_ikana',
                    needs: ['mirror_shield', 'fire_arrows', 'gibdo_mask', 'goron_mask', 'deku_mask', 'powder_keg'],
                    pinId: 'ex_7',
                },
                {
                    id: 'climb_stone_tower',
                    title: 'Climb the tower of blocks',
                    text: 'Hook your way up from the canyon’s north end. On each floor switch play the Elegy of Emptiness: it leaves a statue of the form you are in to hold it down, one for each form, but the Deku’s is too light. Three held switches line up the blocks to cross. At the top, strike the Owl Statue.',
                    done: any(owlStruck(9), ENTERED_STONE_TOWER_TEMPLE, has('light_arrows'), TWINMOLD),
                    locationId: 'stone_tower',
                    needs: ['song_elegy', 'hookshot', 'goron_mask', 'zora_mask'],
                    pinId: 'act_r0_36',
                },
            ],
        },
        {
            id: 'tower_temple',
            title: 'The Temple Above the Canyon',
            revealWhen: any(has('song_elegy'), ENTERED_STONE_TOWER_TEMPLE, TWINMOLD),
            locationId: 'stone_tower_temple',
            steps: [
                {
                    id: 'light_arrows',
                    title: 'Win the arrows of light',
                    text: 'From the entrance hall’s upper level, go left. Hold the four switches with statues and a crate. In the basement, wake the stone statues as a Goron and let them blow up for a key; bomb the marked floor and turn light on the sun blocks with the Mirror Shield. Swim the flooded room for another key, light the mirrors beyond it, and as a Deku Scrub ride the updraughts across. Dodge the swordsman’s charge and strike when he has missed.',
                    done: has('light_arrows'),
                    needs: ['mirror_shield', 'song_elegy', 'goron_mask', 'zora_mask', 'deku_mask', 'bombs'],
                    pinId: 'chest_27',
                },
                {
                    id: 'turn_tower',
                    title: 'Turn the tower upside down',
                    text: 'Go outside. Hold the switch on the right with a statue to move the middle block aside, then shoot the red gem behind it with a Light Arrow. Cross the floating islands to the door. Turning back time or soaring away turns it upright again.',
                    done: thisCycle(TOWER_TURNED, TWINMOLD),
                    locationId: 'stone_tower',
                    needs: ['light_arrows', 'song_elegy'],
                    pinId: 'tower_turns',
                },
                {
                    id: 'stone_tower_boss_key',
                    title: 'Get the boss key upside down',
                    text: 'Take the right-hand bridge, burn the sun block with a Light Arrow and ride the updraughts as a Deku Scrub. Two rooms on have a red gem: shoot it to flip the room, as often as you need, to wade the lava and slide the block home. Beat the wizard, hold the floor switch with a statue to reach the key in the fire, and go on to the reaper: scatter his bats with a Light Arrow, then use your sword.',
                    done: bossKey(3, 'remains_twinmold'),
                    locationId: 'stone_tower_temple_inverted',
                    needs: ['light_arrows', 'song_elegy', 'deku_mask', 'goron_mask', 'hookshot'],
                    pinId: 'chest_30',
                },
                {
                    id: 'giants_mask',
                    title: 'Hook the chest on the ceiling',
                    text: 'On the small ledge in the corner of the entrance hall, shoot the stone statue with a Light Arrow and stand on the switch it guarded: a chest appears upside down. Soar back to the entrance and hook it to reach the door above. Beat the one-eyed statue on the bridge with arrows for a mask made for the boss.',
                    done: has('giants_mask'),
                    locationId: 'stone_tower_temple_inverted',
                    needs: ['light_arrows', 'hookshot', 'heros_bow'],
                    pinId: 'chest_26',
                },
                {
                    id: 'stone_tower_boss',
                    title: 'Hook your way up to the boss',
                    text: 'If no chest hangs by the door above the entrance hall, clear the statue off the small corner ledge with a Light Arrow, stand on the switch there and soar back to the entrance. Hook up to that door. Past the bridge where the mask was, hook the chest that hangs there to get up to the big door. If there is none yet, hit the crystal switch with the Hookshot and it appears. Jump into the pit.',
                    done: thisCycle(at('twinmolds_lair'), TWINMOLD),
                    locationId: 'stone_tower_temple_inverted',
                    needs: ['boss_key', 'hookshot', 'light_arrows'],
                    pinId: 'ex_2',
                },
                {
                    id: 'stone_tower_boss_fight',
                    title: 'Beat the temple’s boss',
                    text: 'In the Giant’s Mask, use your sword on either end of them. Out of magic? The ruins hold some. Or use arrows from the middle platform.',
                    done: TWINMOLD,
                    locationId: 'twinmolds_lair',
                    needs: ['giants_mask'],
                    pinId: 'boss',
                },
            ],
        },
        {
            id: 'the_last_night',
            title: 'One Last Night',
            revealWhen: { all: ALL_REMAINS.map(has) },
            locationId: 'clock_tower_rooftop',
            steps: [
                {
                    id: 'last_midnight',
                    title: 'Be in town at midnight',
                    text: 'Stock up on arrows, magic and bottled fairies. Then be in South Clock Town at midnight of the third night: the way to the roof opens as it did before. The Song of Double Time gets you there sooner.',
                    /* the tower opens every last night: a done step would show this chapter on the first */
                    done: thisCycle(
                        { all: [...ALL_REMAINS.map(has), any(CLOCK_TOWER_OPENED, GIANTS_CALLED)] },
                        LAST_FIGHT_WON,
                    ),
                    locationId: 'south_clock_town',
                    needs: ALL_REMAINS,
                    pinId: 'ex_9',
                },
                {
                    id: 'call_giants',
                    title: 'Call the four you freed',
                    text: 'Glide or climb to the roof as before. Facing the Skull Kid, play the Oath to Order. The four Giants catch the moon, and you are drawn up into it.',
                    done: thisCycle(GIANTS_CALLED, LAST_FIGHT_WON),
                    needs: ['song_oath', ...ALL_REMAINS],
                    locationId: 'clock_tower_rooftop',
                    pinId: 'step_call_giants',
                },
                {
                    id: 'moon_field',
                    title: 'Speak to the lone child',
                    text: 'On the moon, walk to the great tree. The child in Majora’s Mask sits alone at its foot: say you will play. The other four ask for your masks and send you through trials first; you can skip them.',
                    done: any(at('majoras_lair'), LAST_FIGHT_WON),
                    locationId: 'the_moon',
                    pinId: 'act_r0_0',
                },
                {
                    id: 'last_fight',
                    title: 'End it',
                    text: 'There are three fights in a row. Shoot the flying mask in the back, then finish it with your sword. Arrows and quick cuts stop the dancer that follows. Keep your shield up against the last one’s whips, stun it with a Light Arrow, and strike.',
                    done: LAST_FIGHT_WON,
                    locationId: 'majoras_lair',
                    needs: ['heros_bow', 'light_arrows'],
                    pinId: 'boss',
                },
            ],
        },
    ],
});

/** When a chapter may be named: a side quest that begins in it is named with it (MM-95). */
export function getChapterReveal(id: string): Condition {
    const reveal = walkthrough.chapters.find(c => c.id === id)?.revealWhen;
    guard(reveal, `the chapter ${id} has no reveal`);
    return reveal;
}
