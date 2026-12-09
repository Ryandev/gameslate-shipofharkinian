import type {
    Catalogue,
    CatalogueChip,
    CollectibleEntry,
    CollectibleSet,
    Condition,
    GamePack,
    GameState,
    PackTheme,
} from '@gameslate/sdk';
import { readCounter } from '@gameslate/sdk';
import { chestItemRules, DUNGEON_ITEM_RULES } from '../zelda/chests.js';
import { OOT_COUNTER_ROW } from '../zelda/counter-row.js';
import { ZELDA_ICON_RULES } from '../zelda/icons.js';
import { counters, inventoryLayouts, items, TRADE_SEQUENCE } from './catalogue/items.js';
import { missions } from './catalogue/missions.js';
import { reference } from './catalogue/reference.js';
import { walkthrough } from './catalogue/walkthrough.js';
import { ITEM_GUIDE } from './catalogue/guide-reference.js';
import { CHEST_ITEMS, EQUIPMENT } from './catalogue/chests.js';

/*
 * Ship of Harkinian (Ocarina of Time). Checklist entries come from notes/check-notes.json, which
 * the `check-notes` asset (tools/check-notes-asset.ts) builds on the player's PC from SoH's own
 * source, a download the core fetches (never committed, .claude/rules/data-licensing.md).
 */
const LOCAL_NOTES = 'notes/check-notes.json';

/* itemGetInf flag f is byte f >> 3, bit f & 7 of the streamed set (decode.ts) */
const itemGetInfBit = (flag: number): Condition => ({
    bit: { set: 'itemGetInf', index: flag >> 3, mask: 1 << (flag & 7) },
});

/*
 * The four bottles and the flag each giver sets (SoH 9.1.2's source): Talon, ITEMGETINF_TALON_BOTTLE
 * (z_en_ta.c); Anju to a child, ITEMGETINF_0C (z_en_niw_lady.c); Ruto's letter,
 * EVENTCHKINF_OBTAINED_RUTOS_LETTER (z_item_etcetera.c). The Poe collector (z_en_gb.c) sets no
 * flag, only the Poe points the reader doesn't read, so that one is untracked.
 */
export const BOTTLES: CollectibleEntry[] = [
    {
        id: 'bottle_talon',
        name: 'Win Talon’s cucco game (child, after waking him at the castle)',
        locationName: 'Lon Lon Ranch',
        collectedBy: itemGetInfBit(0x02),
    },
    {
        id: 'bottle_anju',
        name: 'Bring Anju her seven cuccos, as a child',
        locationName: 'Kakariko Village',
        collectedBy: itemGetInfBit(0x0c),
    },
    {
        id: 'bottle_ruto',
        name: 'Ruto’s letter: a bottle in the shallows by the lab, the one that moves King Zora',
        locationName: 'Lake Hylia',
        collectedBy: { flag: 'rutos_letter_obtained' },
    },
    {
        id: 'bottle_poes',
        name: 'Sell ten Big Poes to the Poe collector, as an adult',
        locationName: 'Market guard house',
    },
];

/* Hyrule's look: parchment, Kokiri green, a forest-dark tab bar, Triforce-gold trim round the
 * cards as on the game's menus, headings in Roman capitals like the title's, and the game's own
 * icons on the tabs (Navi's fairy for the chat) */
const theme: PackTheme = {
    colors: {
        appBg: '#efe8d5',
        panelBg: '#f3eddd',
        mapBg: '#e5dcc5',
        surface: '#fbf8ef',
        surfaceSubtle: '#e8e0ca',
        border: '#d5c9ab',
        borderStrong: '#b6a77f',
        ink: '#1e2a20',
        muted: '#6a6855',
        accent: '#2f6b3a',
        secondary: '#3b8a4b',
        activeBg: '#22402a',
        activeInk: '#f3e2a6',
        trim: '#b8902f',
    },
    logo: 'game_logo',
    headingFont: 'cinzel',
    frame: 'trimmed',
    tabIcons: {
        map: 'dungeon_map',
        inventory: 'kokiri_sword',
        missions: 'kokiri_emerald',
        reference: 'song_note',
        chat: 'bottle_fairy',
    },
};

const collectibles: CollectibleSet[] = [
    {
        id: 'gold_skulltulas',
        title: 'Gold Skulltulas',
        noun: 'Gold Skulltula',
        icon: 'gold_skulltula',
        counter: 'skulltulas',
        localSource: { file: LOCAL_NOTES, key: 'collectibleSets.gs' },
    },
    {
        id: 'pieces_of_heart',
        title: 'Pieces of Heart',
        noun: 'Piece of Heart',
        icon: 'heart_piece',
        counter: 'heartPieces',
        localSource: { file: LOCAL_NOTES, key: 'collectibleSets.hearts' },
    },
    {
        id: 'bottles',
        title: 'Bottles',
        noun: 'bottle',
        icon: 'bottle',
        counter: 'bottlesOwned',
        entries: BOTTLES,
    },
    {
        id: 'chests',
        title: 'Chests',
        noun: 'chest',
        localSource: { file: LOCAL_NOTES, key: 'collectibleSets.chests' },
    },
];

/* Only one adult trade item is held at a time, so at most one trade chip shows. */
const chips: CatalogueChip[] = [
    ...TRADE_SEQUENCE.map(t => ({
        id: `trade_${t.id}`,
        label: `Where does the ${t.label} go?`,
        prompt: `I'm holding the ${t.label} in the Biggoron trade sequence. Where do I take it next from {location}, and is there a time limit?`,
        when: { has: t.id },
    })),
    ...(['adult', 'child'] as const).map(age => ({
        id: `where_next_${age}`,
        label: `Where next (${age === 'adult' ? 'Adult' : 'Child'})?`,
        prompt: `Based on my spiritual stones, medallions and gear as ${age} Link, where should I head next from {location}?`,
        when: age === 'adult' ? { flag: 'is_adult' } : { not: { flag: 'is_adult' } },
    })),
];

export const catalogue: Catalogue = {
    pinNotes: { file: LOCAL_NOTES },
    variants: [
        { id: 'vanilla', label: 'Vanilla' },
        { id: 'master_quest', label: 'Master Quest' },
        { id: 'randomizer', label: 'Randomizer', shuffled: true },
    ],
    items: [...items, ...EQUIPMENT],
    counters,
    flagSets: ['gs', 'itemGetInf'],
    inventoryLayouts,
    counterRow: OOT_COUNTER_ROW,
    missions,
    collectibles,
    reference,
    itemGuide: ITEM_GUIDE,
    walkthrough,
    chips,
    pinRules: [...DUNGEON_ITEM_RULES, ...chestItemRules(CHEST_ITEMS), ...ZELDA_ICON_RULES],
};

const WALLET_CAPACITY = [99, 200, 500];

function describeState(state: GameState): string[] {
    const facts: string[] = [];
    const adult = readCounter(state, 'isAdult');
    if (adult !== undefined) facts.push(`Link is ${adult ? 'an adult' : 'a child'}`);
    const hearts = readCounter(state, 'heartContainers');
    const pieces = readCounter(state, 'heartPieces');
    if (hearts !== undefined) {
        facts.push(`${hearts} heart containers${pieces ? ` plus ${pieces}/4 pieces` : ''}`);
    }
    const wallet = readCounter(state, 'walletTier');
    if (wallet !== undefined) facts.push(`wallet holds ${WALLET_CAPACITY[wallet] ?? 99} rupees`);
    const gs = readCounter(state, 'skulltulas');
    if (gs !== undefined) facts.push(`${gs} Gold Skulltula tokens`);
    return facts;
}

const pack: GamePack = {
    id: 'ship-of-harkinian',
    title: 'The Legend of Zelda: Ocarina of Time (Ship of Harkinian)',
    catalogue,
    /* the N64 engines use roughly 20 world units per metre */
    world: { unitsPerMeter: 20 },
    theme,
    describeState,
};

export default pack;
