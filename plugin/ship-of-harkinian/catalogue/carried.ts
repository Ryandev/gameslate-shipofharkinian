import type { CatalogueLayout, CatalogueSlot, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { ALWAYS } from '../../zelda/chests.js';
import { at, item } from './guide-reference.js';
import { TRADE_SEQUENCE } from './items.js';

/*
 * What Link carries for a while (traded on, lent, or poured out), in our own words. Its slot is there only
 * while he holds it, so one handed over doesn't read as missing. Who gives each is Ship of Harkinian 9.3.3's
 * source, facts only.
 */

type Told = Partial<ReferenceEntry>;
type TradeId = (typeof TRADE_SEQUENCE)[number]['id'];

const CUCCO_LADY = at('kakariko_village', 'act_r0_31');

/* what each is for is its next step in the trade (TRADE_SEQUENCE) */
const TRADED: Record<TradeId, [where: string, extra?: Told]> = {
    pocket_egg: ['The cucco lady in Kakariko, once you are grown.', CUCCO_LADY],
    pocket_cucco: ['Hatches from the Pocket Egg overnight.'],
    cojiro: ['The cucco lady in Kakariko, once her Pocket Cucco has done its job.', CUCCO_LADY],
    odd_mushroom: ['The young man sitting in the Lost Woods, for Cojiro.'],
    odd_potion: ['The old woman of Kakariko’s back-street potion shop, for the Odd Mushroom.', at('grannys_potion_shop', 'act_r0_0')],
    poachers_saw: ['The Kokiri girl in the Lost Woods, for the Odd Potion.'],
    broken_gorons_sword: ['The carpenters’ boss, by their tent in Gerudo Valley, for the saw.', at('gerudo_valley', 'ex_5')],
    prescription: ['Biggoron, on Death Mountain’s summit, for the broken sword.'],
    eyeball_frog: ['King Zora, for the Prescription. He has to be thawed first.', { ...at('zoras_domain', 'act_r0_1'), needs: ['blue_fire'] }],
    eyedrops: ['The scientist at Lake Hylia’s laboratory, for the Eyeball Frog.', at('lakeside_laboratory', 'act_r0_0')],
    claim_check: ['Biggoron, for the Eyedrops.'],
};

const traded: ReferenceEntry[] = TRADE_SEQUENCE.map(({ id, label, next }) => {
    const [where, extra] = TRADED[id];
    return item(id, label, `${next}.`, where, extra);
});

const MASK_SHOP_PIN = at('happy_mask_shop', 'act_r0_0');
const lent = (id: string, title: string, summary: string, once = ''): ReferenceEntry =>
    item(id, title, summary, `The Happy Mask Shop in the Market${once}.`, MASK_SHOP_PIN);
const ALL_SOLD = ', once all four masks are sold and paid for';

const masks: ReferenceEntry[] = [
    lent('keaton_mask', 'Keaton Mask', 'The guard at Kakariko’s mountain gate buys it for his son.'),
    lent('skull_mask', 'Skull Mask', 'One of the Lost Woods’ Skull Kids buys it.', ', after the Keaton Mask is paid for'),
    lent('spooky_mask', 'Spooky Mask', 'The boy in Kakariko’s graveyard buys it.', ', after the Skull Mask is paid for'),
    lent('bunny_hood', 'Bunny Hood', 'The running man in Hyrule Field buys it.', ', after the Spooky Mask is paid for'),
    lent('mask_of_truth', 'Mask of Truth', 'Wear it in front of a Gossip Stone to hear what the stone knows.', ALL_SOLD),
    lent('goron_mask_oot', 'Goron Mask', 'For fun: people have something to say about it.', ALL_SOLD),
    lent('zora_mask_oot', 'Zora Mask', 'For fun: people have something to say about it.', ALL_SOLD),
    lent('gerudo_mask', 'Gerudo Mask', 'For fun: people have something to say about it.', ALL_SOLD),
];

/* the bird's own name, once this one has hatched and woken him: the letter comes after (OOT-172) */
const HATCHED: Told = { revealWhen: { any: [{ has: 'cucco_child' }, { flag: 'zeldas_letter_obtained' }] } };

const errands: ReferenceEntry[] = [
    item('weird_egg', 'Weird Egg', 'Keep it until morning, and it hatches.', 'Malon, on the way up to Hyrule Castle.', at('hyrule_castle', 'act_r0_14')),
    item('cucco_child', 'Cucco', 'Its crowing wakes Talon, asleep beside the castle.', 'Hatches from the Weird Egg at dawn.', HATCHED),
    item('zeldas_letter', 'Zelda’s Letter', 'Show it to the guard at Kakariko’s mountain gate and he opens it.', 'Princess Zelda, in the castle’s inner courtyard.', at('castle_courtyard_zelda', 'act_r0_6')),
    item('rutos_letter', 'Ruto’s Letter', 'Show it to King Zora: he moves aside, and the bottle stays yours.', 'In a bottle under the water by Lake Hylia’s laboratory.', { ...at('lake_hylia', 'ex_5'), needs: ['silver_scale'] }),
];

const poured: ReferenceEntry[] = [
    item('bottle_fish', 'Bottled Fish', 'Let it go in front of Jabu-Jabu and he swallows you both.', 'Scoop one up in Zora’s Domain.', { needs: ['bottle'] }),
    item('blue_fire', 'Blue Fire', 'Melts red ice.', 'Scoop it from the flames that burn blue in the Ice Cavern.', { needs: ['bottle'] }),
];

const KNIFE = item(
    'giants_knife',
    'Giant’s Knife',
    'As long as Biggoron’s Sword, and it snaps after a few hits.',
    'The great Goron in Goron City forges it for 200 rupees.',
    at('goron_city', 'act_r2_2'),
);

const CARRIED = [...errands, ...poured, ...masks, ...traded];

export const CARRIED_GUIDE: ReferenceEntry[] = [...CARRIED, KNIFE];

const whileHeld = ({ id }: ReferenceEntry): CatalogueSlot => ({ id, when: { has: id } });

export const CARRIED_LAYOUT: CatalogueLayout = {
    kind: 'slotGrid',
    id: 'carried',
    title: 'Carrying now',
    columns: 6,
    /* only what is in hand is drawn, so a total would always read full */
    count: false,
    slots: CARRIED.map(whileHeld),
};

/** On Items these are cards of the dungeon Link is in; Ref says what each is for. */
export const DUNGEON_FINDS: ReferenceSection = {
    id: 'dungeon_finds',
    title: 'Found in a Dungeon',
    intro: 'What a dungeon hides, each good only in the one it came from.',
    entries: [
        {
            id: 'dungeon_small_key',
            title: 'Small Key',
            icon: 'small_key',
            summary: 'Opens one locked door in the dungeon it came from, and is used up.',
        },
        {
            id: 'dungeon_boss_key',
            title: 'Boss Key',
            item: 'boss_key',
            revealWhen: ALWAYS,
            summary: 'Opens the big door to that dungeon’s boss.',
        },
        {
            id: 'dungeon_dungeon_map',
            title: 'Dungeon Map',
            item: 'dungeon_map',
            revealWhen: ALWAYS,
            summary: 'Draws the rooms you have not been in yet on the game’s own map.',
        },
        {
            id: 'dungeon_compass',
            title: 'Compass',
            item: 'compass',
            revealWhen: ALWAYS,
            summary: 'Marks the chests and the boss’s room on the game’s own map.',
        },
    ],
};
