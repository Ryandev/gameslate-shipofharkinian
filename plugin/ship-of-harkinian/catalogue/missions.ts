import type { CatalogueMission, Condition, MissionSection } from '@mabelguide/sdk';
import { ootChestCollectedBy, ootEventChkInf } from '../../zelda/live.js';
import { heldOrRecorded, NOT_MOVED } from '../../zelda/moved.js';
import { BONUS_MASKS, MASK_SHOP, SPELLS, TRADE_SEQUENCE } from './items.js';
import { getQuestItemReveal, GREAT_FAIRY_MET, SAGES_AWAKE, TIME_SKIPPED } from './reveals.js';
import {
    CARD_WON,
    DIVING_WON,
    EPONA_PINS,
    FIRE_ARROWS_PINS,
    MASK_PINS,
    SCALE_PINS,
    SPELL_PINS,
    STORMS_SONG_PINS,
    SUN_SONG_PINS,
    TRADE_PINS,
    TRAINING_PINS,
} from './side-pins.js';

const stone = (id: string, title: string, dungeon: string): CatalogueMission => ({
    id: `stone_${id}`,
    title,
    group: 'main',
    section: 'Spiritual Stones',
    detail: dungeon,
    done: { has: id },
    revealWhen: getQuestItemReveal(id),
    ask: `How do I reach ${dungeon} and obtain ${title} from my current progress?`,
});

/* The row says where the temple stands: its name is the walkthrough chapter's to give. */
const medallion = (id: string, title: string, dungeon: string, place: string): CatalogueMission => ({
    id: `medallion_${id}`,
    title,
    group: 'main',
    section: 'Medallions',
    detail: place,
    done: { has: `medallion_${id}` },
    revealWhen: getQuestItemReveal(`medallion_${id}`),
    ask: `How do I reach ${dungeon} and obtain the ${title} from my current progress?`,
});

/* What the game records of the places themselves, by z64save.h's numbers. The spells, the Fire Arrows, the Golden Scale,
 * Epona's Song and Biggoron's trade have no record a randomizer keeps outside its own data. */
const SUNS_SONG_TAUGHT = ootEventChkInf(0x5a);
const SONG_OF_STORMS_TAUGHT = ootEventChkInf(0x5b);
/* the chest at the end of the maze; a dungeon played as Master Quest's has none by this flag, so never a false tick */
const ICE_ARROW_CHEST_OPENED = ootChestCollectedBy(0x0b, 0x0c);

/** House of Skulltula (Kakariko) token rewards. */
export const SKULLTULA_REWARDS = [
    { tokens: 10, reward: "Adult's Wallet" },
    { tokens: 20, reward: 'Stone of Agony' },
    { tokens: 30, reward: "Giant's Wallet" },
    { tokens: 40, reward: 'Bombchus (10)' },
    { tokens: 50, reward: 'Piece of Heart' },
    { tokens: 100, reward: 'Huge Rupee (repeatable)' },
] as const;

/** Trade step i is behind you once you hold any later item (or the finished sword). */
function heldAfter(index: number): Condition {
    const later = TRADE_SEQUENCE.slice(index + 1).map(t => ({ has: t.id }));
    return { any: [...later, { has: 'biggoron_sword' }] };
}

/** Mask step i is behind you once paid back (`eventChkInf` `0x8c..0x8f`) or holding a later/bonus mask. */
function maskHeldAfter(index: number): Condition {
    const step = MASK_SHOP[index];
    return {
        any: [
            ...(step ? [{ flag: step.paidFlag }] : []),
            { all: [NOT_MOVED, { any: [...MASK_SHOP.slice(index + 1), ...BONUS_MASKS].map(m => ({ has: m.id })) }] },
        ],
    };
}

/* When Link could first hear of each: its quests are named then, and so is the heading over them (OOT-95). */
const FIRST_TOKEN: Condition = { counter: 'skulltulaTokens', gte: 1 };
/* the shop is shut until then */
const LETTER_IN_HAND: Condition = { flag: 'zeldas_letter_obtained' };

export const missionSections: MissionSection[] = [
    { section: 'House of Skulltula', revealWhen: FIRST_TOKEN },
    { section: 'Biggoron Trade Sequence', revealWhen: TIME_SKIPPED },
    { section: 'Happy Mask Shop', revealWhen: LETTER_IN_HAND },
    { section: 'Great Fairy Spells', revealWhen: GREAT_FAIRY_MET },
];

export const missions: CatalogueMission[] = [
    stone('kokiri_emerald', "Kokiri's Emerald", 'Inside the Deku Tree'),
    stone('goron_ruby', "Goron's Ruby", "Dodongo's Cavern"),
    stone('zora_sapphire', "Zora's Sapphire", "Inside Jabu-Jabu's Belly"),
    medallion('light', 'Light Medallion', 'Temple of Time', 'Temple of Time'),
    medallion('forest', 'Forest Medallion', 'Forest Temple', 'The temple in the Sacred Forest Meadow'),
    medallion('fire', 'Fire Medallion', 'Fire Temple', 'The temple in Death Mountain Crater'),
    medallion('water', 'Water Medallion', 'Water Temple', 'The temple under Lake Hylia'),
    medallion('shadow', 'Shadow Medallion', 'Shadow Temple', 'The temple above Kakariko Graveyard'),
    medallion('spirit', 'Spirit Medallion', 'Spirit Temple', 'The temple at the Desert Colossus'),
    {
        id: 'ganons_castle',
        title: "Ganon's Castle",
        group: 'main',
        /* always drawn: the place it stands, not the castle that replaces it */
        section: 'Hyrule Castle',
        detail: "Temple of Time → Inside Ganon's Castle",
        revealWhen: SAGES_AWAKE,
        done: { has: 'light_arrows' },
        steps: [
            {
                id: 'all_medallions',
                label: 'Awaken all six Sages',
                done: {
                    all: [
                        { has: 'medallion_light' },
                        { has: 'medallion_forest' },
                        { has: 'medallion_fire' },
                        { has: 'medallion_water' },
                        { has: 'medallion_shadow' },
                        { has: 'medallion_spirit' },
                    ],
                },
            },
            {
                id: 'receive_light_arrows',
                label: 'With all six, take the Light Arrows at the Temple of Time',
                done: { has: 'light_arrows' },
            },
        ],
        ask: "What do I still need before entering Ganon's Castle?",
    },

    ...SKULLTULA_REWARDS.map((r): CatalogueMission => ({
        id: `skulltula_house_${r.tokens}`,
        title: `${r.tokens} tokens: ${r.reward}`,
        group: 'side',
        section: 'House of Skulltula',
        revealWhen: FIRST_TOKEN,
        done: { counter: 'skulltulaTokens', gte: r.tokens },
        progress: { counter: 'skulltulaTokens', target: r.tokens },
    })),

    {
        id: 'biggoron_trade',
        title: "Biggoron's Sword",
        group: 'side',
        section: 'Biggoron Trade Sequence',
        detail: 'Adult trade sequence, starting with the Pocket Egg from the Kakariko cucco lady',
        /* the sword's own Ref gate (an adult's trade): the title names it */
        revealWhen: TIME_SKIPPED,
        done: { has: 'biggoron_sword' },
        steps: TRADE_SEQUENCE.map((t, i) => ({
            id: t.id,
            label: `${t.label}: ${t.next}`,
            done: heldAfter(i),
        })),
        pins: TRADE_PINS,
        ask: 'Where am I in the Biggoron trade sequence and where do I take my current trade item next?',
    },

    {
        id: 'mask_shop',
        title: 'Sell the masks',
        group: 'side',
        section: 'Happy Mask Shop',
        detail: "From the shopkeeper in Hyrule Market, as a child, once the Kakariko guard has seen Zelda's Letter",
        /* not `availableWhen`, which the core takes for having reached it */
        revealWhen: LETTER_IN_HAND,
        done: {
            any: [
                { flag: 'paid_bunny_hood' },
                { all: [NOT_MOVED, { any: [{ has: 'mask_of_truth' }, ...BONUS_MASKS.map(m => ({ has: m.id }))] }] },
            ],
        },
        steps: MASK_SHOP.slice(0, -1).map((m, i) => ({
            id: m.id,
            label: `${m.label} → ${m.buyer}`,
            done: maskHeldAfter(i),
        })),
        pins: MASK_PINS,
        ask: 'Which Happy Mask Shop mask am I on, and who buys it?',
    },

    {
        id: 'epona',
        title: 'Win Epona',
        group: 'side',
        section: 'Side Quests',
        detail: 'Lon Lon Ranch',
        /* Malon tells of her, or an adult finds her there */
        revealWhen: { any: [{ flag: 'met_malon' }, { has: 'song_epona' }, TIME_SKIPPED] },
        done: { flag: 'epona_obtained' },
        steps: [
            {
                id: 'learn_eponas_song',
                /* she is out by the pen once her father is home (z_en_ma1.c), and in the house at night */
                label: "As a child, learn Epona's Song from Malon at Lon Lon Ranch, by day, once her father is home from Hyrule Castle; till then she waits for him there",
                done: { has: 'song_epona' },
            },
            {
                id: 'win_ingo_race',
                /* adult only, which the label can't say before the seven-year skip, nor whom he races */
                label: 'Later, win two races at the ranch’s horse rides, by day (50 rupees)',
                done: { flag: 'epona_obtained' },
            },
        ],
        pins: EPONA_PINS,
        ask: 'How do I unlock Epona at Lon Lon Ranch from my current state?',
    },

    {
        id: 'gerudo_training',
        title: "Gerudo's Fortress & Ice Arrows",
        group: 'side',
        section: 'Side Quests',
        detail: "Thieves' Hideout → Gerudo Training Ground",
        done: heldOrRecorded({ has: 'ice_arrows' }, ICE_ARROW_CHEST_OPENED),
        steps: [
            {
                id: 'rescue_carpenters',
                label: "Rescue the four carpenters in Thieves' Hideout for Gerudo's Card",
                done: CARD_WON,
            },
            {
                id: 'clear_gtg',
                label: 'Collect the keys inside Gerudo Training Ground to reach the Ice Arrows',
                done: heldOrRecorded({ has: 'ice_arrows' }, ICE_ARROW_CHEST_OPENED),
            },
        ],
        pins: TRAINING_PINS,
        ask: "How do I earn Gerudo's Card and get through Gerudo Training Ground for the Ice Arrows?",
    },

    {
        id: 'fire_arrows_quest',
        title: 'Fire Arrows',
        group: 'side',
        section: 'Side Quests',
        detail: 'With the Fairy Bow, shoot the rising sun, from 6:30 AM, at the warp island in Lake Hylia, once the lake is full again',
        done: { has: 'fire_arrows' },
        pins: FIRE_ARROWS_PINS,
        ask: 'How do I obtain the Fire Arrows at Lake Hylia?',
    },

    {
        id: 'diving_scale',
        title: 'Silver & Golden Scale',
        group: 'side',
        section: 'Side Quests',
        detail: "Zora's Domain diving game → Lake Hylia Fishing Pond",
        done: { has: 'golden_scale' },
        steps: [
            {
                id: 'silver_scale_step',
                label: "As a child, win Zora's Domain diving game for the Silver Scale",
                done: DIVING_WON,
            },
            {
                id: 'golden_scale_step',
                /* adult only, as the Golden Scale's details say once it's held */
                label: 'Land a record fish of 13 pounds or more at Lake Hylia for the Golden Scale',
                done: { has: 'golden_scale' },
            },
        ],
        pins: SCALE_PINS,
        ask: 'How do I get the Silver Scale and Golden Scale?',
    },

    {
        id: 'song_sun_quest',
        title: "Sun's Song",
        group: 'side',
        section: 'Optional Melodies',
        detail: "Royal Family's Tomb in Kakariko Graveyard (play the royal family's song at the crest)",
        done: heldOrRecorded({ has: 'song_sun' }, SUNS_SONG_TAUGHT),
        /* the song's own Ref gate: the title is the song's name */
        revealWhen: { has: 'song_sun' },
        pins: SUN_SONG_PINS,
        ask: "How do I reach the Royal Family's Tomb and learn the Sun's Song?",
    },

    {
        id: 'song_storms_quest',
        title: 'Song of Storms',
        group: 'side',
        section: 'Optional Melodies',
        detail: 'Talk to the man inside the Kakariko Windmill as Adult Link with the Ocarina',
        done: heldOrRecorded({ has: 'song_storms' }, SONG_OF_STORMS_TAUGHT),
        revealWhen: { has: 'song_storms' },
        pins: STORMS_SONG_PINS,
        ask: 'How do I learn the Song of Storms in Kakariko Village?',
    },

    ...SPELLS.map((s): CatalogueMission => ({
        id: `spell_${s.id}`,
        title: s.label,
        group: 'side',
        section: 'Great Fairy Spells',
        detail: s.where,
        done: { has: s.id },
        pins: SPELL_PINS[s.id],
        ask: `How do I reach the ${s.where} to learn ${s.label}?`,
    })),
];
