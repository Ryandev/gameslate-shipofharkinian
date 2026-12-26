import type { ReferenceEntry } from '@gameslate/sdk';
import type { ControlsText } from '../../zelda/manual.js';
import { usually } from '../../zelda/modern-pad.js';

/* The Ref page's manual sections (backstory, the story so far, people, items, how to play), in our own words, cut from the git-ignored private/mm/master.md and checked with `gameslate-plugin overlap`. Wiring (reveals) is in manual.ts. */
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
export interface ItemText {
    summary: string;
    where: string;
    /** what getting it takes: a sentence, then items by id */
    needsText?: string;
    needs?: string[];
    /** the pin of who gives it, or of its chest, and the map that has it */
    locationId?: string;
    pinId?: string;
}

export const BACKSTORY_TEXT: Array<{ id: string } & ManualText> = [
    {
        id: 'lost_friend',
        title: 'A rider in the woods',
        summary: 'Link rides alone through a forest, hunting for a friend who has gone missing.',
        notes: [
            'A few months after his adventure in Hyrule, Link is out on Epona, deep in the trees, still looking for the companion who left him. Nobody is around, and the road gets darker the further he goes.',
        ],
    },
    {
        id: 'masked_imp',
        title: 'The ambush',
        summary: 'A masked imp and two fairies jump him, steal his horse and ocarina, and curse him.',
        notes: [
            'A Skull Kid in a strange mask springs out, with two fairies: Tatl and her brother Tael. They scare Epona, grab the Ocarina of Time and ride off. Link chases them down a tunnel and falls into a deep hole.',
            'At the bottom the imp laughs and turns Link into a Deku Scrub. The fairies run, but Tatl is left behind and decides to stay with him.',
        ],
    },
    {
        id: 'termina',
        title: 'Another world',
        summary: 'He lands in Termina, a twisted mirror of Hyrule with a grinning moon in its sky.',
        notes: [
            'Termina looks like home, but wrong: places you know, people with sad troubles of their own. Above it all hangs a moon with a face, sinking closer every hour.',
            'It is due to land when the Carnival of Time begins, three days away. Clock Town, at the centre of the land, argues over whether to leave or keep decorating.',
        ],
    },
];

export const STORY_TEXT: Record<string, ManualText> = {
    prologue: {
        title: 'A cursed arrival',
        summary: 'Chase a thief through a strange town before the days run out.',
        notes: [
            'Tatl leads you out of the tunnels into Clock Town, which is busy with carnival plans under that low moon. A traveling mask seller says he will stay only three days, and he wants his stolen property back.',
            'Start by exploring town: a shattered Great Fairy to the north, a gang of kids who love hide and seek, and a hidden way to an observatory. The tower where the imp waits stays shut until the stroke of midnight, three days in.',
        ],
    },
    woodfall: {
        title: 'Poison in the swamp',
        summary: 'Your ocarina is home again; the first of four sick lands waits.',
        notes: [
            'With the ocarina back, a new song lifts the curse and returns you to human shape, and you keep a Deku Mask as a memento. The mask seller soon spots that the imp still has his prize and sends you after it again. Before that, Tael has said that four Giants are the hope of this land.',
            'Their homes lie in the four directions. Head out of Clock Town to the swamp, where the water is poisoned and a Deku princess has been taken. Tatl spots a drawing of the imp on a tree.',
        ],
    },
    snowhead: {
        title: 'The endless winter',
        summary: 'The swamp runs clean again; the mountains are frozen solid.',
        notes: [
            'The first boss is down. The swamp is clear, and a Giant has appeared to you and taught the Oath to Order, a song that calls all four to Clock Town.',
            'Next, leave by the north gate and climb the icy canyon to the mountain village. The Gorons are starving in a winter that never ends, and in their village a baby Goron cries for his missing father.',
        ],
    },
    great_bay: {
        title: 'Troubled waters',
        summary: 'Spring has come to the peaks; now the coast needs help.',
        notes: [
            'The mountain boss has fallen, a second Giant has taught you his part, and spring has finally reached the snowy slopes.',
            'Go out of the western gate toward the sea. The bay’s water is fouled and its creatures have turned savage. Soon Tatl spots something floating offshore: a hurt Zora, who has a request about his band’s singer.',
        ],
    },
    ikana: {
        title: 'The restless dead',
        summary: 'Three lands are free; a haunted canyon is all that is left.',
        notes: [
            'The sea boss is beaten and a third Giant has asked you to find the last one, so that all four can face the imp together.',
            'Head east out of town to Ikana Canyon, where a curse stirs the dead and nothing rests easy. Bring a good supply of arrows. The graveyard is the first stop.',
        ],
    },
    moon: {
        title: 'The last midnight',
        summary: 'All four guardians are free, and one midnight is left.',
        notes: [
            'The canyon boss is down. The fourth Giant asks you to call all four at the Clock Tower, and to go easy on the imp, who has been foolish rather than wicked.',
            'The imp can only be faced after midnight on the last night. Spend the days as you like, stock up on arrows and potions, then return to Clock Town. When the tower door opens, climb up.',
        ],
    },
};

export const PEOPLE_TEXT: Record<string, PersonText> = {
    tatl: {
        summary: 'A bell-voiced fairy who sticks with you and helps you lock on to things.',
        where: 'Joins you in the tunnels at the very start',
        notes: [
            'She chimes rather than speaks words, and is protective of her younger brother. Target something and she flies to it.',
        ],
    },
    tael: {
        summary: 'A small purple fairy who travels with the masked imp.',
        where: 'With the imp in the woods at the start',
    },
    skull_kid: {
        summary: 'A mischievous imp in a strange mask who curses you and takes your things.',
        where: 'In the woods at the start; later up on the tower roof',
        notes: ['He took the mask from a mask seller who was knocked out in the forest.'],
    },
    happy_mask_salesman: {
        summary: 'A traveling mask seller who wants his stolen mask back.',
        where: 'Inside the Clock Tower, as you first arrive in Clock Town',
    },
    deku_butler: {
        summary: 'A proper, polite palace servant, much calmer than the family he serves.',
        where: 'Deku Palace, Southern Swamp',
        notes: ['He worries about a missing princess and a poisoned swamp, but cannot talk his king round.'],
    },
    koume_and_kotake: {
        summary: 'Twin witches: one sells potions, and the other is lost in the forest.',
        where: 'Southern Swamp: Kotake’s shop by the entrance, Koume deep in the Woods of Mystery',
        notes: ['The shop gives you your first bottle of medicine to carry to the hurt sister.'],
    },
    darmani: {
        summary: 'The Goron tribe’s most celebrated warrior and its likely next leader.',
        where: 'Snowhead, past the Lone Peak Shrine; you need the Lens of Truth to follow him',
    },
    mikau: {
        summary: 'The guitarist of a famous Zora band and a hero among his people.',
        where: 'Great Bay Coast, floating offshore soon after you arrive',
    },
    lulu: {
        summary: 'The lead singer of a Zora band, who has lost her voice.',
        where: 'Zora Cape, gazing at the sea all day',
    },
    pamela_and_her_father: {
        summary: 'A girl and her researcher father, shut in together in their house.',
        where: 'The Music Box House, Ikana Canyon',
        notes: ['The father studies spirits. The girl sometimes wanders outside, but runs in and bolts the door if she sees you.'],
    },
    four_giants: {
        summary: 'Four huge guardian spirits, one for each direction, who protect the land.',
        where: 'The legend is told by an old woman at the Stock Pot Inn on the second day',
        notes: [
            'The tale says they parted to guard the four corners of the land and promised to come back if called. Each one sleeps in its own region: Woodfall, Snowhead, Great Bay or Ikana.',
        ],
    },
    bombers: {
        summary: 'A gang of kids sworn to justice, with a secret hideout of their own.',
        where: 'North Clock Town, by the Great Fairy’s Fountain; the other kids hide around town',
        notes: ['Win their hide-and-seek game and they give you the password to the hideout.'],
    },
    anju: {
        summary: 'A nervous, friendly innkeeper who is engaged to be married.',
        where: 'Stock Pot Inn, East Clock Town; the inn opens from 8 AM',
    },
    kafei: {
        summary: 'A young man engaged to the innkeeper, who has gone missing.',
        where: 'Hidden behind the Curiosity Shop; his trail begins at the mayor’s house',
    },
    curiosity_shop_man: {
        summary: 'Runs a trading post by day and a shady shop after dark.',
        where: 'West Clock Town, beside the Trading Post; the shop is open 10 PM to 5 AM',
        notes: ['The shop has a name for selling goods that fell off other people’s shelves.'],
    },
    bomb_shop_lady: {
        summary: 'Old and kind, she carries bomb bags to her son’s shop late at night.',
        where: 'West Clock Town; on her night round in North Clock Town at about quarter past midnight',
    },
    romani: {
        summary: 'A lively ranch girl who loves to talk about herself in the third person.',
        where: 'Romani Ranch; jogging outside her home by day',
    },
    cremia: {
        summary: 'A hardworking, kind sister who runs a ranch and its milk delivery.',
        where: 'The farmhouse at Romani Ranch',
    },
    mayor_dotour: {
        summary: 'The mayor, who cannot choose between cancelling the carnival and holding it.',
        where: 'Mayor’s Residence, East Clock Town, in his office every day',
    },
    madame_aroma: {
        summary: 'The mayor’s wife, who plans the carnival and worries about her son.',
        where: 'Mayor’s Residence, East Clock Town, starting from 10 AM, day one',
        notes: ['She will ask you to look for her son and hand over a mask to help.'],
    },
    toto: {
        summary: 'The manager of a famous Zora band, whose show has been called off.',
        where: 'The mayor’s office by day; the Milk Bar in the evening',
    },
    gorman: {
        summary: 'The leader of a traveling troupe, heartbroken the carnival may be cancelled.',
        where: 'The mayor’s office by day; the Milk Bar later on',
    },
    postman: {
        summary: 'A devoted mail carrier who will not stop talking until the post is delivered.',
        where: 'Around Clock Town; his Post Office is in West Clock Town',
        notes: ['In his free time he tries to stop a counter at exactly ten seconds.'],
    },
    rosa_sisters: {
        summary: 'Twin dancers from a troupe, worried about too little time to rehearse.',
        where: 'Stock Pot Inn by day; at night they practise over in West Clock Town',
    },
    toilet_hand: {
        summary: 'It reaches up out of the bowl and asks for paper.',
        where: 'Stock Pot Inn restroom, after midnight',
    },
    anjus_grandmother: {
        summary: 'An old woman who sits in her room at the inn and tells old tales.',
        where: 'Stock Pot Inn, first-floor room',
        notes: ['On the second day she tells the story of the four guardian Giants.'],
    },
    kamaro: {
        summary: 'A dancer who wishes the whole world could learn his moves.',
        where: 'North Termina Field, among mushroom-shaped stones, after dark',
    },
    grog: {
        summary: 'The ranch’s gloomy young man, who looks after the chick coop.',
        where: 'Cucco Shack, on the grounds of Romani Ranch',
    },
    gorman_brothers: {
        summary: 'Two rough brothers who run a racetrack and dismiss anyone without a horse.',
        where: 'Gorman Track, off Milk Road',
    },
    shiro: {
        summary: 'A soldier so plain that he goes unnoticed, even though he waves.',
        where: 'A stone circle east of Clock Town on the way to Ikana; the Lens of Truth shows him',
        notes: ['He is hurt and needs a potion.'],
    },
    guru_guru: {
        summary: 'A cheerful troupe musician who plays his phonograph after dark.',
        where: 'Laundry Pool, Clock Town, at night on the first and second days',
    },
};

export const ITEM_TEXT: Record<string, ItemText> = {
    heros_bow: {
        summary: 'Shoots arrows at distant targets and foes.',
        where: 'Woodfall Temple, in a chest after a Dinolfos fight',
        locationId: 'woodfall_temple',
        pinId: 'chest_27',
    },
    hookshot: {
        summary: 'Pulls you to wooden posts, and drags small enemies toward you.',
        where: 'Pirates’ Fortress, Great Bay Coast; a chest in a room you spy on first. Hylian Link only',
        locationId: 'pirates_fortress_interior',
        pinId: 'chest_2',
    },
    lens_of_truth: {
        summary: 'Reveals hidden things, unseen people and spirits, at the cost of magic.',
        where: 'Lone Peak Shrine, Snowhead; reach it by following the owl’s feathers',
        locationId: 'grottos',
        pinId: 'chest_1',
    },
    mirror_shield: {
        summary: 'Bounces beams of light, which melt undead foes and wake sun-marked blocks.',
        where: 'Beneath the Well, Ikana Canyon; light four torches with Fire Arrows',
        locationId: 'beneath_the_well',
        pinId: 'chest_27',
    },
    kokiri_sword: {
        summary: 'Your first sword, which the mountain smiths can reforge.',
        where: 'You start with it',
    },
    fire_arrows: {
        summary: 'Flaming arrows that light torches and melt ice; they cost magic.',
        where: 'Snowhead Temple, after a Wizzrobe fight',
        locationId: 'snowhead_temple',
        pinId: 'chest_27',
    },
    ice_arrows: {
        summary: 'Freezing arrows that make ice platforms from water; they cost magic.',
        where: 'Great Bay Temple, after its mini-boss Wart',
        locationId: 'great_bay_temple',
        pinId: 'chest_27',
    },
    light_arrows: {
        summary: 'Glowing arrows that flip the temple upside down and hurt bosses; they cost magic.',
        where: 'Stone Tower Temple, in the first half',
        locationId: 'stone_tower_temple',
        pinId: 'chest_27',
    },
    ocarina_of_time: {
        summary: 'Your ocarina: every song you learn is played on it.',
        where: 'The imp takes it at the start; you win it back in Clock Town',
        locationId: 'clock_tower_rooftop',
        pinId: 'ocarina',
    },
    razor_sword: {
        summary: 'Hits twice as hard as your first sword, for 100 blows or until you turn back time.',
        where: 'The Mountain Smithy makes it from the Kokiri Sword for 100 rupees, overnight',
        needsText: 'A thawed furnace: a Fire Arrow or hot spring water does it',
        locationId: 'mountain_smithy',
        pinId: 'act_r0_2',
    },
    heros_shield: {
        summary: 'Stops most blows while you crouch behind it. A Like Like can swallow it.',
        where: 'You start with it, and the Trading Post sells another',
        locationId: 'trading_post',
        pinId: 'act_r0_1',
    },
    fierce_deity_sword: {
        summary: 'The Fierce Deity’s own blade. Lock on and swing, and it throws beams that cost magic.',
        where: 'It comes and goes with the mask: you hold it only as the Fierce Deity',
        locationId: 'the_moon',
        pinId: 'act_r0_0',
    },
    bombers_notebook: {
        summary: 'Keeps the people you meet, their hours, and what you have promised them.',
        where: 'The Bombers in North Clock Town, for winning their hide-and-seek as yourself',
        locationId: 'north_clock_town',
        pinId: 'act_r0_14',
    },
    bombs: {
        summary: 'Open cracked walls and clear boulders and big snowballs.',
        where: 'The Bomb Shop, once you own a Bomb Bag',
        locationId: 'bomb_shop',
        pinId: 'act_r0_0',
    },
    bombchu: {
        summary: 'A bomb that runs ahead by itself, up walls too, until it hits something.',
        where: 'The Bomb Shop, once you own a Bomb Bag',
        locationId: 'bomb_shop',
        pinId: 'act_r0_0',
    },
    deku_stick: {
        summary: 'Carries fire from one torch to the next, and hits hard before it snaps.',
        where: 'Deku Babas leave them, and the Trading Post sells them',
        locationId: 'trading_post',
        pinId: 'act_r0_1',
    },
    deku_nut: {
        summary: 'Throw one down and the flash stuns what stands near.',
        where: 'The Trading Post, West Clock Town',
        locationId: 'trading_post',
        pinId: 'act_r0_1',
    },
    magic_beans: {
        summary: 'Plant one in soft soil and water it, and its leaf carries you up.',
        where: 'The Bean Seller, in the hole in the Deku Palace’s garden. The first is free',
        needs: ['deku_mask'],
        locationId: 'grottos',
        pinId: 'act_r12_1',
    },
    powder_keg: {
        summary: 'Breaks the boulders no bomb will. You carry one at a time, as a Goron.',
        where: 'The giant Goron in the cave at Goron Village, once you pass his test. Ice blocks the cave in winter: a Fire Arrow melts it. From then on the Bomb Shop has it too',
        needs: ['goron_mask'],
        locationId: 'goron_village',
        pinId: 'act_r1_1',
    },
    pictograph_box: {
        summary: 'Takes a picture and keeps one at a time. Some people pay for the right one.',
        where: 'Koume at the Tourist Information, once you have brought her the potion in the woods',
        locationId: 'tourist_information',
        pinId: 'act_r0_0',
    },
    great_fairys_sword: {
        summary: 'For big hits when you can go without a shield. You use it from a C button, not as your sword.',
        where: 'The Great Fairy of Ikana Canyon, for all 15 Stray Fairies of Stone Tower Temple',
        locationId: 'ikana_canyon',
        pinId: 'ex_9',
    },
    song_lullaby_intro: {
        summary: 'The start of the Goron Lullaby, all that the Goron Elder could remember.',
        where: 'The Goron Elder, thawed out of his snowball. His son in Goron Shrine knows the rest',
        locationId: 'goron_shrine',
        pinId: 'act_r0_21',
    },
    moons_tear: {
        summary: 'South Clock Town’s Business Scrub gives his Deku Flower for it.',
        where: 'It falls outside the Astral Observatory once you look at the moon through the telescope',
        locationId: 'astral_observatory',
        pinId: 'act_r1_0',
    },
    land_title_deed: {
        summary: 'The Business Scrub by the Southern Swamp’s Tourist Information trades his own flower for it.',
        where: 'South Clock Town’s Business Scrub, for the Moon’s Tear',
        locationId: 'south_clock_town',
        pinId: 'act_r0_0',
    },
    swamp_title_deed: {
        summary: 'The Business Scrub in Goron Village trades his own flower for it.',
        where: 'The Business Scrub in the Southern Swamp, for the Land Title Deed',
        locationId: 'southern_swamp',
        pinId: 'act_r0_0',
    },
    mountain_title_deed: {
        summary: 'The Business Scrub in Zora Hall trades his own flower for it.',
        where: 'The Business Scrub in Goron Village, for the Swamp Title Deed',
        locationId: 'goron_village',
        pinId: 'act_r0_3',
    },
    ocean_title_deed: {
        summary: 'The Business Scrub in Ikana Canyon pays 200 rupees for it.',
        where: 'The Business Scrub in Zora Hall, for the Mountain Title Deed',
        locationId: 'zora_hall_rooms',
        pinId: 'act_r2_0',
    },
    room_key: {
        summary: 'Opens your room upstairs, and the front door once the Stock Pot Inn has locked up for the night.',
        where: 'Anju at the inn’s desk, on the afternoon of the First Day',
        locationId: 'stock_pot_inn',
        pinId: 'act_r0_19',
    },
    letter_to_kafei: {
        summary: 'Post it the same night: the postman empties the boxes early on the Second Day.',
        where: 'Anju, in the inn’s kitchen on the first night',
        locationId: 'east_clock_town',
        pinId: 'ex_10',
    },
    pendant_of_memories: {
        summary: 'Kafei’s promise. Take it to Anju.',
        where: 'Kafei in his hideout off the Laundry Pool, on the Second Day',
        locationId: 'laundry_pool',
        pinId: 'ex_3',
    },
    letter_to_mama: {
        summary: 'For Madame Aroma, who is in the Milk Bar on the last night. The postman takes it as well: each gives something different.',
        where: 'The man behind the Curiosity Shop, by the Laundry Pool door, on the Final Day',
        locationId: 'laundry_pool',
        pinId: 'ex_3',
    },
    deku_princess: {
        summary: 'Let her out in front of the Deku King: she stops him punishing the monkey.',
        where: 'Behind the vines in the room where Woodfall Temple lets you out, once its boss is beaten',
        locationId: 'woodfall_temple',
        pinId: 'act_r11_0',
    },
    spring_water: {
        summary: 'Makes a planted Magic Bean grow.',
        where: 'Dip a bottle in the pool by the Bean Seller',
        locationId: 'grottos',
        pinId: 'act_r12_1',
    },
    hot_spring_water: {
        summary: 'Melts ice, a frozen Goron included. It soon goes cold and is plain spring water again.',
        where: 'The spring under the gravestone in the Goron Graveyard',
        locationId: 'goron_graveyard',
        pinId: 'act_r0_4',
        needs: ['goron_mask'],
    },
    zora_egg: {
        summary: 'One of Lulu’s seven. Empty it into the tank at the Marine Research Lab.',
        where: 'Four are in the Pirates’ Fortress, three in the holes at Pinnacle Rock',
        needs: ['zora_mask'],
    },
    gold_dust: {
        summary: 'What the Mountain Smithy asks for before it will gild the Razor Sword.',
        where: 'The prize of the Goron race, in spring',
        needs: ['goron_mask'],
        locationId: 'goron_racetrack',
        pinId: 'act_r0_0',
    },
    magical_mushroom: {
        summary: 'Kotake makes blue potion of it at her shop.',
        where: 'The Woods of Mystery. Wear the Mask of Scents to see where one grows',
        locationId: 'woods_of_mystery',
        pinId: 'mushroom_r7',
        needs: ['mask_of_scents'],
    },
    seahorse: {
        summary: 'Let it out at Pinnacle Rock and follow it down through the murk.',
        where: 'The fisherman on the Great Bay Coast, for a picture of a pirate',
        needs: ['pictograph_box'],
        locationId: 'fishermans_hut',
        pinId: 'act_r0_0',
    },
    chateau_romani: {
        summary: 'Free magic for the rest of the three days, and full hearts with it.',
        where: 'The Milk Bar, East Clock Town, for 200 rupees',
        locationId: 'milk_bar',
        pinId: 'act_r0_8',
        needs: ['romanis_mask'],
    },
};

/** A form's own pad opens with its mask (MM-142). */
const withMask = (mask: string): ControlsText['ownPad'] => ({ item: mask, revealWhen: { has: mask } });

/* the first entry's rows are on every pad; each other entry is a pad of its own (`ownPad`) */
export const HOW_TO_PLAY_TEXT: Array<{ id: string } & ControlsText> = [
    {
        id: 'controls',
        title: 'The buttons',
        summary: 'On the original N64 pad; 2 Ship 2 Harkinian maps these to yours. Each says where it usually is there.',
        rows: [
            { label: 'Control stick', detail: `Walk or run. ${usually('stick')}`, buttons: ['stick'], short: 'Walk or run' },
            { label: 'A', detail: `Talk, open, pick up, climb: the word on the screen says which. ${usually('A')}`, buttons: ['A'], short: 'Do what the screen says' },
            { label: 'Z', detail: `Lock on to a person or foe; your fairy flies to it. ${usually('Z')}`, buttons: ['Z'], short: 'Lock on' },
            {
                label: 'C-Left, C-Down and C-Right',
                detail: `Each holds an item or a mask you choose in the menu. Some forms can’t use them all. ${usually('items')}`,
                buttons: ['cleft', 'cdown', 'cright'],
                short: 'Use an item or a mask',
            },
            { label: 'C-Up', detail: `Hear your fairy out when she calls; at other times, look around through Link’s eyes. ${usually('cup')}`, buttons: ['cup'], short: 'Your fairy, or look around' },
            { label: 'Start', detail: `Open the menu: items, map, quest status and masks. ${usually('start')}`, buttons: ['start'], short: 'Open the menu' },
            { label: 'L', detail: `Show or hide the small map in the corner. ${usually('L')}`, buttons: ['L'], short: 'Small map on or off' },
        ],
    },
    {
        id: 'link',
        title: 'Link',
        ownPad: {},
        rows: [
            { label: 'Sword', detail: `B swings it. ${usually('B')}`, buttons: ['B'], short: 'Swing your sword' },
            { label: 'Shield', detail: `R raises it. ${usually('R')}`, buttons: ['R'], short: 'Raise your shield' },
            { label: 'Roll', detail: 'A while running.', buttons: ['A'], when: ['running'] },
            { label: 'Side-hop', detail: 'Hold Z, push the stick sideways and press A to jump aside.', buttons: ['A'], with: ['Z'], when: ['with a direction'] },
            { label: 'Back-flip', detail: 'Hold Z, pull the stick down and press A.', buttons: ['A'], with: ['Z'], when: ['with a direction'] },
            { label: 'Jump attack', detail: 'Hold Z toward a foe, then A with the sword out.', buttons: ['A'], with: ['Z'], when: ['in battle'] },
            { label: 'Spin attack', detail: 'Hold B, then let go.', buttons: ['B'], when: ['held'] },
            { label: 'Quick spin', detail: 'Turn the stick right round while swinging for a spin attack.', buttons: ['stick'], when: ['in battle'], short: 'Spin attack, while swinging' },
            { label: 'Put your sword away', detail: 'A while you stand still.', buttons: ['A'], when: ['standing still'] },
        ],
    },
    {
        id: 'deku',
        title: 'Deku Link',
        summary: 'Skips over water, flies from Deku Flowers, blows bubbles with magic, and plays the Deku Pipes.',
        /* the first three days are spent as one, before the mask */
        ownPad: { item: 'deku_mask', revealWhen: { any: [{ has: 'deku_mask' }, { flag: 'form_deku' }] } },
        rows: [
            { label: 'Magic bubble', detail: `Hold B to blow one up, then let go to send it off. It costs magic. ${usually('B')}`, buttons: ['B'], when: ['held'] },
            { label: 'Guard', detail: `R, against a blow. ${usually('R')}`, buttons: ['R'] },
            { label: 'Spin', detail: 'A while running spins you into what is ahead.', buttons: ['A'], when: ['running'] },
            { label: 'Deku Flower', detail: 'Stand on one and hold A to burrow in, then let go: up you shoot, and fly.', buttons: ['A'], when: ['held', 'at the right spot'], short: 'Burrow in, then fly' },
            { label: 'Stop flying', detail: 'A drops you out of the air.', buttons: ['A'], when: ['flying'] },
            { label: 'Drop a Deku Nut', detail: 'B lets one fall on what is below, if you have any.', buttons: ['B'], when: ['flying'] },
            { label: 'Skip over water', detail: 'Run at it and you hop by yourself, five times at most before you sink.' },
        ],
    },
    {
        id: 'goron',
        title: 'Goron Link',
        summary: 'Rolls at speed, pounds switches flat, walks on lava and carries Powder Kegs.',
        ownPad: withMask('goron_mask'),
        rows: [
            { label: 'Punch', detail: `B. The third in a row is a slam. ${usually('B')}`, buttons: ['B'] },
            { label: 'Guard', detail: `R curls you up against a blow. ${usually('R')}`, buttons: ['R'] },
            { label: 'Roll', detail: 'Hold A to curl up and go; let go to stop.', buttons: ['A'], when: ['held'] },
            { label: 'Spikes', detail: 'Keep rolling: at full speed they come out by themselves, and use magic until you slow down.' },
            { label: 'Goron Pound', detail: 'With A held to stay curled up, and no spikes out, B jumps and pounds the ground.', buttons: ['B'], with: ['A'], short: 'Pound the ground' },
        ],
    },
    {
        id: 'zora',
        title: 'Zora Link',
        summary: 'Swims like a dolphin, sinks to walk the sea bed, throws both arm fins and raises an electric barrier.',
        ownPad: withMask('zora_mask'),
        rows: [
            { label: 'Fight', detail: `B. The third in a row is a kick. ${usually('B')}`, buttons: ['B'], short: 'Punch and kick' },
            { label: 'Guard', detail: `R, behind your fins. ${usually('R')}`, buttons: ['R'] },
            { label: 'Throw your fins', detail: 'Hold B, then let go. They come back like boomerangs.', buttons: ['B'], when: ['held'] },
            { label: 'Jump kick', detail: 'Hold Z toward a foe, then A.', buttons: ['A'], with: ['Z'], when: ['in battle'] },
            { label: 'Swim fast', detail: 'Hold A in the water.', buttons: ['A'], when: ['held', 'in water'] },
            { label: 'Sink', detail: 'B while you swim takes you down to walk on the bottom.', buttons: ['B'], when: ['in water'] },
            { label: 'Swim up', detail: 'A while you walk on the bottom.', buttons: ['A'], when: ['in water'] },
            { label: 'Electric barrier', detail: 'Hold R in the water. It uses magic.', buttons: ['R'], when: ['held', 'in water'] },
            { label: 'Barrier on land', detail: 'Hold B as well as R. It uses magic.', buttons: ['B'], with: ['R'], when: ['held'] },
        ],
    },
    {
        id: 'fierce_deity',
        title: 'Fierce Deity Link',
        summary: 'Only in a boss’s room.',
        ownPad: withMask('fierce_deity_mask'),
        rows: [
            { label: 'Great sword', detail: `B swings it. ${usually('B')}`, buttons: ['B'], short: 'Swing the great sword' },
            { label: 'Sword beams', detail: 'Hold Z to lock on, then B: each swing throws one, while you have magic.', buttons: ['B'], with: ['Z'], when: ['in battle'] },
            { label: 'Roll', detail: 'A while running.', buttons: ['A'], when: ['running'] },
            { label: 'Jump attack', detail: 'Hold Z toward a foe, then A.', buttons: ['A'], with: ['Z'], when: ['in battle'] },
        ],
    },
];

/** The rule the whole game runs on. */
export const THREE_DAYS_TEXT: ReferenceEntry = {
    id: 'how_three_days',
    title: 'The three days',
    summary: 'Everything runs on a clock, and the moon is on its way.',
    rows: [
        { label: 'The clock', detail: 'The bar at the screen’s foot shows the day and the hour.' },
        { label: 'The moon', detail: 'It lands when the third day ends.' },
        { label: 'Schedules', detail: 'People keep fixed daily routines; the notebook tracks them.' },
        { label: 'Owl statues', detail: 'Hit one with a sword to switch it on, then save or warp.' },
        { label: 'Time songs', detail: 'One slows time; another skips to the next dawn or dusk.' },
    ],
};
