import type { Condition, Walkthrough } from '@gameslate/sdk';
import { closedByTheirEnds } from '../../zelda/chapter-ends.js';
import { ootEventChkInf, ootInfTable, ootSwitchSetBy } from '../../zelda/live.js';
import { BIG_WEB_SWITCH, DEKU_TREE_LOWER_STEPS, DODONGO_STEPS, JABU_JABU_STEPS } from './dungeon-steps/child-dungeons.js';
import { FIRE_TEMPLE_STEPS } from './dungeon-steps/fire-temple.js';
import { FOREST_TEMPLE_STEPS } from './dungeon-steps/forest-temple.js';
import { SHADOW_TEMPLE_STEPS } from './dungeon-steps/shadow-temple.js';
import { SPIRIT_ADULT_STEPS, SPIRIT_CHILD_STEPS } from './dungeon-steps/spirit-temple.js';
import { WATER_TEMPLE_STEPS } from './dungeon-steps/water-temple.js';
import { AT_THE_COLLAPSE, beenInside, bossMet, GANON_BEATEN, GREAT_FAIRY_MET, SAGES_AWAKE, TIME_SKIPPED } from './reveals.js';

/* the dungeons each of an adult's chapters goes through, by scene */
const FIRE_TEMPLE = 4;
const WATER_TEMPLE = 5;
const SPIRIT_TEMPLE = 6;
const SHADOW_TEMPLE = 7;
const BOTTOM_OF_THE_WELL = 8;
const ICE_CAVERN = 9;
const DEKU_TREE = 0;
const DODONGOS_CAVERN = 1;
const JABU_JABU = 2;

/* what the save keeps of the smaller turns (ship 9.1.2's line, the same flags in 9.3.3 and on the cartridge) */
const BIG_WEB_BROKEN = ootSwitchSetBy(DEKU_TREE, BIG_WEB_SWITCH);
const GOHMA_MET = ootEventChkInf(0x70); // z_boss_goma.c:935, or timesaver_hook_handlers.cpp:1140 with her scene skipped
const TALON_HOME = ootEventChkInf(0x14); // he has run off to the ranch (z_en_ta.c:470); 0x13 is only awake
const LETTER_SHOWN = ootInfTable(0x76); // the guard has read it (z_en_heishi2.c:546, z_actor.c:5951)
const WATERFALL_SUNG_OPEN = ootEventChkInf(0x39); // the lullaby at the waterfall (z_en_okarina_tag.c:249)
const DOMAIN_ENTERED = ootEventChkInf(0xa4); // by the river's door, its scene skipped or not (z_demo.c:65, 2201)
const JABU_FED = ootEventChkInf(0x3a); // z_en_jj.c:225
const DOOR_OF_TIME_OPEN = ootEventChkInf(0x4b); // z_demo_kankyo.c:417, or timesaver_hook_handlers.cpp:675; the song itself comes with the ocarina
const BRIDGE_BUILT = ootEventChkInf(0x4d); // z_bg_gjyo_bridge.c:106

/*
 * A step resting on one moment's flag is ticked by what can only come after it too (OOT-178): a setting of the
 * port's can pass the moment by. Two do, in 9.1.2 and 9.3.3: "Skip Feeding Jabu-Jabu" opens him with no fish given,
 * and the Sleeping Waterfall set to "Never" is open with no song played (timesaver_hook_handlers.cpp:959 and 1023;
 * 9.3.3's 1004 and 1054). Each of these holds what the later ones do.
 */
const any = (...of: Condition[]): Condition => ({ any: of });
const TREE_OPEN = any({ flag: 'showed_mido' }, beenInside(DEKU_TREE));
const CAVERN_OPEN = any({ flag: 'dodongo_opened' }, beenInside(DODONGOS_CAVERN));
const BRACELET = ['gorons_bracelet', 'silver_gauntlets', 'golden_gauntlets'].map(has => ({ has }));
const JABU_OPEN = any(JABU_FED, beenInside(JABU_JABU), { has: 'boomerang' }, { flag: 'jabu_clear' });
const KING_ZORA_MOVED = any({ flag: 'king_zora_moved' }, JABU_OPEN);
const BARRIER_DOWN = any({ flag: 'ganons_tower_barrier_dispelled' }, { flag: 'ganons_tower_boss_key' });
const FIRE_ARROW_TRIALS = ['forest', 'spirit', 'shadow'].map(t => ({ flag: `${t}_trial_clear` }));
const TRIALS = ['forest', 'water', 'spirit', 'shadow', 'fire', 'light'].map(t => ({ flag: `${t}_trial_clear` }));

/*
 * The story in chapters: enough to get unstuck, and room by room in the dungeons of dungeon-steps/. Our own words, cut from the
 * master in the git-ignored private/oot/master.md and checked with `gameslate-plugin overlap`.
 * A step's pin is a chest pin, `chest_<flag>` on that scene's map: the flag is SoH's own location
 * table's (location_list.cpp) for the vanilla chest. Every step has a `done` (OOT-177): what the save doesn't
 * keep is told in the step that it does. Only Ganondorf and the escape go by the place, as the save sends Link
 * back before them.
 */
export const walkthrough: Walkthrough = closedByTheirEnds({
    chapters: [
        {
            id: 'kokiri_forest',
            title: 'Kokiri Forest',
            locationId: 'kokiri_forest',
            steps: [
                {
                    id: 'kokiri_sword',
                    title: 'Find the Kokiri Sword',
                    text: 'Past the fenced training hill, crawl through the hole at the back. Duck into a side gap while the boulder rolls by, then follow it round to the chest.',
                    done: { has: 'kokiri_sword' },
                    pinId: 'chest_0',
                },
                {
                    id: 'deku_shield',
                    title: 'Buy the Deku Shield',
                    text: 'It costs 40 rupees at the shop by the water. Cut grass, check behind houses, hop the stepping stones and open the chests in Mido’s house to raise it, then equip the shield.',
                    /* the shield can burn: once Mido lets you by, it's served its purpose */
                    done: any({ has: 'deku_shield' }, TREE_OPEN),
                    locationId: 'kokiri_shop',
                    pinId: 'act_r0_0',
                },
                {
                    id: 'show_mido',
                    title: 'Show Mido you’re ready',
                    text: 'With sword and shield equipped, talk to him where he blocks the path to the Great Deku Tree.',
                    done: TREE_OPEN,
                    needs: ['kokiri_sword', 'deku_shield'],
                    pinId: 'act_r0_17',
                },
            ],
        },
        {
            id: 'deku_tree',
            title: 'Inside the Deku Tree',
            locationId: 'deku_tree',
            steps: [
                {
                    id: 'slingshot',
                    title: 'Climb to the Fairy Slingshot',
                    text: 'Climb the central hall and follow the ledge to the second-level door. Bounce the scrub’s nuts back with your shield, then jump across by the platform in the middle (or drop down and climb the vines) to the chest. The platform crumbles under you, so don’t stop on it. You need a Deku Stick further down: the withered plants on the path outside drop them.',
                    done: { has: 'slingshot' },
                    pinId: 'chest_1',
                },
                {
                    id: 'web_drop',
                    title: 'Drop through the web',
                    text: 'To get out of the Slingshot’s room, shoot the ladder over the door you came in by: it drops. In the central hall, shoot the wall spiders off the vines and climb to the top. Then jump off towards the centre of the big web on the ground floor: it breaks and drops you into the basement.',
                    done: any(BIG_WEB_BROKEN, GOHMA_MET, { flag: 'deku_tree_clear' }),
                    needs: ['slingshot'],
                    pinId: 'step_web_drop',
                },
                ...DEKU_TREE_LOWER_STEPS,
                {
                    id: 'gohma',
                    revealWhen: bossMet('slingshot'),
                    title: 'Defeat Queen Gohma',
                    text: 'Look up as you enter. When her eye turns red, a slingshot shot brings her down; strike while she’s stunned.',
                    done: { flag: 'deku_tree_clear' },
                    needs: ['slingshot'],
                    locationId: 'deku_tree_boss',
                    pinId: 'boss',
                },
            ],
        },
        {
            id: 'hyrule_castle',
            title: 'To Hyrule Castle',
            locationId: 'hyrule_castle',
            steps: [
                {
                    id: 'fairy_ocarina',
                    title: 'Say goodbye to Saria',
                    text: 'She waits on the bridge at the village exit with a parting gift: the Fairy Ocarina.',
                    done: { any: [{ has: 'ocarina_fairy' }, { has: 'ocarina_time' }] },
                    locationId: 'kokiri_forest',
                    pinId: 'ex_3',
                },
                {
                    id: 'malon_egg',
                    title: 'Get the egg from Malon',
                    text: 'Cross Hyrule Field north to Castle Town (the drawbridge rises at night) and take the path up to the castle. Malon waits by the gate with an egg that hatches by morning.',
                    done: {
                        any: [
                            { has: 'weird_egg' },
                            { has: 'cucco_child' },
                            { flag: 'zeldas_letter_obtained' },
                        ],
                    },
                    pinId: 'act_r0_14',
                },
                {
                    id: 'into_grounds',
                    title: 'Wake Talon',
                    text: 'He sleeps by the crates beside the castle. Show him the hatched Cucco and he runs home, out of your way.',
                    done: { any: [TALON_HOME, { flag: 'zeldas_letter_obtained' }] },
                    needs: ['cucco_child'],
                    pinId: 'act_r0_4',
                },
                {
                    id: 'zeldas_letter',
                    title: 'Sneak past the guards to Zelda',
                    text: 'Climb the crates Talon slept by, drop into the moat and swim to the hole in the castle wall. Stay out of each guard’s sight in the courtyard; being spotted sends you back. Zelda is in the garden beyond.',
                    done: { flag: 'zeldas_letter_obtained' },
                    locationId: 'castle_courtyard_zelda',
                    pinId: 'act_r0_6',
                },
                {
                    id: 'lullaby',
                    /* the song's own Ref gate: the title names it */
                    revealWhen: { has: 'song_lullaby' },
                    title: 'Learn Zelda’s Lullaby',
                    text: 'Impa teaches it as she sees you out of the castle.',
                    done: { has: 'song_lullaby' },
                },
            ],
        },
        {
            id: 'death_mountain',
            title: 'Kakariko and Death Mountain',
            locationId: 'kakariko_village',
            steps: [
                {
                    id: 'mountain_gate',
                    title: 'Get past the mountain gate',
                    text: 'Kakariko is east of Castle Town. Show Zelda’s letter to the guard at the village’s Death Mountain path.',
                    done: { any: [LETTER_SHOWN, ...BRACELET, CAVERN_OPEN] },
                    needs: ['zeldas_letter'],
                    pinId: 'act_r0_7',
                },
                {
                    id: 'saria_song',
                    /* the song's own Ref gate: the title names it */
                    revealWhen: { has: 'song_saria' },
                    title: 'Learn Saria’s Song',
                    text: 'Darunia, the Goron leader, is in no mood to talk. Go back to the Lost Woods and follow the music to the Sacred Forest Meadow; Saria teaches her song on the stump at the far end.',
                    done: { has: 'song_saria' },
                    locationId: 'sacred_forest_meadow',
                    pinId: 'act_r0_23',
                },
                {
                    id: 'gorons_bracelet',
                    title: 'Cheer up Darunia',
                    text: 'His door is on Goron City’s lowest floor and opens to Zelda’s Lullaby. Play Saria’s Song to him for the Goron’s Bracelet, which lets you pick Bomb Flowers.',
                    done: { any: BRACELET },
                    needs: ['song_lullaby', 'song_saria'],
                    locationId: 'goron_city',
                    pinId: 'act_r1_2',
                },
                {
                    id: 'open_cavern',
                    title: 'Blast open Dodongo’s Cavern',
                    text: 'On the trail, pick the Bomb Flower above the sealed cave mouth and drop it beside the rock.',
                    done: CAVERN_OPEN,
                    needs: ['gorons_bracelet'],
                    locationId: 'death_mountain_trail',
                    pinId: 'ex_4',
                },
            ],
        },
        {
            id: 'dodongos_cavern',
            /* not the place's bare name, which would keep back the way in until this chapter (OOT-104) */
            title: 'Inside Dodongo’s Cavern',
            locationId: 'dodongos_cavern',
            steps: [
                ...DODONGO_STEPS,
            ],
        },
        {
            id: 'jabu_jabu',
            title: 'Zora’s Domain and Jabu-Jabu',
            locationId: 'zoras_domain',
            steps: [
                {
                    id: 'zora_waterfall',
                    title: 'Open the way to Zora’s Domain',
                    text: 'Follow the river east from Hyrule Field; bombs clear its boulders. At the waterfall, play Zelda’s Lullaby from the platform in front of it.',
                    done: any(WATERFALL_SUNG_OPEN, DOMAIN_ENTERED, KING_ZORA_MOVED),
                    needs: ['bombs', 'song_lullaby'],
                    locationId: 'zoras_river',
                    pinId: 'ex_3',
                },
                {
                    id: 'silver_scale',
                    title: 'Win the diving game',
                    text: 'The Zora above the Domain’s waterfall asks 20 rupees a go: jump down and pick up everything he throws in before the time is up. You win the Silver Scale, to dive deeper.',
                    done: any({ has: 'silver_scale' }, { has: 'golden_scale' }, { has: 'rutos_letter' }, KING_ZORA_MOVED),
                    pinId: 'act_r0_8',
                },
                {
                    id: 'rutos_letter',
                    title: 'Find the letter in a bottle',
                    text: 'It lies underwater at Lake Hylia, south of the field. The Silver Scale takes you deep enough, and also through a short cut between the lake and the Domain, under the water.',
                    done: any({ has: 'rutos_letter' }, KING_ZORA_MOVED),
                    needs: ['silver_scale'],
                    locationId: 'lake_hylia',
                    pinId: 'letter',
                },
                {
                    id: 'king_zora',
                    title: 'Show King Zora the letter',
                    text: 'He moves aside for Zora’s Fountain and you keep the empty bottle.',
                    done: KING_ZORA_MOVED,
                    needs: ['rutos_letter'],
                    pinId: 'act_r0_1',
                },
                {
                    id: 'feed_jabu',
                    title: 'Give Lord Jabu-Jabu a fish',
                    text: 'Catch one in the bottle at the shallow pool on the Domain’s lower level, then let it go in front of the great fish at the Fountain.',
                    done: JABU_OPEN,
                    needs: ['bottle'],
                    locationId: 'zoras_fountain',
                    pinId: 'ex_2',
                },
                ...JABU_JABU_STEPS,
            ],
        },
        {
            id: 'temple_of_time',
            title: 'The Temple of Time',
            locationId: 'temple_of_time',
            steps: [
                {
                    id: 'ocarina_of_time',
                    title: 'Catch Zelda’s ocarina',
                    text: 'Back at the drawbridge with three stones, Zelda flees past you and throws the Ocarina of Time into the moat. Dive for it.',
                    done: { any: [{ has: 'ocarina_time' }, { has: 'master_sword' }] },
                    locationId: 'hyrule_field',
                    pinId: 'ex_8',
                },
                {
                    id: 'door_of_time',
                    title: 'Open the Door of Time',
                    text: 'In the Temple of Time, play the Song of Time at the altar. The door behind it opens.',
                    done: any(DOOR_OF_TIME_OPEN, { has: 'master_sword' }),
                    needs: ['ocarina_time', 'song_time', 'kokiri_emerald', 'goron_ruby', 'zora_sapphire'],
                    locationId: 'temple_of_time',
                    pinId: 'step_door_of_time',
                },
                {
                    id: 'master_sword',
                    revealWhen: TIME_SKIPPED,
                    title: 'Draw the Master Sword',
                    text: 'Pull it free and you wake seven years later. Returning the sword to its pedestal makes you a child again, for places only a child can reach.',
                    done: { has: 'master_sword' },
                    locationId: 'temple_of_time_exterior',
                    pinId: 'ex_2',
                },
            ],
        },
        {
            id: 'forest_temple',
            revealWhen: TIME_SKIPPED,
            title: 'The Forest Temple',
            locationId: 'forest_temple',
            steps: [
                {
                    id: 'hookshot',
                    title: 'Win the Hookshot',
                    text: 'The gravekeeper’s grave at the back of Kakariko’s graveyard opens now. Race his ghost down the tunnel; keep up and the chest at the end is yours.',
                    done: { any: [{ has: 'hookshot' }, { has: 'longshot' }] },
                    pinId: 'chest_0',
                    locationId: 'windmill_dampes_grave',
                },
                {
                    id: 'minuet',
                    /* the song's own Ref gate: the title names it */
                    revealWhen: { has: 'song_minuet' },
                    title: 'Learn the Minuet of Forest',
                    text: 'Slip past the Moblins in the Sacred Forest Meadow’s maze. Sheik teaches the song at the top; Hookshot up the tree branch to the temple.',
                    done: { has: 'song_minuet' },
                    needs: ['hookshot'],
                    locationId: 'sacred_forest_meadow',
                    pinId: 'ex_2',
                },
                ...FOREST_TEMPLE_STEPS,
            ],
        },
        {
            id: 'fire_temple',
            revealWhen: beenInside(FIRE_TEMPLE),
            title: 'The Fire Temple',
            locationId: 'fire_temple',
            steps: [
                {
                    /* it can be done without, and a Like Like eats it: what the temple gives passes it by (OOT-179) */
                    id: 'goron_tunic',
                    title: 'Get the Goron Tunic',
                    text: 'The last Goron rolling round the city is Darunia’s son. Stop him with a bomb and he gives you the tunic.',
                    done: any({ has: 'goron_tunic' }, { has: 'megaton_hammer' }),
                    needs: ['bombs'],
                    locationId: 'goron_city',
                    pinId: 'act_r3_rolling_goron',
                },
                {
                    id: 'bolero',
                    /* the song's own Ref gate: the title names it */
                    revealWhen: { has: 'song_bolero' },
                    title: 'Learn the Bolero of Fire',
                    text: 'Through Darunia’s room into the crater; Sheik teaches the song by the broken bridge. Hookshot across to the temple.',
                    done: { has: 'song_bolero' },
                    needs: ['goron_tunic', 'hookshot'],
                    locationId: 'death_mountain_crater',
                    pinId: 'ex_3',
                },
                ...FIRE_TEMPLE_STEPS,
            ],
        },
        {
            id: 'water_temple',
            revealWhen: beenInside(ICE_CAVERN, WATER_TEMPLE),
            title: 'The Ice Cavern and the Water Temple',
            locationId: 'water_temple',
            steps: [
                {
                    id: 'iron_boots',
                    title: 'Brave the Ice Cavern',
                    text: 'Cross the ice floes of Zora’s Fountain. Fill a bottle with Blue Fire to melt red ice. Sheik and the Iron Boots wait at the end.',
                    done: any({ has: 'iron_boots' }, { has: 'longshot' }),
                    pinId: 'chest_2',
                    locationId: 'ice_cavern',
                    needs: ['bottle'],
                },
                {
                    id: 'zora_tunic',
                    title: 'Thaw King Zora',
                    text: 'Pour Blue Fire on his ice and he gives you the Zora Tunic, for breathing underwater. None left? The blue flames in the Ice Cavern fill a bottle again.',
                    done: any({ has: 'zora_tunic' }, { has: 'longshot' }),
                    locationId: 'zoras_domain',
                    pinId: 'act_r0_1',
                    needs: ['blue_fire'],
                },
                {
                    id: 'water_level',
                    title: 'Sink to the temple in the lake',
                    text: 'Walk off Lake Hylia’s island in the Iron Boots: the way in is on the lake’s floor, in the last of its water. Hook the crystal over the gate to open it.',
                    done: { any: [beenInside(WATER_TEMPLE), { has: 'longshot' }] },
                    needs: ['iron_boots', 'zora_tunic', 'hookshot'],
                    locationId: 'lake_hylia',
                    pinId: 'ex_3',
                },
                ...WATER_TEMPLE_STEPS,
            ],
        },
        {
            id: 'shadow_temple',
            revealWhen: beenInside(BOTTOM_OF_THE_WELL, SHADOW_TEMPLE),
            title: 'Kakariko’s well and the Shadow Temple',
            locationId: 'shadow_temple',
            steps: [
                {
                    id: 'nocturne',
                    /* the song's own Ref gate: the title names it */
                    revealWhen: { has: 'song_nocturne' },
                    title: 'Learn the Nocturne of Shadow',
                    text: 'Walk into Kakariko Village from Hyrule Field: it is burning, and Sheik teaches it there. It warps you to the ledge outside the temple.',
                    done: { has: 'song_nocturne' },
                    locationId: 'hyrule_field',
                    pinId: 'ex_2',
                },
                {
                    id: 'song_of_storms',
                    /* the song's own Ref gate: the title names it */
                    revealWhen: { has: 'song_storms' },
                    title: 'Learn the Song of Storms',
                    text: 'As an adult, the man at the windmill’s organ plays it at you. Play it back.',
                    done: { has: 'song_storms' },
                    locationId: 'windmill_dampes_grave',
                    pinId: 'act_r6_4',
                },
                {
                    id: 'lens_of_truth',
                    title: 'Find the Lens of Truth, as a child',
                    text: 'Play the Song of Storms inside the windmill as a child to drain the well in Kakariko, and climb in. The wall ahead, by the skeleton, isn’t there: walk through it. The passage behind runs round a middle room full of hidden holes. Follow it to the crest at the north end and play Zelda’s Lullaby: the water sinks. Go back to the pool by the way in, now empty, drop down and crawl through the hole in its side. Behind the door, let one of the white hands grab you: a creature comes up. Slash its head when it bends down. The Lens is in its chest.',
                    done: { has: 'lens_of_truth' },
                    pinId: 'chest_3',
                    locationId: 'bottom_of_the_well',
                    needs: ['song_storms', 'song_lullaby'],
                },
                {
                    id: 'magic_meter',
                    title: 'Get magic from the mountain’s peak',
                    text: 'The Shadow Temple can’t be opened without magic. Climb to the top of Death Mountain, bomb the wall up there and play Zelda’s Lullaby on the crest inside.',
                    /* the fairy who gives the spell gives none before it (z_bg_dy_yoseizo.c) */
                    done: any({ flag: 'magic_acquired' }, { has: 'dins_fire' }),
                    locationId: 'death_mountain_trail',
                    pinId: 'ex_5',
                    needs: ['bombs', 'song_lullaby'],
                },
                {
                    id: 'dins_fire',
                    /* the spell's own Ref gate: the title names it */
                    revealWhen: GREAT_FAIRY_MET,
                    title: 'As a child: Din’s Fire',
                    text: 'On the road to Hyrule Castle, before the castle gate, bomb the boulder at the dead end. Crawl in and play Zelda’s Lullaby on the crest: this spell lights the Shadow Temple’s way in.',
                    /* not the Hover Boots: a Fire Arrow can light the way in to them, but not to the boss key */
                    done: { has: 'dins_fire' },
                    locationId: 'hyrule_castle',
                    pinId: 'ex_3',
                    needs: ['bombs', 'song_lullaby'],
                },
                ...SHADOW_TEMPLE_STEPS,
            ],
        },
        {
            id: 'spirit_temple',
            revealWhen: beenInside(SPIRIT_TEMPLE),
            title: 'Gerudo Fortress and the Spirit Temple',
            locationId: 'spirit_temple',
            steps: [
                {
                    id: 'gerudo_card',
                    title: 'Free the four carpenters',
                    text: 'Jump the broken valley bridge on Epona, or Longshot it. In the fortress, avoid or knock out the guards and beat the one at each cell; the Gerudo then give you their card.',
                    done: { has: 'gerudo_card' },
                    locationId: 'gerudo_valley',
                    pinId: 'ex_4',
                },
                {
                    id: 'requiem',
                    title: 'Cross the wasteland; learn the Requiem',
                    text: 'Longshot over the sand river, follow the flags, and use the Lens at the stone hut to see your guide. At the colossus, step into the temple: as you come back out, Sheik teaches the Requiem of Spirit.',
                    done: { has: 'song_requiem' },
                    needs: ['gerudo_card', 'longshot', 'lens_of_truth'],
                    locationId: 'desert_colossus',
                    pinId: 'ex_2',
                },
                ...SPIRIT_CHILD_STEPS,
                ...SPIRIT_ADULT_STEPS,
            ],
        },
        {
            id: 'ganons_castle',
            revealWhen: SAGES_AWAKE,
            title: 'Ganon’s Castle',
            locationId: 'inside_ganons_castle',
            steps: [
                {
                    id: 'light_arrows',
                    title: 'Receive the Light Arrows',
                    text: 'With six medallions, Sheik waits in the temple where the sword was.',
                    done: { has: 'light_arrows' },
                    locationId: 'temple_of_time',
                    pinId: 'act_r0_5',
                },
                {
                    id: 'fire_arrows',
                    title: 'Shoot the sun for the Fire Arrows',
                    text: 'The castle’s trials need them. On the small island at Lake Hylia, over the Water Temple, stand by the stone at dawn and shoot an arrow at the rising sun.',
                    /* the bridge and three of the trials do without them: only these three done, or all, says they are no longer needed */
                    done: any({ has: 'fire_arrows' }, { all: FIRE_ARROW_TRIALS }, BARRIER_DOWN),
                    locationId: 'lake_hylia',
                    pinId: 'sunrise_spot',
                    needs: ['fairy_bow'],
                },
                {
                    id: 'rainbow_bridge',
                    title: 'Stock up, then raise the bridge',
                    text: 'Where Hyrule Castle stood there is a drop: walk up and the Sages bridge it with light. Bring bottled fairies and Blue Potion (Kakariko, behind the potion shop), which fills hearts and magic together. A hidden room under the hall’s entrance has more.',
                    done: { any: [BRIDGE_BUILT, ...TRIALS, BARRIER_DOWN] },
                    locationId: 'outside_ganons_castle',
                    pinId: 'ex_2',
                },
                {
                    id: 'forest_trial',
                    title: 'Forest trial (green door)',
                    text: 'Light the four torches together (Din’s Fire does it at once) and the one over the door with a Fire Arrow. In the next room, take five silver rupees between fans that push you about: a floor switch low down by the far door raises a target to hook back up to. Every trial ends with a Light Arrow into the orb.',
                    done: any({ flag: 'forest_trial_clear' }, BARRIER_DOWN),
                    needs: ['dins_fire', 'fire_arrows', 'hookshot', 'light_arrows'],
                    pinId: 'trial_forest',
                },
                {
                    id: 'water_trial',
                    title: 'Water trial',
                    text: 'In the first room, beat both Freezards, or the door stays barred. Then bottle Blue Fire and melt the red ice on the door. Fill the bottle again before you go on; the chests here are no help. In the next room, push the far ice block south, then west: it fills the hole. Push the near one south, over the first, then east, then north to the wall. Climb it, melt the red ice up there and hammer the switch. Ice block stuck? Go out and in, and the room and its clock start afresh.',
                    done: any({ flag: 'water_trial_clear' }, BARRIER_DOWN),
                    needs: ['bottle', 'megaton_hammer', 'light_arrows'],
                    pinId: 'trial_water',
                },
                {
                    id: 'spirit_trial',
                    title: 'Spirit trial (orange door)',
                    text: 'Silver rupees among spike traps: bomb the Beamos, push the statues. A Bombchu sent up through the gap in the bars hits the switch. Burn the ceiling web with a Fire Arrow and aim the light with the Mirror Shield at the sun just right of your way in.',
                    done: any({ flag: 'spirit_trial_clear' }, BARRIER_DOWN),
                    needs: ['mirror_shield', 'fire_arrows', 'bombs', 'light_arrows'],
                    pinId: 'trial_spirit',
                },
                {
                    id: 'shadow_trial',
                    title: 'Shadow trial',
                    text: 'A fall sends you back to the start. A Fire Arrow at a torch raises platforms while it burns; the Lens shows the hidden ones. The Golden Gauntlets’ chest drops when you hit a switch. The Lens finds the switch left of the end door; hammer it.',
                    done: any({ flag: 'shadow_trial_clear' }, BARRIER_DOWN),
                    pinId: 'trial_shadow',
                    needs: ['fire_arrows', 'lens_of_truth', 'megaton_hammer', 'light_arrows'],
                },
                {
                    id: 'fire_trial',
                    title: 'Fire trial',
                    text: 'Goron Tunic on. Silver rupees over lava, on platforms that sink under you unless you wear the Hover Boots. Lift the pillar off one with the Golden Gauntlets, then Longshot back to the exit, boots off.',
                    done: any({ flag: 'fire_trial_clear' }, BARRIER_DOWN),
                    needs: ['goron_tunic', 'hover_boots', 'golden_gauntlets', 'longshot', 'light_arrows'],
                    pinId: 'trial_fire',
                },
                {
                    id: 'light_trial',
                    title: 'Light trial (behind the great pillar)',
                    text: 'Lift the hall’s pillar and go in behind it. Beat the bats and the spider you can’t see (Lens): the chest in the middle has a Small Key, and half of the others are ice traps. Spend it at the west door. Zelda’s Lullaby on the crest drops a chest with another, for the next door. Take the five silver rupees among the rolling boulders; for the one in the air, hook up to the target over it. The room after that looks like a dead end: the Lens shows a false wall in the west.',
                    done: any({ flag: 'light_trial_clear' }, BARRIER_DOWN),
                    needs: ['golden_gauntlets', 'lens_of_truth', 'song_lullaby', 'hookshot', 'light_arrows'],
                    pinId: 'trial_light',
                },
                {
                    id: 'last_barrier',
                    title: 'The last barrier falls',
                    text: 'With all six trials done, the Sages bring down the barrier before the tower.',
                    done: BARRIER_DOWN,
                    pinId: 'ex_2',
                },
                {
                    id: 'tower',
                    title: 'Climb the tower',
                    text: 'Dinolfos; two Stalfos to beat close together for the boss key; two Iron Knuckles. Save before the last staircase: from Ganondorf on, a game over brings you back there.',
                    done: { flag: 'ganons_tower_boss_key' },
                    locationId: 'ganons_tower',
                    pinId: 'chest_11',
                },
                {
                    id: 'ganondorf',
                    title: 'Defeat Ganondorf',
                    text: 'Bat his energy back with your sword; when it hits him, a Light Arrow, then a jump attack.',
                    done: { any: [AT_THE_COLLAPSE, GANON_BEATEN] },
                    needs: ['light_arrows'],
                    locationId: 'ganondorf_boss',
                    pinId: 'boss',
                },
                {
                    id: 'escape',
                    revealWhen: AT_THE_COLLAPSE,
                    title: 'Escape with Zelda',
                    text: 'You have three minutes. Only Zelda can open the gates, so don’t lose her. Where fire traps her, the two Stalfos must go down close together.',
                    done: { any: [{ at: 'ganon_boss' }, GANON_BEATEN] },
                    /* the first way down; the one on each leg after it is marked with it (OOT-203) */
                    locationId: 'ganons_tower_exterior',
                    pinId: 'ex_1',
                },
                {
                    id: 'ganon',
                    revealWhen: AT_THE_COLLAPSE,
                    title: 'Defeat Ganon',
                    text: 'He knocks the Master Sword away: use Biggoron’s Sword or the Hammer. A Light Arrow to the face drops his tail; get behind and hit it. When he falls, fetch the Master Sword. The final blow, with Zelda holding him, needs it.',
                    done: GANON_BEATEN,
                    needs: ['light_arrows'],
                    locationId: 'ganon_boss',
                    pinId: 'boss',
                },
            ],
        },
    ],
});
