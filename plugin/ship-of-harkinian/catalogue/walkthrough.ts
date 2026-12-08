import type { Walkthrough } from '@gameslate/sdk';

/*
 * The story in chapters: enough to get unstuck, not a full route. Our own words, cut from the
 * master in the git-ignored private/oot/master.md and checked with `gameslate-plugin overlap`.
 * A step's pin is a chest pin, `chest_<flag>` on that scene's map: the flag is SoH's own location
 * table's (location_list.cpp) for the vanilla chest. Steps with no state to read have no `done`.
 */
export const walkthrough: Walkthrough = {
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
                    done: { any: [{ has: 'deku_shield' }, { flag: 'showed_mido' }] },
                },
                {
                    id: 'show_mido',
                    title: 'Show Mido you’re ready',
                    text: 'With sword and shield equipped, talk to him where he blocks the path to the Great Deku Tree. Keep the Deku Sticks the withered plants drop on the way.',
                    done: { flag: 'showed_mido' },
                    needs: ['kokiri_sword', 'deku_shield'],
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
                    text: 'Climb the central hall and follow the ledge to the second-level door. Bounce the scrub’s nuts back with your shield, then cross on the platform that crumbles behind you.',
                    done: { has: 'slingshot' },
                    pinId: 'chest_1',
                },
                {
                    id: 'web_drop',
                    title: 'Drop through the web',
                    text: 'Shoot the wall spiders off the vines and climb to the top. Then jump off towards the centre of the big web on the ground floor: it breaks and drops you into the basement.',
                    needs: ['slingshot'],
                },
                {
                    id: 'basement',
                    title: 'Find the way down to the boss',
                    text: 'Burn webs with a Deku Stick lit at a torch, shoot the eye over the door, and dive for the switch that stops the spikes. The scrub in the basement tells you the order to hit its three brothers: middle, right, left.',
                    needs: ['slingshot', 'deku_stick'],
                },
                {
                    id: 'gohma',
                    title: 'Defeat Queen Gohma',
                    text: 'Look up as you enter. When her eye turns red, a slingshot shot brings her down; strike while she’s stunned.',
                    done: { flag: 'deku_tree_clear' },
                    needs: ['slingshot'],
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
                },
                {
                    id: 'into_grounds',
                    title: 'Slip into the castle grounds',
                    text: 'Wake Talon, asleep by the crates, with the hatched Cucco. Climb the crates, drop into the moat and swim to the hole in the castle wall.',
                    needs: ['cucco_child'],
                },
                {
                    id: 'zeldas_letter',
                    title: 'Sneak past the guards to Zelda',
                    text: 'Stay out of each guard’s sight in the courtyard; being spotted sends you back. Zelda is in the garden beyond.',
                    done: { flag: 'zeldas_letter_obtained' },
                },
                {
                    id: 'lullaby',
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
                    needs: ['zeldas_letter'],
                },
                {
                    id: 'saria_song',
                    title: 'Learn Saria’s Song',
                    text: 'Darunia, the Goron leader, is in no mood to talk. Go back to the Lost Woods and follow the music to the Sacred Forest Meadow; Saria teaches her song on the stump at the far end.',
                    done: { has: 'song_saria' },
                },
                {
                    id: 'gorons_bracelet',
                    title: 'Cheer up Darunia',
                    text: 'His door is on Goron City’s lowest floor and opens to Zelda’s Lullaby. Play Saria’s Song to him for the Goron’s Bracelet, which lets you pick Bomb Flowers.',
                    done: {
                        any: [
                            { has: 'gorons_bracelet' },
                            { has: 'silver_gauntlets' },
                            { has: 'golden_gauntlets' },
                        ],
                    },
                    needs: ['song_lullaby', 'song_saria'],
                },
                {
                    id: 'open_cavern',
                    title: 'Blast open Dodongo’s Cavern',
                    text: 'On the trail, pick the Bomb Flower above the sealed cave mouth and drop it beside the rock.',
                    done: { flag: 'dodongo_opened' },
                    needs: ['gorons_bracelet'],
                },
            ],
        },
        {
            id: 'dodongos_cavern',
            title: 'Dodongo’s Cavern',
            locationId: 'dodongos_cavern',
            steps: [
                {
                    id: 'bomb_bag',
                    title: 'Find the Bomb Bag',
                    text: 'Bomb Flowers open the way until then. Late on, past the eye switches that put out fire barriers, you come out above the spike-trap room: the chest is on that ledge.',
                    done: { has: 'bombs' },
                    pinId: 'chest_4',
                },
                {
                    id: 'skull_eyes',
                    title: 'Light the giant skull’s eyes',
                    text: 'From the bridge over the huge Dodongo skull, drop a bomb into each eye hole. Its jaw opens onto the way down.',
                    needs: ['bombs'],
                },
                {
                    id: 'king_dodongo',
                    title: 'Defeat King Dodongo',
                    text: 'When he inhales, throw a bomb into his mouth, then slash him while he’s stunned. Stay clear when he rolls.',
                    done: { flag: 'dodongo_clear' },
                    needs: ['bombs'],
                },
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
                    needs: ['bombs', 'song_lullaby'],
                },
                {
                    id: 'rutos_letter',
                    title: 'Find the letter in a bottle',
                    text: 'It lies underwater at Lake Hylia, south of the field: lock on to the glint near the shore and dive. The Silver Scale from the Domain’s diving game opens a swim-through shortcut.',
                    done: { any: [{ has: 'rutos_letter' }, { flag: 'king_zora_moved' }] },
                },
                {
                    id: 'king_zora',
                    title: 'Show King Zora the letter',
                    text: 'He moves aside for Zora’s Fountain and you keep the empty bottle.',
                    done: { flag: 'king_zora_moved' },
                    needs: ['rutos_letter'],
                },
                {
                    id: 'feed_jabu',
                    title: 'Give Lord Jabu-Jabu a fish',
                    text: 'Catch one in the bottle at the shallow pool on the Domain’s lower level, then let it go in front of the great fish at the Fountain.',
                    needs: ['bottle'],
                },
                {
                    id: 'boomerang',
                    title: 'Carry Ruto to the Boomerang',
                    text: 'Princess Ruto won’t leave without her stone. Carry her through (set her down on switches); the Boomerang cuts tentacles and stuns.',
                    done: { has: 'boomerang' },
                    pinId: 'chest_1',
                    locationId: 'jabu_jabu',
                },
                {
                    id: 'barinade',
                    title: 'Defeat Barinade',
                    text: 'Cut the cords to the ceiling with the Boomerang, then knock out the jellyfish around it, then strike its body while it’s stunned.',
                    done: { flag: 'jabu_clear' },
                    needs: ['boomerang'],
                },
            ],
        },
    ],
};
