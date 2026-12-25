import type { CollectibleEntry, CollectibleSet, Condition } from '@gameslate/sdk';
import { ootEventChkInf, ootItemGetInf } from '../../zelda/live.js';
import { eitherOrder, sizeRow, type Giver, type Size, type Told } from '../../zelda/sizes.js';
import { MASTER_QUEST, PLAIN_QUEST } from './master-quest.js';
import { anywhere, asMade } from '../../zelda/moved.js';

/*
 * The sizes of the Wallet, the Quiver, the Bomb Bag and the Seed Bag, in our own words. Who gives them
 * and the flag each sets are Ship of Harkinian 9.3.3's source, facts only: z_en_sth.c, z_en_syateki_man.c,
 * z_en_ge1.c, z_en_bom_bowl_pit.c, z_en_go2.c and z_en_ex_item.c. Each gives whichever size is next.
 */

/* an older reader leaves the givers' set out */
const GIVERS_READ: Condition = { flag: 'givers_read' };

const WALLET = 'walletTier';
const QUIVER = 'quiverTier';
const BOMB_BAG = 'bombBagTier';
const SEED_BAG = 'bulletBagTier';

const HOUSE_OF_SKULLTULA = { locationId: 'kakariko_village', pinId: 'ex_12' };
const TEN_TOKENS: Giver = {
    given: ootEventChkInf(0xda),
    told: {
        ...HOUSE_OF_SKULLTULA,
        where: 'Bring 10 Gold Skulltula tokens to the House of Skulltula, and one of the family is himself again.',
    },
};
const THIRTY_TOKENS: Giver = {
    given: ootEventChkInf(0xdc),
    told: {
        ...HOUSE_OF_SKULLTULA,
        where: 'Bring 30 Gold Skulltula tokens to the House of Skulltula and talk to the third of the family you freed.',
    },
};

const GROWN_GALLERY: Giver = {
    given: ootItemGetInf(0x0e),
    told: {
        locationId: 'kakariko_village',
        pinId: 'ex_11',
        where: 'Hit all ten targets in Kakariko’s gallery, with a Bow of your own. A go costs 20 rupees.',
        needs: [['Adult']],
        needItems: ['fairy_bow'],
    },
};
const ARCHERY: Giver = {
    given: ootItemGetInf(0x0f),
    told: {
        locationId: 'gerudos_fortress',
        pinId: 'archery',
        where: 'Score 1,500 or more on horseback, behind Gerudo’s Fortress. It takes Epona, and 20 rupees a go. The first good score wins a Piece of Heart, so it may take two.',
        needs: [['Adult']],
        needItems: ['fairy_bow', 'song_epona', 'gerudo_card'],
    },
};

const BOWLING_GIVEN = ootItemGetInf(0x11);
const BOWLING: Giver = {
    given: BOWLING_GIVEN,
    told: {
        locationId: 'market',
        pinId: 'ex_8',
        where: 'Win at Bombchu Bowling while the bag is the prize on show. A go costs 30 rupees.',
        needs: [['Child']],
        needItems: ['bombs'],
    },
};
const ROLLING_GORON: Giver = {
    /* his own flag isn't read: he has given his when the bag has grown by more than the bowling's */
    given: {
        any: [
            { counter: BOMB_BAG, gte: 3 },
            { all: [{ counter: BOMB_BAG, gte: 2 }, { not: BOWLING_GIVEN }] },
        ],
    },
    told: {
        locationId: 'goron_city',
        pinId: 'act_r3_17',
        where: 'Stop the great Goron who rolls round and round the city: a Bomb set in his way does it.',
        needs: [['Child']],
        needItems: ['bombs'],
    },
};

const CHILD_GALLERY: Giver = {
    given: ootItemGetInf(0x0d),
    told: {
        locationId: 'market',
        pinId: 'ex_9',
        where: 'Hit all ten targets in the Market’s gallery. A go costs 20 rupees.',
        needs: [['Child']],
        needItems: ['slingshot'],
    },
};
const WOODS_TARGET: Giver = {
    given: ootItemGetInf(0x1d),
    told: {
        locationId: 'lost_woods',
        pinId: 'woods_target',
        where: 'Hit the middle of the target that hangs in the woods, three times running.',
        needs: [['Child']],
        needItems: ['slingshot'],
    },
};

interface Upgrade {
    counter: string;
    /** the smallest, which comes with the thing it is for; Master Quest keeps it in another chest */
    first: { size: Size; plain: Told; masterQuest: Told };
    bigger: [Size, Size];
    givers: [Giver, Giver];
}

function sizes({ counter, first, bigger, givers }: Upgrade): CollectibleEntry[] {
    const moved = sizeRow(counter, first.size, first.masterQuest);
    return [
        ...asMade([sizeRow(counter, first.size, first.plain)], PLAIN_QUEST),
        ...asMade([{ ...moved, id: `${moved.id}_master_quest` }], MASTER_QUEST),
        ...asMade(eitherOrder(counter, bigger, givers, GIVERS_READ)),
        ...anySize(counter, [first.size, ...bigger]),
    ];
}

const anySize = (counter: string, all: readonly Size[]): CollectibleEntry[] =>
    all.map(({ tier, holds }) => anywhere(`${counter}_${tier}`, holds, { counter, gte: tier }));

const threeSizes = (of: string, [a, b, c]: [number, number, number]): [Size, [Size, Size]] => [
    { tier: 1, holds: `${a} ${of}` },
    [
        { tier: 2, holds: `${b} ${of}` },
        { tier: 3, holds: `${c} ${of}` },
    ],
];
const [QUIVER_30, QUIVER_BIGGER] = threeSizes('arrows', [30, 40, 50]);
const [BOMBS_20, BOMBS_BIGGER] = threeSizes('bombs', [20, 30, 40]);
const [SEEDS_30, SEEDS_BIGGER] = threeSizes('seeds', [30, 40, 50]);

const START: Size = { tier: 0, holds: '99 rupees' };
const WALLETS: [Size, Size] = [
    { tier: 1, holds: '200 rupees: the Adult’s Wallet' },
    { tier: 2, holds: '500 rupees: the Giant’s Wallet' },
];

export const WALLET_SIZES: CollectibleSet = {
    id: 'wallet_sizes',
    title: 'Wallet sizes',
    noun: 'Wallet',
    icon: 'adults_wallet',
    entries: [
        sizeRow(WALLET, START, { locationName: 'From the start', where: 'The wallet you begin with.' }),
        ...asMade(eitherOrder(WALLET, WALLETS, [TEN_TOKENS, THIRTY_TOKENS])),
        ...anySize(WALLET, WALLETS),
    ],
};

export const QUIVER_SIZES: CollectibleSet = {
    id: 'quiver_sizes',
    title: 'Quiver sizes',
    noun: 'Quiver',
    icon: 'quiver',
    entries: sizes({
        counter: QUIVER,
        first: {
            size: QUIVER_30,
            plain: {
                locationId: 'forest_temple',
                pinId: 'chest_12',
                where: 'Comes with the Fairy Bow. Its chest is won from the Stalfos upstairs in the Forest Temple.',
            },
            masterQuest: { locationId: 'forest_temple', where: 'Comes with the Fairy Bow, in the Forest Temple.' },
        },
        bigger: QUIVER_BIGGER,
        givers: [GROWN_GALLERY, ARCHERY],
    }),
};

export const BOMB_BAG_SIZES: CollectibleSet = {
    id: 'bomb_bag_sizes',
    title: 'Bomb Bag sizes',
    noun: 'Bomb Bag',
    icon: 'bomb_bag',
    entries: sizes({
        counter: BOMB_BAG,
        first: {
            size: BOMBS_20,
            plain: {
                locationId: 'dodongos_cavern',
                pinId: 'chest_4',
                where: 'The first bag, in a chest upstairs in Dodongo’s Cavern.',
            },
            masterQuest: { locationId: 'dodongos_cavern', where: 'The first bag, in a chest in Dodongo’s Cavern.' },
        },
        bigger: BOMBS_BIGGER,
        givers: [ROLLING_GORON, BOWLING],
    }),
};

export const SEED_BAG_SIZES: CollectibleSet = {
    id: 'seed_bag_sizes',
    title: 'Seed Bag sizes',
    noun: 'Seed Bag',
    icon: 'bullet_bag',
    entries: sizes({
        counter: SEED_BAG,
        first: {
            size: SEEDS_30,
            plain: {
                locationId: 'deku_tree',
                pinId: 'chest_1',
                where: 'Comes with the Fairy Slingshot, in a chest inside the Deku Tree.',
            },
            masterQuest: { locationId: 'deku_tree', where: 'Comes with the Fairy Slingshot, inside the Deku Tree.' },
        },
        bigger: SEEDS_BIGGER,
        givers: [CHILD_GALLERY, WOODS_TARGET],
    }),
};

export const SIZE_SETS: CollectibleSet[] = [WALLET_SIZES, QUIVER_SIZES, BOMB_BAG_SIZES, SEED_BAG_SIZES];
