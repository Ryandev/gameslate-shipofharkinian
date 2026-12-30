/*
 * Live-memory helpers shared by the two Zelda ports (Ship of Harkinian and 2 Ship 2 Harkinian):
 * both run the decomp's Actor/PlayState structs, so reading actors and turning save fields into
 * GameState values works the same way; only the offsets differ (plugin/<id>/offsets.ts).
 */
import type {
    Bytes,
    CatalogueCounter,
    Condition,
    EnemyActor,
    GamePhase,
    GameState,
    NpcActor,
    PlacedActor,
    Position3D,
} from '@mabelguide/sdk';
import { guard } from '@mabelguide/sdk';
import type { SampleMemory } from './sample.js';

/** An actor label, or a function choosing one from the actor's params (null = don't show). */
export type ActorLabel = string | ((params: number) => string | null);

export function labelActor(
    table: ReadonlyMap<number, ActorLabel>,
    actorId: number,
    params: number,
): string | null {
    const label = table.get(actorId);
    return typeof label === 'function' ? label(params) : (label ?? null);
}

/* En_Firefly (Keese): bit 15 makes it invisible, the rest of params is its type. */
const KEESE_TYPE_MASK = 0x7fff;
const KEESE_ICE = 4;

/*
 * OoT (z_en_firefly.h): types 0 and 1 burn, 2 and 3 are plain, 4 is ice. A burning Keese that
 * loses its flame becomes type 2 or 3, so the live label follows it.
 */
const OOT_KEESE_LAST_FIRE_TYPE = 1;
export function ootKeeseLabel(params: number): string {
    const type = params & KEESE_TYPE_MASK;
    if (type <= OOT_KEESE_LAST_FIRE_TYPE) return 'Fire Keese';
    if (type === KEESE_ICE) return 'Ice Keese';
    return 'Keese';
}

/* MM (KeeseMainType, EnFirefly_Init): only type 0 burns and only 4 is ice; anything else is plain. */
const MM_KEESE_FIRE = 0;
export function mmKeeseLabel(params: number): string {
    const type = params & KEESE_TYPE_MASK;
    if (type === MM_KEESE_FIRE) return 'Fire Keese';
    if (type === KEESE_ICE) return 'Ice Keese';
    return 'Keese';
}

/** How a build stores numbers: the PC ports are 64-bit little-endian, the N64 32-bit big-endian. */
export interface Platform {
    bigEndian: boolean;
    pointerBytes: 4 | 8;
}
export const PC_X64: Platform = { bigEndian: false, pointerBytes: 8 };
export const N64: Platform = { bigEndian: true, pointerBytes: 4 };

/** Reads of one build's numbers from a block of its memory. */
export const fieldsOf = (buf: Bytes, p: Platform) => ({
    u16: (at: number) => (p.bigEndian ? buf.readUInt16BE(at) : buf.readUInt16LE(at)),
    s16: (at: number) => (p.bigEndian ? buf.readInt16BE(at) : buf.readInt16LE(at)),
    u32: (at: number) => (p.bigEndian ? buf.readUInt32BE(at) : buf.readUInt32LE(at)),
    s32: (at: number) => (p.bigEndian ? buf.readInt32BE(at) : buf.readInt32LE(at)),
    f32: (at: number) => (p.bigEndian ? buf.readFloatBE(at) : buf.readFloatLE(at)),
    ptr: (at: number): bigint => {
        if (p.pointerBytes === 4)
            return BigInt(p.bigEndian ? buf.readUInt32BE(at) : buf.readUInt32LE(at));
        return p.bigEndian ? buf.readBigUInt64BE(at) : buf.readBigUInt64LE(at);
    },
});

/** Where the Actor struct fields live in one build. */
export interface ActorLayout {
    platform: Platform;
    id: number;
    room: number;
    /** Actor.flags, for a game whose forms (`FormRule`) are told by them */
    flags?: number;
    params: number;
    worldPos: number;
    shapeRotY: number;
    next: number;
    update: number;
    /** Bytes to read per actor: enough to cover `update`. */
    bytes: number;
}

/* Pointers below this are null-ish, never a heap actor. */
export const MIN_HEAP_POINTER = 0x10000n;
/* Bytes of the player actor read for position, rotation and room. */
const PLAYER_ACTOR_BYTES = 0xe0;
/* World coordinates are s16-range; anything beyond is a garbage read. */
/** What a live actor's or Link's place is read below; past it is garbage. */
export const MAX_ABS_COORD = 32760;
const U16_TURN = 65536;
const MAX_ACTORS = 32;
const ENEMY_LIST_STEPS = 32;
const NPC_LIST_STEPS = 48;
/* Two NPCs with the same label closer than this are one NPC seen twice (e.g. a prop + its NPC). */
const NPC_DUPLICATE_RADIUS = 18;

export const readPtrAt = (reader: SampleMemory, at: bigint, p: Platform): bigint =>
    fieldsOf(reader.read(at, p.pointerBytes), p).ptr(0);

const round1 = (v: number): number => Math.round(v * 10) / 10;

export const isPlausibleCoord = (x: number, y: number, z: number): boolean =>
    [x, y, z].every(v => Number.isFinite(v) && Math.abs(v) < MAX_ABS_COORD);

export interface PlayerActorFields {
    pos: { x: number; y: number; z: number };
    yawU16: number;
    room: number;
}

/** Link's place, or null while there is no Link (a scene loading). */
export function readPlayerActor(
    reader: SampleMemory,
    playerPtr: bigint,
    layout: ActorLayout,
): PlayerActorFields | null {
    if (playerPtr <= MIN_HEAP_POINTER) return null;
    const a = reader.read(playerPtr, PLAYER_ACTOR_BYTES);
    const f = fieldsOf(a, layout.platform);
    return {
        pos: {
            x: f.f32(layout.worldPos + 0),
            y: f.f32(layout.worldPos + 4),
            z: f.f32(layout.worldPos + 8),
        },
        yawU16: f.u16(layout.shapeRotY),
        room: a.readInt8(layout.room),
    };
}

/** One actor parsed from its struct, or null when it has no label or a garbage position. */
function actorFromBytes(
    buf: Bytes,
    layout: ActorLayout,
    label: string,
    id: string,
): PlacedActor | null {
    const f = fieldsOf(buf, layout.platform);
    const x = f.f32(layout.worldPos + 0);
    const y = f.f32(layout.worldPos + 4);
    const z = f.f32(layout.worldPos + 8);
    if (!isPlausibleCoord(x, y, z)) return null;
    const room = buf.readInt8(layout.room);
    const rot = f.u16(layout.shapeRotY);
    return {
        id,
        label,
        x: round1(x),
        y: round1(y),
        z: round1(z),
        headingDeg: Math.round(((rot & 0xffff) / U16_TURN) * 3600) / 10,
        ...(room >= 0 ? { roomId: room } : {}),
    };
}

/** An actor's label and raw (unrounded) x/z, for the NPC duplicate check. */
interface RawActor {
    label: string;
    x: number;
    z: number;
}

interface ActorWalk {
    layout: ActorLayout;
    /** Label for a live actor (its update function is set), or null to skip it. */
    label: (actorId: number, params: number) => string | null;
    idPrefix: string;
    maxSteps: number;
    /** True when an actor already kept makes this one a duplicate. */
    isDuplicate: (actor: RawActor, kept: readonly ListedActor[]) => boolean;
}

/** An actor kept from a list, with its address and the bytes read of it (`ActorLayout.bytes`). */
export interface ListedActor {
    actor: PlacedActor;
    id: number;
    params: number;
    /** its Actor.flags, where the layout has them */
    flags?: number;
    at: bigint;
    bytes: Bytes;
}

/** The actor at `at` if it is live, labelled and sanely placed, plus the pointer to the next one. */
function readListedActor(
    reader: SampleMemory,
    at: bigint,
    walk: ActorWalk,
    kept: readonly ListedActor[],
): { listed: ListedActor | null; next: bigint } {
    const { layout } = walk;
    const buf = reader.read(at, layout.bytes);
    const f = fieldsOf(buf, layout.platform);
    const next = f.ptr(layout.next);
    const live = f.ptr(layout.update) !== 0n;
    const [id, params] = [f.u16(layout.id), f.u16(layout.params)];
    const label = live ? walk.label(id, params) : null;
    if (!label) return { listed: null, next };
    const actor = actorFromBytes(buf, layout, label, `${walk.idPrefix}${at.toString(16)}`);
    const raw = { label, x: f.f32(layout.worldPos + 0), z: f.f32(layout.worldPos + 8) };
    const keep = actor && !walk.isDuplicate(raw, kept);
    const flags = layout.flags === undefined ? {} : { flags: f.u32(layout.flags) };
    return { listed: keep ? { actor, id, params, ...flags, at, bytes: buf } : null, next };
}

/* Follows each list's `next` chain from PlayState's actor list heads, sharing one visited set. */
function walkActorLists(
    reader: SampleMemory,
    heads: readonly bigint[],
    walk: ActorWalk,
): ListedActor[] {
    const out: ListedActor[] = [];
    const seen = new Set<bigint>();
    for (const head of heads) {
        let cur = readPtrAt(reader, head, walk.layout.platform);
        for (let step = 0; step < walk.maxSteps; step++) {
            if (cur <= MIN_HEAP_POINTER || out.length >= MAX_ACTORS) break;
            if (seen.has(cur)) break;
            seen.add(cur);
            const read = readListedActor(reader, cur, walk, out);
            if (read.listed) out.push(read.listed);
            cur = read.next;
        }
    }
    return out;
}

/** The live enemies, each with its address and bytes (`withHealth` reads their health from them). */
export function listEnemies(
    reader: SampleMemory,
    heads: readonly bigint[],
    layout: ActorLayout,
    label: (actorId: number, params: number) => string | null,
): ListedActor[] {
    return walkActorLists(reader, heads, {
        layout,
        label,
        idPrefix: 'live_',
        maxSteps: ENEMY_LIST_STEPS,
        isDuplicate: () => false,
    });
}

/* exact in every JS engine (Math.hypot and ** aren't), so the sandbox decides as natively */
const distanceXz = (dx: number, dz: number): number => Math.sqrt(dx * dx + dz * dz);

/* Compares the new actor's raw x/z with kept NPCs' rounded positions, as the original reader did. */
const isNearSameLabel = (actor: RawActor, kept: readonly ListedActor[]): boolean =>
    kept.some(
        ({ actor: p }) =>
            p.label === actor.label &&
            distanceXz(actor.x - p.x, actor.z - p.z) < NPC_DUPLICATE_RADIUS,
    );

export function readNpcs(
    reader: SampleMemory,
    heads: readonly bigint[],
    layout: ActorLayout,
    label: (actorId: number, params: number) => string | null,
): NpcActor[] {
    return walkActorLists(reader, heads, {
        layout,
        label,
        idPrefix: 'npc_',
        maxSteps: NPC_LIST_STEPS,
        isDuplicate: isNearSameLabel,
    }).map(n => n.actor);
}

/** The map cell of what these rooms share (a floor each draws, a pin in each), or of one room. */
export const cellId = (rooms: readonly number[]): string => `room-${rooms.join('.')}`;

/**
 * The live actors, each with the cell of the room the game says it is in, so the core hides it with
 * that room (MAP-151). None where the game keeps no rooms entered (`mapHeld` undefined: the map has no
 * cells), nor for one in no room.
 */
export const inRoomCells = <T extends EnemyActor>(
    actors: readonly T[],
    mapHeld: BitCondition | undefined,
): T[] =>
    actors.map(a =>
        mapHeld === undefined || a.roomId === undefined ? a : { ...a, cell: cellId([a.roomId]) },
    );

const POSITIONED_PHASES = new Set<GamePhase>(['in_stage', 'paused', 'cutscene']);

/** The player's GameState position from Link's actor, when the phase has one. */
export function zeldaPosition(
    pos: { x: number; y: number; z: number } | null,
    yawU16: number,
    roomId: number | undefined,
    phase: GamePhase,
): Position3D | null {
    if (!pos || !POSITIONED_PHASES.has(phase) || !isPlausibleCoord(pos.x, pos.y, pos.z)) {
        return null;
    }
    const yawDeg = ((yawU16 & 0xffff) / U16_TURN) * 360;
    return {
        x: round1(pos.x),
        y: round1(pos.y),
        z: round1(pos.z),
        headingDeg: round1(yawDeg),
        roomId: roomId !== undefined && roomId >= 0 ? roomId : undefined,
    };
}

/*
 * Whether the save context is the player's file. On the title (its attract demo) and the file
 * select it isn't, so nothing read from it (items, counters, objectives, flags) goes in the
 * state: unread, not empty or false.
 */
export const readsPlayersSave = (phase: GamePhase): boolean =>
    phase !== 'title' && phase !== 'menu';

/* What the state says outside the player's save: no objectives or flags read. */
export const noSaveRead = (): Pick<GameState, 'objectives' | 'flags'> => ({
    objectives: {},
    flags: {},
});

/** The GameState fields a Zelda decoder reads from the player's save. */
export type ZeldaSaveFields = Pick<
    GameState,
    'counters' | 'flagSets' | 'inventory' | 'inventoryUnread' | 'equipped' | 'objectives' | 'flags'
>;

/* Not clamped to 0..1: a hacked save's health past its hearts is shown as the game holds it
 * (fail-loud.md, "The game's own value", decided 2026-12-17). */
const roundHundredths = (v: number): number => Math.round(v * 100) / 100;

/*
 * A meter as a fraction of its capacity, or undefined while the capacity is 0 or less (before
 * the game has filled it in, as on a file's first frames): no capacity is no meter, not 100%.
 */
const meterFraction = (value: number, capacity: number): number | undefined =>
    capacity > 0 ? roundHundredths(value / capacity) : undefined;

export function healthFraction(health: number, healthCapacity: number): number | undefined {
    return meterFraction(health, healthCapacity);
}

export function magicFraction(magicLevel: number, magic: number, magicCapacity: number): number | undefined {
    return magicLevel > 0 ? meterFraction(magic, magicCapacity) : undefined;
}

/** The meters every Zelda save has */
export interface ZeldaMeters {
    health: number;
    healthCapacity: number;
    magicLevel: number;
    magic: number;
    magicCapacity: number;
}

/*
 * Health and magic as whole percents, for the `healthPct` / `magicPct` counters (role health /
 * magic). Magic is left out until the player has a magic meter: none at all is not "0% magic".
 * Either is left out while its capacity reads 0 or less.
 */
export function meterCounters(m: ZeldaMeters): Record<string, number> {
    const health = healthFraction(m.health, m.healthCapacity);
    const magic = magicFraction(m.magicLevel, m.magic, m.magicCapacity);
    return {
        ...(health !== undefined ? { healthPct: Math.round(health * 100) } : {}),
        ...(magic !== undefined ? { magicPct: Math.round(magic * 100) } : {}),
    };
}

/** The catalogue counters `meterCounters` fills */
export const METER_COUNTERS = [
    { id: 'healthPct', label: 'Health', role: 'health', max: 100, format: 'percent' },
    { id: 'magicPct', label: 'Magic', role: 'magic', max: 100, format: 'percent' },
] as const satisfies CatalogueCounter[];

/** A condition on one bit of a flag set. */
export type BitCondition = Extract<Condition, { bit: unknown }>;

/* a chest flag's byte and bit within its scene's u32 word, streamed little-endian */
const chestBit = (set: string, wordByte: number, flag: number): BitCondition => ({
    bit: { set, index: wordByte + (flag >> 3), mask: 1 << (flag & 7) },
});
const SCENE_FLAG_BYTES = 4;

/** An OoT chest's opened bit: the decoder streams every scene's chest word, 4 bytes a scene. */
export const ootChestCollectedBy = (scene: number, flag: number): BitCondition =>
    chestBit('chests', scene * SCENE_FLAG_BYTES, flag);

/** An OoT collectible taken (SavedSceneFlags.collect; 0x20 and up are temporary, never saved). */
export const ootCollectedBy = (scene: number, flag: number): BitCondition =>
    chestBit('collect', scene * SCENE_FLAG_BYTES, flag);

/** An OoT room's cleared bit (SavedSceneFlags.clear, one bit per room), streamed like the chests. */
export const ootRoomClearedBy = (scene: number, room: number): BitCondition =>
    chestBit('clears', scene * SCENE_FLAG_BYTES, room);

/**
 * The rooms entered in each dungeon (SavedSceneFlags.rooms, one bit per room), streamed like the
 * chests, and the byte a dungeon of its Map, Compass and Boss Key. Both games keep them, and set the
 * room's bit on entering it (Map_InitRoomData, z_map_exp.c).
 */
export const ROOMS_ENTERED_SET = 'rooms';
export const DUNGEON_ITEMS_SET = 'dungeonItems';
/** The save's record of its world map was read: an older launch wrapper doesn't send it, and a condition on a set
 * that isn't there is unknown, which a map takes for explored. */
export const WORLD_MAP_READ_FLAG = 'world_map_read';
const DUNGEON_MAP_BIT = 2;
export const OOT_BOSS_KEY_BIT = 0;
export const OOT_COMPASS_BIT = 1;
export const OOT_DUNGEON_MAP_BIT = DUNGEON_MAP_BIT;
/* the Deku Tree to the Ice Cavern: the scenes whose rooms OoT keeps, numbered as their items are */
const OOT_MAPPED_DUNGEONS = 10;

export const ootRoomEnteredBy = (scene: number, room: number): BitCondition =>
    chestBit(ROOMS_ENTERED_SET, scene * SCENE_FLAG_BYTES, room);

/** OoT's flags of what was given (itemGetInf) and of what has happened (eventChkInf), each by its number. */
export const ootItemGetInf = (flag: number): BitCondition => chestBit('itemGetInf', 0, flag);
export const ootEventChkInf = (flag: number): BitCondition => chestBit('eventChkInf', 0, flag);
/** OoT's flags of whom Link has spoken to and what he has shown them (infTable), by number. */
export const OOT_INF_TABLE_SET = 'infTable';
export const ootInfTable = (flag: number): BitCondition => chestBit(OOT_INF_TABLE_SET, 0, flag);

/**
 * Whether this file has won the last fight, in either game. The games themselves save nothing of it; both ports
 * note it in the file. A cartridge's reads 0 for good, and rightly: once the credits have run, its file is back
 * before the last fight (OoT at the foot of the tower, z_sram.c; MM on a new First Day, Sram_SaveSpecialNewDay).
 */
export const FINISHED_SET = 'finished';
export const FINISHED: BitCondition = chestBit(FINISHED_SET, 0, 0);
export const finishedBytes = (finished: boolean | undefined): number[] => [finished === true ? 1 : 0];

/** Holding a dungeon's Boss Key, Compass or Map, by its bit; OoT keeps all three for good. */
export const ootDungeonItemHeld = (scene: number, bit: number): BitCondition =>
    chestBit(DUNGEON_ITEMS_SET, scene, bit);

/** Holding an OoT dungeon's Map; undefined for a scene whose rooms the game doesn't keep. */
export const ootDungeonMapHeld = (scene: number): BitCondition | undefined =>
    scene < OOT_MAPPED_DUNGEONS ? ootDungeonItemHeld(scene, OOT_DUNGEON_MAP_BIT) : undefined;

/** An OoT switch flag below 0x20 (SavedSceneFlags.swch); 0x20 and up are temporary, never saved. */
export const ootSwitchSetBy = (scene: number, flag: number): BitCondition =>
    chestBit('switches', scene * SCENE_FLAG_BYTES, flag);

/** OoT switch flags 0x00-0x1F are kept in the save; the rest last only while in the scene. */
export const OOT_SAVED_SWITCH_FLAGS = 0x20;

/** The current MM scene's chest word, named for that scene: read by maps built before 0.8.18,
 * whose chests read unknown in any other scene. */
export const MM_CHEST_SET_PREFIX = 'chests:';
export const mmChestSet = (scene: number): string => `${MM_CHEST_SET_PREFIX}${scene}`;

/**
 * MM's flags of every scene, as the save keeps them (cycleSceneFlags) with the current scene's
 * live ones: a u32 a scene for chests and for collectibles, two for the saved switches.
 */
export const MM_CHESTS_SET = 'chests';
export const MM_COLLECT_SET = 'collect';
export const MM_SAVED_SWITCHES_SET = 'switches';
/** ... and a u32 a scene of its cleared rooms, one bit a room */
export const MM_CLEARS_SET = 'clears';
/** MM switch flags 0x00-0x3F and collectible flags 0x00-0x1F are kept in the save; the rest last
 * only while in the scene (Play_SaveCycleSceneFlags, z_play.c). */
export const MM_SAVED_SWITCH_FLAGS = 0x40;
export const MM_SAVED_COLLECT_FLAGS = 0x20;
const SCENE_SWITCH_BYTES = MM_SAVED_SWITCH_FLAGS / 8;

export const MM_SCENE_STONE_TOWER_TEMPLE_INVERTED = 0x18;
/* the scenes that share another's flags (Play_GetOriginalSceneId, z_play.c) */
const MM_ORIGINAL_SCENE: ReadonlyMap<number, number> = new Map([
    [MM_SCENE_STONE_TOWER_TEMPLE_INVERTED, 0x16],
    [0x00, 0x45], // the Southern Swamp, cleaned
    [0x5a, 0x50], // Mountain Village in spring
    [0x48, 0x4d], // Goron Village in spring
    [0x5e, 0x5d], // the Path to Goron Village in spring
    [0x59, 0x58], // Stone Tower, inverted
]);

/** The scene an MM scene's chest and switch flags are saved under. */
export const mmFlagScene = (scene: number): number => MM_ORIGINAL_SCENE.get(scene) ?? scene;
/** The scene an MM scene's collectible flags and cleared rooms are saved under: the inverted
 * temple keeps its own. */
export const mmCollectScene = (scene: number): number =>
    scene === MM_SCENE_STONE_TOWER_TEMPLE_INVERTED ? scene : mmFlagScene(scene);

/** An MM chest's opened bit (a Gold Skulltula's token sets one too). */
export const mmChestCollectedBy = (scene: number, flag: number): BitCondition =>
    chestBit(MM_CHESTS_SET, mmFlagScene(scene) * SCENE_FLAG_BYTES, flag);

/** An MM collectible's taken bit, for a flag below `MM_SAVED_COLLECT_FLAGS`. */
export const mmCollectedBy = (scene: number, flag: number): BitCondition =>
    chestBit(MM_COLLECT_SET, mmCollectScene(scene) * SCENE_FLAG_BYTES, flag);

/**
 * An MM chest that gives a Piece of Heart or a bottle: opened this cycle, or taken in an earlier
 * one. The Song of Time shuts the chest again, and the game keeps `lasting`, a collectible flag, so
 * it holds only a Recovery Heart from then on (EnBox_WaitOpen, z_en_box.c).
 */
export const mmLastingChestCollectedBy = (scene: number, flag: number, lasting: number): Condition => ({
    any: [mmChestCollectedBy(scene, flag), mmCollectedBy(scene, lasting)],
});

/* each temple's scenes, in the order the save keeps their items; Stone Tower's is also inverted */
const MM_TEMPLE_SCENES = [0x1b, 0x21, 0x49, 0x16];

/** A room of an MM temple entered this cycle (PermanentSceneFlags.rooms, which the Song of Time
 * empties); the inverted temple shares the upright one's. */
export const mmRoomEnteredBy = (scene: number, room: number): BitCondition =>
    chestBit(ROOMS_ENTERED_SET, mmFlagScene(scene) * SCENE_FLAG_BYTES, room);

/* inventory.dungeonItems' bits; the Song of Time clears the Boss Key's alone (Sram_SaveEndOfCycle) */
export const MM_COMPASS_BIT = 1;
export const MM_DUNGEON_MAP_BIT = DUNGEON_MAP_BIT;

/** Holding an MM temple's Dungeon Map or Compass, by its bit. */
export function mmDungeonItemHeld(scene: number, bit: number): BitCondition {
    const temple = MM_TEMPLE_SCENES.indexOf(mmFlagScene(scene));
    guard(temple >= 0, `scene ${scene} is no temple's`);
    return chestBit(DUNGEON_ITEMS_SET, temple, bit);
}

/** An MM temple's chest opened, or what it holds, which outlasts its flag (the Song of Time), held: by the
 * item only on an ordinary file, since a randomizer's may come from anywhere. */
export const mmDungeonItemChestBy = (scene: number, flag: number, bit: number): Condition => ({
    any: [mmChestCollectedBy(scene, flag), { all: [{ variant: 'vanilla' }, mmDungeonItemHeld(scene, bit)] }],
});

/** Holding an MM temple's Dungeon Map; undefined for a scene whose rooms the game doesn't keep. */
export const mmDungeonMapHeld = (scene: number): BitCondition | undefined =>
    MM_TEMPLE_SCENES.includes(mmFlagScene(scene)) ? mmDungeonItemHeld(scene, MM_DUNGEON_MAP_BIT) : undefined;

/** The save's week events (weekEventReg, 100 bytes), as `PACK_WEEKEVENTREG_FLAG(index, mask)`. */
export const MM_WEEK_EVENTS_SET = 'weekEvents';
export const mmWeekEvent = (index: number, mask: number): BitCondition => ({
    bit: { set: MM_WEEK_EVENTS_SET, index, mask },
});

/** An MM switch flag as saved, for a flag below `MM_SAVED_SWITCH_FLAGS`. */
export const mmSavedSwitchSetBy = (scene: number, flag: number): BitCondition =>
    chestBit(MM_SAVED_SWITCHES_SET, mmFlagScene(scene) * SCENE_SWITCH_BYTES, flag);

/** An MM room's cleared bit as saved, one bit per room. */
export const mmSavedRoomClearedBy = (scene: number, room: number): BitCondition =>
    chestBit(MM_CLEARS_SET, mmCollectScene(scene) * SCENE_FLAG_BYTES, room);

/**
 * MM's live switch flags (actorCtx.sceneFlags.switches, 128 flags) and room-cleared flags
 * (actorCtx.sceneFlags.clearedRoom, one bit per room) of the current scene only, each streamed
 * named for that scene like the chests: another scene's door reads unknown, never this one's.
 */
export const MM_SWITCH_SET_PREFIX = 'switches:';
export const MM_CLEAR_SET_PREFIX = 'clears:';
export const mmSwitchSet = (scene: number): string => `${MM_SWITCH_SET_PREFIX}${scene}`;
export const mmClearSet = (scene: number): string => `${MM_CLEAR_SET_PREFIX}${scene}`;
/** MM's switch flags: 0x00-0x7F (four u32 words, streamed little-endian, so flag f is byte f>>3). */
export const MM_SWITCH_FLAGS = 0x80;

/** An MM switch flag of the current scene. */
export const mmSwitchSetBy = (scene: number, flag: number): BitCondition =>
    chestBit(mmSwitchSet(scene), 0, flag);

/** An MM room's cleared bit, of the current scene. */
export const mmRoomClearedBy = (scene: number, room: number): BitCondition =>
    chestBit(mmClearSet(scene), 0, room);

/** An OoT Gold Skulltula token's bit: byte `index` of gsFlags. */
export const gsCollectedBy = (index: number, mask: number): BitCondition => ({
    bit: { set: 'gs', index, mask },
});
