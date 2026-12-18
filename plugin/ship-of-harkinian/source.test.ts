import { Bytes, evaluate } from '@gameslate/sdk';
import type { GameMemory } from '@gameslate/sdk/plugin';
import { describe, expect, it } from 'vitest';
import { ootRoomClearedBy, ootSwitchSetBy } from '../zelda/live.js';
import { SOH_EXTRAS_9_1_2 as X, SOH_OFFSETS_9_1_2 as O } from './offsets.js';
import { shipOfHarkinianPlugin } from './source.js';

/*
 * SoH's reader against a synthetic process (little-endian x64), laid out at the verified offsets:
 * a loaded adult file in Ganon's Tower (scene 10), gameplay running.
 */

const BASE = 0x10_0000_0000n;
const SAVE = 0x0;
const PLAY = 0x2000;
const PLAY_PTR = 0x30000;
const BYTES = 0x40000;
const TOWER = 10;

function process64() {
    const mem = new Uint8Array(BYTES);
    const v = new DataView(mem.buffer);
    const inside = (a: bigint, n: number) => a >= BASE && a + BigInt(n) <= BASE + BigInt(BYTES);
    const memory: GameMemory = {
        buildId: '0cd3fd52dd8834afa2fee593e555cb3ea893fab2',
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
