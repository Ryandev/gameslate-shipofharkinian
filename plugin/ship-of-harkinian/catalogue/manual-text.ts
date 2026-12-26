import type { ControlsText } from '../../zelda/manual.js';
import { usually } from '../../zelda/modern-pad.js';

/* The Ref page’s manual sections (backstory, the story so far, people, how to play), in our own words, cut from the git-ignored private/oot/master.md and checked with `gameslate-plugin overlap`. Wiring (reveals) is in manual.ts. */
export interface ManualText {
    title: string;
    summary: string;
    notes: string[];
}
export interface PersonText {
    summary: string;
    where: string;
    notes?: string[];
}

export const BACKSTORY_TEXT: Array<{ id: string } & ManualText> = [
    {
        id: 'hyrule_legend',
        title: 'The old legend',
        summary: 'Hyrule was made by goddesses, who left behind a relic of great power.',
        notes: [
            'Hyrule’s people tell of three goddesses who made the land. The relic they left, the Triforce, is three golden triangles, and its power answers to whoever lays hands on it, good or bad.',
        ],
    },
    {
        id: 'kokiri',
        title: 'The Kokiri',
        summary: 'A forest village of children, each with a fairy, watched over by a giant tree.',
        notes: [
            'Deep in the woods lives a people who never grow up. The Great Deku Tree, the ancient guardian of the forest, raises them, and each child is paired with a fairy partner from birth.',
        ],
    },
    {
        id: 'the_boy',
        title: 'A boy with no fairy',
        summary: 'The odd one out in the village, troubled by the same nightmare.',
        notes: [
            'Link is the only child in the village with no partner. Night after night he dreams of a stormy castle gate, a girl fleeing on horseback and a dark rider giving chase.',
            'The story starts on the morning a fairy is sent to fetch him.',
        ],
    },
];

export const STORY_TEXT: Record<string, ManualText> = {
    kokiri_forest: {
        title: 'A fairy at last',
        summary: 'A fairy wakes the boy from a bad dream, and a jealous guard bars the path.',
        notes: [
            'Navi has come to take you to the Great Deku Tree. Saria is thrilled that you finally have a fairy, but Mido is sour about it and refuses to let you pass.',
            'He will only step aside once you carry a sword and a shield, so the village is where you start.',
        ],
    },
    deku_tree: {
        title: 'A curse in the roots',
        summary: 'A great tree is sick with a curse and needs a boy and his fairy to enter.',
        notes: [
            'Mido grumbled and let you by. The Great Deku Tree is gravely ill: an evil has crept inside him, and he cannot drive it out himself.',
            'He asks you and Navi to enter through his mouth and put an end to it.',
        ],
    },
    hyrule_castle: {
        title: 'Leaving home',
        summary: 'The curse is lifted, but too late, and the boy must leave the forest.',
        notes: [
            'The curse is broken, but the Great Deku Tree’s fate was already sealed. Before he dies he tells of a wicked man from the desert who wanted power, and hands you Kokiri’s Emerald to keep it safe.',
            'Saria waits at the bridge with her Fairy Ocarina as a keepsake. Your road now leads to Hyrule Castle and the princess.',
        ],
    },
    death_mountain: {
        title: 'A secret and a stone',
        summary: 'A princess shares a secret and sends the boy after a second stone.',
        notes: [
            'Zelda knew you from a dream. She let you in on the Sacred Realm, home of the Triforce. Its entrance is the Door of Time, inside the Temple of Time, and it stays shut until you bring the Ocarina of Time and three Spiritual Stones. She also pointed out Ganondorf, the man from her dream.',
            'Impa taught you Zelda’s Lullaby. The Gorons hold the next stone, up Death Mountain past Kakariko Village, where a guard wants proof of royal permission.',
        ],
    },
    dodongos_cavern: {
        title: 'Hungry rock-eaters',
        summary: 'A starving mountain folk lost their food supply to a sealed-up cave.',
        notes: [
            'Saria’s Song cheered Darunia up, and he gave you the Goron’s Bracelet. A Bomb Flower dropped by the boulder has opened the way into Dodongo’s Cavern.',
            'The Gorons eat rock, and the best rock comes from this cave, which Ganondorf sealed. The Goron’s Ruby is his price for lifting the boulder. Monsters now fill the cave, so the Gorons are going hungry.',
        ],
    },
    jabu_jabu: {
        title: 'The missing princess',
        summary: 'The river folk’s princess has vanished, and the way to their holy place is shut.',
        notes: [
            'The cave is clear, and Darunia has handed over the Goron’s Ruby, your second Spiritual Stone. The last one belongs to the Zoras, who live up the river.',
            'Play Zelda’s Lullaby at the waterfall to enter Zora’s Domain. King Zora says Princess Ruto is lost. A letter in a bottle at Lake Hylia says she is inside Lord Jabu-Jabu, and the king will let you reach him once he has read it.',
        ],
    },
    temple_of_time: {
        title: 'Trouble at the gates',
        summary: 'With all the stones in hand, the boy hurries back to a city that feels wrong.',
        notes: [
            'Ruto handed over Zora’s Sapphire, so you now hold all three Spiritual Stones. Only the Ocarina of Time is missing.',
            'On your way home from Zora’s River, Navi senses that something is wrong at the castle. Saria says the same when you play her song. Storm clouds are gathering over Castle Town, and its drawbridge has been raised.',
        ],
    },
    forest_temple: {
        title: 'A hero wakes',
        summary: 'The world has changed while you slept, and a friend calls for help.',
        notes: [
            'Pulling the Master Sword set Ganondorf’s plan in motion: he entered the Sacred Realm behind you. You woke in the Chamber of the Sages. Rauru, the Sage of Light, explained that seven years have gone by. Back in the Temple of Time a stranger named Sheik was waiting.',
            'Kokiri Forest is overrun and the children hide indoors. Mido lets you into the Lost Woods once you play Saria’s Song, and her answer tells you she is stuck in the Forest Temple and wants your help.',
        ],
    },
    fire_temple: {
        title: 'Smoke over the peak',
        summary: 'A mountain burns red, and its people have disappeared.',
        notes: [
            'Phantom Ganon is beaten and the spirit of the Forest Temple is free: Saria awakens as the Sage of the Forest. Sheik teaches you a new song that takes you back to the temple where the sword rests.',
            'Death Mountain now glows red under a sky of ash, and Goron City stands almost empty. Ganondorf has taken the Gorons prisoner and locked them away in the Fire Temple.',
        ],
    },
    water_temple: {
        title: 'Winter comes early',
        summary: 'A cold wind blows from the river folk’s home, and the lake has run dry.',
        notes: [
            'Volvagia is beaten, and Darunia awakens as the Sage of Fire. The mountain calms.',
            'Now a freezing wind blows out of Zora’s Domain, which has iced over: King Zora and the shop door are locked in odd red ice. Lake Hylia has drained, and Sheik is ready to teach a song that takes you there.',
        ],
    },
    shadow_temple: {
        title: 'A burning village',
        summary: 'Flames fill a quiet town and something foul slips away from its well.',
        notes: [
            'Morpha is beaten and the lake refills: Ruto awakens as the Sage of Water.',
            'Kakariko Village is on fire. Sheik stands by the well, which has been hiding a terrible evil. It breaks free, throws him aside, and flees to the Shadow Temple behind the graveyard.',
        ],
    },
    spirit_temple: {
        title: 'The desert beyond',
        summary: 'The last stronghold lies across dunes, past thieves who guard the way.',
        notes: [
            'Bongo Bongo is beaten, and Impa awakens as the Sage of Shadow.',
            'Only one temple remains. Ganondorf has taken over the Spirit Temple, which the Gerudo once built to honour a sand goddess. To reach it you must cross Gerudo Valley, where the bridge is broken, then the Gerudo Fortress and the Haunted Wasteland.',
        ],
    },
    ganons_castle: {
        title: 'Face to face',
        summary: 'A friend’s secret comes out, and a castle rises where a palace once stood.',
        notes: [
            'Twinrova is beaten and Nabooru awakens as the Sage of Spirit. Back at the Master Sword’s temple, Sheik shows who he really is: Princess Zelda, the seventh Sage, meant to lead the other six.',
            'Ganondorf seizes her and tells you to come to his castle, which stands on the ground the royal castle once held. The Sages build a bridge of light to reach it.',
        ],
    },
};

export const PEOPLE_TEXT: Record<string, PersonText> = {
    navi: {
        summary: 'A fairy sent to guide the boy, who points out targets and gives hints.',
        where: 'Kokiri Forest, at the very start',
        notes: [
            'She flies to whatever you can lock onto, and speaks up about blocks, switches and things hidden under water.',
        ],
    },
    saria: {
        summary: 'The boy’s childhood friend, delighted that he has finally been given a fairy.',
        where: 'Kokiri Forest, outside your house',
        notes: ['She loves music and plays her ocarina on a tree stump in a quiet meadow deep in the Lost Woods.'],
    },
    mido: {
        summary: 'A jealous Kokiri who guards the path to the great tree.',
        where: 'Kokiri Forest, on the path to the Deku Tree',
        notes: ['He grudgingly keeps his word and lets you pass once you carry a sword and a shield.'],
    },
    great_deku_tree: {
        summary: 'The giant tree who guards the forest and looks after the Kokiri.',
        where: 'Kokiri Forest, past the guarded path',
        notes: ['The Kokiri look to him like a father. He asks you to go inside him and lift a curse.'],
    },
    kaepora_gaebora: {
        summary: 'A large owl who turns up with advice, and sometimes a ride.',
        where: 'Hyrule Field, the first time you step into it',
        notes: [
            'He stops you at the edge of new regions, such as Zora’s River, to explain things, and now and then lifts you on his talons.',
        ],
    },
    malon_and_talon: {
        summary: 'A ranch girl and her father, who loves a nap.',
        where: 'Outside Hyrule Castle: Malon on the path, Talon asleep by crates past the moat',
        notes: [
            'Malon gives you an egg to wake her father with, once it hatches. Their home, Lon Lon Ranch, sits in the middle of Hyrule Field, and Malon will teach you a song there.',
        ],
    },
    ingo: {
        summary: 'A ranch hand who has an eye on profit.',
        where: 'Lon Lon Ranch, in the middle of Hyrule Field',
    },
    princess_zelda: {
        summary: 'The young princess of Hyrule, who keeps a secret and saw you in a dream.',
        where: 'The castle courtyard, at a window across the garden',
        notes: [
            'She recognises you as a Kokiri, then shares what she knows of the Sacred Realm and the Door of Time, and gives you a letter.',
        ],
    },
    impa: {
        summary: 'The princess’s Sheikah guardian, who teaches you your first melody.',
        where: 'Hyrule Castle, by the princess',
        notes: ['The melody she teaches opens doors marked with the royal crest.'],
    },
    ganondorf: {
        summary: 'The princess is sure he means harm, though her father trusts his oath.',
        where: 'Hyrule Castle, glimpsed through a window',
        notes: [
            'The Gerudo thieves are his people, and their hideout sits across a gorge reached from Hyrule Field’s western side.',
        ],
    },
    happy_mask_salesman: {
        summary: 'The keeper of the mask shop in the market.',
        where: 'Hyrule Castle Town market',
    },
    dampe: {
        summary: 'The gravekeeper, who works at night among the graves.',
        where: 'Kakariko Village’s graveyard, outside his shack',
        notes: [
            'In the evening hours of the game clock (18:00 to 21:00) he digs for you along a set path for 10 rupees a hole.',
        ],
    },
    darunia: {
        summary: 'The Goron chief, shut in his room in a sour mood.',
        where: 'Goron City, the room on the bottom floor',
        notes: [
            'A mat with the royal crest lies before his door. Play the lullaby on it to enter. Music is what lifts his spirits.',
        ],
    },
    ruto_and_king_zora: {
        summary: 'The Zora princess who has vanished, and the king who rules her people.',
        where: 'King Zora in Zora’s Domain; Ruto inside Lord Jabu-Jabu',
        notes: [
            'The king will not let you into Zora’s Fountain until he has read the letter you find in a bottle at Lake Hylia. Ruto is in a bad mood and will only follow you if you carry her.',
        ],
    },
    sheik: {
        summary: 'A stranger who turns up before each temple to teach a song.',
        where: 'The Temple of Time, as you wake',
        notes: ['He vanishes in a flash from a Deku Nut, but he returns before every new temple.'],
    },
    rauru: {
        summary: 'The Sage of Light, an age-old keeper of the Triforce.',
        where: 'The Chamber of the Sages, reached by drawing the Master Sword',
    },
    nabooru: {
        summary: 'A Gerudo woman who asks for the boy’s help in a race for a treasure.',
        where: 'The Spirit Temple, on the stairs inside the entrance',
        notes: ['She wants the temple’s gauntlets before Ganondorf gets them, and sends you through a crawlspace to fetch them.'],
    },
};

export const HOW_TO_PLAY_TEXT: Array<{ id: string } & ControlsText> = [
    {
        id: 'controls',
        title: 'The buttons',
        summary: 'These are the N64’s button names; Ship of Harkinian maps them to your pad. Each says where it usually is there.',
        rows: [
            { label: 'Control stick', detail: `Walk or run; run at a gap and Link jumps on his own. ${usually('stick')}`, buttons: ['stick'], short: 'Walk or run' },
            { label: 'A', detail: `Talk, open, grab, climb: it does what the on-screen prompt says. ${usually('A')}`, buttons: ['A'], short: 'Talk, open, grab, climb' },
            { label: 'B', detail: `Swing your sword. ${usually('B')}`, buttons: ['B'], short: 'Swing your sword' },
            { label: 'Z', detail: `Lock onto a person or enemy; the camera follows. ${usually('Z')}`, buttons: ['Z'], short: 'Lock on' },
            { label: 'R', detail: `Raise your shield. Keep it up to crouch behind it. ${usually('R')}`, buttons: ['R'], short: 'Raise your shield' },
            {
                label: 'C-Left, C-Down and C-Right',
                detail: `Each holds an item you choose in the menu: slingshot, bombs, ocarina. ${usually('items')}`,
                buttons: ['cleft', 'cdown', 'cright'],
                short: 'Use an item',
            },
            { label: 'C-Up', detail: `Hear Navi out when she calls; at other times, look around through Link’s eyes. ${usually('cup')}`, buttons: ['cup'], short: 'Navi, or look around' },
            { label: 'Start', detail: `Open the menu: items, equipment, map and songs. ${usually('start')}`, buttons: ['start'], short: 'Open the menu' },
            { label: 'L', detail: `Show or hide the small map in the corner. ${usually('L')}`, buttons: ['L'], short: 'Small map on or off' },
        ],
    },
    {
        id: 'moves',
        title: 'Moves',
        summary: 'A few moves to practise before the first dungeon.',
        rows: [
            { label: 'Roll', detail: 'A while running rolls you forward; with a lit Deku Stick it can set a web alight.', buttons: ['A'], when: ['running'] },
            { label: 'Jump', detail: 'Run toward a ledge’s edge and Link leaps by himself.' },
            { label: 'Jump attack', detail: 'Hold Z to lock on, then A with your sword out to strike while jumping.', buttons: ['A'], with: ['Z'], when: ['in battle'] },
            { label: 'Backflip', detail: 'Hold Z to lock on, tilt back and press A to leap away from danger.', buttons: ['A'], with: ['Z'], when: ['with a direction'] },
            { label: 'Side-hop', detail: 'Hold Z to lock on, tilt sideways and press A to circle a foe.', buttons: ['A'], with: ['Z'], when: ['with a direction'] },
            { label: 'Spin attack', detail: 'Hold B, then let go: a wide sweep with your sword, which a Great Fairy can power up.', buttons: ['B'], when: ['held'] },
            { label: 'Stab from cover', detail: 'Hold R and press B: a quick jab with the shield still up. It takes a shield that fits you.', buttons: ['B'], with: ['R'] },
            { label: 'Put your sword away', detail: 'A while you stand still.', buttons: ['A'], when: ['standing still'] },
            { label: 'Climb', detail: 'Vines and ladders: walk up to them and climb. A lets you drop off.', buttons: ['A'], when: ['at the right spot'], short: 'Drop off a ladder' },
            { label: 'Swim', detail: 'Wade into deep water to swim, and press A to dive for things you spot below. Keep it down to go deeper.', buttons: ['A'], when: ['in water'], short: 'Dive' },
            {
                label: 'Push and pull',
                detail: 'Face a block and keep A down, then push or pull it with the stick. Navi explains it.',
                buttons: ['A'],
                when: ['at the right spot'],
                short: 'Grip a block',
            },
        ],
    },
    {
        id: 'ocarina',
        title: 'The ocarina',
        summary: 'Once you hold one, songs are learned from people and played on it.',
        rows: [
            { label: 'Play it', detail: 'Put the ocarina in one of your three item places, take it out, then play notes with A and the C buttons.', buttons: ['A', 'C'], also: ['the ocarina out'], short: 'Play a note' },
            { label: 'Raise a note', detail: 'Hold R while you play one. No song you’re taught needs it.', buttons: ['R'], when: ['held'], also: ['the ocarina out'] },
            { label: 'Lower a note', detail: 'Hold Z while you play one. No song you’re taught needs it.', buttons: ['Z'], when: ['held'], also: ['the ocarina out'] },
            { label: 'Learn songs', detail: 'People you meet teach songs: take your ocarina out to learn them.' },
            { label: 'Marked spots', detail: 'A crest or symbol on the floor wants a song played on it.' },
        ],
    },
];
