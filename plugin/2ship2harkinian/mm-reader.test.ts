import { Bytes, evaluate, type Condition, type GameState } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';
import { describe, expect, it } from 'vitest';
import {
    FINISHED,
    mmChestCollectedBy,
    mmChestSet,
    mmClearSet,
    mmCollectedBy,
    mmDungeonMapHeld,
    mmRoomEnteredBy,
    mmSavedRoomClearedBy,
    mmSavedSwitchSetBy,
    mmSwitchSet,
    WORLD_MAP_READ_FLAG,
} from '../zelda/live.js';
import { failReadsInTurn } from '../zelda/failed-reads.js';
import { isMmRegion, MM_REGIONS, mmCloudsLifted, mmRegionVisited } from './data/world-map-record.js';
import { fakeNotes, type FakeNote } from '../zelda/fake-notes.js';
import { readWeekEventReg } from './mm-reader.js';
import {
    TWOSHIP_CONTROL_4_0_2,
    TWOSHIP_ENEMY_HEALTH_4_0_2,
    TWOSHIP_ENEMY_HEALTH_4_0_2_WINDOWS,
    TWOSHIP_ENEMY_HEALTH_5_0_1,
    TWOSHIP_ENEMY_HEALTH_5_0_1_WINDOWS,
    TWOSHIP_GLOBALS_4_0_2_WINDOWS,
    TWOSHIP_GLOBALS_5_0_1_WINDOWS,
    TWOSHIP_OFFSETS_4_0_2,
    TWOSHIP_OFFSETS_5_0_1,
} from './offsets.js';
import { MM_N64_CONTROL, MM_N64_OFFSETS, MM_N64_SYMBOLS } from './offsets-n64.js';
import { twoShipPlugin } from './source.js';
import { mmN64Plugin } from './source-n64.js';

/*
 * Both Majora's Mask builds against synthetic memory laid out at their own offsets: 2 Ship 2
 * Harkinian on PC (little-endian, 8-byte pointers, symbols) and the N64 cartridge (big-endian,
 * 4-byte guest addresses). One gameplay scene, read the same through either.
 */

const RAM_BYTES = 8 * 1024 * 1024;
const TWOSHIP_4_0_2 = '6d7eb1038a1eab8e024a0fa78c02b9ac4ccdff86';
const TWOSHIP_4_0_2_WINDOWS = '8b97d00ae863054089485cd2c2691d6b';
const TWOSHIP_5_0_1 = '647eaa9b4de93af76a18450edb66256679dd949a';
const TWOSHIP_5_0_1_WINDOWS = '4900875e9b7c1d4089eb9fdb30518d03';

/** flag words to write: a scene's saved entry, and the live scene's own */
interface SceneFlagWords {
    sceneId: number;
    /** by scene: chest, switch0, switch1, clearedRoom, collectible */
    saved: Record<number, readonly [number, number, number, number, number]>;
    live: { chest: number; switches: readonly [number, number, number, number]; collectible: number };
}

/** a temple's scene in place of South Clock Town, with its small-key byte */
type Dungeon = { sceneId: number; slot: number; keysByte: number };

/* ACTOR_FLAG_ATTENTION_ENABLED (z64actor.h) */
const AIMED_AT = 1;

/** A live enemy: its health as the actor holds it, and as 2Ship noted it when it was set up. */
interface TestEnemy {
    id: number;
    params?: number;
    left: number;
    noted?: number;
    hint?: number;
    undrawn?: true;
    /** Actor.flags */
    flags?: number;
}

/** A memory with the save, a PlayState and Link written at a build's offsets. */
function memoryOf(build: {
    bigEndian: boolean;
    pointerBytes: 4 | 8;
    base: number;
    save: number;
    play: number;
    link: number;
    playPtrAt: number;
    offsets: typeof TWOSHIP_OFFSETS_4_0_2 | typeof TWOSHIP_OFFSETS_5_0_1 | typeof MM_N64_OFFSETS;
    /** the program it is, and where that keeps full health; 4.0.2 for Linux when left out */
    program?: { buildId: string; notes: Parameters<typeof fakeNotes>[0] };
    stateMain?: { at: number; value: number };
    symbols?: Record<string, bigint>;
    /** when the port saw the last fight won: a u64, as its low and high halves */
    wonAt?: readonly [number, number];
    /** every stray-fairy byte (the four temples and Clock Town), as an s8 */
    strayFairies?: number;
    dungeon?: Dungeon;
    /** live NPCs standing apart, in list order */
    npcs?: readonly { id: number; params: number }[];
    flags?: SceneFlagWords;
    enemies?: { head: 'enemyActorFirst' | 'bossActorFirst'; list: readonly TestEnemy[] };
    /** playerData.threeDayResetCount, a u16 by the probe's number, not the table's; what follows it is filled */
    returns?: number;
    /** u32s to write into the save, by their offset */
    words?: Readonly<Record<number, number>>;
}): GameMemory {
    const ram = new Uint8Array(RAM_BYTES);
    const v = new DataView(ram.buffer);
    const le = !build.bigEndian;
    const at = (address: number) => address - build.base;
    const ptr = (where: number, value: number) =>
        build.pointerBytes === 4
            ? v.setUint32(at(where), value, le)
            : v.setBigUint64(at(where), BigInt(value), le);
    const { save: s, play: p, actor: a } = build.offsets;
    ram.set(new TextEncoder().encode('ZELDA3'), at(build.save) + s.newf);
    v.setInt16(at(build.save) + s.healthCapacity, 0x60, le);
    /* the Dungeon Map of the second temple, Snowhead */
    ram[at(build.save) + s.invDungeonItems + 1] = 0x04;
    v.setInt16(at(build.save) + s.health, 0x30, le);
    v.setInt16(at(build.save) + s.rupees, 123, le);
    v.setInt32(at(build.save) + s.day, 2, le);
    v.setInt32(at(build.save) + s.isNight, 1, le);
    ram[at(build.save) + s.playerForm] = 4;
    /* double defense, between the flags before it and the owl statues, which stay 0 */
    ram[at(build.save) + s.doubleDefense] = 1;
    ram[at(build.save) + s.magicLevel] = 2;
    build.wonAt?.forEach((half, i) => v.setUint32(at(build.save) + 0x1040 + i * 4, half, le));
    if (build.strayFairies !== undefined)
        for (let slot = 0; slot < 5; slot++)
            v.setInt8(at(build.save) + s.invStrayFairies + slot, build.strayFairies);
    /* a chest opened in South Clock Town this cycle */
    v.setUint32(at(build.save) + s.cycleSceneFlags + 0x6f * s.cycleSceneStride, 0b100, le);
    /* week events past the first 32 bytes: Snowhead Temple cleared (33, 0x80) and the Bombers'
     * Notebook's Anju met (66, 0x01), as the decomp's z64save.h packs them */
    ram[at(build.save) + s.weekEventReg + 33] = 0x80;
    ram[at(build.save) + s.weekEventReg + 55] = 0x80;
    ram[at(build.save) + s.weekEventReg + 66] = 0x01;
    ram[at(build.save) + s.weekEventReg + 68] = 0x04;
    if (build.returns !== undefined) {
        v.setUint16(at(build.save) + 0x2a, build.returns, le);
        v.setUint32(at(build.save) + 0x2c, 0xffffffff, le);
    }
    for (const [offset, word] of Object.entries(build.words ?? {})) v.setUint32(at(build.save) + Number(offset), word, le);
    ptr(build.playPtrAt, build.play);
    if (build.stateMain)
        v.setUint32(at(build.play) + build.stateMain.at, build.stateMain.value, le);
    v.setUint32(at(build.play) + p.stateFrames, 500, le);
    v.setInt16(at(build.play) + p.sceneId, build.dungeon?.sceneId ?? 0x6f, le);
    if (build.dungeon)
        ram[at(build.save) + s.invDungeonKeys + build.dungeon.slot] = build.dungeon.keysByte;
    v.setInt8(at(build.play) + p.curRoomNum, 1);
    /* the scene's live door flags: switch 0x3d (word 1, bit 29) and room 3 cleared */
    v.setUint32(at(build.play) + p.actorFlagsSwitches + 4, 1 << 29, le);
    v.setUint32(at(build.play) + p.actorFlagsClearedRoom, 1 << 3, le);
    if (build.flags) {
        const { sceneId, saved, live } = build.flags;
        v.setInt16(at(build.play) + p.sceneId, sceneId, le);
        for (const [scene, words] of Object.entries(saved)) {
            /* a bit no other word has: what outlives the cycle isn't what is open in it */
            const perm = at(build.save) + s.permSceneFlags + Number(scene) * s.permSceneStride;
            for (let i = 0; i < 5; i++) v.setUint32(perm + i * 4, 1 << 20, le);
            /* the floors visited, then the rooms (PermanentSceneFlags 0x14 and 0x18) */
            v.setUint32(perm + 0x14, (1 << 21) | 5, le);
            v.setUint32(perm + 0x18, 1 << 22, le);
            const cycle = at(build.save) + s.cycleSceneFlags + Number(scene) * s.cycleSceneStride;
            words.forEach((w, i) => v.setUint32(cycle + i * 4, w, le));
        }
        live.switches.forEach((w, i) => v.setUint32(at(build.play) + p.actorFlagsSwitches + i * 4, w, le));
        v.setUint32(at(build.play) + p.actorFlagsChest, live.chest, le);
        v.setUint32(at(build.play) + p.actorFlagsCollect, live.collectible, le);
    }
    ptr(build.play + p.playerActorFirst, build.link);
    v.setFloat32(at(build.link) + a.worldPos, 100, le);
    v.setFloat32(at(build.link) + a.worldPos + 8, -200, le);
    let link = build.play + p.npcActorFirst;
    for (const [i, npc] of (build.npcs ?? []).entries()) {
        const actor = build.link + 0x1_0000 * (i + 1);
        ptr(link, actor);
        v.setInt16(at(actor) + a.id, npc.id, le);
        v.setUint16(at(actor) + a.params, npc.params, le);
        v.setFloat32(at(actor) + a.worldPos, 500 * (i + 1), le);
        ptr(actor + a.update, build.play);
        link = actor + a.next;
    }
    let enemyLink = build.play + p[build.enemies?.head ?? 'enemyActorFirst'];
    const noted: FakeNote[] = [];
    for (const [i, e] of (build.enemies?.list ?? []).entries()) {
        const actor = build.link + 0x1_0000 + 0x400 * i;
        ptr(enemyLink, actor);
        v.setInt16(at(actor) + a.id, e.id, le);
        v.setUint16(at(actor) + a.params, e.params ?? 0, le);
        v.setUint32(at(actor) + a.flags, e.flags ?? 0, le);
        v.setFloat32(at(actor) + a.worldPos, 10 * i, le);
        ptr(actor + a.update, build.play);
        ram[at(actor) + a.health] = e.left;
        ram[at(actor) + TWOSHIP_ENEMY_HEALTH_4_0_2.drawAt] = e.undrawn ? 0 : 1;
        ram[at(actor) + TWOSHIP_ENEMY_HEALTH_4_0_2.hintId] = e.hint ?? 0xff;
        if (e.noted !== undefined) noted.push({ object: BigInt(actor), value: e.noted });
        enemyLink = actor + a.next;
    }
    const notes = fakeNotes(build.program?.notes ?? TWOSHIP_ENEMY_HEALTH_4_0_2.notes, noted);
    return {
        /* only the PC port has symbols, and it is known by its build id */
        buildId: build.program?.buildId ?? (build.symbols ? TWOSHIP_4_0_2 : null),
        commandLine: [],
        moduleBase: notes.moduleBase,
        read: (address, n) => {
            const i = Number(address) - build.base;
            const got = i >= 0 && i + n <= RAM_BYTES ? ram.slice(i, i + n) : notes.read(address, n);
            return got ? new Bytes(got) : null;
        },
        isValidRange: (address, n) =>
            Number(address) >= build.base && Number(address) - build.base + n <= RAM_BYTES,
        resolveSymbol: name => build.symbols?.[name] ?? null,
        refreshMappings: () => undefined,
    };
}

const PC_BASE = 0x5550_0000_0000;
const PC = {
    bigEndian: false,
    pointerBytes: 8,
    base: PC_BASE,
    save: PC_BASE + 0x1000,
    play: PC_BASE + 0x40_0000,
    link: PC_BASE + 0x60_0000,
    playPtrAt: PC_BASE + 0x100,
    offsets: TWOSHIP_OFFSETS_4_0_2,
    symbols: { gSaveContext: BigInt(PC_BASE + 0x1000), gPlayState: BigInt(PC_BASE + 0x100) },
} as const;
const pc = (
    strayFairies?: number,
    dungeon?: Dungeon,
    npcs?: readonly { id: number; params: number }[],
    flags?: SceneFlagWords,
    enemies?: Parameters<typeof memoryOf>[0]['enemies'],
    wonAt?: readonly [number, number],
) =>
    memoryOf({
        wonAt,
        enemies,
        npcs,
        flags,
        strayFairies,
        dungeon,
        ...PC,
    });

type Enemies = Parameters<typeof memoryOf>[0]['enemies'];

/* each Windows 2ship.exe: its save's bytes, and the Linux table its save is laid out by */
const WINDOWS = {
    [TWOSHIP_4_0_2_WINDOWS]: {
        offsets: TWOSHIP_OFFSETS_4_0_2,
        globals: TWOSHIP_GLOBALS_4_0_2_WINDOWS,
        notes: TWOSHIP_ENEMY_HEALTH_4_0_2_WINDOWS.notes,
        saveBytes: 47592n,
    },
    [TWOSHIP_5_0_1_WINDOWS]: {
        offsets: TWOSHIP_OFFSETS_5_0_1,
        globals: TWOSHIP_GLOBALS_5_0_1_WINDOWS,
        notes: TWOSHIP_ENEMY_HEALTH_5_0_1_WINDOWS.notes,
        saveBytes: 51656n,
    },
} as const;
const IMAGE_BYTES = 0x1000_0000n;

/** 2ship.exe as Windows loads it: somewhere of its own choosing, its globals where the build keeps them,
 * and no name to find them by. `change` may alter the bytes behind it. */
function windowsProcess(
    buildId: keyof typeof WINDOWS,
    { base = 0x7ff6_1234_0000n, enemies, flags, change }: { base?: bigint; enemies?: Enemies; flags?: SceneFlagWords; change?: (m: GameMemory) => GameMemory } = {},
) {
    const { offsets, globals, notes, saveBytes } = WINDOWS[buildId];
    const plain = memoryOf({ ...PC, offsets, enemies, flags, program: { buildId, notes } });
    const inner = change?.(plain) ?? plain;
    const save = base + BigInt(globals.gSaveContext);
    const playPtr = base + BigInt(globals.gPlayState);
    const asked: string[] = [];
    const memory: GameMemory = {
        ...inner,
        moduleBase: base,
        read: (a, n) => {
            if (a === playPtr) return inner.read(BigInt(PC.playPtrAt), n);
            /* the save, what else the program itself holds, and what the heap does */
            if (a >= save && a + BigInt(n) <= save + saveBytes) return inner.read(a - save + BigInt(PC.save), n);
            return inner.read(a >= base && a < base + IMAGE_BYTES ? a - base + inner.moduleBase : a, n);
        },
        resolveSymbol: name => (asked.push(name), null),
    };
    return { memory, asked };
}

const N64_BASE = 0x8000_0000;
const N64 = {
    bigEndian: true,
    pointerBytes: 4,
    base: N64_BASE,
    save: Number(MM_N64_SYMBOLS.gSaveContext),
    play: 0x8030_0000,
    link: 0x8038_0000,
    playPtrAt: Number(MM_N64_SYMBOLS.sCamPlayState),
    offsets: MM_N64_OFFSETS,
} as const;
const n64 = (
    main: number,
    strayFairies?: number,
    dungeon?: Dungeon,
    flags?: SceneFlagWords,
    enemies?: Parameters<typeof memoryOf>[0]['enemies'],
) =>
    memoryOf({
        enemies,
        flags,
        strayFairies,
        dungeon,
        ...N64,
        stateMain: { at: MM_N64_OFFSETS.play.stateMain, value: main },
    });

describe('the week event flags', () => {
    /* z64save.h declares u8 weekEventReg[100]: the last byte (99) is read, and nothing past it */
    it('reads every byte of the array, its last included', () => {
        const at = 0x10;
        const save = new Uint8Array(at + 101);
        save[at] = 0x01;
        save[at + 99] = 0x80;
        save[at + 100] = 0xff;
        const week = readWeekEventReg(new Bytes(save), at);
        expect(week).toHaveLength(100);
        expect(week[0]).toBe(0x01);
        expect(week[99]).toBe(0x80);
    });
});

describe("Majora's Mask builds", () => {
    it.each([
        ['2 Ship 2 Harkinian on PC', () => twoShipPlugin.createSession(pc())],
        ['the N64 cartridge', () => mmN64Plugin.createSession(n64(MM_N64_SYMBOLS.Play_Main))],
    ])('%s: reads the save, the scene, its flags and Link', (_, session) => {
        const state = session()?.poll();
        expect(state?.locationId).toBe('south_clock_town');
        expect(state?.difficulty).toBe('night_2');
        expect(state?.counters).toMatchObject({ rupees: 123 });
        expect(state?.position).toMatchObject({ x: 100, z: -200, roomId: 1 });
        expect(state?.variant).toBe('vanilla');
        /* the save's tail (cycle flags, after the gap): the chest opened this cycle */
        expect(state?.flagSets?.[mmChestSet(0x6f)]).toEqual([0b100, 0, 0, 0]);
        /* the live door flags, streamed little-endian: flag 0x3d is byte 7, bit 5 */
        const switches = new Array<number>(16).fill(0);
        switches[7] = 1 << 5;
        expect(state?.flagSets?.[mmSwitchSet(0x6f)]).toEqual(switches);
        expect(state?.flagSets?.[mmClearSet(0x6f)]).toEqual([1 << 3, 0, 0, 0]);
        /* the whole weekEventReg is read: until 2026-12-21 only its first 32 bytes were, so
         * Snowhead's and Great Bay's cleared flags (33, 55) read 0 whatever the save held, and the
         * temples counted cleared only by their remains (none held here) */
        expect(state?.flags).toMatchObject({
            snowhead_cleared: true,
            great_bay_cleared: true,
            met_anju: true,
            met_guru_guru: true,
            met_kafei: false,
            /* MM-52: the Great Fairies' magic */
            double_magic: true,
            double_defense: true,
        });
    });

    /* the probe's numbers, not the tables', and the words round them full */
    const REGIONS_AT = 0xf5c;
    const CLOUDS_AT = 0xf60;
    const words = { [REGIONS_AT - 4]: 0xffffffff, [REGIONS_AT]: 1 << 10, [CLOUDS_AT]: 0x100, [CLOUDS_AT + 4]: 0xffffffff };
    it.each([
        ['2 Ship 2 Harkinian 4.0.2', () => twoShipPlugin.createSession(memoryOf({ ...PC, words }))],
        [
            '2 Ship 2 Harkinian 5.0.1',
            () => {
                const program = { buildId: TWOSHIP_5_0_1, notes: TWOSHIP_ENEMY_HEALTH_5_0_1.notes };
                return twoShipPlugin.createSession(memoryOf({ ...PC, offsets: TWOSHIP_OFFSETS_5_0_1, program, words }));
            },
        ],
        ['the N64 cartridge', () => mmN64Plugin.createSession(memoryOf({ ...N64, stateMain: { at: MM_N64_OFFSETS.play.stateMain, value: MM_N64_SYMBOLS.Play_Main }, words }))],
    ])('MM-193: %s: reads the regions been to and the clouds lifted, each its own word', (_, session) => {
        const state = session()?.poll();
        if (!state) throw new Error('no state');
        expect(state.flags?.[WORLD_MAP_READ_FLAG]).toBe(true);
        const regions = Object.keys(MM_REGIONS).filter(isMmRegion);
        expect(regions.filter(r => evaluate(mmRegionVisited(r), state) !== 'unmet')).toEqual(['stone_tower']);
        const clouds = Array.from({ length: 15 }, (__, bit) => bit);
        expect(clouds.filter(bit => evaluate(mmCloudsLifted(1 << bit), state) !== 'unmet')).toEqual([8]);
    });

    /* 0x0201: either byte alone, or the two turned round, is another number */
    it.each([
        ['2 Ship 2 Harkinian 4.0.2', false, () => twoShipPlugin.createSession(memoryOf({ ...PC, returns: 0x201, strayFairies: 7 }))],
        [
            '2 Ship 2 Harkinian 5.0.1',
            false,
            () => {
                const program = { buildId: TWOSHIP_5_0_1, notes: TWOSHIP_ENEMY_HEALTH_5_0_1.notes };
                return twoShipPlugin.createSession(memoryOf({ ...PC, offsets: TWOSHIP_OFFSETS_5_0_1, program, returns: 0x201, strayFairies: 7 }));
            },
        ],
        ['the N64 cartridge', undefined, () => mmN64Plugin.createSession(memoryOf({ ...N64, stateMain: { at: MM_N64_OFFSETS.play.stateMain, value: MM_N64_SYMBOLS.Play_Main }, returns: 0x201, strayFairies: 7 }))],
    ])('MM-218: %s: reads the returns to the First Day, the fairies of the cycle, and the win only where it is noted', (_, won, session) => {
        const state = session()?.poll();
        /* the four temples' alone: Clock Town's 7 are a fifth count */
        expect(state?.counters).toMatchObject({ returnsToFirstDay: 0x201, fairiesThisCycle: 28 });
        expect(state?.flags?.['last_fight_noted']).toBe(won);
    });

    /* the saved words of two scenes, and the live ones of the scene Link is in, each its own bit */
    const inScene = (sceneId: number, savedAs: number): SceneFlagWords => ({
        sceneId,
        saved: {
            0x1b: [1 << 1, 1 << 2, 1 << 3, 1 << 4, 1 << 5],
            [savedAs]: [1 << 6, 1 << 7, 1 << 8, 1 << 9, 1 << 10],
        },
        live: { chest: 1 << 11, switches: [1 << 12, 1 << 13, 1 << 14, 1 << 15], collectible: 1 << 16 },
    });
    const builds = [
        ['2 Ship 2 Harkinian on PC', (f: SceneFlagWords) => twoShipPlugin.createSession(pc(undefined, undefined, undefined, f))],
        ['the N64 cartridge', (f: SceneFlagWords) => mmN64Plugin.createSession(n64(MM_N64_SYMBOLS.Play_Main, undefined, undefined, f))],
    ] as const;

    it.each(builds)("MM-23: %s reads every scene's flags, the live scene's among them (MM-29)", (_, open) => {
        const state = open(inScene(0x21, 0x21))?.poll();
        if (!state) throw new Error('no state');
        const set = (of: (flag: number) => Condition, flags: number) =>
            Array.from({ length: flags }, (_f, i) => i).filter(f => evaluate(of(f), state) === 'met');
        /* a scene Link isn't in: its saved words */
        expect(set(f => mmChestCollectedBy(0x1b, f), 32)).toEqual([1]);
        expect(set(f => mmSavedSwitchSetBy(0x1b, f), 64)).toEqual([2, 32 + 3]);
        expect(set(f => mmCollectedBy(0x1b, f), 32)).toEqual([5]);
        expect(set(r => mmSavedRoomClearedBy(0x1b, r), 32)).toEqual([4]);
        /* his own: saved or live, but a switch and a cleared room are as they stand now */
        expect(set(f => mmChestCollectedBy(0x21, f), 32)).toEqual([6, 11]);
        expect(set(f => mmSavedSwitchSetBy(0x21, f), 64)).toEqual([12, 32 + 13]);
        expect(set(f => mmCollectedBy(0x21, f), 32)).toEqual([10, 16]);
        expect(set(r => mmSavedRoomClearedBy(0x21, r), 32)).toEqual([3]);
        /* a third scene has none */
        expect(set(f => mmChestCollectedBy(0x49, f), 32)).toEqual([]);
        expect(set(f => mmCollectedBy(0x49, f), 32)).toEqual([]);
    });

    it('MM-187: reads which sword the smith has, and says so where a build isn’t known to keep it', () => {
        const [[, onPc], [, onN64]] = builds;
        const asked = [onPc, onN64].map(on => {
            const state = on(inScene(0x2c, 0x2c))?.poll();
            if (!state) throw new Error('no state');
            return [state.flags?.smithy_read, state.flagSets?.smithy];
        });
        expect(asked).toEqual([[true, [5]], [false, undefined]]);
    });

    it('MM-188: the cartridge keeps no note of it, and its file is back before the fight', () => {
        const state = mmN64Plugin.createSession(n64(MM_N64_SYMBOLS.Play_Main))?.poll();
        expect(state && evaluate(FINISHED, state)).toBe('unmet');
    });

    it('MM-30: reads the rooms entered in each scene and the Dungeon Maps held', () => {
        const [[, onPc], [, onN64]] = builds;
        const state = onPc(inScene(0x21, 0x21))?.poll();
        const cartridge = onN64(inScene(0x21, 0x21))?.poll();
        if (!state || !cartridge) throw new Error('no state');
        const rooms = (scene: number, of: GameState) =>
            Array.from({ length: 32 }, (_, r) => r).filter(r => evaluate(mmRoomEnteredBy(scene, r), of) === 'met');
        expect([0x1b, 0x21, 0x49].map(scene => rooms(scene, state))).toEqual([[22], [22], []]);
        const maps = (of: GameState) =>
            [0x1b, 0x21, 0x49, 0x16].map(scene => {
                const held = mmDungeonMapHeld(scene);
                return held && evaluate(held, of);
            });
        expect(maps(state)).toEqual(['unmet', 'met', 'unmet', 'unmet']);
        expect(maps(cartridge)).toEqual(['unmet', 'met', 'unmet', 'unmet']);
        /* no verified offset there: unknown, never "not entered" */
        expect(evaluate(mmRoomEnteredBy(0x1b, 3), cartridge)).toBe('unknown');
    });

    /* Play_GetOriginalSceneId: spring, the clean swamp and the inverted tower share the first
     * one's flags; the inverted temple shares its chests and switches but not its collectibles */
    it.each([
        [0x5a, 0x50, 0x50],
        [0x48, 0x4d, 0x4d],
        [0x5e, 0x5d, 0x5d],
        [0x00, 0x45, 0x45],
        [0x59, 0x58, 0x58],
        [0x18, 0x16, 0x18],
    ])('MM-23: scene %i keeps its chests under scene %i and its collectibles under %i', (live, own, taken) => {
        const state = twoShipPlugin
            .createSession(pc(undefined, undefined, undefined, inScene(live, own)))
            ?.poll();
        if (!state) throw new Error('no state');
        const byte = (set: string, at: number) => state.flagSets?.[set]?.[at];
        expect(byte('chests', own * 4)).toBe(1 << 6);
        expect(byte('chests', own * 4 + 1)).toBe(1 << 3);
        expect(byte('collect', taken * 4 + 2)).toBe(1);
        expect(byte('switches', own * 8 + 1)).toBe(1 << 4);
        expect(byte('clears', taken * 4)).toBe(1 << 3);
        /* and a map of either scene reads the same bit */
        for (const scene of [live, own])
            expect(evaluate(mmChestCollectedBy(scene, 11), state)).toBe('met');
        expect(evaluate(mmCollectedBy(live, 16), state)).toBe('met');
    });

    it('MM-23: gives no state while the live flags cannot be read', () => {
        const memory = pc();
        const flagsAt = BigInt(PC_BASE + 0x40_0000 + TWOSHIP_OFFSETS_4_0_2.play.actorFlagsSwitches);
        expect(twoShipPlugin.createSession(memory)?.poll()).not.toBeNull();
        let asked = 0;
        const blocked: GameMemory = {
            ...memory,
            read: (at, n) => {
                if (at !== flagsAt) return memory.read(at, n);
                asked++;
                return null;
            },
        };
        expect(twoShipPlugin.createSession(blocked)?.poll()).toBeNull();
        expect(asked).toBeGreaterThan(0);
    });

    it("MM-22: names a live shopkeeper by the params he spawned with", () => {
        /* En_Sob1's profile gives En_Ossan's id, which Actor_Spawn copies: live, no actor is 0x135 */
        const npcs = [0x3e0, 0x3e1, 0x2, 0, 1].map(params => ({ id: 0x002a, params }));
        const state = twoShipPlugin.createSession(pc(undefined, undefined, npcs))?.poll();
        expect(state?.npcs?.map(npc => npc.label)).toEqual([
            'Zora Shopkeeper',
            'Goron Shopkeeper',
            'Bomb Shop Owner',
            'Trading Post Shopkeeper',
            'Shopkeeper',
        ]);
    });

    it('MM-202: the boy in the mask is Kafei only once he has said so', () => {
        const kafei = [{ id: 0x0159, params: 0 }];
        const live = twoShipPlugin.createSession(pc(undefined, undefined, kafei))?.poll();
        expect(live?.npcs?.map(npc => npc.label)).toEqual(['Boy in a Fox Mask']);
    });

    const WOODFALL_TEMPLE: Dungeon = { sceneId: 0x1b, slot: 0, keysByte: 0 };
    /* MM-19: the count starts at 0 and has no "none" marker, so a hacked -2 is shown as -2 */
    it.each([
        ['2 Ship 2 Harkinian on PC', () => twoShipPlugin.createSession(pc(-2, WOODFALL_TEMPLE))],
        ['the N64 cartridge', () => mmN64Plugin.createSession(n64(MM_N64_SYMBOLS.Play_Main, -2, WOODFALL_TEMPLE))],
    ])("MM-19: %s reads a hacked save's stray fairies as the game holds them", (_, session) => {
        const state = session()?.poll();
        expect(state).not.toBeNull();
        expect(state?.counters).toMatchObject({
            strayFairies: -2,
            fairiesWoodfall: -2,
            fairiesSnowhead: -2,
            fairiesGreatBay: -2,
            fairiesStoneTower: -2,
            rupees: 123,
        });
    });

    /* MM-19: 0xFF is the game's "no keys yet", whose counter it hides (z_parameter.c); any other
     * count is shown as held. Woodfall Temple (scene 0x1B) keeps its keys in slot 0. */
    it.each([
        ['2 Ship 2 Harkinian on PC', 0xff, 0],
        ['2 Ship 2 Harkinian on PC', 3, 3],
        ['2 Ship 2 Harkinian on PC', 0x7f, 127],
        ['the N64 cartridge', 0xff, 0],
        ['the N64 cartridge', 3, 3],
        ['the N64 cartridge', 0x7f, 127],
    ])("MM-19: %s reads Woodfall Temple's small-key byte %i as %i keys", (build, keysByte, keys) => {
        const dungeon = { sceneId: 0x1b, slot: 0, keysByte };
        const state =
            build === 'the N64 cartridge'
                ? mmN64Plugin.createSession(n64(MM_N64_SYMBOLS.Play_Main, undefined, dungeon))?.poll()
                : twoShipPlugin.createSession(pc(undefined, dungeon))?.poll();
        expect(state).not.toBeNull();
        expect(state?.counters?.['smallKeys']).toBe(keys);
    });

    it('ignores the N64 PlayState pointer once gameplay has ended (another state runs it)', () => {
        const state = mmN64Plugin.createSession(n64(0x80012345))?.poll();
        expect(state?.position).toBeNull();
        expect(state?.locationId).not.toBe('south_clock_town');
    });

    /* What Player_InBlockingCsMode reads, in each build: a scripted scene and a transition. */
    it.each([
        {
            build: 'N64',
            control: MM_N64_CONTROL,
            memoryOf: () => n64(MM_N64_SYMBOLS.Play_Main),
            link: 0x80380000,
            play: 0x80300000,
            plugin: mmN64Plugin,
        },
        {
            build: 'PC',
            control: TWOSHIP_CONTROL_4_0_2,
            memoryOf: pc,
            link: PC_BASE + 0x60_0000,
            play: PC_BASE + 0x40_0000,
            plugin: twoShipPlugin,
        },
    ])(
        "$build: reads the player's control the way the game does",
        ({ control, memoryOf, link, play, plugin }) => {
            const cases: Array<[number, number, string]> = [
                [0, 0, 'in_stage'],
                [link + control.player.csAction, 7, 'cutscene'],
                [play + control.play.transitionMode, 3, 'loading'],
            ];
            for (const [address, value, phase] of cases) {
                const memory = memoryOf();
                const read = memory.read.bind(memory);
                const patched = {
                    ...memory,
                    read: (at: bigint, n: number) => {
                        const buf = read(at, n);
                        const off = address - Number(at);
                        if (buf && address && off >= 0 && off < n) buf.data[off] = value;
                        return buf;
                    },
                };
                expect(plugin.createSession(patched)?.poll()?.phase).toBe(phase);
            }
        },
    );
});

describe.each<[string, (enemies: Enemies) => GameMemory]>([
    ['4.0.2', enemies => pc(undefined, undefined, undefined, undefined, enemies)],
    ['4.0.2 on Windows', enemies => windowsProcess(TWOSHIP_4_0_2_WINDOWS, { enemies }).memory],
    ['5.0.1 on Windows', enemies => windowsProcess(TWOSHIP_5_0_1_WINDOWS, { enemies }).memory],
])('MM-35, MM-36, MM-146: enemies’ health in %s', (_, processWith) => {
    const enemiesOf = (memory: GameMemory) => twoShipPlugin.createSession(memory)?.poll()?.enemies;
    const healthOf = (list: readonly TestEnemy[], head: 'enemyActorFirst' | 'bossActorFirst' = 'enemyActorFirst') =>
        enemiesOf(processWith({ head, list }))?.map(
            ({ label, health, boss }) => ({ label, health, boss }),
        );

    it('hurt, at full, dead, and one 2Ship noted nothing of', () => {
        expect(
            healthOf([
                { id: 0x19, left: 1, noted: 4 },
                { id: 0x12, left: 3, noted: 3 },
                { id: 0x01f3, left: 0, noted: 3 },
                { id: 0x4c, left: 0xfe, noted: 8 }, // taken below 0
                { id: 0xec, left: 2 },
            ]),
        ).toEqual([
            { label: 'Dinolfos', health: { left: 1, full: 4 } },
            { label: 'Tektite', health: { left: 3, full: 3 } },
            { label: 'Poe' },
            { label: 'ReDead' },
            { label: 'Wolfos', health: { left: 2 } },
        ]);
    });

    it('gives a Skulltula its own full health, 2 of 2 untouched, set only after 2Ship has noted the default 8', () => {
        expect(
            healthOf([
                { id: 0x24, left: 2, noted: 8 }, // never touched: a full bar
                { id: 0x24, left: 1, noted: 8 },
                { id: 0x24, left: 8, noted: 8, undrawn: true }, // still waiting for its object
            ])?.map(e => e.health),
        ).toEqual([{ left: 2, full: 2 }, { left: 1, full: 2 }, undefined]);
    });

    it('says nothing of an enemy whose hits the game doesn’t count', () => {
        const none = [
            0x1d, 0x2d, 0x47, 0x66, 0x8d, 0x9f, 0xfa, 0x103, 0x144, 0x155, 0x164, 0x16f, 0x17a, 0x1a8, 0x1d1, 0x21e,
        ];
        const read = healthOf(none.map(id => ({ id, left: 1, noted: 2 })));
        expect(read).toHaveLength(none.length);
        expect(read?.filter(e => e.health ?? e.boss)).toEqual([]);
    });

    it('gives an enemy that changes its form the full health of the form', () => {
        expect(
            healthOf([
                { id: 0x07, params: 0, left: 2, noted: 3 }, // the Gekko alone
                { id: 0x07, params: 3, left: 2, noted: 3 }, // on its Snapper
                { id: 0x07, params: 5, left: 2, noted: 3 }, // in the scene between
                { id: 0x4a, params: 0x8000, left: 2, noted: 3 }, // a Floormaster
                { id: 0x4a, params: 0x10, left: 1, noted: 3 }, // a small one
                { id: 0x01e6, params: 2, left: 1, noted: 2 },
                { id: 0x01e6, params: 2, left: 1, noted: 2, undrawn: true }, // joined up again
                { id: 0x01e6, params: 1, left: 1, noted: 2 }, // a large Eeno
                { id: 0x01e9, params: 0, left: 1, noted: 3 },
                { id: 0x0208, params: 1, left: 4, noted: 10 },
                { id: 0x012d, params: 4, left: 1, noted: 2 },
            ])?.map(e => e.health),
        ).toEqual([
            { left: 2, full: 3 },
            { left: 2, full: 6 },
            undefined,
            { left: 2, full: 3 },
            { left: 1, full: 1 },
            { left: 1, full: 2 },
            undefined,
            undefined,
            { left: 1, full: 3 },
            { left: 4, full: 10 },
            { left: 1, full: 2 },
        ]);
    });

    it('MM-205: what an enemy leaves behind or throws isn’t on the Map', () => {
        expect(
            healthOf([
                { id: 0x01e6, params: 4, left: 1, noted: 2 }, // an Eeno's snowball
                { id: 0x01e9, params: 8, left: 1, noted: 3 }, // a dead Hiploop's piece
                { id: 0x012f, params: 201, left: 3, noted: 5, flags: AIMED_AT, undrawn: true }, // a beaten remains
                { id: 0x0115, params: 35, left: 0, noted: 6 }, // a beaten knight of Igos's
                { id: 0x0208, params: 3, left: 4, noted: 10 }, // a Big Poe's fire
                { id: 0x012d, params: 2, left: 1, noted: 2 }, // a lily pad with no head left
            ]),
        ).toEqual([]);
    });

    it('shows no health for Meg, so nothing tells her from her copies', () => {
        const sisters = [0x50, 0x51, 0x52, 0x53].map(hint => ({ id: 0x01e8, hint, left: 5, noted: 6 }));
        expect(healthOf(sisters)?.map(e => e.health?.left)).toEqual([undefined, 5, 5, 5]);
    });

    it.each([
        ['Odolwa', 0x0129, 0, 20],
        ['Goht', 0x01dd, 0, 30],
        ['Gyorg', 0x012b, 0, 10],
        ['Twinmold', 0x012a, 0, 20],
        ['Twinmold', 0x012a, 35, 20],
        ['Majora', 0x012f, 10, 14],
        ['Majora', 0x012f, 20, 30],
        ['Majora', 0x012f, 30, 40],
    ])('MM-36: %s (%i, %i) is a boss from the start until beaten', (label, id, params, full) => {
        const at = (left: number) => healthOf([{ id, params, left, noted: full }], 'bossActorFirst');
        expect(at(full)).toEqual([{ label, health: { left: full, full }, boss: true }]);
        expect(at(full - 1)).toEqual([{ label, health: { left: full - 1, full }, boss: true }]);
        /* the first Twinmold beaten lies in the room while the other fights on */
        expect(at(0)).toEqual(label === 'Twinmold' ? [] : [{ label }]);
    });

    it('MM-36, MM-205: a boss’s insects, trails, tail, seaweed and shots aren’t on the Map', () => {
        const parts = [
            [0x0129, 10],
            [0x0129, 35],
            [0x012a, 100],
            [0x012a, 200],
            [0x012b, 35],
            [0x012f, 21],
            [0x012f, 100],
            [0x012f, 101],
            [0x012f, 150],
            [0x012f, 180],
            [0x0115, 100],
            [0x0115, 200],
        ].map(([id = 0, params = 0]) => ({ id, params, left: 1, noted: 2 }));
        expect(healthOf(parts, 'bossActorFirst')).toEqual([]);
    });

    it('MM-36: a smaller fight, and Majora’s remains, have a bar but aren’t the boss', () => {
        const hurt = [
            [0x0115, 0],
            [0x0115, 35],
            [0x012c, 0x64],
            [0x43, 0],
            [0x028f, 0],
            [0x012f, 200],
            [0x012f, 203],
        ].map(([id = 0, params = 0]) => ({ id, params, left: 1, noted: 5, flags: AIMED_AT }));
        const read = healthOf(hurt, 'bossActorFirst');
        expect(read?.map(({ health, boss }) => ({ health, boss }))).toEqual(
            hurt.map(() => ({ health: { left: 1, full: 5 } })),
        );
    });

    it('MM-211: the four remains come in with Majora unmarked, and join him under their own names', () => {
        const fight = (flags: number) => [
            { id: 0x012f, params: 10, left: 9, noted: 14, flags: AIMED_AT },
            ...[200, 201, 202, 203].map(params => ({ id: 0x012f, params, left: 5, noted: 5, flags })),
        ];
        const seen = (flags: number) => healthOf(fight(flags), 'bossActorFirst')?.map(e => e.label);
        expect(seen(0x30)).toEqual(['Majora']);
        expect(seen(0x30 | AIMED_AT)).toEqual(['Majora', "Odolwa's Remains", "Gyorg's Remains", "Goht's Remains", "Twinmold's Remains"]);
    });

});

describe('MM-35: enemies’ health, its reads and the cartridge', () => {
    const enemiesOf = (memory: GameMemory) => twoShipPlugin.createSession(memory)?.poll()?.enemies;

    it('drops the sample when any address the health is read from can’t be', () => {
        const memory = pc(undefined, undefined, undefined, undefined, {
            head: 'enemyActorFirst',
            list: [{ id: 0x19, left: 1, noted: 4 }],
        });
        const read: bigint[] = [];
        const watch: GameMemory = { ...memory, read: (a, n) => (read.push(a), memory.read(a, n)) };
        expect(enemiesOf(watch)?.map(e => e.health)).toEqual([{ left: 1, full: 4 }]);
        const { enemyActorFirst, bossActorFirst } = TWOSHIP_OFFSETS_4_0_2.play;
        const own = [0x40_0000 + enemyActorFirst, 0x40_0000 + bossActorFirst, 0x61_0000].map(off =>
            BigInt(PC_BASE + off),
        );
        const inNotes = (a: bigint) =>
            a > 0x10000n && (a < BigInt(PC_BASE) || a >= BigInt(PC_BASE + RAM_BYTES));
        const notes = new Set(read.filter(a => own.includes(a) || inNotes(a)));
        /* two list heads, the actor, the map's head, the note's id, a bucket, the way in and a node */
        expect(notes.size).toBe(8);
        for (const blocked of notes)
            expect(enemiesOf({ ...memory, read: (a, n) => (a === blocked ? null : memory.read(a, n)) })).toBeUndefined();
    });

    it('MM-205: on the N64 cartridge, which shows no health, the seaweed isn’t Gyorg either', () => {
        const memory = n64(MM_N64_SYMBOLS.Play_Main, undefined, undefined, undefined, {
            head: 'bossActorFirst',
            list: [
                { id: 0x012b, left: 10 },
                { id: 0x012b, params: 35, left: 1 },
            ],
        });
        expect(mmN64Plugin.createSession(memory)?.poll()?.enemies?.map(e => e.label)).toEqual(['Gyorg']);
    });

    it('MM-211: on the cartridge too the remains wait unmarked until they fly', () => {
        const seen = (flags: number) =>
            mmN64Plugin
                .createSession(n64(MM_N64_SYMBOLS.Play_Main, undefined, undefined, undefined, { head: 'bossActorFirst', list: [{ id: 0x012f, params: 202, left: 5, flags }] }))
                ?.poll()
                ?.enemies?.map(e => e.label);
        expect(seen(0x30)).toEqual([]);
        expect(seen(0x30 | AIMED_AT)).toEqual(["Goht's Remains"]);
    });

    it('none on the N64 cartridge, which notes no full health', () => {
        const memory = n64(MM_N64_SYMBOLS.Play_Main, undefined, undefined, undefined, {
            head: 'enemyActorFirst',
            list: [{ id: 0x19, left: 1, noted: 4 }],
        });
        const enemies = mmN64Plugin.createSession(memory)?.poll()?.enemies;
        expect(enemies?.map(({ label, health }) => ({ label, health }))).toEqual([{ label: 'Dinolfos' }]);
    });
});

describe('MM-37: a failed read', () => {
    /* saved and live words unlike each other */
    const flags: SceneFlagWords = {
        sceneId: 0x21,
        saved: { 0x21: [1 << 6, 1 << 7, 1 << 8, 1 << 9, 1 << 10] },
        live: { chest: 1 << 11, switches: [1 << 12, 1 << 13, 1 << 14, 1 << 15], collectible: 1 << 16 },
    };
    const boss = { head: 'bossActorFirst', list: [{ id: 0x0129, left: 7, noted: 20 }] } as const;
    const onPc = () => pc(undefined, undefined, undefined, flags, boss);
    const WINDOWS_BASE = 0x7ff6_1234_0000n;
    const onWindows = () => windowsProcess(TWOSHIP_4_0_2_WINDOWS, { base: WINDOWS_BASE, enemies: boss, flags }).memory;
    const onN64 = () => n64(MM_N64_SYMBOLS.Play_Main, undefined, undefined, flags, boss);
    const PC_PLAY = PC_BASE + 0x40_0000;
    const PC_LINK = PC_BASE + 0x60_0000;

    it.each([
        {
            build: '2 Ship 2 Harkinian',
            plugin: twoShipPlugin,
            memory: onPc,
            offsets: TWOSHIP_OFFSETS_4_0_2,
            control: TWOSHIP_CONTROL_4_0_2,
            play: PC_PLAY,
            link: PC_LINK,
            others: [PC_BASE + 0x100, PC_BASE + 0x1000],
            bossHas: { health: { left: 7, full: 20 }, boss: true },
        },
        {
            build: '2 Ship 2 Harkinian on Windows',
            plugin: twoShipPlugin,
            memory: onWindows,
            offsets: TWOSHIP_OFFSETS_4_0_2,
            control: TWOSHIP_CONTROL_4_0_2,
            play: PC_PLAY,
            link: PC_LINK,
            others: Object.values(TWOSHIP_GLOBALS_4_0_2_WINDOWS).map(at => Number(WINDOWS_BASE) + at),
            bossHas: { health: { left: 7, full: 20 }, boss: true },
        },
        {
            build: 'the N64 cartridge',
            plugin: mmN64Plugin,
            memory: onN64,
            offsets: MM_N64_OFFSETS,
            control: MM_N64_CONTROL,
            play: 0x8030_0000,
            link: 0x8038_0000,
            others: [
                Number(MM_N64_SYMBOLS.sCamPlayState),
                Number(MM_N64_SYMBOLS.gSaveContext),
                0x8030_0000 + MM_N64_OFFSETS.play.stateMain,
            ],
            bossHas: {},
        },
    ])('in $build drops that sample, whichever address it is, and the next is whole again', b => {
        const { whole, addresses, notDropped, notWholeAfter } = failReadsInTurn(b.plugin, b.memory());
        expect(evaluate(mmSavedSwitchSetBy(0x21, 7), whole)).toBe('unmet');
        expect(evaluate(mmSavedSwitchSetBy(0x21, 12), whole)).toBe('met');
        expect(whole).toMatchObject({ phase: 'in_stage', enemies: [{ label: 'Odolwa', ...b.bossHas }] });
        const p = b.offsets.play;
        const inPlay = [
            p.stateFrames,
            p.sceneId,
            p.pauseState,
            p.pauseDebug,
            p.csState,
            p.curRoomNum,
            p.actorFlagsSwitches,
            p.playerActorFirst,
            p.enemyActorFirst,
            p.bossActorFirst,
            p.npcActorFirst,
            p.propActorFirst,
            p.itemActionActorFirst,
            ...Object.values(b.control.play),
        ];
        expect(addresses).toEqual(
            expect.arrayContaining(
                [
                    ...b.others,
                    b.link,
                    ...inPlay.map(off => b.play + off),
                    ...Object.values(b.control.player).map(off => b.link + off),
                ].map(BigInt),
            ),
        );
        /* no exceptions */
        expect(notDropped).toEqual([]);
        expect(notWholeAfter).toEqual([]);
    });

    it('reads again when the frame moved on under a failed read', () => {
        const memory = onPc();
        let frames = 0;
        let failures = 0;
        const read: GameMemory['read'] = (address, n) => {
            const bytes = memory.read(address, n);
            if (address === BigInt(PC_PLAY + TWOSHIP_OFFSETS_4_0_2.play.stateFrames) && bytes && frames++ === 0) bytes.data[0] = 0xff;
            /* gone in the first attempt only */
            return address === BigInt(PC_LINK) && failures++ === 0 ? null : bytes;
        };
        expect(twoShipPlugin.createSession({ ...memory, read })?.poll()).toMatchObject({ phase: 'in_stage' });
        expect([frames, failures]).toEqual([4, 2]);
    });

    /** `memory` with a pointer changed. */
    const pointing = (memory: GameMemory, at: number, to: bigint): GameMemory => ({
        ...memory,
        read: (address, n) => {
            if (address !== BigInt(at)) return memory.read(address, n);
            const bytes = new Uint8Array(8);
            new DataView(bytes.buffer).setBigUint64(0, to, true);
            return new Bytes(bytes);
        },
    });

    it.each([
        ['the PlayState', PC_BASE + 0x100],
        ['Link', PC_PLAY + TWOSHIP_OFFSETS_4_0_2.play.playerActorFirst],
        ['a boss', PC_PLAY + TWOSHIP_OFFSETS_4_0_2.play.bossActorFirst],
        ['a person', PC_PLAY + TWOSHIP_OFFSETS_4_0_2.play.npcActorFirst],
    ])('drops the sample when the pointer to %s leads where nothing is mapped', (_, at) => {
        const memory = pointing(onPc(), at, BigInt(PC_BASE + RAM_BYTES + 0x1000));
        expect(twoShipPlugin.createSession(memory)?.poll()).toBeNull();
    });

    it('goes on without Link while a scene loads, and outside gameplay', () => {
        const noLink = pointing(onPc(), PC_PLAY + TWOSHIP_OFFSETS_4_0_2.play.playerActorFirst, 0n);
        const loading = failReadsInTurn(twoShipPlugin, noLink);
        expect(loading.whole).toMatchObject({ phase: 'cutscene', position: null });
        expect(loading.notDropped).toEqual([]);
        const menu = failReadsInTurn(twoShipPlugin, pointing(onPc(), PC_BASE + 0x100, 0n));
        expect(menu.whole.position).toBeNull();
        /* the pointer and the save's two blocks */
        expect(menu.addresses).toHaveLength(3);
        expect(menu.notDropped).toEqual([]);
    });

    it('MM-37: without a symbol says so in the log, once however often the core tries', () => {
        const log: string[] = [];
        const without: GameMemory = {
            ...onPc(),
            resolveSymbol: name => (name === 'gPlayState' ? null : BigInt(PC_BASE + 0x1000)),
            log: said => log.push(said),
        };
        expect(twoShipPlugin.createSession(without)).toBeNull();
        expect(twoShipPlugin.createSession(without)).toBeNull();
        expect(log).toEqual([`not read: build ${TWOSHIP_4_0_2} has no symbol gPlayState`]);
    });
});

describe('MM-146: 2 Ship 2 Harkinian 4.0.2 on Windows', () => {
    it.each([0x7ff6_1234_0000n, 0x1_4000_0000n])('reads the save and the place Link is in on Windows, loaded at %s', base => {
        const { memory, asked } = windowsProcess(TWOSHIP_4_0_2_WINDOWS, { base });
        const state = twoShipPlugin.createSession(memory)?.poll();
        if (!state) throw new Error('no state');
        expect(state).toMatchObject({
            locationId: 'south_clock_town',
            difficulty: 'night_2',
            counters: { rupees: 123 },
            position: { x: 100, z: -200, roomId: 1 },
        });
        /* the save's far end too, past the gap */
        expect(state.flagSets?.[mmChestSet(0x6f)]).toEqual([0b100, 0, 0, 0]);
        expect(asked).toEqual([]);
    });

    /* Four moments of the run of 2026-12-26 (README, Verification), each held against the game's own
     * screen: numbers from the program's state, put where the running 2ship.exe held them. The offsets
     * are written out, so a change to the table can't move the bytes and the reader together. */
    it.each([
        ['South Clock Town, a new file', 111, 0, [-313.99, 0, -629.94], -2966, 48, 48, 0, 17071, 0, 'south_clock_town', 343.7],
        ['Woodfall Temple, a chest open', 27, 2, [435.57, -1155, 1890], 16384, 128, 128, 50, 23597, 0x1000000, 'woodfall_temple', 90],
        ['Woodfall Temple, hurt', 27, 8, [1239.14, -1185, -1646.09], -965, 108, 128, 50, 22952, 0, 'woodfall_temple', 354.7],
        ['West Clock Town, walked into', 109, 0, [-1055.68, 0, -109.5], -16934, 128, 128, 50, 23384, 0, 'west_clock_town', 267],
    ] as const)('%s, as the running game had it', (...moment) => {
        const [, scene, room, [x, y, z], facing, hearts, full, rupees, time, chests, place, headingDeg] = moment;
        const [save, play, link] = [PC_BASE + 0x1000, PC_BASE + 0x40_0000, PC_BASE + 0x60_0000];
        const bytes = (size: number, fill: (v: DataView) => void) => {
            const out = new Uint8Array(size);
            fill(new DataView(out.buffer));
            return out;
        };
        const i16 = (n: number) => bytes(2, v => v.setInt16(0, n, true));
        const i32 = (n: number) => bytes(4, v => v.setInt32(0, n, true));
        const f32 = (n: number) => bytes(4, v => v.setFloat32(0, n, true));
        const held: Array<[number, Uint8Array]> = [
            [save + 0x0c, bytes(2, v => v.setUint16(0, time, true))],
            [save + 0x10, i32(0)], // by day
            [save + 0x18, i32(1)], // the first
            [save + 0x34, i16(full)],
            [save + 0x36, i16(hearts)],
            [save + 0x3a, i16(rupees)],
            [save + 0xb058 + scene * 0x14, i32(0)], // no chest there kept from an earlier visit
            [play + 0x1c0, i16(scene)],
            [play + 0x2410, i32(chests)],
            [play + 0x1a368, new Uint8Array([room])],
            [link + 0x24, f32(x)],
            [link + 0x28, f32(y)],
            [link + 0x2c, f32(z)],
            [link + 0xd2, i16(facing)],
        ];
        const heldIn = (inner: GameMemory): GameMemory['read'] => (a, n) => {
            const got = inner.read(a, n);
            if (!got) return got;
            const data = Uint8Array.from(got.data);
            for (const [at, what] of held)
                what.forEach((byte, i) => {
                    const place = at + i - Number(a);
                    if (place >= 0 && place < n) data[place] = byte;
                });
            return new Bytes(data);
        };
        const state = twoShipPlugin
            .createSession(
                windowsProcess(TWOSHIP_4_0_2_WINDOWS, {
                    base: 0x7ff7_3f2e_0000n,
                    change: inner => ({ ...inner, read: heldIn(inner) }),
                }).memory,
            )
            ?.poll();
        if (!state) throw new Error('no state');
        expect(state).toMatchObject({ phase: 'in_stage', locationId: place, difficulty: 'day_1' });
        expect(state.position).toMatchObject({ x: expect.closeTo(x, 0), z: expect.closeTo(z, 0), roomId: room, headingDeg });
        expect(state.counters).toMatchObject({
            rupees,
            healthPct: Math.round((hearts / full) * 100),
            clockMinutes: Math.floor((time * 1440) / 65536),
        });
        expect(state.flagSets?.[mmChestSet(scene)]).toEqual([0, 0, 0, chests >>> 24]);
    });
});

describe('MM-147: 2 Ship 2 Harkinian 5.0.1', () => {
    const SAVE = PC_BASE + 0x1000;
    const PLAY_PTR = PC_BASE + 0x100;
    const enemies = { head: 'enemyActorFirst', list: [{ id: 0x19, left: 1, noted: 4 }] } as const;

    /** Its Linux program, with a save laid out as 5.0.1 lays it out. */
    const onLinux = (wonAt?: readonly [number, number]) =>
        memoryOf({
            wonAt,
            bigEndian: false,
            pointerBytes: 8,
            base: PC_BASE,
            save: SAVE,
            play: PC_BASE + 0x40_0000,
            link: PC_BASE + 0x60_0000,
            playPtrAt: PLAY_PTR,
            offsets: TWOSHIP_OFFSETS_5_0_1,
            symbols: { gSaveContext: BigInt(SAVE), gPlayState: BigInt(PLAY_PTR) },
            program: { buildId: TWOSHIP_5_0_1, notes: TWOSHIP_ENEMY_HEALTH_5_0_1.notes },
            enemies,
        });

    it.each([
        ['MM-147: on Linux', onLinux],
        ['MM-146: on Windows', () => windowsProcess(TWOSHIP_5_0_1_WINDOWS).memory],
    ] as const)('%s, reads the save, the place and the chests opened there', (_, memory) => {
        const state = twoShipPlugin.createSession(memory())?.poll();
        if (!state) throw new Error('no state');
        expect(state).toMatchObject({
            phase: 'in_stage',
            locationId: 'south_clock_town',
            difficulty: 'night_2',
            counters: { rupees: 123 },
            position: { x: 100, z: -200, roomId: 1 },
        });
        /* after the saved file: 4,064 bytes further on than in 4.0.2 */
        expect(state.flagSets?.[mmChestSet(0x6f)]).toEqual([0b100, 0, 0, 0]);
    });

    /* a time in milliseconds is a u64: either half alone is a time too */
    it.each<[readonly [number, number] | undefined, string]>([
        [undefined, 'unmet'],
        [[1, 0], 'met'],
        [[0, 1], 'met'],
    ])('MM-188: reads whether the last fight was won, here and in 4.0.2: %s', (wonAt, expected) => {
        const both = [onLinux(wonAt), pc(undefined, undefined, undefined, undefined, undefined, wonAt)];
        const won = both.map(memory => {
            const state = twoShipPlugin.createSession(memory)?.poll();
            return state && evaluate(FINISHED, state);
        });
        expect(won).toEqual([expected, expected]);
    });

    it('gives an enemy the full health its program noted', () => {
        const enemies = twoShipPlugin.createSession(onLinux())?.poll()?.enemies;
        expect(enemies).toMatchObject([{ label: 'Dinolfos', health: { left: 1, full: 4 } }]);
    });

    it.each([
        ['a version not in the table', 'f'.repeat(40)],
        ['a Linux build a digit away', `${TWOSHIP_4_0_2.slice(0, -1)}7`],
        ['a Windows build a digit away', `${TWOSHIP_4_0_2_WINDOWS.slice(0, -1)}c`],
        ['a program with no id', null],
    ])('never reads %s', (_, buildId) => {
        const memory = pc();
        let reads = 0;
        const read: GameMemory['read'] = (a, n) => (reads++, memory.read(a, n));
        expect(twoShipPlugin.createSession({ ...memory, buildId, read })).toBeNull();
        expect(reads).toBe(0);
    });
});

describe('MM-201: how many are left of what is used up', () => {
    const BOMBS = 0x06;
    const four = (byte: number) => ((byte << 24) | (byte << 16) | (byte << 8) | byte) >>> 0;
    const { invItems, invAmmo } = TWOSHIP_OFFSETS_4_0_2.save;
    /* bombs in places 4 to 7, `left` of them, and a different count in the places on both sides */
    const words = (left: number) => ({ [invItems + 4]: four(BOMBS), [invAmmo]: four(9 - left), [invAmmo + 4]: four(left), [invAmmo + 8]: four(9 - left) });
    const played = [
        ['4.0.2', (left: number) => twoShipPlugin.createSession(memoryOf({ ...PC, words: words(left) }))],
        [
            '5.0.1',
            (left: number) =>
                twoShipPlugin.createSession(
                    memoryOf({
                        ...PC,
                        words: words(left),
                        offsets: TWOSHIP_OFFSETS_5_0_1,
                        program: { buildId: TWOSHIP_5_0_1, notes: TWOSHIP_ENEMY_HEALTH_5_0_1.notes },
                    }),
                ),
        ],
        [
            'the cartridge',
            (left: number) =>
                mmN64Plugin.createSession(
                    memoryOf({ ...N64, words: words(left), stateMain: { at: MM_N64_OFFSETS.play.stateMain, value: MM_N64_SYMBOLS.Play_Main } }),
                ),
        ],
    ] as const;

    it.each(played)('%s: none left is not in hand, and the bag is still held', (_, open) => {
        const [none, some] = [0, 9].map(left => open(left)?.poll()?.inventory);
        expect([none?.includes('bombs'), none?.includes('bomb_bag'), none?.includes('bombs_in_hand')]).toEqual([true, true, false]);
        expect([some?.includes('bombs'), some?.includes('bombs_in_hand')]).toEqual([true, true]);
    });
});
