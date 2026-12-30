import type { CollectibleSet } from '@mabelguide/sdk';
import { mmWeekEvent } from '../zelda/live.js';
import { asMade } from '../zelda/moved.js';
import { anySize, eitherOrder, sizeRow, type Giver, type Size } from '../zelda/sizes.js';

/*
 * The sizes of the Wallet, the Quiver and the Bomb Bag, in our own words. Who gives them
 * is read from 2 Ship 2 Harkinian 4.0.2 (CC0-1.0): the bank's, the spider house buyer's, the two
 * galleries', the shop's and the scrub's actors; the shops' prices are the shops' own signs.
 */

const BANK: Giver = {
    given: mmWeekEvent(10, 0x08), // EnGinkoMan
    told: {
        locationId: 'west_clock_town',
        pinId: 'act_r0_21',
        where: 'Have 200 rupees in the bank. They can go in a few at a time, and stay there through the Song of Time.',
    },
};
const SPIDER_HOUSE: Giver = {
    given: mmWeekEvent(13, 0x40), // EnSth
    told: {
        locationId: 'oceanside_spider_house',
        pinId: 'act_r0_2',
        where: 'Take all 30 Gold Skulltulas in the house, past the floor that a bomb, a Bombchu or the Blast Mask opens, then talk to the man at its entrance, all on the First Day. Later than that he gives rupees.',
        needItems: ['hookshot', 'fire_arrows'],
    },
};

const TOWN_GALLERY: Giver = {
    given: mmWeekEvent(59, 0x20), // EnSyatekiMan
    told: {
        locationId: 'town_shooting_gallery',
        pinId: 'act_r0_2',
        where: 'Beat the record: 40 red Octoroks or more the first time. Leave the blue ones alone. A go costs 20 rupees.',
        needItems: ['heros_bow'],
    },
};
const SWAMP_GALLERY: Giver = {
    given: mmWeekEvent(59, 0x10), // EnSyatekiMan
    told: {
        locationId: 'swamp_shooting_gallery',
        pinId: 'act_r0_1',
        where: 'Hit everything that shows itself, for 2,120 points. A go costs 20 rupees.',
        needItems: ['heros_bow'],
    },
};

const WALLET = 'walletTier';
const QUIVER = 'quiverTier';
const BOMB_BAG = 'bombBagTier';

const WALLETS: [Size, Size, Size] = [
    { tier: 0, holds: '99 rupees' },
    { tier: 1, holds: "200 rupees: the Adult's Wallet" },
    { tier: 2, holds: "500 rupees: the Giant's Wallet" },
];
const QUIVERS: [Size, Size, Size] = [
    { tier: 1, holds: '30 arrows' },
    { tier: 2, holds: '40 arrows' },
    { tier: 3, holds: '50 arrows' },
];
const BOMB_BAGS: [Size, Size, Size] = [
    { tier: 1, holds: '20 bombs' },
    { tier: 2, holds: '30 bombs' },
    { tier: 3, holds: '40 bombs' },
];

export const WALLET_SIZES: CollectibleSet = {
    id: 'wallet_sizes',
    title: 'Wallet sizes',
    noun: 'Wallet',
    icon: 'adults_wallet',
    entries: [
        ...asMade([
            sizeRow(WALLET, WALLETS[0], {
                locationName: 'From the start',
                where: 'The wallet you begin with.',
            }),
            ...eitherOrder(
                WALLET,
                [WALLETS[1], WALLETS[2]],
                [BANK, SPIDER_HOUSE],
            ),
        ]),
        ...anySize(WALLET, WALLETS),
    ],
};

export const QUIVER_SIZES: CollectibleSet = {
    id: 'quiver_sizes',
    title: 'Quiver sizes',
    noun: 'Quiver',
    icon: 'heros_bow',
    entries: [
        ...asMade([
            sizeRow(QUIVER, QUIVERS[0], {
                locationId: 'woodfall_temple',
                pinId: 'chest_27',
                where: "Comes with the Hero's Bow. Its chest appears once the Dinolfos in the room is beaten.",
                needItems: ['deku_mask'],
            }),
            ...eitherOrder(
                QUIVER,
                [QUIVERS[1], QUIVERS[2]],
                [TOWN_GALLERY, SWAMP_GALLERY],
            ),
        ]),
        ...anySize(QUIVER, QUIVERS),
    ],
};

export const BOMB_BAG_SIZES: CollectibleSet = {
    id: 'bomb_bag_sizes',
    title: 'Bomb Bag sizes',
    noun: 'Bomb Bag',
    icon: 'bomb_bag',
    entries: [
        ...asMade([
            sizeRow(BOMB_BAG, BOMB_BAGS[0], {
                locationId: 'bomb_shop',
                pinId: 'act_r0_0',
                where: 'The shop in West Clock Town sells it for 50 rupees.',
            }),
            sizeRow(BOMB_BAG, BOMB_BAGS[1], {
                locationId: 'bomb_shop',
                pinId: 'act_r0_0',
                where: 'In North Clock Town, just after midnight on the first night, stop the thief who robs an old lady: the shop then has the bag for 90 rupees. If he gets away with it, the Curiosity Shop sells it on the last night for 100.',
            }),
            sizeRow(BOMB_BAG, BOMB_BAGS[2], {
                locationId: 'goron_village',
                pinId: 'act_r0_3',
                where: "The Business Scrub sells it to a Goron who has the 30 bag already. It costs 200 rupees, so the Adult's Wallet comes first.",
                needItems: ['goron_mask'],
            }),
        ]),
        ...anySize(BOMB_BAG, BOMB_BAGS),
    ],
};

export const SIZE_SETS: CollectibleSet[] = [WALLET_SIZES, QUIVER_SIZES, BOMB_BAG_SIZES];
