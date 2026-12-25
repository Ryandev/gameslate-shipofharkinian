import type { ReferenceRow } from '@gameslate/sdk';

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
}
export interface ControlsText {
    title: string;
    summary?: string;
    rows: ReferenceRow[];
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
    },
    hookshot: {
        summary: 'Pulls you to wooden posts, and drags small enemies toward you.',
        where: 'Pirates’ Fortress, Great Bay Coast; a chest in a room you spy on first. Hylian Link only',
    },
    lens_of_truth: {
        summary: 'Reveals hidden things, unseen people and spirits, at the cost of magic.',
        where: 'Lone Peak Shrine, Snowhead; reach it by following the owl’s feathers',
    },
    mirror_shield: {
        summary: 'Bounces beams of light, which melt undead foes and wake sun-marked blocks.',
        where: 'Beneath the Well, Ikana Canyon; light four torches with Fire Arrows',
    },
    kokiri_sword: {
        summary: 'Your first sword, which the mountain smiths can reforge.',
        where: 'You start with it',
    },
    fire_arrows: {
        summary: 'Flaming arrows that light torches and melt ice; they cost magic.',
        where: 'Snowhead Temple, after a Wizzrobe fight',
    },
    ice_arrows: {
        summary: 'Freezing arrows that make ice platforms from water; they cost magic.',
        where: 'Great Bay Temple, after its mini-boss Wart',
    },
    light_arrows: {
        summary: 'Glowing arrows that flip the temple upside down and hurt bosses; they cost magic.',
        where: 'Stone Tower Temple, in the first half',
    },
    ocarina_of_time: {
        summary: 'Your ocarina: every song you learn is played on it.',
        where: 'The imp takes it at the start; you win it back in Clock Town',
    },
};

export const HOW_TO_PLAY_TEXT: Array<{ id: string } & ControlsText> = [
    {
        id: 'controls',
        title: 'Controls',
        summary: 'On the original N64 pad; 2 Ship 2 Harkinian maps these to yours.',
        rows: [
            { label: 'Z', detail: 'Lock on to a person or foe; your fairy flies to it.', buttons: ['Z'], short: 'Lock on' },
            { label: 'A', detail: 'Roll while running.', buttons: ['A'], when: ['running'], short: 'Roll' },
            { label: 'A, with Z held', detail: 'Push the stick and press it to jump.', buttons: ['A'], with: ['Z'], when: ['with a direction'], short: 'Jump' },
            { label: 'B', detail: 'Swing your sword.', buttons: ['B'], short: 'Swing your sword' },
            { label: 'B, held', detail: 'Hold it, then let go, for a spin attack.', buttons: ['B'], when: ['held'], short: 'Spin attack' },
            { label: 'Control stick', detail: 'Spin it round while swinging for a spin attack.', buttons: ['stick'], short: 'Spin attack, while swinging' },
        ],
    },
    {
        id: 'moves',
        title: 'Moves and forms',
        summary: 'The basic moves, and the Deku Scrub’s own.',
        rows: [
            { label: 'Jump attack', detail: 'Hold Z toward a foe, then A with the sword out.', buttons: ['A'], with: ['Z'], when: ['in battle'] },
            { label: 'Back-flip', detail: 'Hold Z, pull the stick down and press A.', buttons: ['A'], with: ['Z'], when: ['with a direction'] },
            { label: 'Deku Scrub', detail: 'Hops across water, spins on A, flies from Deku Flowers.' },
        ],
    },
    {
        id: 'three_days',
        title: 'The three days',
        summary: 'Everything runs on a clock, and the moon is on its way.',
        rows: [
            { label: 'The clock', detail: 'The bar at the screen’s foot shows the day and the hour.' },
            { label: 'The moon', detail: 'It lands when the third day ends.' },
            { label: 'Schedules', detail: 'People keep fixed daily routines; the notebook tracks them.' },
            { label: 'Owl statues', detail: 'Hit one with a sword to switch it on, then save or warp.' },
            { label: 'Time songs', detail: 'One slows time; another skips to the next dawn or dusk.' },
        ],
    },
];
