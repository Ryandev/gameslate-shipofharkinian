import type { EnemyActor, GamePhase, GameState, NpcActor } from '@mabelguide/sdk';
import {
    inRoomCells,
    meterCounters,
    mmChestSet,
    mmClearSet,
    mmDungeonMapHeld,
    mmSwitchSet,
    MM_CHESTS_SET,
    MM_CLEARS_SET,
    MM_COLLECT_SET,
    MM_SAVED_SWITCHES_SET,
    MM_WEEK_EVENTS_SET,
    DUNGEON_ITEMS_SET,
    finishedBytes,
    FINISHED_SET,
    ROOMS_ENTERED_SET,
    WORLD_MAP_READ_FLAG,
    noSaveRead,
    readsPlayersSave,
    zeldaPosition,
    type ZeldaSaveFields,
} from '../zelda/live.js';
import { KAFEI, MASKED_BOY } from './actors.js';
import { MM_SMITHY_READ_FLAG, MM_SMITHY_SET } from './data/smithy.js';
import { MM_LIFTED_CLOUDS_SET, MM_REGIONS_SET } from './data/world-map-record.js';
import { MM_ROOMS_READ_FLAG } from './foe-records.js';
import { countHeartsFromPieces } from './heart-containers.js';
import { FAIRIES_THIS_CYCLE, LAST_FIGHT_NOTED_FLAG, RETURNS_TO_FIRST_DAY } from './data/run-record.js';
import { keysFound } from './keys.js';
import { fairiesHeldCounter, fairiesHereCounter, MM_TEMPLES } from './temples.js';
import { dungeonIndexForScene, MM_ITEM_IDS, MM_NOTEBOOK_MET, MM_QUEST_BITS, MM_SCENE_IDS, MM_USED_UP } from './ids.js';
import { inHand } from '../zelda/in-hand.js';

/** Every scene's flag words, by scene number: `switches` has two a scene. */
export interface MmSceneFlags {
    chests: number[];
    collect: number[];
    switches: number[];
    clears: number[];
}

/* What the memory source reads each tick, already split into plain fields (see source.ts). */
export interface TwoShipRawSnapshot {
    timestamp: number;
    frame: number;
    gameMode: number;
    hasValidSave: boolean;
    saveType: number;
    isFirstCycle: number;
    day: number;
    isNight: number;
    timeU16?: number;
    playerForm: number;
    equippedMask: number;
    sceneId: number;
    roomId: number | undefined;
    pauseState: number;
    csState: number;
    /** builds that know where to look: a screen transition is running (Player_InBlockingCsMode) */
    inTransition?: boolean;
    /** builds that know where to look: the player has no control (a scripted scene, dying) */
    playerInCutscene?: boolean;
    health: number;
    healthCapacity: number;
    magicLevel: number;
    magic: number;
    magicCapacity: number;
    /** save.saveInfo.playerData.doubleDefense, 1 once the Great Bay fairy gave it */
    doubleDefense: number;
    rupees: number;
    equipsMask: number;
    equippedBtn0: number;
    invItems: number[];
    /** how many of what each of the first 24 places holds */
    ammo?: number[];
    invUpgrades?: number;
    owlActivationFlags?: number;
    skullTokenCount?: number;
    dungeonFairies?: [number, number, number, number];
    questItems: number;
    dungeonItemsByte: number;
    smallKeys: number;
    strayFairies: number;
    chestFlags?: number;
    /** every scene's saved flags, the current scene's live ones in */
    sceneFlags?: MmSceneFlags;
    /** builds that know where to look: each scene's rooms entered this cycle, one bit a room */
    roomsEntered?: number[];
    /** builds that know where to look: what the smith has of Link's (data/smithy.ts) */
    smithyWork?: number;
    /** saveInfo.regionsVisited, a bit for each region of the world map been to; an older wrapper doesn't send it */
    regionsVisited?: number;
    /** saveInfo.worldMapCloudVisibility, a bit for each of its clouds a map of Tingle's has lifted; sent with it */
    liftedClouds?: number;
    /** builds that keep a note of it: the last fight has been won on this file */
    finished?: boolean;
    /** playerData.threeDayResetCount: one for each Song of Time, and one as the last fight's credits begin a new
     * First Day (Sram_SaveEndOfCycle, which both call, and a moon crash too with 2 Ship's option to save on one); an older wrapper doesn't send it */
    returnsToFirstDay?: number;
    /** each temple's Boss Key, Compass and Map bits */
    dungeonItems?: number[];
    /** in gameplay: the scene's live switch words (actorCtx.sceneFlags.switches) */
    switchFlags?: number[];
    /** in gameplay: the scene's live room-cleared word (actorCtx.sceneFlags.clearedRoom) */
    clearedRooms?: number;
    weekEventReg: number[];
    pos: { x: number; y: number; z: number } | null;
    yawU16: number;
    enemies?: EnemyActor[];
    npcs?: NpcActor[];
}

/* gSaveContext.gameMode */
const GAMEMODE_TITLE = 1;
const GAMEMODE_FILE_SELECT = 2;
const GAMEMODE_END_CREDITS = 3;
/* SaveType: only the plain game's saves are supported; a randomizer save (1) isn't */
const SAVETYPE_NORMAL = 0;
const SAVETYPE_RANDOMIZER = 1;
const UNSUPPORTED_VARIANT = 'unsupported';
const EMPTY_ITEM_SLOT = 0xff;
/* PlayerForm values */
const FORM_FIERCE_DEITY = 0;
const FORM_GORON = 1;
const FORM_ZORA = 2;
const FORM_DEKU = 3;
const FORM_HUMAN = 4;
/* A transformation form shows its mask as the equipped item, once it is held; human shows the B button. */
const FORM_MASKS: ReadonlyMap<number, string> = new Map([
    [FORM_DEKU, 'deku_mask'],
    [FORM_GORON, 'goron_mask'],
    [FORM_ZORA, 'zora_mask'],
    [FORM_FIERCE_DEITY, 'fierce_deity_mask'],
]);
const SWORDS = ['kokiri_sword', 'razor_sword', 'gilded_sword'] as const;
const SHIELDS = ['heros_shield', 'mirror_shield'] as const;
const DUNGEON_ITEM_BITS: ReadonlyArray<readonly [number, string]> = [
    [0x01, 'boss_key'],
    [0x02, 'compass'],
    [0x04, 'dungeon_map'],
];
const PLAIN_BOTTLE = 'bottle';
/* Inventory slots 18..23 hold the bottles. */
const BOTTLE_SLOTS = [18, 24] as const;
const HEALTH_UNITS_PER_HEART = 0x10;
/* Scene ids of the two Spider Houses, whose skulltula counts share skullTokenCount. */
const SCENE_SWAMP_SPIDER_HOUSE = 0x27;
const SCENE_OCEAN_SPIDER_HOUSE = 0x28;
/* magicLevel: 0 no meter, 1 the meter, 2 the longer one */
const DOUBLE_MAGIC_LEVEL = 2;
const MINUTES_PER_DAY = 1440;
const U16_RANGE = 65536;

function phaseFor(snap: TwoShipRawSnapshot): GamePhase {
    if (snap.gameMode === GAMEMODE_TITLE) return 'title';
    if (snap.gameMode === GAMEMODE_FILE_SELECT || !snap.hasValidSave) return 'menu';
    if (snap.gameMode === GAMEMODE_END_CREDITS) return 'cutscene';
    if (snap.pauseState !== 0) return 'paused';
    if (snap.inTransition) return 'loading';
    if (snap.csState !== 0 || snap.playerInCutscene) return 'cutscene';
    return 'in_stage';
}

function locationFor(phase: GamePhase, sceneId: number): string {
    if (phase === 'title' || phase === 'menu') return 'file_select';
    return MM_SCENE_IDS[sceneId] ?? `scene_0x${sceneId.toString(16)}`;
}

/* equips.equipment: sword in the low nibble, shield in the next (1-based). */
function addSwordAndShield(items: Set<string>, equipsMask: number): void {
    const sword = SWORDS[(equipsMask & 0x0f) - 1];
    if (sword) items.add(sword);
    const shield = SHIELDS[((equipsMask >> 4) & 0x0f) - 1];
    if (shield) items.add(shield);
}

/*
 * What Link holds is what the save's places hold. A mask stays in its place while it is worn (zeldaret/mm:
 * z_player.c changes `playerForm` alone, and only `Inventory_DeleteItem` empties a place), so a form is no sign
 * of its mask: a cursed Link is a Deku Scrub days before the salesman gives him one (MM-214).
 */
function inventoryFor(snap: TwoShipRawSnapshot, onB: string | undefined): Set<string> {
    const items = new Set<string>();
    for (const raw of snap.invItems) {
        const mapped = raw !== EMPTY_ITEM_SLOT ? MM_ITEM_IDS[raw] : undefined;
        /* a bottle whose contents aren't told apart here is one of the Bottles card's (MM-84) */
        if (mapped && mapped !== PLAIN_BOTTLE) items.add(mapped);
    }
    addSwordAndShield(items, snap.equipsMask);
    for (const [bit, id] of MM_QUEST_BITS) if ((snap.questItems >>> bit) & 1) items.add(id);
    for (const [bit, id] of DUNGEON_ITEM_BITS) if (snap.dungeonItemsByte & bit) items.add(id);
    if (onB) items.add(onB);
    /* on the B button for as long as the mask is worn, and in no slot of the save's */
    if (snap.playerForm === FORM_FIERCE_DEITY) items.add('fierce_deity_sword');
    return items;
}

function flagsFor(snap: TwoShipRawSnapshot, items: Set<string>): Record<string, boolean> {
    const week = (idx: number, mask: number): boolean =>
        ((snap.weekEventReg[idx] ?? 0) & mask) !== 0;
    return {
        first_cycle: snap.isFirstCycle !== 0 && !items.has('ocarina_of_time'),
        is_night: snap.isNight !== 0,
        things_moved: isMoved(snap),
        [MM_ROOMS_READ_FLAG]: snap.roomsEntered !== undefined,
        [MM_SMITHY_READ_FLAG]: snap.smithyWork !== undefined,
        [WORLD_MAP_READ_FLAG]: snap.regionsVisited !== undefined && snap.liftedClouds !== undefined,
        hearts_counted: heartsFromPieces(snap).heartsFromPieces !== undefined,
        form_human: snap.playerForm === FORM_HUMAN,
        form_deku: snap.playerForm === FORM_DEKU,
        form_goron: snap.playerForm === FORM_GORON,
        form_zora: snap.playerForm === FORM_ZORA,
        form_fierce_deity: snap.playerForm === FORM_FIERCE_DEITY,
        saved_koume: week(12, 0x08),
        clock_town_fairy: week(8, 0x80),
        powder_keg_certified: week(18, 0x80),
        powder_keg_held: items.has('powder_keg'),
        magic_power: snap.magicLevel > 0,
        lullaby_begun: items.has('song_lullaby_intro'),
        woodfall_cleared: week(20, 0x02) || items.has('remains_odolwa'),
        snowhead_cleared: week(33, 0x80) || items.has('remains_goht'),
        great_bay_cleared: week(55, 0x80) || items.has('remains_gyorg'),
        has_boss_key: (snap.dungeonItemsByte & 0x01) !== 0,
        has_compass: (snap.dungeonItemsByte & 0x02) !== 0,
        has_dungeon_map: (snap.dungeonItemsByte & 0x04) !== 0,
        double_magic: snap.magicLevel >= DOUBLE_MAGIC_LEVEL,
        /* absent, so unknown, where the game keeps no note of it: a cartridge */
        ...(snap.finished === undefined ? {} : { [LAST_FIGHT_NOTED_FLAG]: snap.finished }),
        has_great_fairys_sword: items.has('great_fairys_sword'),
        double_defense: snap.doubleDefense !== 0,
        ...Object.fromEntries(MM_NOTEBOOK_MET.map(([id, index, mask]) => [`met_${id}`, week(index, mask)])),
    };
}

function fairyCounters(fairies: TwoShipRawSnapshot['dungeonFairies']): Record<string, number> {
    if (!fairies) return {};
    return {
        fairiesWoodfall: fairies[0],
        fairiesSnowhead: fairies[1],
        fairiesGreatBay: fairies[2],
        fairiesStoneTower: fairies[3],
        [FAIRIES_THIS_CYCLE]: fairies[0] + fairies[1] + fairies[2] + fairies[3],
    };
}

/* a randomizer, or a save type this doesn't know: nothing is where the game put it (zelda/moved.ts) */
const isMoved = (snap: TwoShipRawSnapshot): boolean => snap.saveType !== SAVETYPE_NORMAL;

/* the count of the temple Link is in, also under that temple's own name: its card has its colour. Where the
 * fairies come from anywhere it has another, on a card that opens no list (MM-91) */
function fairiesHere(snap: TwoShipRawSnapshot): Record<string, number> {
    const temple = MM_TEMPLES[dungeonIndexForScene(snap.sceneId)];
    if (!temple) return {};
    const card = isMoved(snap) ? fairiesHeldCounter : fairiesHereCounter;
    return { strayFairies: snap.strayFairies, [card(temple)]: snap.strayFairies };
}

/* a temple's keys, map and compass are read in it alone; outside, the keys found over them all, by the chests'
 * flags. Where they come from anywhere the cards open nothing, and nothing is found outside (MM-92) */
function keyCounters(snap: TwoShipRawSnapshot): Record<string, number> {
    const card = (id: string) => (isMoved(snap) ? `${id}Held` : id);
    if (dungeonIndexForScene(snap.sceneId) >= 0)
        return {
            smallKeys: snap.smallKeys,
            [isMoved(snap) ? 'smallKeysHeld' : 'smallKeysHere']: snap.smallKeys,
            [card('bossKey')]: snap.dungeonItemsByte & 0x01,
            [card('compass')]: (snap.dungeonItemsByte >>> 1) & 0x01,
            [card('dungeonMap')]: (snap.dungeonItemsByte >>> 2) & 0x01,
        };
    return snap.sceneFlags === undefined || isMoved(snap) ? {} : keysFound(snap.sceneFlags.chests);
}

/* skullTokenCount packs Swamp (high u16) and Ocean (low u16); `skulltulas` is the current house's. */
function skulltulaCounters(snap: TwoShipRawSnapshot): Record<string, number> {
    if (snap.skullTokenCount === undefined) return {};
    const swampSkulltulas = (snap.skullTokenCount >>> 16) & 0xffff;
    const oceanSkulltulas = snap.skullTokenCount & 0xffff;
    const card = isMoved(snap) ? 'skulltulasHeld' : 'skulltulas';
    const here: Record<string, number> =
        snap.sceneId === SCENE_SWAMP_SPIDER_HOUSE
            ? { [card]: swampSkulltulas }
            : snap.sceneId === SCENE_OCEAN_SPIDER_HOUSE
              ? { [card]: oceanSkulltulas }
              : {};
    return { swampSkulltulas, oceanSkulltulas, ...here };
}

/* z_lifemeter.c's s16 healthCapacity / 0x10: C's division truncates toward 0 */
const heartsOf = (snap: TwoShipRawSnapshot): number => Math.trunc(snap.healthCapacity / HEALTH_UNITS_PER_HEART);

/* a randomizer gives hearts for anything */
const heartsFromPieces = (snap: TwoShipRawSnapshot): Record<string, number> =>
    snap.sceneFlags === undefined || isMoved(snap)
        ? {}
        : { heartsFromPieces: countHeartsFromPieces(heartsOf(snap), snap.sceneFlags.collect) };

/* v2 counters (numbers the catalogue's counters and conditions read) */
function countersFor(snap: TwoShipRawSnapshot): Record<string, number> {
    const upg = snap.invUpgrades ?? 0;
    return {
        ...meterCounters(snap),
        /* as the game holds them, a hacked save's too (fail-loud.md, "The game's own value") */
        rupees: snap.rupees,
        ...keyCounters(snap),
        /* a temple's own; elsewhere there are none to count (MM-57) */
        ...fairiesHere(snap),
        heartContainers: heartsOf(snap),
        ...heartsFromPieces(snap),
        [isMoved(snap) ? 'heartPiecesHeld' : 'heartPieces']: (snap.questItems >>> 28) & 0x0f,
        bottlesOwned: snap.invItems.slice(BOTTLE_SLOTS[0], BOTTLE_SLOTS[1]).filter(v => v !== EMPTY_ITEM_SLOT)
            .length,
        quiverTier: upg & 0x07,
        bombBagTier: (upg >>> 3) & 0x07,
        walletTier: (upg >>> 12) & 0x03,
        ...fairyCounters(snap.dungeonFairies),
        ...skulltulaCounters(snap),
        ...(snap.returnsToFirstDay === undefined ? {} : { [RETURNS_TO_FIRST_DAY]: snap.returnsToFirstDay }),
        ...(snap.timeU16 !== undefined
            ? { clockMinutes: Math.floor(((snap.timeU16 & 0xffff) * MINUTES_PER_DAY) / U16_RANGE) }
            : {}),
    };
}

const u32Bytes = (w: number): number[] => [w & 0xff, (w >>> 8) & 0xff, (w >>> 16) & 0xff, w >>> 24];

const wordsBytes = (words: readonly number[]): number[] => words.flatMap(w => u32Bytes(w >>> 0));

/* owls: sOwlWarpEntrancesForMods bits 0..9 as two little-endian bytes; the current scene's chest
 * word (permanent | this cycle | live) as its own set, which the chest pins read; in gameplay the
 * scene's live switch and room-cleared words, each its own set, which the map's doors read; and
 * every scene's chests, collectibles and saved switches, which pins and checklists read,
 * with the week events (weekEventReg) the people's rewards set */
function flagSetsFor(snap: TwoShipRawSnapshot): Pick<GameState, 'flagSets'> {
    const owls = snap.owlActivationFlags;
    const sets: Record<string, number[]> = {
        [MM_WEEK_EVENTS_SET]: snap.weekEventReg,
        [FINISHED_SET]: finishedBytes(snap.finished),
        ...(owls === undefined ? {} : { owls: [owls & 0xff, (owls >>> 8) & 0x03] }),
        ...(snap.chestFlags === undefined
            ? {}
            : { [mmChestSet(snap.sceneId)]: u32Bytes(snap.chestFlags >>> 0) }),
        ...(snap.sceneFlags === undefined
            ? {}
            : {
                  [MM_CHESTS_SET]: wordsBytes(snap.sceneFlags.chests),
                  [MM_COLLECT_SET]: wordsBytes(snap.sceneFlags.collect),
                  [MM_SAVED_SWITCHES_SET]: wordsBytes(snap.sceneFlags.switches),
                  [MM_CLEARS_SET]: wordsBytes(snap.sceneFlags.clears),
              }),
        ...(snap.roomsEntered === undefined
            ? {}
            : { [ROOMS_ENTERED_SET]: wordsBytes(snap.roomsEntered) }),
        ...(snap.smithyWork === undefined ? {} : { [MM_SMITHY_SET]: [snap.smithyWork & 0xff] }),
        ...(snap.regionsVisited === undefined ? {} : { [MM_REGIONS_SET]: u32Bytes(snap.regionsVisited) }),
        ...(snap.liftedClouds === undefined ? {} : { [MM_LIFTED_CLOUDS_SET]: u32Bytes(snap.liftedClouds) }),
        ...(snap.dungeonItems === undefined ? {} : { [DUNGEON_ITEMS_SET]: snap.dungeonItems }),
        ...(snap.switchFlags === undefined
            ? {}
            : { [mmSwitchSet(snap.sceneId)]: wordsBytes(snap.switchFlags) }),
        ...(snap.clearedRooms === undefined
            ? {}
            : { [mmClearSet(snap.sceneId)]: u32Bytes(snap.clearedRooms >>> 0) }),
    };
    return { flagSets: sets };
}

/*
 * save.day 0 is the new cycle before the Dawn of the First Day, which the game itself treats as day 1
 * (BombersNotebook's CURRENT_DAY_CLAMP_MIN_1, z_play_hireso.c; En_Test4 moves it to 1, z_en_test4.c).
 * 4 is the moon crash (Interface_StartMoonCrash, z_parameter.c) and 9 the credits (z_demo.c): no
 * day of the cycle, so no phase.
 */
function cycleDay(day: number): 1 | 2 | 3 | undefined {
    if (day === 0 || day === 1) return 1;
    if (day === 2 || day === 3) return day;
    return undefined;
}

/* A randomizer is declared as shuffled, so the core says its items are; another save type reads as a variant the
 * catalogue doesn't declare, unknown to the core. Either way curated hints are withheld, where no variant
 * would read as plain. */
function variantFor(saveType: number): string {
    if (saveType === SAVETYPE_NORMAL) return 'vanilla';
    return saveType === SAVETYPE_RANDOMIZER ? 'randomizer' : UNSUPPORTED_VARIANT;
}

function cycleFields(snap: TwoShipRawSnapshot): Pick<GameState, 'difficulty' | 'variant'> {
    const day = cycleDay(snap.day);
    return {
        ...(day !== undefined ? { difficulty: snap.isNight ? `night_${day}` : `day_${day}` } : {}),
        variant: variantFor(snap.saveType),
    };
}

function saveFields(snap: TwoShipRawSnapshot): ZeldaSaveFields {
    const formMask = FORM_MASKS.get(snap.playerForm);
    const onB = formMask ? undefined : MM_ITEM_IDS[snap.equippedBtn0];
    const items = inventoryFor(snap, onB);
    const equipped = formMask && items.has(formMask) ? formMask : (onB ?? null);
    const some = inHand(MM_USED_UP, snap.invItems.map(raw => MM_ITEM_IDS[raw]), snap.ammo);
    const counters = countersFor(snap);
    return {
        counters,
        ...flagSetsFor(snap),
        inventory: [...items, ...some.inventory],
        ...(some.inventoryUnread.length > 0 ? { inventoryUnread: some.inventoryUnread } : {}),
        equipped,
        /* the Ocarina and the Remains are the registry's completedByItems: the sdk decides */
        objectives: {},
        flags: flagsFor(snap, items),
    };
}

/* Kafei has said who he is: the Notebook has him, or Link has had the Pendant from him, who may have no Notebook */
const KAFEI_KNOWN: ReadonlyArray<readonly [index: number, mask: number]> = [
    ...MM_NOTEBOOK_MET.filter(([id]) => id === 'kafei').map(([, index, mask]) => [index, mask] as const),
    [50, 0x80], // RECEIVED_PENDANT_OF_MEMORIES
];

/* The people about, called what the player knows them as (MM-202). */
function asKnown(npcs: readonly NpcActor[], weekEvents: readonly number[]): NpcActor[] {
    const known = KAFEI_KNOWN.some(([index, mask]) => ((weekEvents[index] ?? 0) & mask) !== 0);
    return npcs.map(npc => (npc.label === KAFEI && !known ? { ...npc, label: MASKED_BOY } : npc));
}

export function decodeTwoShipSnapshot(snap: TwoShipRawSnapshot): GameState {
    const phase = phaseFor(snap);
    const mapHeld = mmDungeonMapHeld(snap.sceneId);
    return {
        phase,
        provenance: { source: 'ram', asOf: snap.timestamp, frame: snap.frame },
        locationId: locationFor(phase, snap.sceneId),
        /* the clock and the save type are the save's: on the title and file select not the player's */
        ...(readsPlayersSave(phase) ? cycleFields(snap) : {}),
        position: zeldaPosition(snap.pos, snap.yawU16, snap.roomId, phase),
        ...(snap.enemies !== undefined ? { enemies: inRoomCells(snap.enemies, mapHeld) } : {}),
        ...(snap.npcs !== undefined ? { npcs: inRoomCells(asKnown(snap.npcs, snap.weekEventReg), mapHeld) } : {}),
        ...(readsPlayersSave(phase) ? saveFields(snap) : noSaveRead()),
    };
}
