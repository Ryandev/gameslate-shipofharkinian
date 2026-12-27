import { Bytes, evaluate } from '@gameslate/sdk';
import type { GameMemory } from '@gameslate/sdk/plugin';
import { describe, expect, it } from 'vitest';
import { failReadsInTurn } from '../zelda/failed-reads.js';
import { ootDungeonMapHeld, ootRoomEnteredBy, WORLD_MAP_READ_FLAG } from '../zelda/live.js';
import { worldAreaReached } from './foe-records.js';
import { OOT_N64_CONTROL as C, OOT_N64_OFFSETS as O, OOT_N64_SYMBOLS as S } from './offsets-n64.js';
import { ootN64Plugin } from './source-n64.js';

/*
 * The N64 reader against a synthetic console memory (big-endian, guest addresses), laid out at
 * the probe's offsets: a loaded file, and gameplay running or not.
 */

const RAM_BYTES = 8 * 1024 * 1024;
const PLAY = 0x80200000;
const LINK = 0x80300000;
const FOREST_TEMPLE = 3;

function console64() {
    const ram = new Uint8Array(RAM_BYTES);
    const v = new DataView(ram.buffer);
    const phys = (a: number | bigint) => Number(BigInt(a) & 0x1fffffffn);
    const memory: GameMemory = {
        buildId: 'CZLE.2',
        commandLine: [],
        moduleBase: 0n,
        read: (address, n) => {
            const at = phys(address);
            return at + n <= RAM_BYTES ? new Bytes(ram.slice(at, at + n)) : null;
        },
        isValidRange: (address, n) => address >= 0x80000000n && phys(address) + n <= RAM_BYTES,
        resolveSymbol: () => null,
        refreshMappings: () => undefined,
    };
    const save = phys(S.gSaveContext);
    ram.set(new TextEncoder().encode('ZELDAZ'), save + O.save.newf);
    v.setInt16(save + O.save.healthCapacity, 0x60);
    v.setInt16(save + O.save.health, 0x30);
    v.setInt16(save + O.save.rupees, 123);
    v.setInt16(save + O.save.savedSceneNum, 0x51);
    v.setInt32(save + O.save.linkAge, 1);
    return { ram, v, memory, phys };
}

/* Gameplay in Kokiri Forest with Link at (100, 0, -200); `main` is what GameState.main holds. */
function startGameplay(c: ReturnType<typeof console64>, main: number) {
    const { v, phys } = c;
    v.setUint32(phys(S.cameraPlayState), PLAY);
    v.setUint32(phys(PLAY) + O.play.stateMain, main);
    v.setUint32(phys(PLAY) + O.play.stateFrames, 500);
    v.setInt16(phys(PLAY) + O.play.sceneNum, 0x55);
    v.setInt8(phys(PLAY) + O.play.curRoomNum, 2);
    v.setUint32(phys(PLAY) + O.play.playerActorHead, LINK);
    v.setFloat32(phys(LINK) + O.actor.worldPos, 100);
    v.setFloat32(phys(LINK) + O.actor.worldPos + 8, -200);
}

describe('Ocarina of Time on the N64', () => {
    it('reads the save big-endian, and the scene and Link while gameplay runs', () => {
        const c = console64();
        startGameplay(c, S.Play_Main);
        const state = ootN64Plugin.createSession(c.memory)?.poll();
        expect(state?.locationId).toBe('kokiri_forest');
        expect(state?.counters).toMatchObject({ rupees: 123, healthPct: 50 });
        expect(state?.position).toMatchObject({ x: 100, z: -200, roomId: 2 });
        expect(state?.variant).toBe('vanilla');
    });

    it('OOT-28: leaves the rooms entered unknown, so all are drawn, and reads the Dungeon Maps held', () => {
        const c = console64();
        startGameplay(c, S.Play_Main);
        c.ram[c.phys(S.gSaveContext) + O.save.invDungeonItems + FOREST_TEMPLE] = 0x04;
        const state = ootN64Plugin.createSession(c.memory)?.poll();
        if (!state) throw new Error('no state');
        expect(evaluate(ootRoomEnteredBy(FOREST_TEMPLE, 0), state)).toBe('unknown');
        const held = [FOREST_TEMPLE, FOREST_TEMPLE + 1].map(s => ootDungeonMapHeld(s));
        expect(held.map(h => h && evaluate(h, state))).toEqual(['met', 'unmet']);
    });

    it('OOT-183: reads the areas of the world map reached, a bit each in one word', () => {
        const c = console64();
        startGameplay(c, S.Play_Main);
        /* the probe's number, not the table's, and the words beside it full */
        const at = c.phys(S.gSaveContext) + 0xf38;
        c.v.setUint32(at - 4, 0xffffffff);
        c.v.setUint32(at, (1 << 10) | (1 << 19));
        c.v.setUint32(at + 4, 0xffffffff);
        const state = ootN64Plugin.createSession(c.memory)?.poll();
        if (!state) throw new Error('no state');
        const areas = Array.from({ length: 22 }, (_, bit) => bit);
        expect(areas.filter(bit => evaluate(worldAreaReached(bit), state) !== 'unmet')).toEqual([10, 19]);
        expect(state.flags?.[WORLD_MAP_READ_FLAG]).toBe(true);
    });

    /* OOT-21: below 0 (0xFF) is the game's "no keys yet": z_parameter.c hides the counter and a
     * pickup sets it to 1. The Forest Temple (scene 3) keeps its keys in slot 3; the Deku Tree's
     * slot 0 holds 5, so a read of the wrong slot shows. */
    it.each([
        [0xff, 0],
        [3, 3],
    ])("OOT-21: reads the Forest Temple's small-key byte %i as %i keys", (byte, keys) => {
        const c = console64();
        startGameplay(c, S.Play_Main);
        c.v.setInt16(c.phys(PLAY) + O.play.sceneNum, FOREST_TEMPLE);
        c.ram[c.phys(S.gSaveContext) + O.save.invDungeonKeys] = 5;
        c.ram[c.phys(S.gSaveContext) + O.save.invDungeonKeys + FOREST_TEMPLE] = byte;
        const state = ootN64Plugin.createSession(c.memory)?.poll();
        expect(state).not.toBeNull();
        expect(state?.counters?.['smallKeys']).toBe(keys);
    });

    it('OOT-41: an enemy names the cell of the room its struct holds, which the rooms entered leave unknown', () => {
        const c = console64();
        startGameplay(c, S.Play_Main);
        const enemy = 0x80310000;
        c.v.setInt16(c.phys(PLAY) + O.play.sceneNum, FOREST_TEMPLE);
        c.v.setUint32(c.phys(PLAY) + O.play.enemyActorHead, enemy);
        c.v.setUint16(c.phys(enemy) + O.actor.id, 0x02);
        c.v.setInt8(c.phys(enemy) + O.actor.room, 6);
        c.v.setUint32(c.phys(enemy) + O.actor.update, PLAY);
        const state = ootN64Plugin.createSession(c.memory)?.poll();
        expect(state?.enemies?.map(e => [e.label, e.cell])).toEqual([['Stalfos', 'room-6']]);
    });

    it('ignores the PlayState pointer once gameplay has ended (another state runs it)', () => {
        const c = console64();
        startGameplay(c, 0x80012345);
        const state = ootN64Plugin.createSession(c.memory)?.poll();
        expect(state?.position).toBeNull();
        expect(state?.locationId).not.toBe('kokiri_forest');
    });

    /* Live, 2026-11-30: Link's house in the opening's scene setup, Link in control. */
    it("follows Link's control rather than the scene setup", () => {
        const c = console64();
        startGameplay(c, S.Play_Main);
        c.v.setInt32(c.phys(S.gSaveContext) + O.save.sceneSetupIndex, 4);
        expect(ootN64Plugin.createSession(c.memory)?.poll()?.phase).toBe('in_stage');
        c.ram[c.phys(LINK) + C.player.csAction] = 7;
        expect(ootN64Plugin.createSession(c.memory)?.poll()?.phase).toBe('cutscene');
        c.ram[c.phys(LINK) + C.player.csAction] = 0;
        c.ram[c.phys(PLAY) + C.play.transitionTrigger] = C.transTriggerStart;
        expect(ootN64Plugin.createSession(c.memory)?.poll()?.phase).toBe('loading');
    });

    it('OOT-39: a failed read, whichever address it is, drops the sample', () => {
        const c = console64();
        startGameplay(c, S.Play_Main);
        const enemy = 0x80310000;
        c.v.setUint32(c.phys(PLAY) + O.play.enemyActorHead, enemy);
        c.v.setUint16(c.phys(enemy) + O.actor.id, 0x02);
        c.v.setUint32(c.phys(enemy) + O.actor.update, PLAY);
        const { whole, addresses, notDropped } = failReadsInTurn(ootN64Plugin, c.memory);
        expect(whole).toMatchObject({ locationId: 'kokiri_forest', phase: 'in_stage', enemies: [{ label: 'Stalfos' }] });
        const { stateMain, stateFrames, pauseState, csState, actorFlagsChest, actorFlagsCollect } = O.play;
        const inPlay = [stateMain, stateFrames, pauseState, csState, actorFlagsChest, actorFlagsCollect];
        expect(addresses).toEqual(
            expect.arrayContaining([
                S.cameraPlayState,
                S.gSaveContext,
                BigInt(enemy),
                ...inPlay.map(off => BigInt(PLAY + off)),
                ...Object.values(C.player).map(off => BigInt(LINK + off)),
            ]),
        );
        expect(notDropped).toEqual([]);
    });

    it('OOT-39: what the pointer holds before a game is loaded is no PlayState, not a failed read', () => {
        const c = console64();
        c.v.setUint32(c.phys(S.cameraPlayState), 0x12345678);
        expect(ootN64Plugin.createSession(c.memory)?.poll()).toMatchObject({ position: null });
    });
});
