import { Bytes, evaluate } from '@gameslate/sdk';
import type { GameMemory } from '@gameslate/sdk/plugin';
import { describe, expect, it } from 'vitest';
import { ootChestCollectedBy, ootDungeonMapHeld, ootRoomClearedBy, ootRoomEnteredBy, ootSwitchSetBy } from '../zelda/live.js';
import {
    SOH_EXTRAS_9_1_2 as X,
    SOH_GLOBALS_9_3_3_WINDOWS as G,
    SOH_OFFSETS_9_1_2 as O,
    SOH_OFFSETS_9_3_3 as N,
} from './offsets.js';
import { shipOfHarkinianPlugin } from './source.js';

/*
 * SoH's reader against a synthetic process (little-endian x64), laid out at the verified offsets:
 * a loaded adult file in Ganon's Tower (scene 10), gameplay running.
 */

const BASE = 0x10_0000_0000n;
const SAVE = 0x0;
/* past the whole save: the quest id sits near its end */
const PLAY = 0x30000;
const PLAY_PTR = 0x60000;
const BYTES = 0x70000;
const TOWER = 10;

const SOH_9_1_2 = '0cd3fd52dd8834afa2fee593e555cb3ea893fab2';
const SOH_9_3_3 = '1bef0c52c153f99b32de4776051d3c9a59beb19b';
const SOH_9_3_3_WINDOWS = '2def128adc82aa4d87a1dd1c614915ee';

function process64(buildId: string | null = SOH_9_1_2) {
    const mem = new Uint8Array(BYTES);
    const v = new DataView(mem.buffer);
    const inside = (a: bigint, n: number) => a >= BASE && a + BigInt(n) <= BASE + BigInt(BYTES);
    const memory: GameMemory = {
        buildId,
        commandLine: [],
        moduleBase: 0n,
        read: (a, n) => (inside(a, n) ? new Bytes(mem.slice(Number(a - BASE), Number(a - BASE) + n)) : null),
        isValidRange: inside,
        resolveSymbol: name =>
            name === 'gSaveContext' ? BASE + BigInt(SAVE) : name === 'gPlayState' ? BASE + BigInt(PLAY_PTR) : null,
        refreshMappings: () => undefined,
    };
    mem.set(new TextEncoder().encode('ZELDAZ'), SAVE + O.save.newf);
    v.setInt16(SAVE + O.save.healthCapacity, 0x140, true);
    v.setInt16(SAVE + O.save.health, 0x140, true);
    v.setInt16(SAVE + O.save.savedSceneNum, TOWER, true);
    v.setBigUint64(PLAY_PTR, BASE + BigInt(PLAY), true);
    v.setInt16(PLAY + O.play.sceneNum, TOWER, true);
    v.setInt8(PLAY + O.play.curRoomNum, 9);
    const sceneWord = (scene: number, field: number) => SAVE + O.save.sceneFlags + scene * O.save.sceneFlagsStride + field;
    return { v, mem, sceneWord, memory };
}

describe('Ship of Harkinian: what keeps enemies away, and the end-game flags', () => {
    it("reads the saved switch and room-clear words, the current scene's from the live ones", () => {
        const { v, sceneWord, memory } = process64();
        /* the save still holds the tower's state from the last visit; the live words are now */
        v.setUint32(sceneWord(TOWER, X.save.sceneFlagsClear), 1 << 2, true);
        v.setUint32(PLAY + X.play.actorFlagsClear, 1 << 9, true);
        v.setUint32(PLAY + X.play.actorFlagsSwitch, 1 << 0x1a, true);
        v.setUint32(sceneWord(11, X.save.sceneFlagsClear), 1 << 4, true);
        const state = shipOfHarkinianPlugin.createSession(memory)?.poll();
        if (!state) throw new Error('no state');
        expect(evaluate(ootRoomClearedBy(TOWER, 9), state)).toBe('met');
        expect(evaluate(ootRoomClearedBy(TOWER, 2), state)).toBe('unmet');
        expect(evaluate(ootSwitchSetBy(TOWER, 0x1a), state)).toBe('met');
        expect(evaluate(ootRoomClearedBy(11, 4), state)).toBe('met');
    });

    it('OOT-28: reads the rooms entered in each scene and the Dungeon Maps held', () => {
        const { v, mem, sceneWord, memory } = process64();
        const [FIRE_TEMPLE, ICE_CAVERN] = [4, 9];
        /* SavedSceneFlags' rooms word, 0x14, and the floors after it, which are another thing */
        v.setUint32(sceneWord(FIRE_TEMPLE, 0x14), (1 << 3) | (1 << 26), true);
        v.setUint32(sceneWord(FIRE_TEMPLE, 0x18), 1 << 5, true);
        /* the last dungeon with a map */
        v.setUint32(sceneWord(ICE_CAVERN, 0x14), 1 << 11, true);
        mem[SAVE + O.save.invDungeonItems + ICE_CAVERN] = 0x04;
        const state = shipOfHarkinianPlugin.createSession(memory)?.poll();
        if (!state) throw new Error('no state');
        const rooms = Array.from({ length: 32 }, (_, r) => r);
        const seen = (scene: number) => rooms.filter(r => evaluate(ootRoomEnteredBy(scene, r), state) === 'met');
        expect([FIRE_TEMPLE, FIRE_TEMPLE + 1, ICE_CAVERN].map(seen)).toEqual([[3, 26], [], [11]]);
        const held = [FIRE_TEMPLE, ICE_CAVERN].map(s => ootDungeonMapHeld(s));
        expect(held.map(c => c && evaluate(c, state))).toEqual(['unmet', 'met']);
    });

    it("OOT-04: reads double defense and Ganon's Tower's boss key from the save", () => {
        const { mem, memory } = process64();
        mem[SAVE + X.save.isDoubleDefenseAcquired] = 1;
        mem[SAVE + O.save.invDungeonItems + TOWER] = 0x01;
        const flags = shipOfHarkinianPlugin.createSession(memory)?.poll()?.flags;
        expect([flags?.['double_defense'], flags?.['ganons_tower_boss_key']]).toEqual([true, true]);
    });

    /* OOT-21: 0xFF is the game's "no keys yet", whose counter it hides (z_parameter.c); any
     * other count is shown as held */
    it.each([
        [0xff, 0],
        [3, 3],
        [0x7f, 127],
    ])("OOT-21: reads the scene's small-key byte %i as %i keys", (byte, keys) => {
        const { mem, memory } = process64();
        mem[SAVE + O.save.invDungeonKeys + TOWER] = byte;
        const state = shipOfHarkinianPlugin.createSession(memory)?.poll();
        expect(state).not.toBeNull();
        expect(state?.counters?.['smallKeys']).toBe(keys);
    });
});

describe('Ship of Harkinian: each version by its own offsets (OOT-29)', () => {
    /* the quest id is what moved: each place holds a different quest, neither of them empty memory's, so the answer
     * tells which was read */
    it.each([
        ['9.1.2', SOH_9_1_2, 'master_quest'],
        ['9.3.3', SOH_9_3_3, 'unsupported'],
    ])('OOT-29: reads %s where that version keeps its fields', (_, buildId, variant) => {
        const { mem, v, sceneWord, memory } = process64(buildId);
        mem[SAVE + O.save.shipQuestId] = 1;
        mem[SAVE + N.save.shipQuestId] = 2;
        v.setInt16(SAVE + O.save.rupees, 77, true);
        v.setUint32(sceneWord(2, 0), 1 << 3, true);
        const state = shipOfHarkinianPlugin.createSession(memory)?.poll();
        if (!state) throw new Error('no state');
        expect(state).toMatchObject({ variant, counters: { rupees: 77 } });
        expect(evaluate(ootChestCollectedBy(2, 3), state)).toBe('met');
    });

    it("drops the sample when the quest can't be read, rather than call it the plain game", () => {
        const { memory } = process64(SOH_9_3_3);
        const at = BASE + BigInt(SAVE + N.save.shipQuestId);
        const read: GameMemory['read'] = (a, n) => (a === at ? null : memory.read(a, n));
        expect(shipOfHarkinianPlugin.createSession(memory)?.poll()).not.toBeNull();
        expect(shipOfHarkinianPlugin.createSession({ ...memory, read })?.poll()).toBeNull();
    });

    it.each([
        ['a version not in the table', 'f'.repeat(40)],
        ['one a digit away', `${SOH_9_3_3.slice(0, -1)}c`],
        ['a Windows build a digit away', `${SOH_9_3_3_WINDOWS.slice(0, -1)}f`],
        ['a program with no id', null],
    ])('OOT-29: never reads %s', (_, buildId) => {
        const { memory } = process64(buildId);
        const touched: bigint[] = [];
        const watched: GameMemory = { ...memory, read: (a, n) => (touched.push(a), memory.read(a, n)) };
        expect(shipOfHarkinianPlugin.createSession(watched)).toBeNull();
        expect(touched).toEqual([]);
    });
});

describe('Ship of Harkinian 9.3.3 on Windows (OOT-34)', () => {
    /* soh.exe as Windows loads it: somewhere of its own choosing, its globals where the build keeps
     * them, and no name to find them by. The Linux process's bytes sit behind both. */
    function windowsProcess(base: bigint) {
        const linux = process64(SOH_9_3_3_WINDOWS);
        const save = base + BigInt(G.gSaveContext);
        const playPtr = base + BigInt(G.gPlayState);
        const asked: string[] = [];
        const memory: GameMemory = {
            ...linux.memory,
            moduleBase: base,
            read: (a, n) => {
                if (a === playPtr) return linux.memory.read(BASE + BigInt(PLAY_PTR), n);
                /* the save's 138,496 bytes, and what else the heap holds */
                const inSave = a >= save && a + BigInt(n) <= save + 138496n;
                return linux.memory.read(inSave ? a - save + BASE + BigInt(SAVE) : a, n);
            },
            resolveSymbol: name => (asked.push(name), null),
        };
        return { ...linux, memory, asked };
    }

    it.each([0x7ff6_1234_0000n, 0x1_4000_0000n])('OOT-34: reads the save and the place Link is in, loaded at %s', base => {
        const { mem, v, memory, asked } = windowsProcess(base);
        mem[SAVE + N.save.shipQuestId] = 1;
        v.setInt16(SAVE + O.save.rupees, 77, true);
        v.setInt16(PLAY + O.play.sceneNum, 2, true);
        const state = shipOfHarkinianPlugin.createSession(memory)?.poll();
        if (!state) throw new Error('no state');
        expect(state).toMatchObject({ variant: 'master_quest', counters: { rupees: 77 } });
        /* the scene is PlayState's (Jabu-Jabu's Belly), not the save's (the tower) */
        expect(state.locationId).toBe('jabu_jabu');
        expect(asked).toEqual([]);
    });

    it('OOT-34: a Linux build is still found by its exported names, wherever it is loaded', () => {
        const { memory } = process64(SOH_9_3_3);
        expect(shipOfHarkinianPlugin.createSession({ ...memory, moduleBase: 0x5555_0000_0000n })?.poll()).not.toBeNull();
        expect(shipOfHarkinianPlugin.createSession({ ...memory, resolveSymbol: () => null })).toBeNull();
    });
});
