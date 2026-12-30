import { Bytes, evaluate } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';
import { describe, expect, it } from 'vitest';
import {
    FINISHED,
    ootChestCollectedBy,
    ootDungeonMapHeld,
    ootInfTable,
    ootRoomClearedBy,
    ootRoomEnteredBy,
    ootSwitchSetBy,
} from '../zelda/live.js';
import { failReadsInTurn } from '../zelda/failed-reads.js';
import { fakeNotes, type FakeNote } from '../zelda/fake-notes.js';
import {
    SOH_BEATEN_KINDS,
    SOH_BUILDS,
    SOH_CONTROL_9_1_2 as C,
    SOH_ENEMY_HEALTH_9_1_2,
    SOH_EXTRAS_9_1_2 as X,
    SOH_EXTRAS_9_3_3 as XN,
    SOH_OFFSETS_9_1_2 as O,
    SOH_OFFSETS_9_3_3 as N,
    type SohBeatenKind,
} from './offsets.js';
import { beaten, FOES_COUNTED_FLAG, worldAreaReached } from './foe-records.js';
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

/** `loadedAt`: where the program itself is in memory */
function process64(buildId: string | null = SOH_9_1_2, fullHealth: readonly FakeNote[] = [], loadedAt = 0x7ff6_1234_0000n) {
    const build = SOH_BUILDS.get(buildId ?? '');
    const notes = fakeNotes((build?.enemyHealth ?? SOH_ENEMY_HEALTH_9_1_2).notes, fullHealth);
    const mem = new Uint8Array(BYTES);
    const v = new DataView(mem.buffer);
    const inside = (a: bigint, n: number) => a >= BASE && a + BigInt(n) <= BASE + BigInt(BYTES);
    /* a Windows build keeps both in the program itself, and names neither */
    const [saveAt, playPtrAt] = build?.globals
        ? [build.globals.gSaveContext, build.globals.gPlayState].map(at => loadedAt + BigInt(at))
        : [BASE + BigInt(SAVE), BASE + BigInt(PLAY_PTR)];
    if (saveAt === undefined || playPtrAt === undefined) throw new Error('no addresses');
    /** where the reader finds what sits at `off` in `mem` */
    const place = (off: number) =>
        off < PLAY ? saveAt + BigInt(off - SAVE) : off === PLAY_PTR ? playPtrAt : BASE + BigInt(off);
    /* the notes' own place in the program, and the heap, where the fake has them */
    const inFake = (a: bigint) => (a >= loadedAt ? a - loadedAt + notes.moduleBase : a);
    const isNote = (a: bigint) => notes.read(inFake(a), 1) !== null;
    const offsetOf = (a: bigint) => {
        if (a >= saveAt && a < saveAt + BigInt(PLAY - SAVE)) return Number(a - saveAt) + SAVE;
        return a >= playPtrAt && a < playPtrAt + 8n ? Number(a - playPtrAt) + PLAY_PTR : Number(a - BASE);
    };
    const memory: GameMemory = {
        buildId,
        commandLine: [],
        moduleBase: loadedAt,
        read: (a, n) => {
            const off = offsetOf(a);
            const got = isNote(a) ? notes.read(inFake(a), n) : off >= 0 && off + n <= BYTES ? mem.slice(off, off + n) : null;
            return got ? new Bytes(got) : null;
        },
        isValidRange: inside,
        resolveSymbol: name =>
            build?.globals ? null : name === 'gSaveContext' ? saveAt : name === 'gPlayState' ? playPtrAt : null,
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
    return { v, mem, sceneWord, memory, place, isNote };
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
        const FOREST_TEMPLE = 3;
        const { v, mem, memory } = process64();
        v.setInt16(PLAY + O.play.sceneNum, FOREST_TEMPLE, true);
        mem[SAVE + O.save.invDungeonKeys + FOREST_TEMPLE] = byte;
        const state = shipOfHarkinianPlugin.createSession(memory)?.poll();
        expect(state).not.toBeNull();
        expect(state?.counters?.['smallKeys']).toBe(keys);
    });

    it("OOT-81: reads a boss's room as its dungeon's: the keys, the Boss Key, the Map and the Compass", () => {
        const [SPIRIT_TEMPLE, SPIRIT_BOSS] = [6, 0x17];
        const { v, mem, memory } = process64();
        v.setInt16(PLAY + O.play.sceneNum, SPIRIT_BOSS, true);
        mem[SAVE + O.save.invDungeonKeys + SPIRIT_TEMPLE] = 2;
        mem[SAVE + O.save.invDungeonItems + SPIRIT_TEMPLE] = 0x05;
        expect(shipOfHarkinianPlugin.createSession(memory)?.poll()?.counters).toMatchObject({
            smallKeysHere: 2,
            bossKeyHere: 1,
            compassHere: 0,
            dungeonMapHere: 1,
        });
    });
});

describe('Ship of Harkinian: each version by its own offsets (OOT-29)', () => {
    /* the quest id is what moved: each place holds a different quest, neither of them empty memory's, so the answer
     * tells which was read */
    it.each([
        ['9.1.2', SOH_9_1_2, 'master_quest'],
        ['9.3.3', SOH_9_3_3, 'randomizer'],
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

    /* each version's place holds a different kind, so the answer tells which was read */
    it.each([
        ['9.1.2', SOH_9_1_2, ['ANUBIS']],
        ['9.3.3', SOH_9_3_3, ['WOLFOS_WHITE']],
    ])('OOT-136: reads %s’s own counts of the enemies beaten', (_, buildId, expected) => {
        const { v, memory } = process64(buildId);
        const at = (from: number, kind: SohBeatenKind) => SAVE + from + SOH_BEATEN_KINDS.indexOf(kind) * 4;
        /* past a byte: the count is a whole u32 */
        v.setUint32(at(X.save.beatenCounts, 'ANUBIS'), 0x100, true);
        v.setUint32(at(XN.save.beatenCounts, 'WOLFOS_WHITE'), 1, true);
        v.setUint32(SAVE + 0xf50, 1 << 10, true);
        const state = shipOfHarkinianPlugin.createSession(memory)?.poll();
        if (!state) throw new Error('no state');
        expect(SOH_BEATEN_KINDS.filter(k => evaluate(beaten(k), state) !== 'unmet')).toEqual(expected);
        const areas = Array.from({ length: 22 }, (__, bit) => bit);
        expect(areas.filter(bit => evaluate(worldAreaReached(bit), state) !== 'unmet')).toEqual([10]);
        expect(state.flags?.[FOES_COUNTED_FLAG]).toBe(true);
    });

    it.each([
        ['9.1.2', SOH_9_1_2],
        ['9.3.3', SOH_9_3_3],
    ])('OOT-177: %s: reads what Link has shown people, and when Ganon was beaten', (_, buildId) => {
        const { v, memory } = process64(buildId);
        const read = () => {
            const state = shipOfHarkinianPlugin.createSession(memory)?.poll();
            if (!state) throw new Error('no state');
            const infos = Array.from({ length: 30 * 16 }, (__, f) => f).filter(f => evaluate(ootInfTable(f), state) !== 'unmet');
            return [infos, evaluate(FINISHED, state)];
        };
        expect(read()).toEqual([[], 'unmet']);
        v.setUint16(SAVE + 0xf10 + 7 * 2, 1 << 6, true);
        /* the last of its thirty words */
        v.setUint16(SAVE + 0xf10 + 29 * 2, 1 << 15, true);
        /* past a byte: the time is a whole u32 */
        v.setUint32(SAVE + GANON_BEATEN_AT, 0x100, true);
        expect(read()).toEqual([[0x76, 0x1df], 'met']);
    });

    it('OOT-177: an older wrapper may leave both out, so the core reads them itself', () =>
        expect(shipOfHarkinianPlugin.wrapperMayOmit?.flagSets).toEqual(['infTable', 'finished']));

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

/* where SoH notes the time Ganon was beaten, in both versions (probe-soh.c) */
const GANON_BEATEN_AT = 0x1758;

describe.each([
    ['9.1.2', SOH_9_1_2],
    ['9.3.3', SOH_9_3_3],
    ['9.3.3 on Windows', SOH_9_3_3_WINDOWS],
])('OOT-37, OOT-38, OOT-34: enemies’ health in %s', (_, buildId) => {
    const ACTORS = 0x68000;
    const ACTOR_BYTES = 0x800;
    const NAVI_ID = 0x133;
    const INIT = 0x158;
    const DRAW = 0x170;
    const KING_DODONGO_COUNT = 0x200;
    interface Enemy {
        id: number;
        params?: number;
        left: number;
        /** what SoH noted as it was set up */
        noted?: number;
        navi?: number;
        ownCount?: number;
        undrawn?: true;
        /** the game hasn't run its init yet */
        waiting?: true;
    }

    function processWith(enemies: Enemy[], head: 'enemyActorHead' | 'bossActorHead' = 'enemyActorHead') {
        const at = (i: number) => ACTORS + i * ACTOR_BYTES;
        const noted = enemies.flatMap(({ noted: value }, i) =>
            value === undefined ? [] : [{ object: BASE + BigInt(at(i)), value }],
        );
        const p = process64(buildId, noted);
        p.v.setBigUint64(PLAY + O.play[head], BASE + BigInt(at(0)), true);
        for (const [i, e] of enemies.entries()) {
            const a = at(i);
            p.v.setUint16(a + O.actor.id, e.id, true);
            p.v.setInt16(a + O.actor.params, e.params ?? 0, true);
            p.v.setFloat32(a + O.actor.worldPos, 10 * i, true);
            p.v.setBigUint64(a + O.actor.update, 0xdeadn, true);
            if (i + 1 < enemies.length) p.v.setBigUint64(a + O.actor.next, BASE + BigInt(at(i + 1)), true);
            p.mem[a + O.actor.health] = e.left;
            p.v.setBigUint64(a + INIT, e.waiting ? 0xdeadn : 0n, true);
            p.v.setBigUint64(a + DRAW, e.undrawn ? 0n : 0xdeadn, true);
            p.mem[a + NAVI_ID] = e.navi ?? 0;
            p.v.setInt16(a + KING_DODONGO_COUNT, e.ownCount ?? 0, true);
        }
        return p;
    }
    const enemiesOf = (memory: GameMemory) => shipOfHarkinianPlugin.createSession(memory)?.poll()?.enemies;
    const healthOf = (enemies: Enemy[], head?: 'bossActorHead') =>
        enemiesOf(processWith(enemies, head).memory)?.map(({ label, health, boss }) => ({ label, health, boss }));

    it('hurt, at full, and dead', () => {
        expect(
            healthOf([
                { id: 0x02, left: 4, noted: 10 },
                { id: 0x1b, left: 6, noted: 6 },
                { id: 0x0d, left: 0, noted: 8 },
            ]),
        ).toEqual([
            { label: 'Stalfos', health: { left: 4, full: 10 } },
            { label: 'Tektite', health: { left: 6, full: 6 } },
            { label: 'Poe' },
        ]);
    });

    it('gives no full amount for one SoH noted nothing of', () => {
        expect(healthOf([{ id: 0x02, left: 4 }])).toEqual([{ label: 'Stalfos', health: { left: 4 } }]);
    });

    it('says nothing of an enemy whose count means nothing', () => {
        const none = [0x2d, 0x2f, 0x35, 0x80, 0xb6, 0xba, 0xa2, 0xc7, 0xe0, 0x11d];
        /* Barinade's body is -1 */
        const read = healthOf(none.map(id => ({ id, params: id === 0xba ? -1 : 0, left: 3, noted: 5 })));
        expect(read).toHaveLength(none.length);
        expect(read?.filter(e => e.health ?? e.boss)).toEqual([]);
    });

    it('takes the numbers their own code sets where SoH’s note is missing or not theirs', () => {
        expect(
            healthOf([
                { id: 0x8e, left: 3, noted: 4 }, // a whole Floormaster
                { id: 0x8e, params: 0x10, left: 1, noted: 4 }, // a small one
                { id: 0x113, params: 1, left: 12, noted: 30 },
                { id: 0x8e, params: 0x10, left: 1, noted: 4, undrawn: true }, // one joined up again
                { id: 0x113, params: 0, left: 12 }, // Nabooru
                { id: 0x113, params: 0, left: 8 }, // beaten: her fight ends at 10
                { id: 0xc6, params: 2, left: 3 },
                { id: 0x33, left: 30 }, // Link has 20 hearts
                { id: 0x2b, params: 7, left: 1, noted: 2 },
            ])?.map(e => e.health),
        ).toEqual([
            { left: 3, full: 4 },
            { left: 1, full: 2 },
            { left: 12, full: 30 },
            undefined,
            { left: 12, full: 50 },
            undefined,
            { left: 3, full: 4 },
            { left: 30, full: 40 },
            { left: 1, full: 2 },
        ]);
    });

    it('shows no health for Meg, so nothing tells her from her copies', () => {
        const sisters = [0x50, 0x51, 0x52, 0x53].map(navi => ({ id: 0x91, navi, left: 5, noted: 10 }));
        expect(healthOf(sisters)?.map(e => e.health?.left)).toEqual([undefined, 5, 5, 5]);
    });

    it.each<[string, Enemy, number]>([
        ['Queen Gohma', { id: 0x28, left: 10 }, 10],
        ['Phantom Ganon', { id: 0x52, params: 1, left: 30 }, 30],
        ['Volvagia', { id: 0x96, left: 24 }, 24],
        ['Morpha', { id: 0xc4, left: 20 }, 20],
        ['Twinrova', { id: 0xdc, params: 2, left: 24 }, 24],
        ['Ganondorf', { id: 0xe8, params: -1, left: 40 }, 40],
        ['Bongo Bongo', { id: 0xe9, params: -1, left: 36 }, 36],
        ['Ganon', { id: 0x17a, left: 30 }, 30],
    ])('OOT-38: %s is a boss from the start until beaten', (label, enemy, full) => {
        const at = (left: number) => healthOf([{ ...enemy, left }], 'bossActorHead');
        expect(at(full)).toEqual([{ label, health: { left: full, full }, boss: true }]);
        expect(at(full - 1)).toEqual([{ label, health: { left: full - 1, full }, boss: true }]);
        expect(at(0)).toEqual([{ label }]);
    });

    it('OOT-38: a boss the game has not set up yet, at the default 8, is no boss with a bar yet', () => {
        expect(healthOf([{ id: 0x28, left: 8, waiting: true }], 'bossActorHead')).toEqual([{ label: 'Queen Gohma' }]);
    });

    it('OOT-38: King Dodongo’s is the count he keeps himself', () => {
        const at = (ownCount: number) => healthOf([{ id: 0x27, left: 99, ownCount }], 'bossActorHead');
        expect(at(12)).toEqual([{ label: 'King Dodongo', health: { left: 12, full: 12 }, boss: true }]);
        expect(at(5)).toEqual([{ label: 'King Dodongo', health: { left: 5, full: 12 }, boss: true }]);
        expect(at(0)).toEqual([{ label: 'King Dodongo' }]);
    });

    it('OOT-38, OOT-200: a boss’s copies, hands, tentacles and shots aren’t on the Map', () => {
        const parts: Enemy[] = [
            { id: 0x52, params: 10, left: 5 },
            { id: 0xc4, params: 100, left: 5 },
            { id: 0x2b, params: 10, left: 1, noted: 2 }, // a piece of a Gohma Larva
            { id: 0xba, params: 3, left: 5 },
            { id: 0xdc, params: 0x64, left: 5 },
            { id: 0xe8, params: 0x64, left: 5 },
            { id: 0xe9, params: 0, left: 5 },
            { id: 0xe9, params: 1, left: 5 },
        ];
        expect(healthOf(parts, 'bossActorHead')).toEqual([]);
    });

    it('drops the sample when any address the health is read from can’t be', () => {
        const { memory, isNote } = processWith([
            { id: 0x02, left: 4, noted: 10 },
            { id: 0x27, left: 0, ownCount: 5 },
        ]);
        const own = BASE + BigInt(ACTORS + ACTOR_BYTES + KING_DODONGO_COUNT);
        const read: bigint[] = [];
        const watch: GameMemory = { ...memory, read: (a, n) => (read.push(a), memory.read(a, n)) };
        expect(enemiesOf(watch)?.map(e => e.health?.left)).toEqual([4, 5]);
        const heads = [O.play.enemyActorHead, O.play.bossActorHead].map(off => BASE + BigInt(PLAY + off));
        const actors = [0, 1].map(i => BASE + BigInt(ACTORS + i * ACTOR_BYTES));
        const health = new Set(read.filter(a => [own, ...heads, ...actors].includes(a) || isNote(a)));
        /* two list heads, two actors, the map's head, the note's id, a bucket, the way in (Windows' map has
         * none), a node, and King Dodongo's own */
        expect(health.size).toBe(buildId === SOH_9_3_3_WINDOWS ? 9 : 10);
        for (const blocked of health)
            expect(enemiesOf({ ...memory, read: (a, n) => (a === blocked ? null : memory.read(a, n)) })).toBeUndefined();
    });
});

describe.each([
    ['9.1.2', SOH_9_1_2, O.save.shipQuestId, X.save.beatenCounts],
    ['9.3.3', SOH_9_3_3, N.save.shipQuestId, XN.save.beatenCounts],
    ['9.3.3 on Windows', SOH_9_3_3_WINDOWS, N.save.shipQuestId, XN.save.beatenCounts],
])('OOT-39, OOT-136: a failed read in %s', (_, buildId, questIdAt, countsAt) => {
    const LINK = 0x68000;
    const actorAt = (i: number) => 0x69000 + i * 0x800;
    /* the live scene; the save's own scene is the tower */
    const FOREST_TEMPLE = 3;

    /** Gameplay with Link, an enemy, a boss and a person in each list, live words unlike the saved. */
    function busy() {
        const actors = [
            { head: O.play.enemyActorHead, id: 0x02 },
            { head: O.play.bossActorHead, id: 0x27 }, // King Dodongo, who keeps his own count
            { head: O.play.npcActorHead, id: 0x01ae },
            { head: O.play.propActorHead, id: 0x01ae },
            { head: O.play.itemActionActorHead, id: 0x01ae },
        ];
        const p = process64(buildId, [{ object: BASE + BigInt(actorAt(0)), value: 10 }]);
        const { v, mem, sceneWord } = p;
        for (const [i, { head, id }] of actors.entries()) {
            const a = actorAt(i);
            v.setBigUint64(PLAY + head, BASE + BigInt(a), true);
            v.setUint16(a + O.actor.id, id, true);
            v.setFloat32(a + O.actor.worldPos, 100 * i, true);
            v.setBigUint64(a + O.actor.update, 0xdeadn, true);
            v.setBigUint64(a + SOH_ENEMY_HEALTH_9_1_2.drawAt, 0xdeadn, true);
            mem[a + O.actor.health] = 4;
        }
        v.setInt8(actorAt(0) + O.actor.room, 6);
        v.setInt8(actorAt(1) + O.actor.room, 17);
        v.setInt8(actorAt(2) + O.actor.room, -1);
        v.setInt16(actorAt(1) + SOH_ENEMY_HEALTH_9_1_2.kingDodongoHealth, 5, true);
        v.setBigUint64(PLAY + O.play.playerActorHead, BASE + BigInt(LINK), true);
        v.setFloat32(LINK + O.actor.worldPos, 100, true);
        v.setInt16(PLAY + O.play.sceneNum, FOREST_TEMPLE, true);
        v.setUint32(sceneWord(FOREST_TEMPLE, X.save.sceneFlagsSwitch), 1 << 1, true);
        v.setUint32(sceneWord(FOREST_TEMPLE, X.save.sceneFlagsClear), 1 << 2, true);
        v.setUint32(PLAY + X.play.actorFlagsSwitch, 1 << 3, true);
        v.setUint32(PLAY + X.play.actorFlagsClear, 1 << 4, true);
        v.setUint32(PLAY + O.play.actorFlagsChest, 1 << 5, true);
        v.setUint32(PLAY + O.play.actorFlagsCollect, 1 << 6, true);
        return p;
    }
    it('drops that sample, whichever address it is, and the next is whole again', () => {
        const { memory, place: at } = busy();
        const { whole, addresses, notDropped, notWholeAfter } = failReadsInTurn(shipOfHarkinianPlugin, memory);
        const met = (c: ReturnType<typeof ootSwitchSetBy>) => evaluate(c, whole) === 'met';
        /* the live words, not the saved ones nor 0 */
        expect([1, 3].map(f => met(ootSwitchSetBy(FOREST_TEMPLE, f)))).toEqual([false, true]);
        expect([2, 4].map(r => met(ootRoomClearedBy(FOREST_TEMPLE, r)))).toEqual([false, true]);
        expect(met(ootChestCollectedBy(FOREST_TEMPLE, 5))).toBe(true);
        expect(whole).toMatchObject({ phase: 'in_stage', position: { x: 100 } });
        expect(whole.enemies?.map(e => [e.label, e.health, e.boss])).toEqual([
            ['Stalfos', { left: 4, full: 10 }, undefined],
            ['King Dodongo', { left: 5, full: 12 }, true],
        ]);
        /* OOT-41: each names the room its own struct holds, and none for -1 */
        expect(whole.enemies?.map(e => e.cell)).toEqual(['room-6', 'room-17']);
        expect(whole.npcs?.map(n => n.cell)).toEqual([undefined, 'room-0', 'room-0']);

        const { stateFrames, sceneNum, pauseState, csState, curRoomNum, playerActorHead } = O.play;
        const { actorFlagsChest, actorFlagsCollect } = O.play;
        const inPlay = [stateFrames, sceneNum, pauseState, csState, curRoomNum, playerActorHead];
        const flags = [actorFlagsChest, actorFlagsCollect, X.play.actorFlagsSwitch, X.play.actorFlagsClear];
        expect(addresses).toEqual(
            expect.arrayContaining([
                ...[SAVE, SAVE + questIdAt, SAVE + countsAt, SAVE + GANON_BEATEN_AT, PLAY_PTR, LINK].map(at),
                ...[...inPlay, ...flags, C.play.transitionTrigger].map(off => at(PLAY + off)),
                ...Object.values(C.player).map(off => at(LINK + off)),
                ...[0, 1, 2, 3, 4].map(i => at(actorAt(i))),
            ]),
        );
        /* no exceptions */
        expect(notDropped).toEqual([]);
        expect(notWholeAfter).toEqual([]);
    });

    it('OOT-207: another person’s Link among the people, or put among the enemies, is no one on the Map', () => {
        const { v, memory } = busy();
        const EN_OE2 = 0x4f;
        const seen = () => {
            const state = shipOfHarkinianPlugin.createSession(memory)?.poll();
            return [state?.npcs?.length, state?.enemies?.length];
        };
        expect(seen()).toEqual([3, 2]);
        v.setUint16(actorAt(2) + O.actor.id, EN_OE2, true);
        expect(seen()).toEqual([2, 2]);
        v.setUint16(actorAt(0) + O.actor.id, EN_OE2, true);
        expect(seen()).toEqual([2, 1]);
    });

    it('reads again when the frame moved on under a failed read', () => {
        const { memory, place: at } = busy();
        let frames = 0;
        let failures = 0;
        const read: GameMemory['read'] = (address, n) => {
            const bytes = memory.read(address, n);
            if (address === at(PLAY + O.play.stateFrames) && bytes && frames++ === 0) bytes.data[0] = 0xff;
            /* gone in the first attempt only */
            return address === at(actorAt(2)) && failures++ === 0 ? null : bytes;
        };
        expect(shipOfHarkinianPlugin.createSession({ ...memory, read })?.poll()).toMatchObject({ phase: 'in_stage' });
        expect([frames, failures]).toEqual([4, 2]);
    });

    it('outside gameplay, too', () => {
        const { v, memory, place: at } = busy();
        v.setBigUint64(PLAY_PTR, 0n, true);
        const { addresses, notDropped } = failReadsInTurn(shipOfHarkinianPlugin, memory);
        expect(addresses).toEqual([PLAY_PTR, SAVE, SAVE + questIdAt, SAVE + countsAt, SAVE + GANON_BEATEN_AT].map(at));
        expect(notDropped).toEqual([]);
    });

    it.each([
        ['the PlayState', PLAY_PTR],
        ['Link', PLAY + O.play.playerActorHead],
        ['an enemy', PLAY + O.play.enemyActorHead],
        ['the enemy after the first', actorAt(0) + O.actor.next],
        ['a person', PLAY + O.play.npcActorHead],
    ])('drops the sample when the pointer to %s leads where nothing is mapped', (_what, pointer) => {
        const { v, memory } = busy();
        v.setBigUint64(pointer, BASE + BigInt(BYTES) + 0x1000n, true);
        expect(shipOfHarkinianPlugin.createSession(memory)?.poll()).toBeNull();
    });

    it('goes on without what the game rightly lacks: Link and every actor, while a scene loads', () => {
        const { v, memory } = busy();
        const { playerActorHead, enemyActorHead, bossActorHead, npcActorHead } = O.play;
        const { propActorHead, itemActionActorHead } = O.play;
        for (const head of [playerActorHead, enemyActorHead, bossActorHead, npcActorHead, propActorHead, itemActionActorHead])
            v.setBigUint64(PLAY + head, 0n, true);
        v.setInt8(PLAY + O.play.curRoomNum, -1);
        const { whole, notDropped } = failReadsInTurn(shipOfHarkinianPlugin, memory);
        expect(whole).toMatchObject({ phase: 'cutscene', position: null, enemies: [], npcs: [] });
        expect(notDropped).toEqual([]);
    });
});

/* a Windows build is never asked for either */
describe.each([
    ['9.1.2', SOH_9_1_2],
    ['9.3.3', SOH_9_3_3],
])('OOT-40: %s without its names', (_, buildId) => {
    it.each([
        [['gSaveContext'], `not read: build ${buildId} has no symbol gSaveContext`],
        [['gPlayState'], `not read: build ${buildId} has no symbol gPlayState`],
        [['gSaveContext', 'gPlayState'], `not read: build ${buildId} has no symbol gSaveContext or gPlayState`],
    ])('OOT-40: without %j says so in the log, once however often the core tries', (missing, line) => {
        const { memory } = process64(buildId);
        const log: string[] = [];
        const without: GameMemory = {
            ...memory,
            resolveSymbol: name => (missing.includes(name) ? null : memory.resolveSymbol(name)),
            log: said => log.push(said),
        };
        expect(shipOfHarkinianPlugin.createSession(without)).toBeNull();
        expect(shipOfHarkinianPlugin.createSession(without)).toBeNull();
        expect(log).toEqual([line]);
    });
});

describe('OOT-190: how many are left of what is used up', () => {
    const [BOMB_SLOT, BOMBS] = [2, 0x02];
    it.each([
        ['9.1.2', SOH_9_1_2],
        ['9.3.3', SOH_9_3_3],
    ])('%s: none left is not in hand, and the bag is still held', (_, buildId) => {
        const held = [0, 3].map(left => {
            const { mem, memory } = process64(buildId);
            mem.fill(0xff, SAVE + O.save.invItems, SAVE + O.save.invItems + 24);
            mem.fill(3 - left, SAVE + O.save.invAmmo, SAVE + O.save.invAmmo + 16);
            mem[SAVE + O.save.invItems + BOMB_SLOT] = BOMBS;
            mem[SAVE + O.save.invAmmo + BOMB_SLOT] = left;
            const state = shipOfHarkinianPlugin.createSession(memory)?.poll();
            return ['bombs', 'bomb_bag', 'bombs_in_hand'].map(id => state?.inventory?.includes(id));
        });
        expect(held).toEqual([[true, true, false], [true, true, true]]);
    });
});

describe('Ship of Harkinian 9.3.3 on Windows (OOT-34)', () => {
    it.each([0x7ff6_1234_0000n, 0x1_4000_0000n])('OOT-34: reads the save and the place Link is in, loaded at %s', base => {
        const { mem, v, memory: inner } = process64(SOH_9_3_3_WINDOWS, [], base);
        const asked: string[] = [];
        const memory: GameMemory = { ...inner, resolveSymbol: name => (asked.push(name), null) };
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

    /* Four moments of the run of 2026-12-25 (README, Verification), each held against the game's own
     * screen: numbers from the program's state, put where the running soh.exe held them. The offsets
     * are written out, so a change to the table can't move the bytes and the reader together. */
    it.each([
        ["Link's House, hurt", 52, 0, [-46, 0, 117.32], 0, 32, 77, 0, 0, 'links_house', 0],
        ['Kakariko', 82, 0, [-2528.18, 138, 961.29], -20693, 32, 77, 0, 0, 'kakariko_village', 246.3],
        ["Mido's House, a chest open", 40, 0, [28.57, 0, -55], -14623, 48, 5, 1, 0, 'midos_house', 279.7],
        ['the Deku Tree, a second room', 0, 9, [-921.3, -1880, -870.17], 19847, 16, 0, 0, 0x201, 'deku_tree', 109],
    ] as const)('OOT-34: %s, as the running game had it', (...moment) => {
        const [, scene, room, [x, y, z], facing, hearts, rupees, chests, entered, place, headingDeg] = moment;
        const { mem, v, memory } = process64(SOH_9_3_3_WINDOWS, [], 0x7ff6_b217_0000n);
        const link = PLAY + 0x22000;
        v.setInt32(SAVE + 0x4, 1, true); // a child
        v.setInt16(SAVE + 0x2e, 48, true);
        v.setInt16(SAVE + 0x30, hearts, true);
        v.setInt16(SAVE + 0x34, rupees, true);
        v.setUint32(SAVE + 0xec + scene * 0x1c + 0x14, entered, true);
        v.setInt16(PLAY + 0x1c0, scene, true);
        v.setUint32(PLAY + 0x2350, chests, true);
        mem[PLAY + 0x20e50] = room;
        v.setBigUint64(PLAY + 0x21f8, BASE + BigInt(link), true);
        [x, y, z].forEach((at, i) => v.setFloat32(link + 0x24 + 4 * i, at, true));
        v.setInt16(link + 0xca, facing, true);
        const state = shipOfHarkinianPlugin.createSession(memory)?.poll();
        if (!state) throw new Error('no state');
        expect(state.locationId).toBe(place);
        expect(state.position).toMatchObject({ x: expect.closeTo(x, 0), z: expect.closeTo(z, 0), roomId: room, headingDeg });
        expect(state.counters).toMatchObject({ healthPct: Math.round((hearts / 48) * 100), rupees, isAdult: 0 });
        expect(state.flagSets?.['chests']?.[scene * 4]).toBe(chests);
        const rooms = Array.from({ length: 32 }, (_, r) => r);
        const seen = rooms.filter(r => evaluate(ootRoomEnteredBy(scene, r), state) === 'met');
        expect(seen).toEqual(entered ? [0, 9] : []);
    });
});
