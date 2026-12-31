import type {
    Catalogue,
    CatalogueCounter,
    CatalogueItem,
    CatalogueLayout,
    CatalogueMission,
    CatalogueSlot,
    CollectibleEntry,
    Condition,
    ReferenceEntry,
    ReferenceSection,
} from '@mabelguide/sdk';
import {
    MM_BOSS_REMAINS,
    MM_GREAT_FAIRY_FOUNTAINS,
    MM_MASK_GUIDE,
    MM_OCARINA_SONGS,
    MM_OWL_STATUES,
    MM_PAUSE_MASK_GRID_24,
    MM_QUICK_REFERENCE_CARDS,
} from './schedule.js';
import { MM_ANY_FOE_MET, MM_FOES_REFERENCE } from './foe-list.js';
import { PIN_CATEGORIES } from './pin-categories.js';
import { chips, EQUIPMENT, pinRules } from './pins.js';
import { BOTTLE_SET } from './bottles.js';
import { ALWAYS } from '../zelda/chests.js';
import { inHandItems, inHandGrid, needsInHand } from '../zelda/in-hand.js';
import { MM_ROOM_THINGS } from '../zelda/room-things.js';
import { asMade, NOT_MOVED, placesAsMade } from '../zelda/moved.js';
import { MM_USED_UP } from './ids.js';
import { STORY_SECTION_ID } from '../zelda/manual.js';
import { anyFound, anyNamed, foundOnes, withManual, type ManualPage } from '../zelda/manual-pages.js';
import { onScreenPage } from '../zelda/on-screen-page.js';
import { MM_SMITHY_SET } from './data/smithy.js';
import { MM_LIFTED_CLOUDS_SET, MM_REGIONS_SET } from './data/world-map-record.js';
import { MM_ON_SCREEN } from './data/on-screen.js';
import { FAIRIES_THIS_CYCLE, RETURNS_TO_FIRST_DAY, TEMPLE_FAIRIES } from './data/run-record.js';
import { FAIRY_COUNTERS, FAIRY_SETS } from './fairies.js';
import { HEARTS_FROM_PIECES, HEARTS_SET } from './heart-containers.js';
import { PIECES_OF_HEART } from './hearts.js';
import {
    BOSS_KEYS_LIST,
    BOSS_KEYS_TOTAL,
    COMPASSES_LIST,
    DUNGEON_MAPS_LIST,
    KEY_SETS,
    SMALL_KEYS_LIST,
    SMALL_KEYS_TOTAL,
} from './keys.js';
import { itemEntries, mmManual } from './manual.js';
import { BOMB_BAG_SIZES, QUIVER_SIZES, SIZE_SETS, WALLET_SIZES } from './sizes.js';
import { SKULLTULA_SET } from './skulltulas.js';
import { withMissionPictures, withStepPictures } from '../zelda/step-pictures.js';
import { SIDE_PICTURES } from './side-pictures.js';
import { STEP_PICTURES } from './step-pictures.js';
import { asPlacedOrMoved, fountainPins, TOWN_FAIRY_BY_DAY_AND_NIGHT, wayInStep } from './fountain-pins.js';
import { SPIDER_PINS } from './side-pins.js';
import { ENTERED_GREAT_BAY_COAST, ENTERED_SWAMP, getChapterReveal, walkthrough } from './walkthrough.js';
import { mmWayOn } from './way-on.js';
import {
    METER_COUNTERS,
    MM_CHESTS_SET,
    MM_CLEARS_SET,
    MM_COLLECT_SET,
    MM_SAVED_SWITCHES_SET,
    MM_WEEK_EVENTS_SET,
    mmWeekEvent,
    DUNGEON_ITEMS_SET,
    FINISHED_SET,
    ROOMS_ENTERED_SET,
} from '../zelda/live.js';

/* "Mask of Truth" → "Truth", "Postman's Hat" → "Postman": the slot shows the distinguishing word. */
export function shortMaskName(name: string): string {
    return name.replace(/^Mask of (the )?/i, '').replace(/('s)?\s*(Mask|Hat|Hood)$/i, '');
}

const masks: CatalogueItem[] = MM_PAUSE_MASK_GRID_24.map(id => {
    const g = MM_MASK_GUIDE[id];
    return {
        id,
        label: g?.name ?? id,
        icon: id,
        category: g?.category === 'transformation' ? 'form' : 'mask',
        short: shortMaskName(g?.name ?? id),
    };
});

/* a mask's slot opens its Where and Needs lines, then how to get it (design rule 10, ITEMS-34) */
export const maskGuide: ReferenceEntry[] = MM_PAUSE_MASK_GRID_24.map(id => {
    const g = MM_MASK_GUIDE[id];
    if (!g) throw new Error(`no guide entry for the mask ${id}`);
    return {
        id,
        title: g.name,
        item: id,
        summary: g.use,
        where: `${g.region} · ${g.timing}`,
        ...g.at,
        ...(g.needs ? { needs: g.needs } : {}),
        ...(g.needsText ? { needsText: g.needsText } : {}),
        notes: [g.hint],
    };
});

const remains: CatalogueItem[] = MM_BOSS_REMAINS.map(r => ({
    id: r.id,
    label: r.name,
    icon: r.id,
    category: 'quest',
}));
/* the temple whose boss leaves each */
const remainsGuide: ReferenceEntry[] = MM_BOSS_REMAINS.map(r => ({
    id: r.id,
    title: r.name,
    item: r.id,
    summary:
        'One Giant freed. With all four, the Giants answer your call above the Clock Tower. While you hold it, the pad at its temple’s entrance takes you straight back to the boss.',
    where: `${r.temple} Temple, from its boss`,
    locationId: r.at,
    /* "Exit to the boss", in all four */
    pinId: 'ex_2',
}));

/* Songs plus the two time variants, which unlock with the Song of Time. */
const songIds = [...new Set(MM_OCARINA_SONGS.map(s => s.unlockedBy ?? s.id))];
/* each song's note in its own colour (MM_TINTED_ICONS), so Ref's Songs page's slots differ */
export const songNote = (id: string) => `song_note_${id.replace(/^song_/, '')}`;
const songs: CatalogueItem[] = songIds.map(id => ({
    id,
    label: MM_OCARINA_SONGS.find(s => s.id === id)?.name ?? id,
    icon: songNote(id),
    category: 'song',
}));

const held = (category: string, labels: Record<string, string>): CatalogueItem[] =>
    Object.entries(labels).map(([id, label]) => ({ id, label, icon: id, category }));

/* What Link carries for a while: traded on, delivered, or poured out. Its slot is there only while he
 * holds it, so one handed over doesn't read as missing. */
const CARRIED = {
    moons_tear: "Moon's Tear",
    land_title_deed: 'Land Title Deed',
    swamp_title_deed: 'Swamp Title Deed',
    mountain_title_deed: 'Mountain Title Deed',
    ocean_title_deed: 'Ocean Title Deed',
    room_key: 'Stock Pot Inn Key',
    letter_to_kafei: 'Letter to Kafei',
    pendant_of_memories: 'Pendant of Memories',
    letter_to_mama: 'Special Delivery to Mama',
    deku_princess: 'Deku Princess (Bottled)',
    spring_water: 'Spring Water',
    hot_spring_water: 'Hot Spring Water',
    zora_egg: 'Zora Egg',
    gold_dust: 'Gold Dust',
    magical_mushroom: 'Magical Mushroom',
    seahorse: 'Seahorse',
    chateau_romani: 'Chateau Romani',
};

export const items: CatalogueItem[] = [
    ...EQUIPMENT,
    ...masks,
    ...remains,
    ...songs,
    { id: 'ocarina_of_time', label: 'Ocarina of Time', icon: 'ocarina_of_time', category: 'item' },
    /* what the grids below hold besides EQUIPMENT and the quest's */
    ...held('equipment', {
        razor_sword: 'Razor Sword',
        gilded_sword: 'Gilded Sword',
        fierce_deity_sword: 'Double Helix Sword',
        heros_shield: "Hero's Shield",
        bombers_notebook: "Bombers' Notebook",
    }),
    ...held('item', {
        bombs: 'Bombs',
        bombchu: 'Bombchu',
        deku_stick: 'Deku Stick',
        deku_nut: 'Deku Nut',
        magic_beans: 'Magic Beans',
        powder_keg: 'Powder Keg',
        pictograph_box: 'Pictograph Box',
        great_fairys_sword: "Great Fairy's Sword",
    }),
    ...held('item', CARRIED),
    { id: 'song_lullaby_intro', label: 'Goron Lullaby Intro', icon: 'song_note_goron_lullaby', category: 'quest' },
];

const whileHeld = (id: string): CatalogueSlot => ({ id, when: { has: id } });

/* Slots, not the core's plain Gear list, whose rows open nothing: a slot opens what the thing does and
 * where it came from (MM-83). In the order of the game's own item screen. */
const GEAR_LAYOUTS: CatalogueLayout[] = [
    {
        kind: 'slotGrid',
        id: 'items',
        title: 'Items',
        columns: 6,
        slots: [
            'ocarina_of_time',
            'heros_bow',
            'fire_arrows',
            'ice_arrows',
            'light_arrows',
            'bombs',
            'bombchu',
            'deku_stick',
            'deku_nut',
            'magic_beans',
            'powder_keg',
            'pictograph_box',
            'lens_of_truth',
            'hookshot',
            'great_fairys_sword',
        ],
    },
    {
        kind: 'slotGrid',
        id: 'equipment',
        title: 'Equipment',
        columns: 6,
        slots: [
            { chain: ['kokiri_sword', 'razor_sword', 'gilded_sword'] },
            { chain: ['heros_shield', 'mirror_shield'] },
            'bombers_notebook',
            whileHeld('fierce_deity_sword'),
        ],
    },
    {
        kind: 'slotGrid',
        id: 'carried',
        title: 'Carrying now',
        columns: 6,
        /* only what is in hand is drawn, so a total would always read full */
        count: false,
        slots: [
            ...Object.keys(CARRIED).map(whileHeld),
            /* half a song, until the other half is learnt */
            {
                id: 'song_lullaby_intro',
                when: { all: [{ has: 'song_lullaby_intro' }, { not: { has: 'song_goron_lullaby' } }] },
            },
        ],
    },
];

const tier = (values: string[]) => Object.fromEntries(values.map((v, i) => [String(i), v]));

/* The decoder gives each card's value under one of two names: `here` where the plain game's list is true, `held`
 * in a randomizer, on a card that opens nothing. */
const TEMPLE_CARDS = [
    { here: 'smallKeysHere', held: 'smallKeysHeld', label: 'Small Keys', icon: 'small_key', list: SMALL_KEYS_LIST },
    { here: 'bossKey', held: 'bossKeyHeld', label: 'Boss Key', icon: 'boss_key', list: BOSS_KEYS_LIST, display: tier(['No', 'Yes']) },
    { here: 'dungeonMap', held: 'dungeonMapHeld', label: 'Dungeon Map', icon: 'dungeon_map', list: DUNGEON_MAPS_LIST, display: tier(['No', 'Yes']) },
    { here: 'compass', held: 'compassHeld', label: 'Compass', icon: 'compass', list: COMPASSES_LIST, display: tier(['No', 'Yes']) },
];

export const counters: CatalogueCounter[] = [
    { id: 'heartContainers', label: 'Hearts', icon: 'heart_container', max: 20 },
    /* on no card: what the Hearts list says of the pieces */
    { id: 'heartsFromPieces', label: 'Hearts from pieces', icon: 'heart_piece', max: HEARTS_FROM_PIECES },
    {
        id: 'heartPieces',
        label: 'Pieces toward a heart',
        icon: 'heart_piece',
        max: 4,
        /* the card counts the four toward the next heart, its list all 52: named here, not by the
         * list's own counter, whose "2/4 collected" would head it */
        opens: { checklist: 'pieces_of_heart' },
    },
    /* where the pieces are somewhere else: the same card, opening nothing */
    { id: 'heartPiecesHeld', label: 'Pieces toward a heart', icon: 'heart_piece', max: 4, amount: true },
    { id: 'bottlesOwned', label: 'Bottles', icon: 'bottle', max: 6 },
    {
        id: 'walletTier',
        label: 'Wallet',
        icon: 'adults_wallet',
        display: tier(['99', '200', '500']),
        /* the smallest is held from the start: its card is no spoiler at nought */
        revealWhen: { counter: 'walletTier', gte: 0 },
        opens: { checklist: WALLET_SIZES.id },
    },
    {
        id: 'quiverTier',
        label: 'Quiver',
        icon: 'heros_bow',
        display: tier(['None', '30', '40', '50']),
        opens: { checklist: QUIVER_SIZES.id },
    },
    {
        id: 'bombBagTier',
        label: 'Bomb Bag',
        icon: 'bomb_bag',
        display: tier(['None', '20', '30', '40']),
        opens: { checklist: BOMB_BAG_SIZES.id },
    },
    /* the temple the player is in, whichever it is: a chip's count, on no card */
    { id: 'strayFairies', label: 'Stray Fairies', max: 15 },
    ...FAIRY_COUNTERS,
    /* on no card: the achievements read both */
    { id: FAIRIES_THIS_CYCLE, label: 'Stray Fairies this cycle', max: TEMPLE_FAIRIES },
    { id: RETURNS_TO_FIRST_DAY, label: 'Returns to the First Day' },
    /* what a door takes, on no card of its own: a chip and the map's doors read it */
    { id: 'smallKeys', label: 'Small Keys', icon: 'small_key', role: 'keys' },
    ...TEMPLE_CARDS.flatMap(({ here, held, list, ...shown }) => [
        { id: here, ...shown, opens: { checklist: list } },
        { id: held, ...shown },
    ]),
    /* outside the temples, where no key is held: the same lists by what is found (MM-80) */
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
    ...METER_COUNTERS,
    { id: 'rupees', label: 'Rupees' },
    { id: 'swampSkulltulas', label: 'Swamp Spider House', icon: 'gold_skulltula', max: 30 },
    { id: 'oceanSkulltulas', label: 'Oceanside Spider House', icon: 'gold_skulltula', max: 30 },
    /* the Spider House the player is in: the counter row's Skulltulas */
    { id: 'skulltulas', label: 'Gold Skulltulas here', icon: 'gold_skulltula', max: 30 },
    /* in a randomizer it counts tokens from anywhere, not this house's spiders: it opens no list */
    { id: 'skulltulasHeld', label: 'Gold Skulltula tokens', icon: 'gold_skulltula', max: 30, amount: true },
    /* each temple's count in its own stray fairy, the colour the game gives that temple's */
    ...MM_GREAT_FAIRY_FOUNTAINS.flatMap(f =>
        f.statKey
            ? [
                  {
                      id: f.statKey,
                      label: `${f.temple.replace(/ Temple$/, '')} Fairies`,
                      icon: f.iconId,
                      max: f.target,
                  },
              ]
            : [],
    ),
    { id: 'clockMinutes', label: 'Clock' },
];

/* The Giants are first seen once a boss falls and its Giant is freed: any Boss Remains held. */
const GIANTS_MET: Condition = { any: MM_BOSS_REMAINS.map(r => ({ has: r.id })) };

/* The Giants' reward is the way up, so on the moon now, or once in a trial there, whose bits the
 * song keeps (z64save.h's ENTERED_MOON_DEKU_, GORON_ and ZORA_TRIAL). Its ENTERED_THE_MOON is unused:
 * nothing sets it. The save holds nothing of the last fight (MM-53). */
const BEEN_TO_THE_MOON: Condition = {
    any: [
        ...['the_moon', 'moon_deku_trial', 'moon_goron_trial', 'moon_zora_trial', 'moon_link_trial', 'majoras_lair'].map(
            at => ({ at }),
        ),
        ...[0x10, 0x20, 0x40].map(trial => mmWeekEvent(3, trial)),
    ],
};

/* Main-story chapters share a group and section; each is a plain mission otherwise. */
const chapter = (m: Omit<CatalogueMission, 'group' | 'section'>): CatalogueMission => ({
    ...m,
    group: 'main',
    section: 'Main Story',
});

const missions: CatalogueMission[] = [
    chapter({
        id: 'prologue',
        title: 'Reclaim the Ocarina of Time',
        detail: 'Clock Town · First Cycle',
        done: { has: 'ocarina_of_time' },
        ask: 'How do I reclaim the Ocarina of Time from Skull Kid?',
    }),
    chapter({
        id: 'woodfall',
        title: 'Southern Swamp & Woodfall Temple',
        where: 'Woodfall',
        done: { has: 'remains_odolwa' },
        steps: [
            {
                id: 'sonata',
                label: 'Learn the Sonata of Awakening (rescue the Deku Princess)',
                done: { has: 'song_sonata' },
            },
            {
                id: 'odolwa',
                label: 'Clear Woodfall Temple and beat its boss',
                done: { has: 'remains_odolwa' },
            },
        ],
        ask: 'What should I do next in Woodfall?',
    }),
    chapter({
        id: 'snowhead',
        title: 'Mountain Village & Snowhead Temple',
        where: 'Snowhead',
        done: { has: 'remains_goht' },
        steps: [
            {
                id: 'lullaby',
                label: "Learn the Goron Lullaby (Goron Elder's son)",
                done: { has: 'song_goron_lullaby' },
            },
            {
                id: 'goht',
                label: 'Clear Snowhead Temple and beat its boss',
                done: { has: 'remains_goht' },
            },
        ],
        ask: 'What should I do next in Snowhead?',
    }),
    chapter({
        id: 'great_bay',
        title: 'Great Bay Coast & Great Bay Temple',
        where: 'Great Bay',
        done: { has: 'remains_gyorg' },
        steps: [
            {
                id: 'bossa_nova',
                label: 'Learn the New Wave Bossa Nova (rescue the 7 Zora Eggs)',
                done: { has: 'song_bossa_nova' },
            },
            {
                id: 'gyorg',
                label: 'Clear Great Bay Temple and beat its boss',
                done: { has: 'remains_gyorg' },
            },
        ],
        ask: 'What should I do next at Great Bay?',
    }),
    chapter({
        id: 'ikana',
        title: 'Ikana Canyon & Stone Tower Temple',
        where: 'Ikana',
        done: { has: 'remains_twinmold' },
        steps: [
            {
                id: 'elegy',
                label: 'Learn the Elegy of Emptiness (Ancient Castle of Ikana)',
                done: { has: 'song_elegy' },
            },
            {
                id: 'twinmold',
                label: 'Clear Stone Tower Temple and beat its boss',
                done: { has: 'remains_twinmold' },
            },
        ],
        ask: 'What should I do next in Ikana?',
    }),
    {
        id: 'moon',
        title: 'Summon the Four Giants',
        group: 'main',
        section: 'Main Story',
        detail: 'Clock Tower Rooftop · Midnight Day 3',
        done: BEEN_TO_THE_MOON,
        revealWhen: GIANTS_MET,
        availableWhen: { all: MM_BOSS_REMAINS.map(r => ({ has: r.id })) },
        ask: 'All four Giants are free. The third day is ending: what do I do on the Clock Tower?',
    },
    ...MM_GREAT_FAIRY_FOUNTAINS.map((f): CatalogueMission => ({
        id: `fairy_${f.id}`,
        title: `${f.place}’s fountain`,
        ...(f.chapter ? { revealWhen: getChapterReveal(f.chapter) } : {}),
        group: 'side',
        section: 'Great Fairy Fountains',
        where: f.where,
        needsText: f.statKey
            ? `The ${f.target} Stray Fairies of ${f.temple}`
            : TOWN_FAIRY_BY_DAY_AND_NIGHT,
        reward: f.reward,
        done: f.rewarded,
        /* the steps say it when all are in hand and only the walk is left: a full count alone doesn't */
        ...(f.statKey
            ? {
                  progress: { counter: f.statKey, target: f.target },
                  steps: [
                      ...wayInStep(f),
                      {
                          id: 'find',
                          label: `Find all ${f.target}`,
                          done: { counter: f.statKey, gte: f.target },
                      },
                      { id: 'return', label: 'Take them to the Great Fairy’s Fountain', done: f.rewarded },
                  ],
              }
            : {}),
        pins: fountainPins(f),
        ask: `How do I return all the Stray Fairies for the ${f.temple} Great Fairy?`,
    })).flatMap(asPlacedOrMoved),
    {
        id: 'spider_swamp',
        title: 'Clear the Swamp Spider House',
        revealWhen: ENTERED_SWAMP,
        group: 'side',
        section: 'Spider Houses',
        needsText: '30 Gold Skulltulas',
        reward: 'Mask of Truth',
        done: { any: [{ counter: 'swampSkulltulas', gte: 30 }, { all: [NOT_MOVED, { has: 'mask_of_truth' }] }] },
        progress: { counter: 'swampSkulltulas', target: 30 },
        pins: SPIDER_PINS.swamp,
        ask: 'Where are the Gold Skulltulas I still need in the Swamp Spider House?',
    },
    {
        id: 'spider_ocean',
        title: 'Clear the Oceanside Spider House',
        revealWhen: ENTERED_GREAT_BAY_COAST,
        group: 'side',
        section: 'Spider Houses',
        needsText: '30 Gold Skulltulas, claimed on Day 1',
        reward: "Giant's Wallet",
        done: {
            any: [
                { counter: 'oceanSkulltulas', gte: 30 },
                { all: [NOT_MOVED, { counter: 'walletTier', gte: 2 }] },
            ],
        },
        progress: { counter: 'oceanSkulltulas', target: 30 },
        pins: SPIDER_PINS.ocean,
        ask: 'Where are the Gold Skulltulas I still need in the Oceanside Spider House?',
    },
];

const songEntry = (s: (typeof MM_OCARINA_SONGS)[number]) => ({
    id: s.id,
    title: s.name,
    /* a time variant has no item of its own: its slot is the Song of Time's */
    item: s.unlockedBy ?? s.id,
    sequence: s.notes.map(n => n.toLowerCase()),
    notes: [s.effect, ...(s.unlockedBy ? ['The Song of Time, played another way.'] : [])],
    revealWhen: { has: s.unlockedBy ?? s.id },
});

/* What a temple's own finds are for. Each is a card on Items while Link is in one; named here, the core
 * leaves it out of its plain Gear list, which would show it a second time (MM-84). */
const TEMPLE_FINDS: ReferenceSection = {
    id: 'temple_finds',
    title: 'Found in a Temple',
    intro: 'What a temple hides, each good only in the one it came from.',
    entries: [
        {
            id: 'temple_small_key',
            title: 'Small Key',
            icon: 'small_key',
            summary: 'Opens one locked door in the temple it came from, and is used up.',
        },
        {
            id: 'temple_boss_key',
            title: 'Boss Key',
            item: 'boss_key',
            revealWhen: ALWAYS,
            summary: 'Opens the big door to that temple’s boss.',
        },
        {
            id: 'temple_dungeon_map',
            title: 'Dungeon Map',
            item: 'dungeon_map',
            revealWhen: ALWAYS,
            summary: 'Draws the rooms you have not been in yet, here on the Map as in the game.',
        },
        {
            id: 'temple_compass',
            title: 'Compass',
            item: 'compass',
            revealWhen: ALWAYS,
            summary: 'Marks the chests and the boss’s room on the game’s own map.',
        },
    ],
};

/** What the inventory's slots open. */
const maskSheets = asMade(maskGuide);
const remainsSheets = asMade(remainsGuide);
const itemSheets = asMade(itemEntries(items));

/** A page of what Link holds, in its slots' own words (MM-141); a count would say how many are still to find. */
const foundPage = (id: string, title: string, intro: string, sheets: readonly ReferenceEntry[]): ReferenceSection => ({
    id,
    title,
    intro,
    badge: '',
    entries: foundOnes(sheets),
});
const FOUND_MASKS = foundPage('found_masks', 'Masks you hold', 'What each mask you have is for.', maskSheets);
const FOUND_ITEMS = foundPage('found_items', 'Items you hold', 'What each thing you have is for.', [...itemSheets, ...remainsSheets]);

const reference: ReferenceSection[] = [
    {
        id: 'songs',
        title: 'Ocarina Songs',
        intro: 'The songs of time and travel first, then those that wake the temples.',
        entries: [
            ...MM_OCARINA_SONGS.filter(s => s.category === 'utility'),
            ...MM_OCARINA_SONGS.filter(s => s.category === 'story'),
        ].map(songEntry),
    },
    TEMPLE_FINDS,
    ...MM_QUICK_REFERENCE_CARDS.map(card => ({
        id: card.id,
        title: card.title,
        intro: card.intro,
        badge: card.badge,
        entries: [
            ...(card.tiers ? [{ id: `${card.id}_tiers`, ...card.tiers }] : []),
            ...(card.entries ?? []),
            ...(card.rows
                ? [
                      {
                          id: `${card.id}_rows`,
                          title: card.rowsTitle ?? card.title,
                          rows: card.rows,
                          ...(card.revealWhen ? { revealWhen: card.revealWhen } : {}),
                      },
                  ]
                : []),
        ],
    })),
];

const WAY_ON = mmWayOn(items);

/** Ref page by page (MM-140). */
const SONG_ENTRIES = reference.find(s => s.id === 'songs')?.entries ?? [];
const PAGES: ManualPage[] = [
    { id: 'story', title: 'Story', kind: 'story', ref: 'backstory', soFar: STORY_SECTION_ID },
    { id: 'characters', title: 'Characters', kind: 'people', ref: 'people' },
    { id: 'controls', title: 'Controls', kind: 'controls', ref: 'how_to_play' },
    onScreenPage(MM_ON_SCREEN),
    { id: 'three_days', title: 'The three days', kind: 'items', ref: 'cycle_persistence' },
    { id: 'songs', title: 'Songs', kind: 'moves', ref: 'songs', revealWhen: anyNamed(SONG_ENTRIES) },
    { id: 'masks', title: 'Masks', kind: 'items', ref: FOUND_MASKS.id, revealWhen: anyFound(FOUND_MASKS.entries) },
    { id: 'items', title: 'Items', kind: 'items', ref: FOUND_ITEMS.id, revealWhen: anyFound(FOUND_ITEMS.entries) },
    { id: 'enemies', title: 'Enemies', kind: 'bestiary', revealWhen: MM_ANY_FOE_MET },
    { id: 'way_on', title: 'The way on', kind: 'obstacles', ref: WAY_ON.id },
    { id: 'temples', title: 'In temples', kind: 'items', ref: 'temple_finds' },
    { id: 'bank_and_smithy', title: 'Bank and smithy', kind: 'items', ref: 'bank_and_smithy' },
];

export const catalogue: Catalogue = withManual({
    variants: [
        { id: 'vanilla', label: 'Vanilla' },
        { id: 'randomizer', label: 'Randomizer', shuffled: true },
    ],
    /* how to beat each enemy, on its card (foes.ts) */
    actorNotes: { file: 'notes/foes.json', reference: MM_FOES_REFERENCE },
    items: [...items, ...inHandItems(MM_USED_UP, items)],
    counters,
    flagSets: [
        'owls',
        MM_CHESTS_SET,
        MM_COLLECT_SET,
        MM_SAVED_SWITCHES_SET,
        MM_CLEARS_SET,
        MM_WEEK_EVENTS_SET,
        DUNGEON_ITEMS_SET,
        ROOMS_ENTERED_SET,
        MM_SMITHY_SET,
        MM_REGIONS_SET,
        MM_LIFTED_CLOUDS_SET,
        FINISHED_SET,
    ],
    inventoryLayouts: [
        /* cards, not the key and token row: a card says how many there are and opens its list, and
         * takes the temple's own colour of fairy. One that isn't read here is left out. */
        {
            kind: 'counters',
            id: 'here',
            title: 'Keys, Fairies & Tokens',
            counters: [
                ...TEMPLE_CARDS.flatMap(c => [c.here, c.held]),
                'smallKeysFound',
                'bossKeysFound',
                ...FAIRY_COUNTERS.map(c => c.id),
                'skulltulas',
                'skulltulasHeld',
            ],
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
            ],
            hideMissing: true,
        },
        ...GEAR_LAYOUTS,
        inHandGrid(MM_USED_UP),
        {
            kind: 'slotGrid',
            id: 'masks',
            title: 'Masks',
            columns: 6,
            slots: [...MM_PAUSE_MASK_GRID_24],
        },
        {
            kind: 'slotGrid',
            id: 'remains',
            title: 'Boss Remains',
            columns: 4,
            slots: MM_BOSS_REMAINS.map(r => r.id),
        },
    ],
    missions: withMissionPictures(missions, SIDE_PICTURES),
    /* a heading is drawn over its quests even while they wait (MM-95) */
    missionSections: [
        { section: 'Spider Houses', revealWhen: { any: [ENTERED_SWAMP, ENTERED_GREAT_BAY_COAST] } },
    ],
    collectibles: [
        {
            id: 'pieces_of_heart',
            title: 'Pieces of Heart found',
            noun: 'Piece of Heart',
            icon: 'heart_piece',
            entries: PIECES_OF_HEART,
        },
        HEARTS_SET,
        ...FAIRY_SETS,
        ...KEY_SETS,
        BOTTLE_SET,
        ...SIZE_SETS,
        SKULLTULA_SET,
        {
            id: 'owl_statues',
            title: 'Owl Statues',
            noun: 'Owl Statue',
            icon: 'owl_statue',
            entries: asMade(MM_OWL_STATUES.map((o): CollectibleEntry => ({
                id: `owl_${o.locationId}`,
                /* the set says Owl Statue: a row is named by its place alone */
                name: o.name,
                locationId: o.locationId,
                collectedBy: { bit: { set: 'owls', index: o.bit >> 3, mask: 1 << (o.bit & 7) } },
            }))),
        },
    ],
    /* the manual's sections after the game's own pages (backstory, story, people, how to play) */
    reference: [
        ...reference.map(s => ({ ...s, entries: placesAsMade(s.entries) })),
        FOUND_MASKS,
        FOUND_ITEMS,
        /* what opens the way is the same wherever the game's things are, so it stays as it is */
        WAY_ON,
        ...mmManual({ main: missions.filter(m => m.group === 'main'), giantsMet: GIANTS_MET }),
    ],
    roomThings: MM_ROOM_THINGS,
    itemGuide: [...maskSheets, ...remainsSheets, ...itemSheets],
    chips,
    pinCategories: [{ id: PIN_CATEGORIES.bosses, label: 'Bosses', shownByDefault: true, icon: 'enemy', doneWord: 'Beaten' }],
    pinRules,
    walkthrough: withStepPictures(needsInHand(walkthrough, MM_USED_UP), STEP_PICTURES),
}, { logo: 'game_logo', sections: PAGES });
