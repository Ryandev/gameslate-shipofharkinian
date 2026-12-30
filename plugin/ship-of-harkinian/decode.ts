import type { EnemyActor, GamePhase, GameState, NpcActor } from '@mabelguide/sdk';
import {
    DUNGEON_ITEMS_SET,
    finishedBytes,
    FINISHED_SET,
    inRoomCells,
    meterCounters,
    noSaveRead,
    ootDungeonMapHeld,
    OOT_INF_TABLE_SET,
    OOT_BOSS_KEY_BIT,
    OOT_COMPASS_BIT,
    OOT_DUNGEON_MAP_BIT,
    readsPlayersSave,
    ROOMS_ENTERED_SET,
    zeldaPosition,
    type ZeldaSaveFields,
} from '../zelda/live.js';
import {
    bossKeysFound,
    hasBossKey,
    hasMapAndCompass,
    hasSmallKeys,
    listIsTrue,
    smallKeysFound,
} from './catalogue/keys.js';
import { WORLD_MAP_READ_FLAG } from '../zelda/live.js';
import { BEATEN_SET, FOES_COUNTED_FLAG, WORLD_AREAS_SET } from './foe-records.js';
import { BOSS_DUNGEONS, findDungeonScene, HEART_CONTAINER_FLAG, HEARTS_AT_THE_START, lairScene } from './dungeons.js';
import { escapeFlags } from './escape.js';
import { OOT_ITEM_IDS, OOT_QUEST_BITS, OOT_SCENE_IDS, OOT_USED_UP } from './ids.js';
import { inHand } from '../zelda/in-hand.js';
import { keysAhead } from './catalogue/dungeon-steps/locks-ahead.js';

/* What the memory source reads each tick, already split into plain fields (see source.ts). */
export interface SohRawSnapshot {
    timestamp: number;
    frame: number;
    gameMode: number;
    hasValidSave: boolean;
    questId: number;
    /** gSaveContext.entranceIndex, the way Link last came in by; an older wrapper doesn't send it */
    entranceIndex?: number;
    linkAge: number;
    sceneNum: number;
    roomId: number | undefined;
    pauseState: number;
    csState: number;
    /** builds that know where to look: a screen transition is running (Player_InBlockingCsMode) */
    inTransition?: boolean;
    /** builds that know where to look: the player has no control (a scripted scene, dying) */
    playerInCutscene?: boolean;
    sceneSetupIndex: number;
    health: number;
    healthCapacity: number;
    magicLevel: number;
    magic: number;
    magicCapacity: number;
    rupees: number;
    gsTokens: number;
    equippedButton0: number;
    invItems: number[];
    /** builds that know where to look: how many of what each of the first 16 places holds */
    ammo?: number[];
    invEquipment: number;
    /** Distinguishes Biggoron's Sword (1) from the Giant's Knife (0); both set equipment bit 0x0004. */
    bgsFlag?: number;
    /** gSaveContext.gsFlags[6] as raw u32s (byte i = Gold Skulltula area i). */
    gsFlags?: number[];
    /** Per-scene SavedSceneFlags chest/collect words (index = scene number), merged with live flags. */
    sceneChest?: number[];
    sceneCollect?: number[];
    /** Per-scene SavedSceneFlags switch (swch) and room-clear words, the current scene's live. */
    sceneSwitch?: number[];
    sceneClear?: number[];
    /** builds that know where to look: each scene's rooms entered, one bit a room */
    roomsEntered?: number[];
    /** gSaveContext.worldMapAreaData, a bit for each area of the world map been to; an older wrapper doesn't send it */
    worldAreas?: number;
    /** builds that know where to look: how many of each kind of enemy this file has beaten */
    beatenCounts?: number[];
    /** each dungeon's Boss Key, Compass and Map bits */
    dungeonItems?: number[];
    /** gSaveContext.isDoubleDefenseAcquired (the last Great Fairy's gift). */
    doubleDefense?: boolean;
    /** inventory.dungeonItems[SCENE_GANONS_TOWER]: bit 0 the tower's boss key. */
    ganonsTowerItems?: number;
    /** gSaveContext.itemGetInf[4] (u16). */
    itemGetInf?: number[];
    /** gSaveContext.infTable[30] (u16): whom Link has spoken to, and what he has shown them. */
    infTable?: number[];
    /** builds that keep a note of it: Ganon has been beaten on this file */
    finished?: boolean;
    invUpgrades: number;
    questItems: number;
    dungeonItemsByte: number;
    smallKeys: number;
    eventChkInf: number[];
    pos: { x: number; y: number; z: number } | null;
    yawU16: number;
    enemies?: EnemyActor[];
    npcs?: NpcActor[];
}

/* gSaveContext.gameMode */
const GAMEMODE_TITLE = 1;
const GAMEMODE_FILE_SELECT = 2;
const GAMEMODE_END_CREDITS = 3;
/* Scene setups 4+ are cutscene layers. */
const FIRST_CUTSCENE_SETUP = 4;
/* SoH's quest id; 2 (a randomizer save) and 3 (a Boss Rush) aren't supported (README, Limitations) */
const QUEST_VANILLA = 0;
const QUEST_MASTER = 1;
const QUEST_RANDOMIZER = 2;
const QUEST_BOSS_RUSH = 3;
/* since SoH 9.3: a timed run of the plain game or of Master Quest, on the same maps and flags
 * (IS_VANILLA and IS_MASTER_QUEST count them in) */
const QUEST_SPEEDRUN = 4;
const QUEST_SPEEDRUN_MASTER = 5;
/* a variant for each quest with no difficulty of its own; the catalogue declares only the randomizer's */
const OTHER_VARIANTS: ReadonlyMap<number, string> = new Map([
    [QUEST_RANDOMIZER, 'randomizer'],
    [QUEST_BOSS_RUSH, 'boss_rush'],
]);
const UNSUPPORTED_VARIANT = 'unsupported';
const LINK_AGE_CHILD = 1;
const EMPTY_ITEM_SLOT = 0xff;
/* DUNGEON_KEY_BOSS: bit 0 of a scene's dungeon items */
const DUNGEON_BOSS_KEY_BIT = 0x01;

/* gSaveContext.inventory.equipment bits → item ids (bit 0x0004 is handled with bgsFlag). */
const EQUIPMENT_BITS: ReadonlyArray<readonly [number, string]> = [
    [0x0010, 'deku_shield'],
    [0x0020, 'hylian_shield'],
    [0x0040, 'mirror_shield'],
    [0x0200, 'goron_tunic'],
    [0x0400, 'zora_tunic'],
    [0x2000, 'iron_boots'],
    [0x4000, 'hover_boots'],
];
const STRENGTH_ITEMS = ['gorons_bracelet', 'silver_gauntlets', 'golden_gauntlets'] as const;
const SCALE_ITEMS = ['silver_scale', 'golden_scale'] as const;
const DUNGEON_ITEM_BITS: ReadonlyArray<readonly [number, string]> = [
    [0x01, 'boss_key'],
    [0x02, 'compass'],
    [0x04, 'dungeon_map'],
];

/* an upgrade takes its first form's place in the save and does all that did: who holds it lacks neither */
const UPGRADES: ReadonlyArray<readonly [string, ...string[]]> = [
    ['longshot', 'hookshot'],
    ['ocarina_time', 'ocarina_fairy'],
    ['golden_gauntlets', 'silver_gauntlets', 'gorons_bracelet'],
    ['silver_gauntlets', 'gorons_bracelet'],
    ['golden_scale', 'silver_scale'],
];

function phaseFor(snap: SohRawSnapshot): GamePhase {
    if (snap.gameMode === GAMEMODE_TITLE) return 'title';
    if (snap.gameMode === GAMEMODE_FILE_SELECT || !snap.hasValidSave) return 'menu';
    if (snap.gameMode === GAMEMODE_END_CREDITS) return 'cutscene';
    if (snap.pauseState !== 0) return 'paused';
    if (snap.inTransition) return 'loading';
    /* the game's own answer when the build reads it: a new game's opening scene setup lasts
     * past its cutscene (Link's house), so the setup alone calls play a cutscene */
    if (snap.playerInCutscene !== undefined)
        return snap.csState !== 0 || snap.playerInCutscene ? 'cutscene' : 'in_stage';
    if (snap.csState !== 0 || snap.sceneSetupIndex >= FIRST_CUTSCENE_SETUP) return 'cutscene';
    return 'in_stage';
}

/* A randomizer is declared as shuffled, so the core says its items are. A Boss Rush, or a quest this doesn't
 * know, reads as a variant the catalogue doesn't declare: unknown to the core. Either way it withholds the
 * curated hints and item-decided objectives, where no variant at all would read as the plain game. */
function questFields(questId: number): Pick<GameState, 'difficulty' | 'variant'> {
    if (questId === QUEST_MASTER || questId === QUEST_SPEEDRUN_MASTER)
        return { difficulty: 'master_quest', variant: 'master_quest' };
    if (questId === QUEST_VANILLA || questId === QUEST_SPEEDRUN)
        return { difficulty: 'normal', variant: 'vanilla' };
    return { variant: OTHER_VARIANTS.get(questId) ?? UNSUPPORTED_VARIANT };
}

/* a randomizer, or any other kind of file that doesn't keep things where the game put them (Boss Rush) */
const isMoved = (snap: SohRawSnapshot): boolean => questFields(snap.questId).difficulty === undefined;

function addEquipment(items: Set<string>, snap: SohRawSnapshot): void {
    if (snap.invEquipment & 0x0001) items.add('kokiri_sword');
    if (snap.invEquipment & 0x0002) items.add('master_sword');
    /* Older bridges don't send bgsFlag; keep their previous behaviour. */
    if (snap.invEquipment & 0x0004)
        items.add(snap.bgsFlag === 0 ? 'giants_knife' : 'biggoron_sword');
    for (const [bit, id] of EQUIPMENT_BITS) if (snap.invEquipment & bit) items.add(id);
}

/* Upgrades: strength in bits 6..8, scale in bits 9..11 (z64item.h UpgradeType). */
function addUpgrades(items: Set<string>, invUpgrades: number): void {
    const strength = (invUpgrades >> 6) & 0x7;
    if (strength >= 1) items.add(STRENGTH_ITEMS[Math.min(strength, 3) - 1] ?? 'golden_gauntlets');
    const scale = (invUpgrades >> 9) & 0x7;
    if (scale >= 1) items.add(SCALE_ITEMS[Math.min(scale, 2) - 1] ?? 'golden_scale');
}

function inventoryFor(snap: SohRawSnapshot, equipped: string | null): Set<string> {
    const items = new Set<string>();
    for (const raw of snap.invItems) {
        const mapped = raw !== EMPTY_ITEM_SLOT ? OOT_ITEM_IDS[raw] : undefined;
        if (mapped) items.add(mapped);
    }
    if (countBottles(snap.invItems) > 0) items.add('bottle');
    addEquipment(items, snap);
    addUpgrades(items, snap.invUpgrades);
    for (const [bit, id] of OOT_QUEST_BITS) if ((snap.questItems >>> bit) & 1) items.add(id);
    if (findDungeonScene(snap.sceneNum) !== undefined) {
        for (const [bit, id] of DUNGEON_ITEM_BITS) if (snap.dungeonItemsByte & bit) items.add(id);
    }
    if (equipped) items.add(equipped);
    for (const [upgrade, ...replaced] of UPGRADES)
        if (items.has(upgrade)) for (const id of replaced) items.add(id);
    return items;
}

function checkEventBit(eventChkInf: number[], flagHex: number): boolean {
    const word = eventChkInf[flagHex >> 4];
    return word !== undefined && ((word >> (flagHex & 0x0f)) & 1) !== 0;
}

/*
 * Ganon's Castle: each trial's barrier, and the tower's once all six are down. SoH's z64save.h
 * names them EVENTCHKINF_COMPLETED_<X>_TRIAL and EVENTCHKINF_DISPELLED_GANONS_TOWER_BARRIER;
 * z_demo_kekkai.c reads them per barrier.
 */
function trialFlags(eventChkInf: number[]): Record<string, boolean> {
    const ev = (flagHex: number): boolean => checkEventBit(eventChkInf, flagHex);
    return {
        forest_trial_clear: ev(0xbb),
        water_trial_clear: ev(0xbc),
        shadow_trial_clear: ev(0xbd),
        fire_trial_clear: ev(0xbe),
        light_trial_clear: ev(0xbf),
        spirit_trial_clear: ev(0xad),
        ganons_tower_barrier_dispelled: ev(0xc3),
    };
}

function flagsFor(snap: SohRawSnapshot, items: Set<string>): Record<string, boolean> {
    const isChild = snap.linkAge === LINK_AGE_CHILD;
    const ev = (flagHex: number): boolean => checkEventBit(snap.eventChkInf, flagHex);
    return {
        ...escapeFlags(OOT_SCENE_IDS[snap.sceneNum], snap.entranceIndex),
        is_child: isChild,
        is_adult: !isChild,
        age_child: isChild,
        age_adult: !isChild,
        showed_mido: ev(0x04),
        /* EVENTCHKINF_TALKED_TO_MALON_FIRST_TIME: the Ref's people name her once met */
        met_malon: ev(0x10),
        deku_tree_clear: ev(0x09) || items.has('kokiri_emerald'),
        zeldas_letter_obtained: ev(0x40) || items.has('zeldas_letter'),
        dodongo_opened: ev(0x23),
        dodongo_clear: ev(0x25) || items.has('goron_ruby'),
        king_zora_moved: ev(0x33),
        jabu_clear: ev(0x37) || items.has('zora_sapphire'),
        /* EVENTCHKINF_OBTAINED_RUTOS_LETTER: the bottle the letter comes in */
        rutos_letter_obtained: ev(0x31),
        epona_obtained: ev(0x18),
        paid_keaton_mask: ev(0x8c),
        paid_skull_mask: ev(0x8d),
        paid_spooky_mask: ev(0x8e),
        paid_bunny_hood: ev(0x8f),
        has_boss_key: (snap.dungeonItemsByte & 0x01) !== 0,
        ...trialFlags(snap.eventChkInf),
        master_quest: questFields(snap.questId).difficulty === 'master_quest',
        givers_read: snap.itemGetInf !== undefined,
        [FOES_COUNTED_FLAG]: snap.beatenCounts !== undefined,
        [WORLD_MAP_READ_FLAG]: snap.worldAreas !== undefined,
        things_moved: isMoved(snap),
        hearts_counted: heartsFromPieces(snap).heartsFromPieces !== undefined,
        /* the Great Fairies on the mountain and in its crater: the meter, then its second half
         * (z_bg_dy_yoseizo.c); 0 for a moment while either fills it, as on loading a save */
        magic_acquired: snap.magicLevel >= 1,
        double_magic: snap.magicLevel >= 2,
        ...(snap.doubleDefense !== undefined ? { double_defense: snap.doubleDefense } : {}),
        ...(snap.ganonsTowerItems !== undefined
            ? { ganons_tower_boss_key: (snap.ganonsTowerItems & DUNGEON_BOSS_KEY_BIT) !== 0 }
            : {}),
    };
}

const FIRST_BOTTLE_ITEM = 0x14;
const LAST_BOTTLE_ITEM = 0x20;

function countBottles(invItems: readonly number[]): number {
    let count = 0;
    for (const raw of invItems) {
        if (raw >= FIRST_BOTTLE_ITEM && raw <= LAST_BOTTLE_ITEM) count++;
    }
    return count;
}

/* its keys are held and spent as a dungeon's are, in a slot of the save's that is its own */
const TREASURE_CHEST_GAME_SCENE = 0x10;

/*
 * What Link holds of the dungeon he is in; outside them all, what is found over every one. `smallKeys`
 * is what a door and a chip read. The cards are apart: one opens its list where that list is true, and
 * another, with the same name, opens nothing where Master Quest or a randomizer moved the keys.
 */
function dungeonCounters(snap: SohRawSnapshot): Record<string, number> {
    const quest = questFields(snap.questId).difficulty;
    if (snap.sceneNum === TREASURE_CHEST_GAME_SCENE)
        return { smallKeys: snap.smallKeys, smallKeysHeld: snap.smallKeys };
    const dungeon = findDungeonScene(snap.sceneNum);
    if (dungeon === undefined) return quest === 'normal' ? foundCounters(snap) : {};
    const listed = listIsTrue(dungeon, quest);
    const card = (id: string, value: number) => ({ [listed ? `${id}Here` : `${id}Held`]: value });
    const held = (bit: number) => (snap.dungeonItemsByte >>> bit) & 1;
    return {
        ...(hasSmallKeys(dungeon)
            ? { smallKeys: snap.smallKeys, ...card('smallKeys', snap.smallKeys) }
            : {}),
        ...(hasBossKey(dungeon) ? card('bossKey', held(OOT_BOSS_KEY_BIT)) : {}),
        ...(hasMapAndCompass(dungeon)
            ? { ...card('dungeonMap', held(OOT_DUNGEON_MAP_BIT)), ...card('compass', held(OOT_COMPASS_BIT)) }
            : {}),
    };
}

const foundCounters = (snap: SohRawSnapshot): Record<string, number> => ({
    ...(snap.sceneChest && snap.sceneCollect
        ? { smallKeysFound: smallKeysFound(snap.sceneChest, snap.sceneCollect) }
        : {}),
    ...(snap.dungeonItems ? { bossKeysFound: bossKeysFound(snap.dungeonItems) } : {}),
});

const HEALTH_UNITS_PER_HEART = 0x10;
/* z_lifemeter.c's s16 healthCapacity / 0x10: C's division truncates toward 0 */
const heartsOf = (snap: SohRawSnapshot): number => Math.trunc(snap.healthCapacity / HEALTH_UNITS_PER_HEART);

/* three pieces set no flag the pack reads, so what the pieces came to is told by the hearts nothing else gave.
 * A randomizer gives hearts for anything */
function heartsFromPieces(snap: SohRawSnapshot): Record<string, number> {
    const { sceneCollect } = snap;
    if (!sceneCollect || isMoved(snap)) return {};
    const fromBosses = Array.from({ length: BOSS_DUNGEONS }, (_, dungeon) => sceneCollect[lairScene(dungeon)] ?? 0).filter(
        word => ((word >>> HEART_CONTAINER_FLAG) & 1) === 1,
    ).length;
    return { heartsFromPieces: heartsOf(snap) - HEARTS_AT_THE_START - fromBosses };
}

const bitsSet = (words: readonly number[]): number =>
    words.reduce((sum, word) => sum + word.toString(2).replaceAll('0', '').length, 0);

/* the tokens held, which are the spiders beaten. Where a token comes from anywhere it is the spiders' own flags,
 * which the list on the card goes by too (OOT-93) */
function skulltulas(snap: SohRawSnapshot): Record<string, number> {
    if (!isMoved(snap)) return { skulltulas: snap.gsTokens };
    return snap.gsFlags ? { skulltulas: bitsSet(snap.gsFlags) } : {};
}

/*
 * v2 counters, decoded from already-sampled save fields (no extra memory reads):
 * questItems bits 28..31 = loose Pieces of Heart;
 * upgrades: quiver<<0, bomb bag<<3, wallet<<12 (2 bits), bullet bag<<14 (z64item.h UpgradeType).
 */
function countersFor(snap: SohRawSnapshot): Record<string, number> {
    return {
        ...meterCounters(snap),
        /* as the game holds them, a hacked save's too (fail-loud.md, "The game's own value") */
        rupees: snap.rupees,
        ...dungeonCounters(snap),
        ...skulltulas(snap),
        /* what the House of Skulltula pays by, in every file */
        skulltulaTokens: snap.gsTokens,
        heartContainers: heartsOf(snap),
        ...heartsFromPieces(snap),
        [isMoved(snap) ? 'heartPiecesHeld' : 'heartPieces']: (snap.questItems >>> 28) & 0xf,
        bottlesOwned: countBottles(snap.invItems),
        quiverTier: snap.invUpgrades & 0x7,
        bombBagTier: (snap.invUpgrades >> 3) & 0x7,
        walletTier: (snap.invUpgrades >> 12) & 0x3,
        bulletBagTier: (snap.invUpgrades >> 14) & 0x7,
        isAdult: snap.linkAge === LINK_AGE_CHILD ? 0 : 1,
    };
}

/** u32 words → little-endian bytes (byte i of the result is what `{ bit: { index: i } }` reads). */
function wordsToBytes(words: number[]): number[] {
    return words.flatMap(w => [w & 0xff, (w >>> 8) & 0xff, (w >>> 16) & 0xff, (w >>> 24) & 0xff]);
}

const shortsToBytes = (words: number[]): number[] =>
    words.flatMap(w => [w & 0xff, (w >>> 8) & 0xff]);

/** One bit each, the first the lowest of the first byte. */
const bitsOf = (on: readonly boolean[]): number[] =>
    Array.from({ length: Math.ceil(on.length / 8) }, (_, byte) =>
        on.slice(byte * 8, byte * 8 + 8).reduce((sum, set, bit) => sum | (set ? 1 << bit : 0), 0),
    );

/**
 * v2 flag sets. `chests` / `collect` are every scene's SavedSceneFlags word flattened, 4 bytes per
 * scene: chest flag f of scene n is byte n*4 + (f >> 3), mask 1 << (f & 7). A set is only present
 * when it was actually read, so conditions on it stay `unknown` with old launch wrappers.
 */
function buildFlagSets(snap: SohRawSnapshot): Record<string, number[]> {
    const sets: Record<string, number[]> = {};
    if (snap.gsFlags) sets['gs'] = wordsToBytes(snap.gsFlags);
    if (snap.sceneChest) sets['chests'] = wordsToBytes(snap.sceneChest);
    if (snap.sceneSwitch) sets['switches'] = wordsToBytes(snap.sceneSwitch);
    if (snap.sceneClear) sets['clears'] = wordsToBytes(snap.sceneClear);
    if (snap.roomsEntered) sets[ROOMS_ENTERED_SET] = wordsToBytes(snap.roomsEntered);
    if (snap.dungeonItems) sets[DUNGEON_ITEMS_SET] = snap.dungeonItems;
    if (snap.worldAreas !== undefined) sets[WORLD_AREAS_SET] = wordsToBytes([snap.worldAreas]);
    if (snap.beatenCounts) sets[BEATEN_SET] = bitsOf(snap.beatenCounts.map(n => n > 0));
    if (snap.sceneCollect) sets['collect'] = wordsToBytes(snap.sceneCollect);
    if (snap.itemGetInf) {
        sets['itemGetInf'] = shortsToBytes(snap.itemGetInf);
    }
    if (snap.infTable) sets[OOT_INF_TABLE_SET] = shortsToBytes(snap.infTable);
    sets['eventChkInf'] = shortsToBytes(snap.eventChkInf);
    sets[FINISHED_SET] = finishedBytes(snap.finished);
    return sets;
}

function locationFor(phase: GamePhase, sceneNum: number): string {
    if (phase === 'title' || phase === 'menu') return 'file_select';
    return OOT_SCENE_IDS[sceneNum] ?? `scene_0x${sceneNum.toString(16)}`;
}

function saveFields(snap: SohRawSnapshot): ZeldaSaveFields {
    const equipped = OOT_ITEM_IDS[snap.equippedButton0] ?? null;
    const items = inventoryFor(snap, equipped);
    const some = inHand(OOT_USED_UP, snap.invItems.map(raw => OOT_ITEM_IDS[raw]), snap.ammo);
    const counters = countersFor(snap);
    const flagSets = buildFlagSets(snap);
    /* Master Quest's doors are others, so what is known of the plain game's says nothing there */
    const switches = questFields(snap.questId).difficulty === 'normal' ? flagSets['switches'] : undefined;
    const keys = keysAhead({ scene: snap.sceneNum, keys: snap.smallKeys, switches });
    const unread = [...some.inventoryUnread, ...keys.inventoryUnread];
    return {
        counters,
        flagSets,
        inventory: [...items, ...some.inventory, ...keys.inventory],
        ...(unread.length > 0 ? { inventoryUnread: unread } : {}),
        equipped,
        /* the stones and medallions are the registry's completedByItems: the sdk decides */
        objectives: {},
        flags: flagsFor(snap, items),
    };
}

export function decodeSohSnapshot(snap: SohRawSnapshot): GameState {
    const phase = phaseFor(snap);
    const mapHeld = ootDungeonMapHeld(snap.sceneNum);
    return {
        phase,
        provenance: { source: 'ram', asOf: snap.timestamp, frame: snap.frame },
        locationId: locationFor(phase, snap.sceneNum),
        /* the quest id is the save's: on the title and file select it isn't the player's quest */
        ...(readsPlayersSave(phase) ? questFields(snap.questId) : {}),
        position: zeldaPosition(snap.pos, snap.yawU16, snap.roomId, phase),
        ...(snap.enemies !== undefined ? { enemies: inRoomCells(snap.enemies, mapHeld) } : {}),
        ...(snap.npcs !== undefined ? { npcs: inRoomCells(snap.npcs, mapHeld) } : {}),
        ...(readsPlayersSave(phase) ? saveFields(snap) : noSaveRead()),
    };
}
