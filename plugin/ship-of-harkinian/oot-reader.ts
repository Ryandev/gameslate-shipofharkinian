import type { Bytes } from '@mabelguide/sdk';
import type { GameMemory, PluginSession } from '@mabelguide/sdk/plugin';
import { seqlockSample } from '@mabelguide/sdk/plugin';
import type { ActorLayout, Platform } from '../zelda/live.js';
import { sampleMemory, wholeOrFailed, type SampleMemory } from '../zelda/sample.js';
import type { ObjectNotesLayout } from '../zelda/enemy-health.js';
import { foughtOnly, withHealth } from '../zelda/enemy-health.js';
import { fieldsOf, listEnemies, readNpcs, readPlayerActor, readPtrAt } from '../zelda/live.js';
import { getOotEnemyLabel, getOotNpcLabel } from './actors.js';
import type { OotEnemyFields } from './enemy-health.js';
import { OOT_FORMS, oneVolvagia, ootHealthRule } from './enemy-health.js';
import type { SohRawSnapshot } from './decode.js';
import { decodeSohSnapshot } from './decode.js';
import { findDungeonScene } from './dungeons.js';

/*
 * Reading Ocarina of Time's save and PlayState into a snapshot. One reader for every build that
 * runs the decomp's structs (Ship of Harkinian on PC, the N64 cartridge in an emulator): a build
 * is its offsets, its platform (byte order, pointer size) and how far its structs reach.
 */

type Snapshot = Omit<SohRawSnapshot, 'timestamp' | 'frame'>;

type SaveField =
    | 'entranceIndex'
    | 'linkAge'
    | 'newf'
    | 'healthCapacity'
    | 'health'
    | 'magicLevel'
    | 'magic'
    | 'rupees'
    | 'bgsFlag'
    | 'savedSceneNum'
    | 'equipsButtonItems'
    | 'invItems'
    | 'invEquipment'
    | 'invUpgrades'
    | 'invQuestItems'
    | 'invDungeonItems'
    | 'invDungeonKeys'
    | 'invGsTokens'
    | 'gsFlags'
    | 'sceneFlags'
    | 'sceneFlagsStride'
    | 'sceneFlagsChest'
    | 'sceneFlagsCollect'
    | 'eventChkInf'
    | 'itemGetInf'
    | 'infTable'
    | 'worldMapAreaData'
    | 'fileNum'
    | 'gameMode'
    | 'sceneSetupIndex'
    | 'magicCapacity';

type PlayField =
    | 'stateFrames'
    | 'sceneNum'
    | 'playerActorHead'
    | 'npcActorHead'
    | 'enemyActorHead'
    | 'propActorHead'
    | 'itemActionActorHead'
    | 'bossActorHead'
    | 'actorFlagsChest'
    | 'actorFlagsCollect'
    | 'csState'
    | 'pauseState'
    | 'curRoomNum';

/** Where a build keeps what Player_InBlockingCsMode reads (optional: without it, cutscenes are
 * guessed from csCtx and the scene setup, which calls a new game's first minutes a cutscene). */
export interface OotControl {
    player: { stateFlags1: number; stateFlags3: number; csAction: number };
    play: { transitionTrigger: number };
    stateFlags1Blocking: number;
    /* stateFlags3 is one byte in OoT */
    stateFlags3Blocking: number;
    transTriggerStart: number;
}

/** Reads verified for a build: without them the fields are left out, so the flags they feed read
 * unknown, not false. */
export interface OotExtras {
    save: {
        sceneFlagsSwitch: number;
        sceneFlagsClear: number;
        sceneFlagsRooms: number;
        isDoubleDefenseAcquired: number;
    };
    play: { actorFlagsSwitch: number; actorFlagsClear: number };
}

/** What a port notes of the file on top of the game's own save, past the block read as the save. */
export interface OotRecord {
    /** its count of each kind of enemy beaten, a u32 a kind */
    beatenCounts: number;
    beatenKinds: number;
    /** when Ganon was beaten, a u32, 0 until then */
    ganonBeatenAt: number;
}

/** Where a build keeps the enemies' health (optional: without it none is sent). */
export interface OotEnemyHealth extends OotEnemyFields {
    healthAt: number;
    initAt: number;
    drawAt: number;
    notes: ObjectNotesLayout;
}

export interface OotBuild {
    save: Record<SaveField, number> & { /** left out where nothing has shown where it is: the cartridge's */ invAmmo?: number };
    play: Record<PlayField, number>;
    actor: ActorLayout;
    /** gSaveContext is read in one block this long, covering every save field used */
    saveBytes: number;
    /** a PlayState must be mapped this far to cover the fields read from it */
    playBytes: number;
    control?: OotControl;
    extras?: OotExtras;
    record?: OotRecord;
    enemyHealth?: OotEnemyHealth;
}

/** Where a running game keeps its state. */
export interface OotLocation {
    saveAt: bigint;
    /** the PlayState while gameplay runs, else null */
    playState(reader: SampleMemory): bigint | null;
    /** the quest (0 vanilla, 1 Master Quest; 2, a randomizer save, isn't supported) */
    questId(reader: SampleMemory): number;
}

export const INV_ITEM_SLOTS = 24;
/* the first 16 places have a count each (z64save.h: s8 ammo[16]) */
const AMMO_SLOTS = 16;
export const EVENT_CHK_INF_WORDS = 14;
export const GS_FLAG_WORDS = 6;
export const ITEM_GET_INF_WORDS = 4;
export const INF_TABLE_WORDS = 30;
/* Scenes with SavedSceneFlags entries, and those with dungeon item/key slots. */
const SAVED_SCENES = 101;
const DUNGEON_SCENES = 19;
/* SCENE_GANONS_TOWER: its dungeon items hold the tower's boss key (bit 0, DUNGEON_KEY_BOSS) */
export const GANONS_TOWER_SCENE = 10;

type Fields = ReturnType<typeof fieldsOf>;

const words = (read: (at: number) => number, at: number, count: number, size: number) =>
    Array.from({ length: count }, (_, i) => read(at + i * size));

/** What only exists while a PlayState is loaded (scene, room, pause, Link, actors). */
interface LiveFields {
    sceneNum: number | undefined;
    roomId: number | undefined;
    pauseState: number;
    csState: number;
    inTransition?: boolean;
    playerInCutscene?: boolean;
    liveChestFlags: number;
    liveCollectFlags: number;
    liveSwitchFlags?: number;
    liveClearFlags?: number;
    pos: { x: number; y: number; z: number } | null;
    yawU16: number;
    enemies: Snapshot['enemies'];
    npcs: Snapshot['npcs'];
}

/* Outside gameplay: nothing live, so the save's own values stand. */
const NO_LIVE: LiveFields = {
    sceneNum: undefined,
    roomId: undefined,
    pauseState: 0,
    csState: 0,
    liveChestFlags: 0,
    liveCollectFlags: 0,
    pos: null,
    yawU16: 0,
    enemies: undefined,
    npcs: undefined,
};

/** A number in the game's memory, read in the build's byte order. */
const readAt = (reader: SampleMemory, address: bigint, bytes: number, p: Platform): Fields =>
    fieldsOf(reader.read(address, bytes), p);

/** PlayState's own fields: scene, room, pause/cutscene state and the live flag words. */
function readPlayScalars(reader: SampleMemory, b: OotBuild, at: (off: number) => bigint) {
    const p = b.actor.platform;
    const room = reader.read(at(b.play.curRoomNum), 1).readInt8(0);
    return {
        sceneNum: readAt(reader, at(b.play.sceneNum), 2, p).s16(0),
        /* below 0: no room set yet */
        sceneRoom: room >= 0 ? room : undefined,
        pauseState: readAt(reader, at(b.play.pauseState), 2, p).u16(0),
        csState: reader.read(at(b.play.csState), 1).readUInt8(0),
        liveChestFlags: readAt(reader, at(b.play.actorFlagsChest), 4, p).u32(0),
        liveCollectFlags: readAt(reader, at(b.play.actorFlagsCollect), 4, p).u32(0),
        ...(b.extras
            ? {
                  liveSwitchFlags: readAt(reader, at(b.extras.play.actorFlagsSwitch), 4, p).u32(0),
                  liveClearFlags: readAt(reader, at(b.extras.play.actorFlagsClear), 4, p).u32(0),
              }
            : {}),
    };
}

/* Player_InBlockingCsMode, split: a screen transition, or the player without control. */
function readControl(reader: SampleMemory, b: OotBuild, play: bigint, link: bigint | null) {
    const c = b.control;
    if (!c) return {};
    const u8 = (at: bigint) => reader.read(at, 1).readUInt8(0);
    const trigger = reader.read(play + BigInt(c.play.transitionTrigger), 1).readInt8(0);
    const inTransition = trigger === c.transTriggerStart;
    /* no player at all counts: nobody to control */
    if (link === null) return { inTransition, playerInCutscene: true };
    const flags1 = readAt(reader, link + BigInt(c.player.stateFlags1), 4, b.actor.platform).u32(0);
    const flags3 = u8(link + BigInt(c.player.stateFlags3));
    const csAction = u8(link + BigInt(c.player.csAction));
    return {
        inTransition,
        playerInCutscene:
            (flags1 & c.stateFlags1Blocking) !== 0 ||
            (flags3 & c.stateFlags3Blocking) !== 0 ||
            csAction !== 0,
    };
}

/** The live enemies, with their health where the build has it; null when it couldn't be read. */
function readEnemies(
    reader: SampleMemory,
    b: OotBuild,
    play: bigint,
    linkHealthCapacity: number,
): Snapshot['enemies'] | null {
    const heads = [b.play.enemyActorHead, b.play.bossActorHead].map(off => play + BigInt(off));
    const live = listEnemies(reader, heads, b.actor, getOotEnemyLabel);
    const listed = foughtOnly(oneVolvagia(live), OOT_FORMS);
    const health = b.enemyHealth;
    if (!health) return listed.map(e => e.actor);
    return withHealth(reader, listed, {
        ...health,
        ruleFor: enemy => ootHealthRule(enemy, health, linkHealthCapacity),
    });
}

/** What PlayState holds, or null when the enemies' health couldn't be read. */
function readPlay(
    reader: SampleMemory,
    b: OotBuild,
    play: bigint,
    linkHealthCapacity: number,
): LiveFields | null {
    const at = (off: number): bigint => play + BigInt(off);
    const enemies = readEnemies(reader, b, play, linkHealthCapacity);
    if (enemies === null) return null;
    const { sceneRoom, ...scalars } = readPlayScalars(reader, b, at);
    const playerPtr = readPtrAt(reader, at(b.play.playerActorHead), b.actor.platform);
    const link = readPlayerActor(reader, playerPtr, b.actor);
    const linkRoom = link && link.room >= 0 ? link.room : undefined;
    return {
        ...scalars,
        ...readControl(reader, b, play, link ? playerPtr : null),
        /* The scene's room wins; Link's actor room covers rooms the scene hasn't set. */
        roomId: sceneRoom ?? linkRoom,
        pos: link ? link.pos : null,
        yawU16: link ? link.yawU16 : 0,
        enemies,
        npcs: readNpcs(
            reader,
            [at(b.play.npcActorHead), at(b.play.propActorHead), at(b.play.itemActionActorHead)],
            b.actor,
            getOotNpcLabel,
        ),
    };
}

/** Every scene's saved chest/collect words, with the live words of the current scene merged in. */
function sceneFlagWords(
    b: OotBuild,
    f: Fields,
    sceneNum: number,
    live: LiveFields,
): Pick<Snapshot, 'sceneChest' | 'sceneCollect'> {
    const O = b.save;
    const base = (scene: number): number => O.sceneFlags + scene * O.sceneFlagsStride;
    const sceneChest = words(
        i => f.u32(i),
        base(0) + O.sceneFlagsChest,
        SAVED_SCENES,
        O.sceneFlagsStride,
    );
    const sceneCollect = words(
        i => f.u32(i),
        base(0) + O.sceneFlagsCollect,
        SAVED_SCENES,
        O.sceneFlagsStride,
    );
    const hasPlay = live !== NO_LIVE;
    const inSavedScene = sceneNum >= 0 && sceneNum < SAVED_SCENES;
    if (hasPlay && inSavedScene) {
        sceneChest[sceneNum] = ((sceneChest[sceneNum] ?? 0) | live.liveChestFlags) >>> 0;
        sceneCollect[sceneNum] = ((sceneCollect[sceneNum] ?? 0) | live.liveCollectFlags) >>> 0;
    }
    return { sceneChest, sceneCollect };
}

/*
 * Every scene's saved switch and room-clear words; the current scene's are the live ones, which
 * the game copies back to the save as the player leaves (a flag can be cleared, so they replace).
 */
function spawnFlagWords(
    b: OotBuild,
    f: Fields,
    sceneNum: number,
    live: LiveFields,
): Pick<Snapshot, 'sceneSwitch' | 'sceneClear'> {
    const x = b.extras;
    if (!x) return {};
    const O = b.save;
    const saved = (field: number) =>
        words(i => f.u32(i), O.sceneFlags + field, SAVED_SCENES, O.sceneFlagsStride);
    const sceneSwitch = saved(x.save.sceneFlagsSwitch);
    const sceneClear = saved(x.save.sceneFlagsClear);
    if (sceneNum >= 0 && sceneNum < SAVED_SCENES) {
        if (live.liveSwitchFlags !== undefined) sceneSwitch[sceneNum] = live.liveSwitchFlags >>> 0;
        if (live.liveClearFlags !== undefined) sceneClear[sceneNum] = live.liveClearFlags >>> 0;
    }
    return { sceneSwitch, sceneClear };
}

/** Save bytes a few flags read: Ganon's Tower's dungeon items and the world map's areas (every build), double
 * defense and the rooms entered (extras). */
function saveExtras(
    b: OotBuild,
    save: Bytes,
    f: Fields,
): Pick<Snapshot, 'ganonsTowerItems' | 'doubleDefense' | 'roomsEntered' | 'dungeonItems' | 'worldAreas'> {
    const x = b.extras;
    const O = b.save;
    return {
        ganonsTowerItems: save.readUInt8(b.save.invDungeonItems + GANONS_TOWER_SCENE),
        dungeonItems: words(i => save.readUInt8(i), O.invDungeonItems, DUNGEON_SCENES, 1),
        worldAreas: f.u32(O.worldMapAreaData),
        ...(x
            ? {
                  doubleDefense: save.readUInt8(x.save.isDoubleDefenseAcquired) !== 0,
                  /* the save's own: the game sets a room's bit there as Link enters it */
                  roomsEntered: words(
                      i => f.u32(i),
                      O.sceneFlags + x.save.sceneFlagsRooms,
                      SAVED_SCENES,
                      O.sceneFlagsStride,
                  ),
              }
            : {}),
    };
}

/** Whom this file has beaten, where the port notes it: how many of each kind of enemy, and Ganon. */
function portRecord(reader: SampleMemory, b: OotBuild, saveAt: bigint): Pick<Snapshot, 'beatenCounts' | 'finished'> {
    const r = b.record;
    if (!r) return {};
    const at = (field: number, bytes: number) => readAt(reader, saveAt + BigInt(field), bytes, b.actor.platform);
    const counts = at(r.beatenCounts, r.beatenKinds * 4);
    return {
        beatenCounts: words(i => counts.u32(i), 0, r.beatenKinds, 4),
        finished: at(r.ganonBeatenAt, 4).u32(0) !== 0,
    };
}

function dungeonFields(
    b: OotBuild,
    save: Bytes,
    sceneNum: number,
): Pick<Snapshot, 'dungeonItemsByte' | 'smallKeys'> {
    /* a boss's room is numbered past the dungeons, and has its dungeon's keys */
    const dungeon = findDungeonScene(sceneNum) ?? sceneNum;
    if (dungeon < 0 || dungeon >= DUNGEON_SCENES) return { dungeonItemsByte: 0, smallKeys: 0 };
    return {
        dungeonItemsByte: save.readUInt8(b.save.invDungeonItems + dungeon),
        /* below 0 (0xFF) is the game's "no keys yet", whose counter it hides (z_parameter.c:1500, :3251) */
        smallKeys: Math.max(0, save.readInt8(b.save.invDungeonKeys + dungeon)),
    };
}

/* A file is loaded once newf reads "ZELDAZ", or (mid-load) when gameplay shows a sane save. */
function hasValidSave(b: OotBuild, save: Bytes, f: Fields, hasPlay: boolean): boolean {
    const newf = save.subarray(b.save.newf, b.save.newf + 6).toString('ascii');
    const fileNum = f.s32(b.save.fileNum);
    return (
        newf === 'ZELDAZ' ||
        (hasPlay &&
            f.s32(b.save.gameMode) === 0 &&
            fileNum >= 0 &&
            fileNum < 0xff &&
            f.s16(b.save.healthCapacity) > 0)
    );
}

/** Save fields that need no live state. */
function readSaveFields(b: OotBuild, save: Bytes, f: Fields) {
    const O = b.save;
    return {
        gameMode: f.s32(O.gameMode),
        entranceIndex: f.s32(O.entranceIndex),
        linkAge: f.s32(O.linkAge),
        sceneSetupIndex: f.s32(O.sceneSetupIndex),
        health: f.s16(O.health),
        healthCapacity: f.s16(O.healthCapacity),
        magicLevel: save.readInt8(O.magicLevel),
        magic: save.readInt8(O.magic),
        magicCapacity: f.s16(O.magicCapacity),
        rupees: f.s16(O.rupees),
        gsTokens: f.s16(O.invGsTokens),
        equippedButton0: save.readUInt8(O.equipsButtonItems),
        invItems: words(i => save.readUInt8(i), O.invItems, INV_ITEM_SLOTS, 1),
        ...(O.invAmmo === undefined ? {} : { ammo: words(i => save.readInt8(i), O.invAmmo, AMMO_SLOTS, 1) }),
        invEquipment: f.u16(O.invEquipment),
        bgsFlag: save.readUInt8(O.bgsFlag),
        gsFlags: words(f.u32, O.gsFlags, GS_FLAG_WORDS, 4),
        itemGetInf: words(f.u16, O.itemGetInf, ITEM_GET_INF_WORDS, 2),
        infTable: words(f.u16, O.infTable, INF_TABLE_WORDS, 2),
        invUpgrades: f.u32(O.invUpgrades),
        questItems: f.u32(O.invQuestItems),
        eventChkInf: words(f.u16, O.eventChkInf, EVENT_CHK_INF_WORDS, 2),
    };
}

function readSnapshot(
    reader: SampleMemory,
    b: OotBuild,
    loc: OotLocation,
    play: bigint | null,
): Snapshot | null {
    const save = reader.read(loc.saveAt, b.saveBytes);
    const f = fieldsOf(save, b.actor.platform);
    const hasPlay = play !== null;
    const live = hasPlay ? readPlay(reader, b, play, f.s16(b.save.healthCapacity)) : NO_LIVE;
    if (live === null) return null;
    const sceneNum = live.sceneNum ?? f.s16(b.save.savedSceneNum);
    return {
        ...readSaveFields(b, save, f),
        hasValidSave: hasValidSave(b, save, f, hasPlay),
        questId: loc.questId(reader),
        sceneNum,
        roomId: live.roomId,
        pauseState: live.pauseState,
        csState: live.csState,
        ...(live.inTransition !== undefined ? { inTransition: live.inTransition } : {}),
        ...(live.playerInCutscene !== undefined ? { playerInCutscene: live.playerInCutscene } : {}),
        ...sceneFlagWords(b, f, sceneNum, live),
        ...spawnFlagWords(b, f, sceneNum, live),
        ...saveExtras(b, save, f),
        ...portRecord(reader, b, loc.saveAt),
        ...dungeonFields(b, save, sceneNum),
        pos: live.pos,
        yawU16: live.yawU16,
        enemies: live.enemies,
        npcs: live.npcs,
    };
}

export function createOotSession(memory: GameMemory, b: OotBuild, loc: OotLocation): PluginSession {
    /* Outside gameplay there is no PlayState frame counter: count polls instead. */
    let fallbackTick = 0;
    return {
        poll() {
            memory.refreshMappings();
            const reader = sampleMemory(memory);
            const play = loc.playState(reader);
            /* One tick per poll, so the seqlock's before/after reads agree; incrementing per read
             * made them always differ and menus were never reported. */
            const pollTick = ++fallbackTick;
            const readFrame = (): number =>
                play === null
                    ? pollTick
                    : readAt(reader, play + BigInt(b.play.stateFrames), 4, b.actor.platform).u32(0);
            const sampled = seqlockSample(readFrame, () =>
                wholeOrFailed(memory, attempt => readSnapshot(attempt, b, loc, play)),
            );
            if (!sampled || sampled.value === 'failed' || reader.failed()) return null;
            return decodeSohSnapshot({
                timestamp: Date.now(),
                frame: sampled.frame,
                ...sampled.value,
            });
        },
        /* nothing of its own to release: the core closes the game's memory */
        close: () => undefined,
    };
}
