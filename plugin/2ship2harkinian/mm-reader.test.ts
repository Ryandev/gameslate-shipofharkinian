import { Bytes, evaluate, type Condition, type GameState } from '@gameslate/sdk';
import type { GameMemory } from '@gameslate/sdk/plugin';
import { describe, expect, it } from 'vitest';
import {
    mmChestCollectedBy,
    mmChestSet,
    mmClearSet,
    mmCollectedBy,
    mmDungeonMapHeld,
    mmRoomEnteredBy,
    mmSavedRoomClearedBy,
    mmSavedSwitchSetBy,
    mmSwitchSet,
} from '../zelda/live.js';
import { readWeekEventReg } from './mm-reader.js';
import { TWOSHIP_CONTROL_4_0_2, TWOSHIP_OFFSETS_4_0_2 } from './offsets.js';
import { MM_N64_CONTROL, MM_N64_OFFSETS, MM_N64_SYMBOLS } from './offsets-n64.js';
import { twoShipPlugin } from './source.js';
import { mmN64Plugin } from './source-n64.js';

/*
 * Both Majora's Mask builds against synthetic memory laid out at their own offsets: 2 Ship 2
 * Harkinian on PC (little-endian, 8-byte pointers, symbols) and the N64 cartridge (big-endian,
 * 4-byte guest addresses). One gameplay scene, read the same through either.
 */

const RAM_BYTES = 8 * 1024 * 1024;

/** flag words to write: a scene's saved entry, and the live scene's own */
interface SceneFlagWords {
    sceneId: number;
    /** by scene: chest, switch0, switch1, clearedRoom, collectible */
    saved: Record<number, readonly [number, number, number, number, number]>;
    live: { chest: number; switches: readonly [number, number, number, number]; collectible: number };
}

/** a temple's scene in place of South Clock Town, with its small-key byte */
type Dungeon = { sceneId: number; slot: number; keysByte: number };

/** A memory with the save, a PlayState and Link written at a build's offsets. */
function memoryOf(build: {
    bigEndian: boolean;
    pointerBytes: 4 | 8;
    base: number;
    save: number;
    play: number;
    link: number;
    playPtrAt: number;
    offsets: typeof TWOSHIP_OFFSETS_4_0_2 | typeof MM_N64_OFFSETS;
    stateMain?: { at: number; value: number };
    symbols?: Record<string, bigint>;
    /** every stray-fairy byte (the four temples and Clock Town), as an s8 */
    strayFairies?: number;
    dungeon?: Dungeon;
    /** live NPCs standing apart, in list order */
    npcs?: readonly { id: number; params: number }[];
    flags?: SceneFlagWords;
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
            v.setUint32(perm + 0x14, 1 << 21, le);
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
    return {
        buildId: null,
        commandLine: [],
        moduleBase: 0n,
        read: (address, n) => {
            const i = Number(address) - build.base;
            return i >= 0 && i + n <= RAM_BYTES ? new Bytes(ram.slice(i, i + n)) : null;
        },
        isValidRange: (address, n) =>
            Number(address) >= build.base && Number(address) - build.base + n <= RAM_BYTES,
        resolveSymbol: name => build.symbols?.[name] ?? null,
        refreshMappings: () => undefined,
    };
}

const PC_BASE = 0x5550_0000_0000;
const pc = (
    strayFairies?: number,
    dungeon?: Dungeon,
    npcs?: readonly { id: number; params: number }[],
    flags?: SceneFlagWords,
) =>
    memoryOf({
        npcs,
        flags,
        strayFairies,
        dungeon,
        bigEndian: false,
        pointerBytes: 8,
        base: PC_BASE,
        save: PC_BASE + 0x1000,
        play: PC_BASE + 0x40_0000,
        link: PC_BASE + 0x60_0000,
        playPtrAt: PC_BASE + 0x100,
        offsets: TWOSHIP_OFFSETS_4_0_2,
        symbols: { gSaveContext: BigInt(PC_BASE + 0x1000), gPlayState: BigInt(PC_BASE + 0x100) },
    });

const N64_BASE = 0x8000_0000;
const n64 = (main: number, strayFairies?: number, dungeon?: Dungeon, flags?: SceneFlagWords) =>
    memoryOf({
        flags,
        strayFairies,
        dungeon,
        bigEndian: true,
        pointerBytes: 4,
        base: N64_BASE,
        save: Number(MM_N64_SYMBOLS.gSaveContext),
        play: 0x8030_0000,
        link: 0x8038_0000,
        playPtrAt: Number(MM_N64_SYMBOLS.sCamPlayState),
        offsets: MM_N64_OFFSETS,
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
        });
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

    /* MM-19: the count starts at 0 and has no "none" marker, so a hacked -2 is shown as -2 */
    it.each([
        ['2 Ship 2 Harkinian on PC', () => twoShipPlugin.createSession(pc(-2))],
        ['the N64 cartridge', () => mmN64Plugin.createSession(n64(MM_N64_SYMBOLS.Play_Main, -2))],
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
