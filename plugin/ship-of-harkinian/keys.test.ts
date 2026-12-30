import {
    collectibleRowStatus,
    findCounterChecklist,
    getCounterView,
    layoutCounterIds,
    type GameState,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { decodeSohSnapshot, type SohRawSnapshot } from './decode.js';
import { sohSnapshot } from './fixtures/snapshots.js';
import { OOT_SCENE_IDS } from './ids.js';
import { catalogue } from './pack.js';
import { CHEST_PLACES } from './tools/data/check-names.js';

/* OOT-81 and OOT-82: the keys, maps and compasses of the dungeons, opened from their cards on Items. */

/*
 * Transcribed apart from catalogue/keys.ts, from the archive's room files: the chests and the
 * collectible flags (`c`) of each dungeon's small keys, by scene.
 */
const SMALL_KEYS: Record<number, string[]> = {
    3: ['0', '2', '3', '9', '13'],
    4: ['1', '2', '3', '4', '6', '8', '9', '11'],
    5: ['0', '1', '3', '6', '8', '10'],
    6: ['0', '1', '2', '5', '7'],
    7: ['2', '4', '13', '20', 'c1'],
    8: ['5', '8', 'c1'],
    11: ['0', '1', '3', '4', '11', '13', '16', '20', 'c1'],
    12: ['c10', 'c12', 'c14', 'c15'],
    13: ['16', '17'],
};
const BOSS_KEYS: Record<number, string[]> = { 3: ['14'], 4: ['12'], 5: ['5'], 6: ['10'], 7: ['11'], 10: ['11'] };
const DUNGEON_MAPS: Record<number, string[]> = {
    0: ['3'], 1: ['8'], 2: ['2'], 3: ['1'], 4: ['10'], 5: ['2'], 6: ['3'], 7: ['1'], 8: ['7'], 9: ['0'],
};
const COMPASSES: Record<number, string[]> = {
    0: ['2'], 1: ['5'], 2: ['4'], 3: ['15'], 4: ['7'], 5: ['9'], 6: ['4'], 7: ['3'], 8: ['1'], 9: ['1'],
};
/* inventory.dungeonItems' bits */
const HELD = [
    ['boss_keys', BOSS_KEYS, 0x01, 'bossKey'],
    ['compasses', COMPASSES, 0x02, 'compass'],
    ['dungeon_maps', DUNGEON_MAPS, 0x04, 'dungeonMap'],
] as const;

const [PLAIN, MASTER_QUEST, RANDOMIZER] = [0, 1, 2];
const [HIDEOUT, TOWER, FIELD, TREASURE_CHEST_GAME] = [12, 10, 0x51, 0x10];
const BOTH_QUESTS = [HIDEOUT, TOWER];

const words = (set: Record<number, number> = {}) => Array.from({ length: 101 }, (_, scene) => set[scene] ?? 0);
const save = (over: Partial<SohRawSnapshot>): GameState =>
    decodeSohSnapshot({
        ...sohSnapshot(),
        sceneChest: words(),
        sceneCollect: words(),
        dungeonItems: words().slice(0, 19),
        ...over,
    });

const pinIds = (keys: string[]) => keys.map(k => (k.startsWith('c') ? `key_${k}` : `chest_${k}`));
const placed = (keys: Record<number, string[]>) =>
    Object.entries(keys).flatMap(([scene, k]) => pinIds(k).map(pin => `${OOT_SCENE_IDS[Number(scene)]} ${pin}`));
const setOf = (id: string) => {
    const set = catalogue.collectibles.find(s => s.id === id);
    if (!set?.entries) throw new Error(`no list ${id}`);
    return { ...set, entries: set.entries };
};
const rowsIn = (list: string, state: GameState) =>
    setOf(list).entries.flatMap(e => {
        const status = collectibleRowStatus(e, state);
        return status === null ? [] : [{ at: `${e.locationId} ${e.pinId}`, status }];
    });
const listed = (list: string, state: GameState) => rowsIn(list, state).map(r => r.at).sort();
const ticked = (list: string, state: GameState) => rowsIn(list, state).flatMap(r => (r.status === 'collected' ? [r.at] : []));

/** The cards at the top of Items, each with the list it opens. */
const NO_SPIDERS = [0, 0, 0, 0, 0, 0];
const cards = (state: GameState) => {
    const layout = catalogue.inventoryLayouts[0];
    if (layout?.kind !== 'counters') throw new Error('no layout of cards');
    return layoutCounterIds(layout, state).map(id => {
        const counter = catalogue.counters.find(c => c.id === id);
        if (!counter) throw new Error(`no counter ${id}`);
        return [counter.label, getCounterView(counter, state)?.text, findCounterChecklist(catalogue, id)?.id];
    });
};

describe.each(Object.entries(SMALL_KEYS))('OOT-81: the small keys of scene %s', (id, keys) => {
    const scene = Number(id);
    const at = OOT_SCENE_IDS[scene];

    it('lists its own and no other’s', () =>
        expect(listed('small_keys', save({ sceneNum: scene }))).toEqual(pinIds(keys).map(p => `${at} ${p}`).sort()));

    it.each(keys)('%s ticks its own row alone', key => {
        const flag = { [scene]: (1 << Number(key.replace('c', ''))) >>> 0 };
        const [taken, other] = key.startsWith('c') ? ['sceneCollect', 'sceneChest'] : ['sceneChest', 'sceneCollect'];
        const inScene = (field: string) => save({ sceneNum: scene, [field]: words(flag) });
        expect(ticked('small_keys', inScene(taken ?? ''))).toEqual(pinIds([key]).map(p => `${at} ${p}`));
        /* the same number of the other kind is another thing's: it ticks no row of this key's */
        expect(ticked('small_keys', inScene(other ?? ''))).not.toContain(`${at} ${pinIds([key])[0]}`);
    });
});

describe.each(HELD)('OOT-81: %s, by the save’s word that it is held', (list, keys, bit, counter) => {
    it.each(Object.keys(keys).map(Number))('in scene %i', scene => {
        const items = (mine: number, theirs: number) =>
            Array.from({ length: 19 }, (_, s) => (s === scene ? mine : theirs));
        const here = placed({ [scene]: keys[scene] ?? [] });
        const state = save({ sceneNum: scene, dungeonItemsByte: bit, dungeonItems: items(bit, 0) });
        expect(ticked(list, state)).toEqual(here);
        expect(state.counters?.[`${counter}Here`]).toBe(1);
        const without = save({ sceneNum: scene, dungeonItemsByte: 7 & ~bit, dungeonItems: items(7 & ~bit, 7) });
        expect(rowsIn(list, without)).toEqual(here.map(at => ({ at, status: 'missing' })));
        expect(without.counters?.[`${counter}Here`]).toBe(0);
    });
});

describe('OOT-81: a boss’s room and the rest of Hyrule', () => {
    /* Ganondorf's room, at the top of the tower, is numbered after the eight */
    it.each([...[0, 1, 2, 3, 4, 5, 6, 7].map(d => [d, 0x11 + d]), [0x0a, 0x19]])('dungeon %i’s boss’s room, %i, has its lists', (dungeon, room) => {
        const lair = save({ sceneNum: room });
        const inside = save({ sceneNum: dungeon });
        for (const list of ['small_keys', 'boss_keys', 'dungeon_maps', 'compasses'])
            expect(listed(list, lair)).toEqual(listed(list, inside));
        expect(cards(lair)).toEqual(cards(inside));
    });

    it('outside them all, every dungeon’s, once each', () => {
        const state = save({ sceneNum: FIELD });
        expect(listed('small_keys', state)).toEqual(placed(SMALL_KEYS).sort());
        expect(listed('small_keys', state)).toHaveLength(47);
        expect(listed('boss_keys', state)).toEqual(placed(BOSS_KEYS).sort());
        expect(listed('dungeon_maps', state)).toEqual(placed(DUNGEON_MAPS).sort());
        expect(listed('compasses', state)).toEqual(placed(COMPASSES).sort());
    });

    it('the cards count what is found over them all: chests and loose keys, and no other chest', () => {
        const items = words().slice(0, 19);
        items[3] = 0x07;
        items[10] = 0x01;
        items[4] = 0x06;
        const state = save({
            sceneNum: FIELD,
            sceneChest: words({ 3: (1 << 3) | (1 << 1), 13: 1 << 17 }),
            sceneCollect: words({ 12: 1 << 10, 7: (1 << 1) | (1 << 2) }),
            dungeonItems: items,
        });
        expect(cards(state)).toEqual([
            ['Small Keys found', '4/47', 'small_keys'],
            ['Boss Keys found', '2/6', 'boss_keys'],
            ['Gold Skulltulas', '0/100', 'gold_skulltulas'],
        ]);
    });
});

describe('the cards of the place Link is in', () => {
    const TOKENS = ['Gold Skulltulas', '0/100', 'gold_skulltulas'];
    it.each<[string, Partial<SohRawSnapshot>, unknown[]]>([
        [
            'OOT-81: a temple',
            { sceneNum: 5, smallKeys: 2, dungeonItemsByte: 0x06 },
            [
                ['Small Keys', '2', 'small_keys'],
                ['Boss Key', 'No', 'boss_keys'],
                ['Dungeon Map', 'Yes', 'dungeon_maps'],
                ['Compass', 'Yes', 'compasses'],
            ],
        ],
        [
            'OOT-81: the Deku Tree has no keys, and says nothing of them',
            { sceneNum: 0 },
            [
                ['Dungeon Map', 'No', 'dungeon_maps'],
                ['Compass', 'No', 'compasses'],
            ],
        ],
        ['OOT-81: the hideout', { sceneNum: HIDEOUT, smallKeys: 1 }, [['Small Keys', '1', 'small_keys']]],
        [
            'OOT-82: a temple in Master Quest: held, and nothing opens',
            { sceneNum: 5, questId: MASTER_QUEST, smallKeys: 2, dungeonItemsByte: 0x01 },
            [
                ['Small Keys', '2', undefined],
                ['Boss Key', 'Yes', undefined],
                ['Dungeon Map', 'No', undefined],
                ['Compass', 'No', undefined],
            ],
        ],
        [
            'OOT-82: the hideout in Master Quest is the plain game’s',
            { sceneNum: HIDEOUT, questId: MASTER_QUEST, smallKeys: 1 },
            [['Small Keys', '1', 'small_keys']],
        ],
        [
            'OOT-82: the hideout in a randomizer is not',
            { sceneNum: HIDEOUT, questId: RANDOMIZER, smallKeys: 1, gsFlags: NO_SPIDERS },
            [['Small Keys', '1', undefined]],
        ],
        ['OOT-82: outside in Master Quest', { sceneNum: FIELD, questId: MASTER_QUEST }, []],
        ['OOT-82: outside in a randomizer', { sceneNum: FIELD, questId: RANDOMIZER, gsFlags: NO_SPIDERS }, []],
        [
            'OOT-82: the Treasure Chest Game',
            { sceneNum: TREASURE_CHEST_GAME, smallKeys: 1 },
            [['Small Keys', '1', undefined]],
        ],
    ])('%s', (_, over, expected) => expect(cards(save(over))).toEqual([...expected, TOKENS]));

    it('the title: no save read, no card', () => expect(cards(save({ gameMode: 1 }))).toEqual([]));

    it('a locked door still reads the keys held, whichever quest', () => {
        for (const questId of [PLAIN, MASTER_QUEST, RANDOMIZER])
            expect(save({ sceneNum: 5, questId, smallKeys: 2 }).counters?.['smallKeys']).toBe(2);
        expect(catalogue.counters.filter(c => c.role === 'keys').map(c => c.id)).toEqual(['smallKeys']);
    });
});

describe('OOT-82: a row is there only where it is true', () => {
    const lists = ['small_keys', 'boss_keys', 'dungeon_maps', 'compasses'];
    const everyRow = (questId: number) =>
        [...Array(14).keys(), FIELD].flatMap(sceneNum => lists.flatMap(l => listed(l, save({ sceneNum, questId }))));

    it('none in a randomizer', () => expect(everyRow(RANDOMIZER)).toEqual([]));

    it('in Master Quest the hideout’s and the tower’s alone', () => {
        const places = new Set(everyRow(MASTER_QUEST).map(r => r.split(' ')[0]));
        expect([...places].sort()).toEqual(BOTH_QUESTS.map(s => OOT_SCENE_IDS[s]).sort());
    });
});

describe('OOT-81: the rows', () => {
    const rows = ['small_keys', 'boss_keys', 'dungeon_maps', 'compasses'].flatMap(l => setOf(l).entries);

    it('are named in the words their chests’ pins have', () => {
        const sceneOf = new Map(Object.entries(OOT_SCENE_IDS).map(([n, id]) => [id, n]));
        const chests = rows.filter(r => r.pinId?.startsWith('chest_'));
        expect(chests).toHaveLength(66);
        for (const { locationId = '', pinId = '', name } of chests)
            expect([pinId, name]).toEqual([
                pinId,
                CHEST_PLACES.get(`${sceneOf.get(locationId)}_${pinId.replace('chest_', '')}`),
            ]);
    });

    it('say how to get there, and need only items the pack knows', () => {
        const items = new Set(catalogue.items.map(i => i.id));
        expect(rows.filter(r => !r.where).map(r => r.id)).toEqual([]);
        expect(rows.flatMap(r => r.needItems ?? []).filter(i => !items.has(i))).toEqual([]);
        expect(new Set(rows.map(r => r.id)).size).toBe(rows.length);
    });
});

/*
 * OOT-89: what no way to each goes without, from the dungeon's door. Transcribed apart from catalogue/keys.ts and
 * hearts.ts, by taking each item in turn out of a full bag and asking the rules Ship of Harkinian 9.1.2's
 * randomizer goes by, with no tricks, whether the place can still be reached (facts only).
 */
const NEVER_WITHOUT: Record<string, Record<string, string>> = {
    small_keys: {
        'forest_temple chest_13': 'fairy_bow gorons_bracelet',
        'fire_temple chest_1': 'goron_tunic',
        'fire_temple chest_2': 'goron_tunic bombs',
        'fire_temple chest_4': 'goron_tunic',
        'fire_temple chest_3': 'goron_tunic gorons_bracelet',
        'fire_temple chest_6': 'goron_tunic gorons_bracelet',
        'fire_temple chest_8': 'goron_tunic gorons_bracelet',
        'fire_temple chest_11': 'goron_tunic gorons_bracelet bombs',
        'fire_temple chest_9': 'goron_tunic gorons_bracelet megaton_hammer song_time',
        'water_temple chest_1': 'iron_boots zora_tunic song_lullaby',
        'water_temple chest_10': 'iron_boots song_lullaby hookshot',
        'water_temple chest_8': 'iron_boots zora_tunic song_lullaby gorons_bracelet fairy_bow',
        'water_temple chest_6': 'iron_boots zora_tunic song_lullaby hookshot',
        'water_temple chest_0': 'iron_boots zora_tunic song_lullaby bombs',
        'water_temple chest_3': 'song_lullaby hookshot song_time fairy_bow',
        'spirit_temple chest_7': 'silver_gauntlets',
        'spirit_temple chest_1': 'bombs',
        'spirit_temple chest_2': 'silver_gauntlets song_lullaby',
        'spirit_temple chest_5': 'silver_gauntlets bombs mirror_shield',
        'shadow_temple chest_2': 'lens_of_truth hover_boots',
        'shadow_temple chest_4': 'lens_of_truth hover_boots bombs gorons_bracelet',
        'shadow_temple key_c1': 'lens_of_truth hover_boots bombs hookshot',
        'shadow_temple chest_20': 'lens_of_truth hover_boots bombs hookshot',
        'shadow_temple chest_13': 'lens_of_truth hover_boots bombs hookshot song_lullaby',
        'gerudo_training_ground chest_1': 'bombs',
        'gerudo_training_ground chest_11': 'lens_of_truth',
        'gerudo_training_ground chest_16': 'hookshot megaton_hammer',
        'gerudo_training_ground chest_3': 'hookshot fairy_bow',
        'gerudo_training_ground chest_4': 'hookshot fairy_bow lens_of_truth',
        'gerudo_training_ground chest_20': 'hookshot silver_gauntlets lens_of_truth',
        'gerudo_training_ground chest_13': 'hookshot iron_boots zora_tunic song_time',
        'inside_ganons_castle chest_16': 'golden_gauntlets lens_of_truth',
        'inside_ganons_castle chest_17': 'golden_gauntlets song_lullaby',
    },
    boss_keys: {
        'forest_temple chest_14': 'fairy_bow gorons_bracelet',
        'fire_temple chest_12': 'megaton_hammer',
        'water_temple chest_5': 'iron_boots zora_tunic longshot',
        'spirit_temple chest_10': 'silver_gauntlets song_lullaby hookshot fairy_bow',
        'shadow_temple chest_11': 'lens_of_truth hover_boots bombs hookshot song_lullaby dins_fire',
    },
    dungeon_maps: {
        'jabu_jabu chest_2': 'boomerang',
        'fire_temple chest_10': 'goron_tunic gorons_bracelet',
        'water_temple chest_2': 'iron_boots zora_tunic song_lullaby',
        'shadow_temple chest_1': 'lens_of_truth',
        'ice_cavern chest_0': 'bottle',
    },
    compasses: {
        'jabu_jabu chest_4': 'boomerang',
        'forest_temple chest_15': 'fairy_bow gorons_bracelet',
        'fire_temple chest_7': 'goron_tunic gorons_bracelet',
        'water_temple chest_9': 'iron_boots zora_tunic hookshot',
        'spirit_temple chest_4': 'silver_gauntlets song_lullaby hookshot',
        'shadow_temple chest_3': 'lens_of_truth hover_boots',
        'ice_cavern chest_1': 'bottle',
    },
    hearts: {
        'deku_tree ex_2': 'slingshot',
        'dodongos_cavern ex_2': 'bombs',
        'jabu_jabu ex_2': 'boomerang',
        'forest_temple ex_2': 'fairy_bow gorons_bracelet',
        'fire_temple ex_2': 'goron_tunic megaton_hammer',
        'water_temple ex_2': 'longshot song_lullaby',
        'spirit_temple ex_2': 'silver_gauntlets bombs hookshot mirror_shield',
        'shadow_temple ex_2': 'lens_of_truth hover_boots bombs hookshot song_lullaby',
    },
};

describe('OOT-89: a row names everything it takes', () => {
    const rowAt = (list: string, at: string) => {
        const row = setOf(list).entries.find(e => `${e.locationId} ${e.pinId}` === at);
        if (!row) throw new Error(`no row ${at} in ${list}`);
        return row;
    };

    it.each(Object.entries(NEVER_WITHOUT).flatMap(([list, rows]) => Object.entries(rows).map(r => [list, ...r] as const)))(
        '%s, %s',
        (list, at, items) => expect(rowAt(list, at).needItems).toEqual(expect.arrayContaining(items.split(' '))),
    );

    it.each(Object.entries(BOSS_KEYS).filter(([scene]) => Number(scene) !== TOWER))(
        'the boss of scene %s takes all its Boss Key does',
        scene => {
            const place = OOT_SCENE_IDS[Number(scene)];
            const key = setOf('boss_keys').entries.find(e => e.locationId === place);
            expect(key?.needItems).toBeDefined();
            expect(rowAt('hearts', `${place} ex_2`).needItems).toEqual(expect.arrayContaining(key?.needItems ?? []));
        },
    );

    it.each([
        ['small_keys', 'bottom_of_the_well key_c1', [['Deku Stick'], ["Din's Fire"]]],
        ['small_keys', 'spirit_temple chest_0', [['Child', 'Boomerang'], ['Child', 'Fairy Slingshot']]],
        ['small_keys', 'spirit_temple chest_7', [['Adult', 'Fairy Bow'], ['Adult', 'Hookshot']]],
        ['small_keys', 'water_temple chest_0', [['Fairy Bow'], ['Hookshot'], ["Din's Fire"]]],
        ['small_keys', 'gerudo_training_ground chest_3', [['Megaton Hammer'], ['Lens of Truth']]],
        ['dungeon_maps', 'dodongos_cavern chest_8', [["Goron's Bracelet"], ['Bombs'], ['Megaton Hammer']]],
        ['dungeon_maps', 'shadow_temple chest_1', [['Hover Boots'], ['Hookshot']]],
        [
            'dungeon_maps',
            'spirit_temple chest_3',
            [
                ['Child', 'Bombs', 'Deku Stick'],
                ['Adult', 'Silver Gauntlets', "Din's Fire"],
                ['Adult', 'Silver Gauntlets', 'Fairy Bow', 'Fire Arrows'],
            ],
        ],
        [
            'compasses',
            'dodongos_cavern chest_5',
            [
                ['Child', 'Deku Stick', "Goron's Bracelet"],
                ['Adult', "Goron's Bracelet"],
                ['Adult', 'Bombs'],
            ],
        ],
        ['hearts', 'fire_temple ex_2', [['Hover Boots'], ['Bombs', "Goron's Bracelet"]]],
        ['hearts', 'shadow_temple ex_2', [['Fairy Bow'], ['Longshot', "Scarecrow's Song"]]],
    ])('and where one of several does, which: %s, %s', (list, at, any) => expect(rowAt(list, at).needs).toEqual(any));
});

describe('OOT-83: an upgrade is all it replaced', () => {
    const [HOOKSHOT, LONGSHOT, OCARINA_OF_TIME, NONE] = [0x0a, 0x0b, 0x08, 0xff];
    const bag = (...codes: number[]) => [...codes, ...Array<number>(24 - codes.length).fill(NONE)];
    it.each<[string, Partial<SohRawSnapshot>, string[], string[]]>([
        ['the Longshot', { invItems: bag(LONGSHOT) }, ['longshot', 'hookshot'], []],
        ['the Hookshot', { invItems: bag(HOOKSHOT) }, ['hookshot'], ['longshot']],
        ['the Ocarina of Time', { invItems: bag(OCARINA_OF_TIME) }, ['ocarina_time', 'ocarina_fairy'], []],
        [
            'the Golden Gauntlets',
            { invUpgrades: 3 << 6 },
            ['golden_gauntlets', 'silver_gauntlets', 'gorons_bracelet'],
            [],
        ],
        ['the Silver Gauntlets', { invUpgrades: 2 << 6 }, ['silver_gauntlets', 'gorons_bracelet'], ['golden_gauntlets']],
        ['the Golden Scale', { invUpgrades: 2 << 9 }, ['golden_scale', 'silver_scale'], []],
        ['the Silver Scale', { invUpgrades: 1 << 9 }, ['silver_scale'], ['golden_scale']],
    ])('%s', (_, over, has, hasNot) => {
        const { inventory } = save(over);
        expect(inventory).toEqual(expect.arrayContaining(has));
        for (const id of hasNot) expect(inventory).not.toContain(id);
    });
});
