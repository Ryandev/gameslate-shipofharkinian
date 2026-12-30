import type {
    CatalogueCounter,
    CatalogueItem,
    CatalogueLayout,
    CatalogueSlot,
    Condition,
} from '@mabelguide/sdk';
import { slotItemIds } from '@mabelguide/sdk';
import { METER_COUNTERS } from '../../zelda/live.js';
import { HEARTS_FROM_PIECES } from '../dungeons.js';
import {
    BOSS_KEYS_LIST,
    BOSS_KEYS_TOTAL,
    COMPASSES_LIST,
    DUNGEON_MAPS_LIST,
    SMALL_KEYS_LIST,
    SMALL_KEYS_TOTAL,
} from './keys.js';
import { BOMB_BAG_SIZES, QUIVER_SIZES, SEED_BAG_SIZES, WALLET_SIZES } from './sizes.js';

/*
 * Ocarina of Time items the catalogue's conditions and layouts refer to. Ids match what the
 * decoder emits (plugin/ship-of-harkinian/decode.ts);
 * the pack contract test fails if a condition names an id that isn't declared here.
 */
const stones: CatalogueItem[] = [
    {
        id: 'kokiri_emerald',
        label: "Kokiri's Emerald",
        icon: 'kokiri_emerald',
        short: 'Emerald',
        category: 'quest',
        source: 'Inside the Deku Tree',
    },
    {
        id: 'goron_ruby',
        label: "Goron's Ruby",
        icon: 'goron_ruby',
        short: 'Ruby',
        category: 'quest',
        source: "Dodongo's Cavern",
    },
    {
        id: 'zora_sapphire',
        label: "Zora's Sapphire",
        icon: 'zora_sapphire',
        short: 'Sapphire',
        category: 'quest',
        source: "Inside Jabu-Jabu's Belly",
    },
];

const medallions: CatalogueItem[] = [
    {
        id: 'medallion_light',
        label: 'Light Medallion',
        icon: 'medallion_light',
        short: 'Light',
        category: 'quest',
        source: 'Temple of Time (Rauru)',
    },
    {
        id: 'medallion_forest',
        label: 'Forest Medallion',
        icon: 'medallion_forest',
        short: 'Forest',
        category: 'quest',
        source: 'Forest Temple',
    },
    {
        id: 'medallion_fire',
        label: 'Fire Medallion',
        icon: 'medallion_fire',
        short: 'Fire',
        category: 'quest',
        source: 'Fire Temple',
    },
    {
        id: 'medallion_water',
        label: 'Water Medallion',
        icon: 'medallion_water',
        short: 'Water',
        category: 'quest',
        source: 'Water Temple',
    },
    {
        id: 'medallion_shadow',
        label: 'Shadow Medallion',
        icon: 'medallion_shadow',
        short: 'Shadow',
        category: 'quest',
        source: 'Shadow Temple',
    },
    {
        id: 'medallion_spirit',
        label: 'Spirit Medallion',
        icon: 'medallion_spirit',
        short: 'Spirit',
        category: 'quest',
        source: 'Spirit Temple',
    },
];

export const SONG_IDS = [
    'song_lullaby',
    'song_epona',
    'song_saria',
    'song_sun',
    'song_time',
    'song_storms',
    'song_minuet',
    'song_bolero',
    'song_serenade',
    'song_requiem',
    'song_nocturne',
    'song_prelude',
] as const;

const songNames: Record<(typeof SONG_IDS)[number], string> = {
    song_lullaby: "Zelda's Lullaby",
    song_epona: "Epona's Song",
    song_saria: "Saria's Song",
    song_sun: "Sun's Song",
    song_time: 'Song of Time',
    song_storms: 'Song of Storms',
    song_minuet: 'Minuet of Forest',
    song_bolero: 'Bolero of Fire',
    song_serenade: 'Serenade of Water',
    song_requiem: 'Requiem of Spirit',
    song_nocturne: 'Nocturne of Shadow',
    song_prelude: 'Prelude of Light',
};

/* each song's note in its own colour (the warp songs in their temple's), so they tell apart */
const SONG_NOTE: Record<(typeof SONG_IDS)[number], string> = {
    song_lullaby: 'song_note_lullaby',
    song_epona: 'song_note_epona',
    song_saria: 'song_note_saria',
    song_sun: 'song_note_sun',
    song_time: 'song_note_time',
    song_storms: 'song_note_storms',
    song_minuet: 'song_note_forest',
    song_bolero: 'song_note_fire',
    song_serenade: 'song_note_water',
    song_requiem: 'song_note_spirit',
    song_nocturne: 'song_note_shadow',
    song_prelude: 'song_note_light',
};

const songs: CatalogueItem[] = SONG_IDS.map(id => ({
    id,
    label: songNames[id],
    icon: SONG_NOTE[id],
    category: 'song',
}));

/** Biggoron trade sequence, in order. Only one is held at a time. */
export const TRADE_SEQUENCE = [
    {
        id: 'pocket_egg',
        label: 'Pocket Egg',
        next: 'Hatch it overnight, then wake the man napping in Kakariko',
    },
    { id: 'pocket_cucco', label: 'Pocket Cucco', next: 'Show it to the man napping in Kakariko' },
    { id: 'cojiro', label: 'Cojiro', next: 'Take it to a young man in the Lost Woods' },
    { id: 'odd_mushroom', label: 'Odd Mushroom', next: 'Bring it to the potion shop in Kakariko' },
    { id: 'odd_potion', label: 'Odd Potion', next: 'Return to the Lost Woods with the potion: a Kokiri waits there now' },
    {
        id: 'poachers_saw',
        label: "Poacher's Saw",
        next: 'The carpenters’ boss wants it, out in Gerudo Valley',
    },
    {
        id: 'broken_gorons_sword',
        label: "Broken Goron's Sword",
        next: 'Take it up Death Mountain to Biggoron',
    },
    { id: 'prescription', label: 'Prescription', next: 'Show it to King Zora' },
    { id: 'eyeball_frog', label: 'Eyeball Frog', next: 'Rush it to the Lakeside Laboratory' },
    { id: 'eyedrops', label: 'Eyedrops', next: 'Rush them back to Biggoron' },
    { id: 'claim_check', label: 'Claim Check', next: 'Wait for Biggoron to finish the sword' },
] as const;

const trade: CatalogueItem[] = [
    ...TRADE_SEQUENCE.map(t => ({ id: t.id, label: t.label, icon: t.id, category: 'trade' })),
    {
        id: 'biggoron_sword',
        label: "Biggoron's Sword",
        icon: 'biggoron_sword',
        category: 'equipment',
    },
    { id: 'giants_knife', label: "Giant's Knife", icon: 'biggoron_sword', category: 'equipment' },
];

export const MASK_SHOP = [
    {
        id: 'keaton_mask',
        label: 'Keaton Mask',
        buyer: 'Kakariko gate guard',
        paidFlag: 'paid_keaton_mask',
    },
    {
        id: 'skull_mask',
        label: 'Skull Mask',
        buyer: 'A Skull Kid, on a stump in the Lost Woods, once you have played Saria’s Song to him',
        paidFlag: 'paid_skull_mask',
    },
    {
        id: 'spooky_mask',
        label: 'Spooky Mask',
        buyer: 'Kakariko Graveyard boy, by day',
        paidFlag: 'paid_spooky_mask',
    },
    {
        id: 'bunny_hood',
        label: 'Bunny Hood',
        buyer: 'Running man in Hyrule Field, there once you have all three Spiritual Stones',
        paidFlag: 'paid_bunny_hood',
    },
    {
        id: 'mask_of_truth',
        label: 'Mask of Truth',
        buyer: 'Yours to keep once every mask is sold',
        paidFlag: 'paid_bunny_hood',
    },
] as const;

export const BONUS_MASKS: CatalogueItem[] = [
    { id: 'goron_mask_oot', label: 'Goron Mask', icon: 'goron_mask_oot', category: 'mask' },
    { id: 'zora_mask_oot', label: 'Zora Mask', icon: 'zora_mask_oot', category: 'mask' },
    { id: 'gerudo_mask', label: 'Gerudo Mask', icon: 'gerudo_mask', category: 'mask' },
];

const masks: CatalogueItem[] = [
    ...MASK_SHOP.map(m => ({
        id: m.id,
        label: m.label,
        icon: m.id,
        category: 'mask',
    })),
    ...BONUS_MASKS,
];

export const SPELLS = [
    { id: 'dins_fire', label: "Din's Fire", where: 'Great Fairy near Hyrule Castle (as a child)' },
    { id: 'farores_wind', label: "Farore's Wind", where: "Great Fairy at Zora's Fountain" },
    { id: 'nayrus_love', label: "Nayru's Love", where: 'Great Fairy at the Desert Colossus' },
] as const;

const spells: CatalogueItem[] = SPELLS.map(s => ({
    id: s.id,
    label: s.label,
    icon: s.id,
    category: 'spell',
}));

export const items: CatalogueItem[] = [
    ...stones,
    ...medallions,
    ...songs,
    ...trade,
    ...masks,
    ...spells,
];

const HELD = { '0': 'No', '1': 'Yes' };
const OF_THE_DUNGEON = [
    { id: 'smallKeys', label: 'Small Keys', icon: 'small_key', list: SMALL_KEYS_LIST },
    { id: 'bossKey', label: 'Boss Key', icon: 'boss_key', list: BOSS_KEYS_LIST, display: HELD },
    { id: 'dungeonMap', label: 'Dungeon Map', icon: 'dungeon_map', list: DUNGEON_MAPS_LIST, display: HELD },
    { id: 'compass', label: 'Compass', icon: 'compass', list: COMPASSES_LIST, display: HELD },
];

/* The decoder gives each card's value under one of two names (`dungeonCounters`): `…Here` where the
 * plain game's list is true, `…Held` where it isn't, on a card that opens nothing. */
const DUNGEON_CARDS: CatalogueCounter[] = [
    ...OF_THE_DUNGEON.flatMap(({ id, list, ...shown }) => [
        { id: `${id}Here`, ...shown, opens: { checklist: list } },
        { id: `${id}Held`, ...shown },
    ]),
    {
        id: 'smallKeysFound',
        label: 'Small Keys found',
        icon: 'small_key',
        max: SMALL_KEYS_TOTAL,
        opens: { checklist: SMALL_KEYS_LIST },
    },
    {
        id: 'bossKeysFound',
        label: 'Boss Keys found',
        icon: 'boss_key',
        max: BOSS_KEYS_TOTAL,
        opens: { checklist: BOSS_KEYS_LIST },
    },
];

/** Capacity tiers → display values (z64item.h UpgradeType capacities). */
export const counters: CatalogueCounter[] = [
    { id: 'heartContainers', label: 'Hearts', icon: 'heart_container', max: 20 },
    /* on no card: what the Hearts list says of the pieces */
    { id: 'heartsFromPieces', label: 'Hearts from pieces', icon: 'heart_piece', max: HEARTS_FROM_PIECES },
    {
        id: 'heartPieces',
        label: 'Pieces toward a heart',
        icon: 'heart_piece',
        max: 4,
        /* the card counts the four toward the next heart, its list all 36: named here, not by the
         * list's own counter, whose "2/4 collected" would head it */
        opens: { checklist: 'pieces_of_heart' },
    },
    /* where the pieces are somewhere else: the same card, opening nothing */
    { id: 'heartPiecesHeld', label: 'Pieces toward a heart', icon: 'heart_piece', max: 4, amount: true },
    { id: 'bottlesOwned', label: 'Bottles', icon: 'bottle', max: 4 },
    { id: 'skulltulas', label: 'Gold Skulltulas', icon: 'gold_skulltula', max: 100 },
    /* on no card: what the House of Skulltula pays by, the spiders beaten or not */
    { id: 'skulltulaTokens', label: 'Gold Skulltula tokens', icon: 'gold_skulltula', max: 100 },
    /* what a door takes, on no card of its own: a chip and the map's doors read it */
    { id: 'smallKeys', label: 'Small Keys', icon: 'small_key', role: 'keys' },
    ...DUNGEON_CARDS,
    ...METER_COUNTERS,
    { id: 'rupees', label: 'Rupees' },
    {
        id: 'walletTier',
        label: 'Wallet',
        icon: 'adults_wallet',
        display: { '0': '99', '1': '200', '2': '500' },
        /* the smallest is held from the start: its card is no spoiler at nought */
        revealWhen: { counter: 'walletTier', gte: 0 },
        opens: { checklist: WALLET_SIZES.id },
    },
    {
        id: 'quiverTier',
        label: 'Quiver',
        icon: 'quiver',
        display: { '0': 'None', '1': '30', '2': '40', '3': '50' },
        opens: { checklist: QUIVER_SIZES.id },
    },
    {
        id: 'bombBagTier',
        label: 'Bomb Bag',
        icon: 'bomb_bag',
        display: { '0': 'None', '1': '20', '2': '30', '3': '40' },
        opens: { checklist: BOMB_BAG_SIZES.id },
    },
    {
        id: 'bulletBagTier',
        label: 'Seed Bag',
        icon: 'bullet_bag',
        display: { '0': 'None', '1': '30', '2': '40', '3': '50' },
        opens: { checklist: SEED_BAG_SIZES.id },
    },
    { id: 'isAdult', label: 'Age', display: { '0': 'Child', '1': 'Adult' } },
];

/*
 * The subscreen's own layout. One slot per place in the game's grid: where the save holds only the
 * newest of an upgrade chain (decode.ts), each stage is a slot drawn only while it's the one held,
 * the first stage also while none is.
 */
function chain(...ids: string[]): CatalogueSlot[] {
    return ids.map((id, i) => {
        const later = ids.slice(i + 1).map(has => ({ has }));
        const notLater: Condition = { not: { any: later } };
        if (i === 0) return later.length ? { id, when: notLater } : id;
        return { id, when: later.length ? { all: [{ has: id }, notLater] } : { has: id } };
    });
}

const SUBSCREEN_ITEMS: CatalogueSlot[] = [
    'deku_stick',
    'deku_nut',
    'bombs',
    'fairy_bow',
    'fire_arrows',
    'dins_fire',
    'slingshot',
    ...chain('ocarina_fairy', 'ocarina_time'),
    'bombchu',
    ...chain('hookshot', 'longshot'),
    'ice_arrows',
    'farores_wind',
    'boomerang',
    'lens_of_truth',
    'magic_beans',
    'megaton_hammer',
    'light_arrows',
    'nayrus_love',
    /* the game's row of four bottles: one slot, held with any (the Bottles card counts them) */
    'bottle',
];

const SUBSCREEN_EQUIPMENT: CatalogueSlot[] = [
    'kokiri_sword',
    'master_sword',
    /* one place in the game's grid for the two: the knife while it is the one held */
    { id: 'biggoron_sword', when: { not: { has: 'giants_knife' } } },
    { id: 'giants_knife', when: { has: 'giants_knife' } },
    'deku_shield',
    'hylian_shield',
    'mirror_shield',
    'goron_tunic',
    'zora_tunic',
    'iron_boots',
    'hover_boots',
    ...chain('gorons_bracelet', 'silver_gauntlets', 'golden_gauntlets'),
    ...chain('silver_scale', 'golden_scale'),
];

/** Item ids in the order the pause screen shows them (Items, then Equipment). */
export const PAUSE_SCREEN_ORDER = {
    items: SUBSCREEN_ITEMS.flatMap(slotItemIds),
    equipment: SUBSCREEN_EQUIPMENT.flatMap(slotItemIds),
};

export const inventoryLayouts: CatalogueLayout[] = [
    /* the dungeon Link is in; one that isn't read here is left out */
    {
        kind: 'counters',
        id: 'here',
        title: 'Keys & Tokens',
        counters: [...DUNGEON_CARDS.map(c => c.id), 'skulltulas'],
        hideMissing: true,
    },
    {
        kind: 'counters',
        id: 'capacity',
        title: 'Hearts, Bottles & Capacity',
        counters: [
            'heartPieces',
            'heartPiecesHeld',
            'heartContainers',
            'bottlesOwned',
            'walletTier',
            'quiverTier',
            'bombBagTier',
            'bulletBagTier',
        ],
        hideMissing: true,
    },
    { kind: 'slotGrid', id: 'items', title: 'Items', columns: 6, slots: SUBSCREEN_ITEMS },
    { kind: 'slotGrid', id: 'equipment', title: 'Equipment', columns: 6, slots: SUBSCREEN_EQUIPMENT },
    /* the quest screen's stones, medallions and quest items are Ref's Quest status page */
];
