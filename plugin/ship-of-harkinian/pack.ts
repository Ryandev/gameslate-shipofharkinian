import type {
    Catalogue,
    CatalogueChip,
    CollectibleEntry,
    CollectibleSet,
    Condition,
    GamePack,
    GameState,
    PackTheme,
} from '@mabelguide/sdk';
import { readCounter } from '@mabelguide/sdk';
import { chestItemRules } from '../zelda/chests.js';
import { OOT_ROOM_THINGS } from '../zelda/room-things.js';
import { ZELDA_ICON_RULES } from '../zelda/icons.js';
import { inHandGrid, inHandItems, needsInHand } from '../zelda/in-hand.js';
import { LOCK_ITEMS, LOCKS_GRID, needsKeys } from './catalogue/dungeon-steps/locks-ahead.js';
import { OOT_USED_UP } from './ids.js';
import { DUNGEON_ITEMS_SET, FINISHED_SET, OOT_INF_TABLE_SET, ROOMS_ENTERED_SET, ootItemGetInf } from '../zelda/live.js';
import { OOT_FOES_REFERENCE } from './foe-list.js';
import { BEATEN_SET, WORLD_AREAS_SET } from './foe-records.js';
import { counters, inventoryLayouts, items, TRADE_SEQUENCE } from './catalogue/items.js';
import { missions, missionSections } from './catalogue/missions.js';
import { ITEM_SHEETS, PAGES, reference } from './catalogue/reference.js';
import { withManual } from '../zelda/manual-pages.js';
import { SIDE_PICTURES } from './catalogue/side-pictures.js';
import { STEP_PICTURES } from './catalogue/step-pictures.js';
import { walkthrough } from './catalogue/walkthrough.js';
import { withMissionPictures, withStepPictures } from '../zelda/step-pictures.js';
import { CARRIED_LAYOUT } from './catalogue/carried.js';
import { CHEST_ITEMS, EQUIPMENT } from './catalogue/chests.js';
import { HEARTS_SET } from './catalogue/hearts.js';
import { KEY_SETS } from './catalogue/keys.js';
import { asMade, howMany } from '../zelda/moved.js';
import { SIZE_SETS } from './catalogue/sizes.js';
import { FREED_CARPENTERS } from './catalogue/carpenters.js';
import { AS_BUILT, MASTER_QUEST_PIN_RULES } from './catalogue/master-quest.js';
import { PIN_CATEGORIES } from './pin-categories.js';

/*
 * Ship of Harkinian (Ocarina of Time). Checklist entries come from notes/check-notes.json, which
 * the `check-notes` asset (tools/check-notes-asset.ts) builds on the player's PC from SoH's own
 * source, a download the core fetches (never committed, .claude/rules/data-licensing.md).
 */
const LOCAL_NOTES = 'notes/check-notes.json';

/*
 * The four bottles and the flag each giver sets (SoH 9.1.2's source): Talon, ITEMGETINF_TALON_BOTTLE
 * (z_en_ta.c); Anju to a child, ITEMGETINF_0C (z_en_niw_lady.c); Ruto's letter,
 * EVENTCHKINF_OBTAINED_RUTOS_LETTER (z_item_etcetera.c). The Poe collector (z_en_gb.c) sets no
 * flag, so his is worked out from the count: the game has these four bottles and no others, so
 * the Poe bottle is held exactly when the bottles held outnumber the three flagged givers.
 */
const TALON_BOTTLE = ootItemGetInf(0x02);
const ANJU_BOTTLE = ootItemGetInf(0x0c);
const RUTO_BOTTLE: Condition = { flag: 'rutos_letter_obtained' };
const FLAGGED_BOTTLES = [TALON_BOTTLE, ANJU_BOTTLE, RUTO_BOTTLE];

/* One case per set of flagged givers: those set, the rest not, and one bottle more than them. */
function poeBottleHeld(): Condition {
    const cases: Condition[] = [];
    for (let mask = 0; mask < 1 << FLAGGED_BOTTLES.length; mask++) {
        const set = FLAGGED_BOTTLES.filter((_, i) => mask & (1 << i));
        const unset = FLAGGED_BOTTLES.filter((_, i) => !(mask & (1 << i)));
        cases.push({
            all: [
                { counter: 'bottlesOwned', gte: set.length + 1 },
                ...set,
                ...unset.map(c => ({ not: c })),
            ],
        });
    }
    return { any: cases };
}

/* each bottle named by its giver; the how on its Where line, the age on its Needs (design rule 10) */
export const BOTTLES: CollectibleEntry[] = [
    {
        id: 'bottle_talon',
        name: 'Talon’s bottle',
        locationId: 'lon_lon_buildings',
        pinId: 'act_r1_0',
        where: 'Win Talon’s cucco game at the ranch.',
        needs: [['Child', 'Talon woken at the castle']],
        collectedBy: TALON_BOTTLE,
    },
    {
        id: 'bottle_anju',
        name: 'Anju’s bottle',
        locationId: 'kakariko_village',
        pinId: 'act_r0_31',
        where: 'Bring Anju her seven cuccos.',
        needs: [['Child']],
        collectedBy: ANJU_BOTTLE,
    },
    {
        id: 'bottle_ruto',
        name: 'Ruto’s letter',
        locationId: 'lake_hylia',
        pinId: 'ex_5',
        where: 'A bottle in the shallows by the lab, holding the letter that moves King Zora.',
        needItems: ['silver_scale'],
        collectedBy: RUTO_BOTTLE,
    },
    {
        id: 'bottle_poes',
        name: 'The Poe collector’s bottle',
        locationId: 'market_entrance',
        pinId: 'ex_3',
        where: 'Sell ten Big Poes to the Poe collector.',
        needs: [['Adult']],
        collectedBy: poeBottleHeld(),
    },
];

/* Hyrule's pause menu, in dark (docs/game-skins.md in the core): gold pages lit from above in a
 * dark rim, text on dark plates, gold for what's selected and green for what's done,
 * Roman-capital headings like the title's, and the tabs named in our own words (the menu's
 * titles are the game's text). The logo and the tabs' icons come from the player's files. */
const theme: PackTheme = {
    colors: {
        appBg: '#0b0f0d',
        panelBg: '#0e1310',
        mapBg: '#111814',
        surface: '#1c1810',
        surfaceSubtle: '#26211a',
        border: '#3a3222',
        borderStrong: '#5a4a22',
        ink: '#f6efd8',
        muted: '#c9bf9f',
        /* what's selected is gold across the app, the map's buttons included; green says done */
        accent: '#c8a24a',
        secondary: '#3fa35b',
        activeBg: '#c8a24a',
        activeInk: '#1c1810',
        trim: '#c8a24a',
        pageTop: '#dcc88c',
        pageBottom: '#947b43',
        pageRim: '#8a7444',
        cursor: '#ffe14a',
        highlight: '#ff7a6b',
    },
    logo: 'game_logo',
    headingFont: 'cinzel',
    frame: 'page',
    tabTitles: { inventory: 'Items', reference: 'Manual' },
    /* the tabs in the game's own icons (the app's stand in until the player's assets are built) */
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
        title: 'Pieces of Heart found',
        noun: 'Piece of Heart',
        icon: 'heart_piece',
        localSource: { file: LOCAL_NOTES, key: 'collectibleSets.hearts' },
    },
    {
        id: 'bottles',
        title: 'Bottles',
        noun: 'bottle',
        icon: 'bottle',
        counter: 'bottlesOwned',
        entries: [
            ...asMade(BOTTLES),
            ...howMany('bottle', 'bottlesOwned', BOTTLES.length),
        ],
    },
    HEARTS_SET,
    ...SIZE_SETS,
    ...KEY_SETS,
    {
        id: 'chests',
        title: 'Chests',
        noun: 'chest',
        icon: 'chest',
        localSource: { file: LOCAL_NOTES, key: 'collectibleSets.chests' },
    },
];

/* Only one adult trade item is held at a time, so at most one trade chip shows. */
const chips: CatalogueChip[] = [
    ...TRADE_SEQUENCE.map(t => ({
        id: `trade_${t.id}`,
        label: `Where does the ${t.label} go?`,
        prompt: `I'm holding the ${t.label} in Biggoron's trade sequence. Where do I take it next from {location}, and is there a time limit?`,
        when: { has: t.id },
    })),
    ...(['adult', 'child'] as const).map(age => ({
        id: `where_next_${age}`,
        label: `Where next (${age === 'adult' ? 'Adult' : 'Child'})?`,
        prompt: `Based on my spiritual stones, medallions and gear as ${age} Link, where should I head next from {location}?`,
        when: age === 'adult' ? { flag: 'is_adult' } : { not: { flag: 'is_adult' } },
    })),
];

export const catalogue: Catalogue = withManual({
    pinNotes: { file: LOCAL_NOTES },
    /* how to beat each enemy, on its card (foes.ts) */
    actorNotes: { file: 'notes/foes.json', reference: OOT_FOES_REFERENCE },
    /* Master Quest isn't declared: its dungeons are laid out anew, so the walkthrough, written for
     * the plain game, is kept back with the app's own line (OOT-54). Nor is Boss Rush, whose items aren't
     * shuffled but handed out (OOT-90) */
    variants: [
        { id: 'vanilla', label: 'Vanilla' },
        { id: 'randomizer', label: 'Randomizer', shuffled: true },
    ],
    items: [...items, ...EQUIPMENT, ...inHandItems(OOT_USED_UP, [...items, ...EQUIPMENT]), ...LOCK_ITEMS],
    counters,
    flagSets: [
        'gs',
        'itemGetInf',
        'eventChkInf',
        'switches',
        OOT_INF_TABLE_SET,
        FINISHED_SET,
        'chests',
        'collect',
        DUNGEON_ITEMS_SET,
        ROOMS_ENTERED_SET,
        BEATEN_SET,
        WORLD_AREAS_SET,
    ],
    inventoryLayouts: [...inventoryLayouts, CARRIED_LAYOUT, inHandGrid(OOT_USED_UP), LOCKS_GRID],
    missions: withMissionPictures(missions, SIDE_PICTURES),
    missionSections,
    collectibles,
    reference,
    roomThings: OOT_ROOM_THINGS,
    itemGuide: ITEM_SHEETS,
    walkthrough: withStepPictures(needsKeys(needsInHand(walkthrough, OOT_USED_UP)), STEP_PICTURES),
    chips,
    pinCategories: [{ id: PIN_CATEGORIES.bosses, label: 'Bosses', shownByDefault: true, icon: 'enemy', doneWord: 'Beaten' }],
    pinRules: [...MASTER_QUEST_PIN_RULES, ...FREED_CARPENTERS, ...chestItemRules(CHEST_ITEMS, AS_BUILT), ...ZELDA_ICON_RULES],
}, { logo: 'game_logo', sections: PAGES });

const WALLET_CAPACITY = [99, 200, 500];

function describeState(state: GameState): string[] {
    const facts: string[] = [];
    const adult = readCounter(state, 'isAdult');
    if (adult !== undefined) facts.push(`Link is ${adult ? 'an adult' : 'a child'}`);
    const hearts = readCounter(state, 'heartContainers');
    const pieces = readCounter(state, 'heartPieces') ?? readCounter(state, 'heartPiecesHeld');
    if (hearts !== undefined) {
        facts.push(`${hearts} heart containers${pieces ? ` plus ${pieces}/4 pieces` : ''}`);
    }
    const wallet = readCounter(state, 'walletTier');
    if (wallet !== undefined) facts.push(`wallet holds ${WALLET_CAPACITY[wallet] ?? 99} rupees`);
    const gs = readCounter(state, 'skulltulas');
    if (gs !== undefined) facts.push(state.flags?.['things_moved'] ? `${gs} Gold Skulltulas beaten` : `${gs} Gold Skulltula tokens`);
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
