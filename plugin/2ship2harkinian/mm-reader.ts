import type { Bytes } from '@mabelguide/sdk';
import type { GameMemory, PluginSession } from '@mabelguide/sdk/plugin';
import { seqlockSample } from '@mabelguide/sdk/plugin';
import type { ObjectNotesLayout } from '../zelda/enemy-health.js';
import { foughtOnly, withHealth } from '../zelda/enemy-health.js';
import type { ActorLayout } from '../zelda/live.js';
import { sampleMemory, wholeOrFailed, type SampleMemory } from '../zelda/sample.js';
import {
    fieldsOf,
    mmCollectScene,
    mmFlagScene,
    listEnemies,
    readNpcs,
    readPlayerActor,
    readPtrAt,
} from '../zelda/live.js';
import { getMmEnemyLabel, getMmNpcLabel } from './actors.js';
import { MM_SMITHY_SCENE } from './data/smithy.js';
import type { MmSceneFlags, TwoShipRawSnapshot } from './decode.js';
import { decodeTwoShipSnapshot } from './decode.js';
import type { MmEnemyFields } from './enemy-health.js';
import { MM_FORMS, mmHealthRule } from './enemy-health.js';
import { dungeonIndexForScene } from './ids.js';

/*
 * Reading Majora's Mask's save and PlayState into a snapshot. One reader for every build that
 * runs the decomp's structs (2 Ship 2 Harkinian on PC, the N64 cartridge in an emulator): a build
 * is its offsets, its platform (byte order, pointer size) and how far its structs reach.
 */

type Snapshot = Omit<TwoShipRawSnapshot, 'timestamp' | 'frame'>;

type SaveField =
    | 'equippedMask'
    | 'isFirstCycle'
    | 'time'
    | 'isNight'
    | 'day'
    | 'playerForm'
    | 'newf'
    | 'resetCount'
    | 'healthCapacity'
    | 'health'
    | 'magicLevel'
    | 'magic'
    | 'rupees'
    | 'doubleDefense'
    | 'owlActivationFlags'
    | 'savedSceneId'
    | 'equipsButtonItems'
    | 'equipsMask'
    | 'invItems'
    | 'invAmmo'
    | 'invUpgrades'
    | 'invQuestItems'
    | 'invDungeonItems'
    | 'invDungeonKeys'
    | 'invStrayFairies'
    | 'permSceneFlags'
    | 'permSceneStride'
    | 'skullTokenCount'
    | 'weekEventReg'
    | 'regionsVisited'
    | 'worldMapCloudVisibility'
    | 'fileNum'
    | 'gameMode'
    | 'magicCapacity'
    | 'cycleSceneFlags'
    | 'cycleSceneStride';

type PlayField =
    | 'stateFrames'
    | 'sceneId'
    | 'playerActorFirst'
    | 'npcActorFirst'
    | 'enemyActorFirst'
    | 'propActorFirst'
    | 'itemActionActorFirst'
    | 'bossActorFirst'
    | 'actorFlagsSwitches'
    | 'actorFlagsChest'
    | 'actorFlagsClearedRoom'
    | 'actorFlagsCollect'
    | 'csState'
    | 'pauseState'
    | 'pauseDebug'
    | 'curRoomNum';

/** Where a build keeps what Player_InBlockingCsMode reads (optional: a build without it decides
 * cutscenes by csCtx alone, which misses scripted scenes such as MM's opening). */
export interface MmControl {
    player: { stateFlags1: number; stateFlags3: number; csAction: number };
    play: { transitionTrigger: number; transitionMode: number; isOverrideInputOn: number };
    stateFlags1Blocking: number;
    stateFlags3Blocking: number;
    transTriggerStart: number;
    transModeOff: number;
}

/** Where a build keeps the enemies' health (optional: without it none is sent). */
export interface MmEnemyHealth extends MmEnemyFields {
    healthAt: number;
    initAt: number;
    drawAt: number;
    notes: ObjectNotesLayout;
}

export interface MmBuild {
    save: Record<SaveField, number>;
    play: Record<PlayField, number>;
    actor: ActorLayout;
    /** gSaveContext is read in two blocks: the save proper from its start, this long, ... */
    saveHeadBytes: number;
    /** ... and the tail from fileNum (game mode, magic capacity, cycle flags), this long */
    saveTailBytes: number;
    /** a PlayState must be mapped this far to cover the fields read from it */
    playBytes: number;
    control?: MmControl;
    /** the rooms entered within a PermanentSceneFlags entry, for a build where it's verified */
    permSceneRooms?: number;
    /** the word each scene keeps for its own use within that entry, for a build where it's verified */
    permSceneOwn?: number;
    /** when the port saw the last fight won, a u64, 0 until then */
    fileCompletedAt?: number;
    enemyHealth?: MmEnemyHealth;
}

/** Where a running game keeps its state. */
export interface MmLocation {
    saveAt: bigint;
    /** the PlayState while gameplay runs, else null */
    playState(reader: SampleMemory): bigint | null;
    /** the save's type (a port's randomizer saves), from the save's first block */
    saveType(head: Bytes): number;
}

const INV_ITEM_SLOTS = 48;
/* the first 24 places, the item screen's, have a count each (z64save.h: s8 ammo[24]) */
const AMMO_SLOTS = 24;
/* the whole of SaveInfo's u8 weekEventReg[100] (z64save.h) */
const WEEK_EVENT_BYTES = 100;
/* invStrayFairies[0..3] are the four temples'; [4] is Clock Town's fairy, counted outside them. */
const CLOCK_TOWN_FAIRY_SLOT = 4;
const TEMPLES = 4;
const FORM_HUMAN = 4;
/* Scenes with permanent/cycle scene flag entries. */
const FLAGGED_SCENES = 120;
/* A CycleSceneFlags entry's words (tools/probes: chest, switch0, switch1, clearedRoom,
 * collectible), and the PermanentSceneFlags' first five, the same */
const SCENE_FLAG_ENTRY_BYTES = 20;
const FLAG_ENTRY = { chest: 0, switch0: 4, switch1: 8, clearedRoom: 12, collectible: 16 } as const;

type Fields = ReturnType<typeof fieldsOf>;

interface LiveFlags {
    chest: number;
    /** four words, of which the save keeps the first two */
    switches: number[];
    clearedRooms: number;
    /** the first of four collectible words, the one the save keeps */
    collectible: number;
}

/** What only exists while a PlayState is loaded (scene, room, pause, Link, actors). */
interface LiveFields {
    sceneId: number | undefined;
    roomId: number | undefined;
    pauseState: number;
    csState: number;
    inTransition?: boolean;
    playerInCutscene?: boolean;
    /** the scene's live flag words (actorCtx.sceneFlags), null outside gameplay */
    flags: LiveFlags | null;
    pos: { x: number; y: number; z: number } | null;
    yawU16: number;
    enemies: Snapshot['enemies'];
    npcs: Snapshot['npcs'];
}

/* Outside gameplay: nothing live, so the save's own values stand. */
const NO_LIVE: LiveFields = {
    sceneId: undefined,
    roomId: undefined,
    pauseState: 0,
    csState: 0,
    flags: null,
    pos: null,
    yawU16: 0,
    enemies: undefined,
    npcs: undefined,
};

const SWITCH_WORDS = 4;
const SAVED_SWITCH_WORDS = 2;

/* the scene's flag words, read as one block */
function readLiveFlags(read: (off: number, n: number) => Fields, { play: p }: MmBuild): LiveFlags {
    const base = p.actorFlagsSwitches;
    const f = read(base, p.actorFlagsCollect + 4 - base);
    return {
        chest: f.u32(p.actorFlagsChest - base),
        switches: Array.from({ length: SWITCH_WORDS }, (_, i) => f.u32(i * 4)),
        clearedRooms: f.u32(p.actorFlagsClearedRoom - base),
        collectible: f.u32(p.actorFlagsCollect - base),
    };
}

/** PlayState's own fields: scene, room, pause/cutscene state and the live flag words. */
function readPlayScalars(reader: SampleMemory, b: MmBuild, at: (off: number) => bigint) {
    const p = b.actor.platform;
    const read = (off: number, n: number) => fieldsOf(reader.read(at(off), n), p);
    const room = reader.read(at(b.play.curRoomNum), 1).readInt8(0);
    /* the pause state and the debug editor's: either set means the pause menu is up */
    const pause = read(b.play.pauseState, 2).u16(0);
    const debug = read(b.play.pauseDebug, 2).u16(0);
    return {
        sceneId: read(b.play.sceneId, 2).s16(0),
        /* below 0: no room set yet */
        sceneRoom: room >= 0 ? room : undefined,
        pauseState: pause | debug,
        csState: reader.read(at(b.play.csState), 1).readUInt8(0),
        flags: readLiveFlags(read, b),
    };
}

/* Player_InBlockingCsMode, split: a screen transition, or the player without control. */
function readControl(reader: SampleMemory, b: MmBuild, play: bigint, link: bigint | null) {
    const c = b.control;
    if (!c) return {};
    const p = b.actor.platform;
    const u8 = (at: bigint) => reader.read(at, 1).readUInt8(0);
    const u32 = (at: bigint) => fieldsOf(reader.read(at, 4), p).u32(0);
    const trigger = reader.read(play + BigInt(c.play.transitionTrigger), 1).readInt8(0);
    const mode = u8(play + BigInt(c.play.transitionMode));
    const inTransition = trigger === c.transTriggerStart || mode !== c.transModeOff;
    /* no player at all counts: nobody to control */
    if (link === null) return { inTransition, playerInCutscene: true };
    const flags1 = u32(link + BigInt(c.player.stateFlags1));
    const flags3 = u32(link + BigInt(c.player.stateFlags3));
    const csAction = u8(link + BigInt(c.player.csAction));
    const isOverrideInputOn = u8(play + BigInt(c.play.isOverrideInputOn));
    return {
        inTransition,
        playerInCutscene:
            (flags1 & c.stateFlags1Blocking) !== 0 ||
            (flags3 & c.stateFlags3Blocking) !== 0 ||
            csAction !== 0 ||
            isOverrideInputOn !== 0,
    };
}

/** The live enemies, with their health where the build has it; null when it couldn't be read. */
function readEnemies(reader: SampleMemory, b: MmBuild, play: bigint): Snapshot['enemies'] | null {
    const heads = [b.play.enemyActorFirst, b.play.bossActorFirst].map(off => play + BigInt(off));
    const listed = foughtOnly(listEnemies(reader, heads, b.actor, getMmEnemyLabel), MM_FORMS);
    const health = b.enemyHealth;
    if (!health) return listed.map(e => e.actor);
    return withHealth(reader, listed, { ...health, ruleFor: enemy => mmHealthRule(enemy, health) });
}

/** What PlayState holds, or null when the enemies' health couldn't be read. */
function readPlay(reader: SampleMemory, b: MmBuild, play: bigint): LiveFields | null {
    const at = (off: number): bigint => play + BigInt(off);
    const enemies = readEnemies(reader, b, play);
    if (enemies === null) return null;
    const { sceneRoom, ...scalars } = readPlayScalars(reader, b, at);
    const p = b.actor.platform;
    const linkAt = readPtrAt(reader, at(b.play.playerActorFirst), p);
    const link = readPlayerActor(reader, linkAt, b.actor);
    const linkRoom = link && link.room >= 0 ? link.room : undefined;
    return {
        ...scalars,
        ...readControl(reader, b, play, link ? linkAt : null),
        /* The scene's room wins; Link's actor room covers rooms the scene hasn't set. */
        roomId: sceneRoom ?? linkRoom,
        pos: link ? link.pos : null,
        yawU16: link ? link.yawU16 : 0,
        enemies,
        npcs: readNpcs(
            reader,
            [at(b.play.npcActorFirst), at(b.play.propActorFirst), at(b.play.itemActionActorFirst)],
            b.actor,
            getMmNpcLabel,
        ),
    };
}

/** The save's two blocks, read with the build's byte order. */
interface Save {
    head: Bytes;
    h: Fields;
    t: Fields;
    tailLength: number;
    /** a tail field's offset within the tail block */
    inTail(field: number): number;
}

/** The current scene's chest word: permanent | this cycle | live. */
function sceneFlags(
    b: MmBuild,
    s: Save,
    sceneId: number,
    live: LiveFields,
): Pick<Snapshot, 'chestFlags'> {
    let chest = live.flags?.chest ?? 0;
    if (sceneId >= 0 && sceneId < FLAGGED_SCENES) {
        const perm = b.save.permSceneFlags + sceneId * b.save.permSceneStride;
        if (perm + SCENE_FLAG_ENTRY_BYTES <= s.head.length) chest |= s.h.u32(perm);
        const cycle = s.inTail(b.save.cycleSceneFlags) + sceneId * b.save.cycleSceneStride;
        if (cycle >= 0 && cycle + SCENE_FLAG_ENTRY_BYTES <= s.tailLength) chest |= s.t.u32(cycle);
    }
    return { chestFlags: chest >>> 0 };
}

/**
 * Every scene's chests, collectibles, saved switches and cleared rooms: cycleSceneFlags, which the
 * game loads from the file and writes on leaving a scene, with the current scene's live words, which
 * it hasn't written yet. Switches and cleared rooms are the live ones alone, since either can go off
 * again.
 */
function sceneFlagsEverywhere(
    b: MmBuild,
    s: Save,
    sceneId: number,
    live: LiveFlags | null,
): MmSceneFlags {
    const word = (scene: number, at: number): number =>
        s.t.u32(s.inTail(b.save.cycleSceneFlags) + scene * b.save.cycleSceneStride + at);
    const scenes = Array.from({ length: FLAGGED_SCENES }, (_, scene) => scene);
    const chests = scenes.map(n => word(n, FLAG_ENTRY.chest));
    const collect = scenes.map(n => word(n, FLAG_ENTRY.collectible));
    const switches = scenes.flatMap(n => [word(n, FLAG_ENTRY.switch0), word(n, FLAG_ENTRY.switch1)]);
    const clears = scenes.map(n => word(n, FLAG_ENTRY.clearedRoom));
    if (live && sceneId >= 0 && sceneId < FLAGGED_SCENES) {
        const own = mmFlagScene(sceneId);
        chests[own] = ((chests[own] ?? 0) | live.chest) >>> 0;
        for (const [i, w] of live.switches.slice(0, SAVED_SWITCH_WORDS).entries())
            switches[own * SAVED_SWITCH_WORDS + i] = w;
        const taken = mmCollectScene(sceneId);
        collect[taken] = ((collect[taken] ?? 0) | live.collectible) >>> 0;
        clears[taken] = live.clearedRooms;
    }
    return { chests, collect, switches, clears };
}

/** What the smith's scene keeps of the sword he has. */
function smithyWork(b: MmBuild, { h }: Save): Pick<Snapshot, 'smithyWork'> {
    if (b.permSceneOwn === undefined) return {};
    return { smithyWork: h.u32(b.save.permSceneFlags + MM_SMITHY_SCENE * b.save.permSceneStride + b.permSceneOwn) };
}

/** Whether the last fight has been won on this file, where the port notes it. */
function finished(b: MmBuild, { h }: Save): Pick<Snapshot, 'finished'> {
    if (b.fileCompletedAt === undefined) return {};
    return { finished: h.u32(b.fileCompletedAt) !== 0 || h.u32(b.fileCompletedAt + 4) !== 0 };
}

/** Each scene's rooms entered this cycle (the game sets the save's own bit as Link enters), and each
 * temple's Boss Key, Compass and Map bits. */
function dungeonMaps(b: MmBuild, { h, head }: Save): Pick<Snapshot, 'roomsEntered' | 'dungeonItems'> {
    const { permSceneFlags, permSceneStride, invDungeonItems } = b.save;
    const rooms = b.permSceneRooms;
    return {
        dungeonItems: Array.from({ length: TEMPLES }, (_, i) => head.readUInt8(invDungeonItems + i)),
        ...(rooms === undefined
            ? {}
            : {
                  roomsEntered: Array.from({ length: FLAGGED_SCENES }, (_, scene) =>
                      h.u32(permSceneFlags + scene * permSceneStride + rooms),
                  ),
              }),
    };
}

/** The save's own record of its world map: the regions been to, and the clouds Tingle's maps have lifted. */
const worldMap = (b: MmBuild, { h }: Save): Pick<Snapshot, 'regionsVisited' | 'liftedClouds'> => ({
    regionsVisited: h.u32(b.save.regionsVisited),
    liftedClouds: h.u32(b.save.worldMapCloudVisibility),
});

function dungeonFields(
    b: MmBuild,
    head: Bytes,
    sceneId: number,
): Pick<Snapshot, 'dungeonItemsByte' | 'smallKeys' | 'strayFairies'> {
    const d = dungeonIndexForScene(sceneId);
    /* as held: the count starts at 0 and has no "none" marker (z_kaleido_map.c prints it raw) */
    const fairies = (slot: number): number => head.readInt8(b.save.invStrayFairies + slot);
    if (d < 0)
        return { dungeonItemsByte: 0, smallKeys: 0, strayFairies: fairies(CLOCK_TOWN_FAIRY_SLOT) };
    return {
        dungeonItemsByte: head.readUInt8(b.save.invDungeonItems + d),
        /* below 0 (0xFF) is the game's "no keys yet", whose counter it hides (z_parameter.c:2610, :6421) */
        smallKeys: Math.max(0, head.readInt8(b.save.invDungeonKeys + d)),
        strayFairies: fairies(d),
    };
}

/* A file is loaded once newf reads "ZELDA3", or (mid-load) when gameplay shows a sane save. */
function hasValidSave(b: MmBuild, s: Save, hasPlay: boolean): boolean {
    const newf = s.head.subarray(b.save.newf, b.save.newf + 6).toString('ascii');
    const fileNum = s.t.s32(0);
    return (
        newf === 'ZELDA3' ||
        (hasPlay &&
            s.t.s32(s.inTail(b.save.gameMode)) === 0 &&
            fileNum >= 0 &&
            fileNum < 0xff &&
            s.h.s16(b.save.healthCapacity) > 0)
    );
}

/* The B button item of the current form (human uses slot 0). */
function equippedButton(b: MmBuild, head: Bytes, playerForm: number): number {
    const formSlot = playerForm === FORM_HUMAN ? 0 : Math.min(3, playerForm);
    return head.readUInt8(b.save.equipsButtonItems + formSlot * 4);
}

function dungeonFairyCounts(b: MmBuild, head: Bytes): [number, number, number, number] {
    const f = (i: number): number => head.readInt8(b.save.invStrayFairies + i);
    return [f(0), f(1), f(2), f(3)];
}

/** Save fields that need no live state. */
/** The save's week event flags, every byte of the array (z64save.h), from its offset in the save. */
export function readWeekEventReg(head: Bytes, at: number): number[] {
    return Array.from({ length: WEEK_EVENT_BYTES }, (_, i) => head.readUInt8(at + i));
}

function readSaveFields(b: MmBuild, s: Save) {
    const { head, h, t } = s;
    const playerForm = head.readUInt8(b.save.playerForm);
    return {
        gameMode: t.s32(s.inTail(b.save.gameMode)),
        isFirstCycle: head.readUInt8(b.save.isFirstCycle),
        day: h.s32(b.save.day),
        isNight: h.s32(b.save.isNight),
        timeU16: h.u16(b.save.time),
        playerForm,
        equippedMask: head.readUInt8(b.save.equippedMask),
        health: h.s16(b.save.health),
        healthCapacity: h.s16(b.save.healthCapacity),
        magicLevel: head.readInt8(b.save.magicLevel),
        magic: head.readInt8(b.save.magic),
        magicCapacity: t.s16(s.inTail(b.save.magicCapacity)),
        doubleDefense: head.readUInt8(b.save.doubleDefense),
        rupees: h.s16(b.save.rupees),
        returnsToFirstDay: h.u16(b.save.resetCount),
        equipsMask: h.u16(b.save.equipsMask),
        equippedBtn0: equippedButton(b, head, playerForm),
        invItems: Array.from({ length: INV_ITEM_SLOTS }, (_, i) =>
            head.readUInt8(b.save.invItems + i),
        ),
        ammo: Array.from({ length: AMMO_SLOTS }, (_, i) => head.readInt8(b.save.invAmmo + i)),
        invUpgrades: h.u32(b.save.invUpgrades),
        owlActivationFlags: h.u16(b.save.owlActivationFlags),
        skullTokenCount: h.u32(b.save.skullTokenCount),
        dungeonFairies: dungeonFairyCounts(b, head),
        questItems: h.u32(b.save.invQuestItems),
        weekEventReg: readWeekEventReg(head, b.save.weekEventReg),
    };
}

function readSnapshot(
    reader: SampleMemory,
    b: MmBuild,
    where: MmLocation,
    play: bigint | null,
): Snapshot | null {
    const head = reader.read(where.saveAt, b.saveHeadBytes);
    const tail = reader.read(where.saveAt + BigInt(b.save.fileNum), b.saveTailBytes);
    const p = b.actor.platform;
    const s: Save = {
        head,
        h: fieldsOf(head, p),
        t: fieldsOf(tail, p),
        tailLength: tail.length,
        inTail: field => field - b.save.fileNum,
    };
    const live = play !== null ? readPlay(reader, b, play) : NO_LIVE;
    if (live === null) return null;
    const sceneId = live.sceneId ?? s.h.s16(b.save.savedSceneId);
    return {
        ...readSaveFields(b, s),
        saveType: where.saveType(head),
        hasValidSave: hasValidSave(b, s, play !== null),
        sceneId,
        roomId: live.roomId,
        pauseState: live.pauseState,
        csState: live.csState,
        ...(live.inTransition !== undefined ? { inTransition: live.inTransition } : {}),
        ...(live.playerInCutscene !== undefined ? { playerInCutscene: live.playerInCutscene } : {}),
        ...dungeonFields(b, head, sceneId),
        ...sceneFlags(b, s, sceneId, live),
        sceneFlags: sceneFlagsEverywhere(b, s, sceneId, live.flags),
        ...dungeonMaps(b, s),
        ...smithyWork(b, s),
        ...worldMap(b, s),
        ...finished(b, s),
        ...(live.flags
            ? { switchFlags: live.flags.switches, clearedRooms: live.flags.clearedRooms }
            : {}),
        pos: live.pos,
        yawU16: live.yawU16,
        enemies: live.enemies,
        npcs: live.npcs,
    };
}

/** A session reading one running build of Majora's Mask. */
export function createMmSession(
    memory: GameMemory,
    build: MmBuild,
    where: MmLocation,
): PluginSession {
    /* Outside gameplay there is no PlayState frame counter: count polls instead. */
    let fallbackTick = 0;
    return {
        poll() {
            memory.refreshMappings();
            const reader = sampleMemory(memory);
            const play = where.playState(reader);
            /* One tick per poll, so the seqlock's before/after reads agree; incrementing per read
             * made them always differ and menus were never reported. */
            const pollTick = ++fallbackTick;
            const readFrame = (): number => {
                if (play === null) return pollTick;
                const buf = reader.read(play + BigInt(build.play.stateFrames), 4);
                return fieldsOf(buf, build.actor.platform).u32(0);
            };
            const sampled = seqlockSample(readFrame, () =>
                wholeOrFailed(memory, attempt => readSnapshot(attempt, build, where, play)),
            );
            if (!sampled || sampled.value === 'failed' || reader.failed()) return null;
            return decodeTwoShipSnapshot({
                timestamp: Date.now(),
                frame: sampled.frame,
                ...sampled.value,
            });
        },
        /* nothing of its own to release: the core closes the game's memory */
        close: () => undefined,
    };
}
