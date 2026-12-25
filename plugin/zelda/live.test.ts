import { gameMemoryOf, type FakeProcess } from './fake-process.js';
import { describe, expect, it } from 'vitest';
import type { ActorLabel, ActorLayout } from './live.js';
import { sampleMemory } from './sample.js';
import { labelActor, mmKeeseLabel, ootKeeseLabel, PC_X64, listEnemies, readNpcs, zeldaPosition } from './live.js';

/* The plugin's view of the fake process (what the core hands a session). */
const fakeReader = (...args: Parameters<typeof fakeReaderProcess>) =>
    sampleMemory(gameMemoryOf(fakeReaderProcess(...args)));

/* A small actor layout and a fake process holding a few actors linked through `next`. */
const LAYOUT: ActorLayout = {
    id: 0x00,
    room: 0x03,
    params: 0x1c,
    worldPos: 0x24,
    shapeRotY: 0x30,
    next: 0x40,
    update: 0x48,
    bytes: 0x50,
    platform: PC_X64,
};
const HEAD = 0x100000n;

interface FakeActor {
    at: bigint;
    id: number;
    x: number;
    z: number;
    next: bigint;
    live?: boolean;
    room?: number;
    params?: number;
}

function fakeReaderProcess(actors: FakeActor[], head: bigint): FakeProcess {
    const mem = new Map<bigint, Buffer>();
    const headBuf = Buffer.alloc(8);
    headBuf.writeBigUInt64LE(head);
    mem.set(HEAD, headBuf);
    for (const a of actors) {
        const b = Buffer.alloc(LAYOUT.bytes);
        b.writeUInt16LE(a.id, LAYOUT.id);
        b.writeInt8(a.room ?? 2, LAYOUT.room);
        b.writeUInt16LE(a.params ?? 0, LAYOUT.params);
        b.writeFloatLE(a.x, LAYOUT.worldPos);
        b.writeFloatLE(5, LAYOUT.worldPos + 4);
        b.writeFloatLE(a.z, LAYOUT.worldPos + 8);
        b.writeUInt16LE(0x4000, LAYOUT.shapeRotY);
        b.writeBigUInt64LE(a.next, LAYOUT.next);
        b.writeBigUInt64LE(a.live === false ? 0n : 0xdeadn, LAYOUT.update);
        mem.set(a.at, b);
    }
    return {
        buildId: null,
        moduleBase: 0n,
        refreshMappings: () => undefined,
        isValidRange: () => true,
        resolveSymbol: () => null,
        read: (address, length) => mem.get(address)?.subarray(0, length) ?? null,
    };
}

const readEnemies = (...args: Parameters<typeof listEnemies>) => listEnemies(...args).map(e => e.actor);

const label = (id: number): string | null =>
    id === 7 ? 'Octorok' : id === 8 ? 'Shopkeeper' : null;

describe('Zelda actor lists', () => {
    it('reads labelled live actors, stops at a cycle and skips unlabelled or dead ones', () => {
        const reader = fakeReader(
            [
                { at: 0x200000n, id: 7, x: 10.04, z: -3, next: 0x200100n },
                { at: 0x200100n, id: 9, x: 0, z: 0, next: 0x200200n },
                { at: 0x200200n, id: 7, x: 1, z: 1, next: 0x200300n, live: false },
                { at: 0x200300n, id: 7, x: 99999, z: 0, next: 0x200000n },
            ],
            0x200000n,
        );
        expect(readEnemies(reader, [HEAD], LAYOUT, label)).toEqual([
            { id: 'live_200000', label: 'Octorok', x: 10, y: 5, z: -3, headingDeg: 90, roomId: 2 },
        ]);
        expect(reader.failed()).toBe(false);
    });

    it('fails the sample when a list goes on where nothing is mapped', () => {
        const reader = fakeReader([{ at: 0x200000n, id: 7, x: 0, z: 0, next: 0x200100n }], 0x200000n);
        readNpcs(reader, [HEAD], LAYOUT, label);
        expect(reader.failed()).toBe(true);
    });

    it('keeps one of two same-label NPCs standing on the same spot', () => {
        const reader = fakeReader(
            [
                { at: 0x300000n, id: 8, x: 0, z: 0, next: 0x300100n },
                { at: 0x300100n, id: 8, x: 10, z: 10, next: 0x300200n },
                { at: 0x300200n, id: 8, x: 40, z: 0, next: 0n, room: -1 },
            ],
            0x300000n,
        );
        const npcs = readNpcs(reader, [HEAD], LAYOUT, label);
        expect(npcs.map(n => n.id)).toEqual(['npc_300000', 'npc_300200']);
        expect(npcs[1]).not.toHaveProperty('roomId');
    });

    it("hands each NPC's params to the label, so one actor can name several characters", () => {
        const reader = fakeReader(
            [
                { at: 0x400000n, id: 8, x: 0, z: 0, next: 0x400100n, params: 0 },
                { at: 0x400100n, id: 8, x: 90, z: 0, next: 0n, params: 3 },
            ],
            0x400000n,
        );
        const byParams = (_id: number, params: number) => (params === 0 ? 'Father' : 'Son');
        expect(readNpcs(reader, [HEAD], LAYOUT, byParams).map(n => n.label)).toEqual([
            'Father',
            'Son',
        ]);
    });
});

describe('actor labels', () => {
    it('picks a variant from params', () => {
        const table = new Map<number, ActorLabel>([
            [0x13, ootKeeseLabel],
            [0x2, 'Stalfos'],
        ]);
        expect(labelActor(table, 0x13, 0)).toBe('Fire Keese');
        expect(labelActor(table, 0x13, 1)).toBe('Fire Keese');
        expect(labelActor(table, 0x13, 4)).toBe('Ice Keese');
        expect(labelActor(table, 0x13, 2)).toBe('Keese');
        expect(labelActor(table, 0x13, 3)).toBe('Keese');
        expect(labelActor(table, 0x2, 0)).toBe('Stalfos');
        expect(labelActor(table, 0x99, 0)).toBeNull();
    });

    it("reads MM's Keese types exactly: only 0 burns, only 4 is ice", () => {
        expect(mmKeeseLabel(0)).toBe('Fire Keese');
        expect(mmKeeseLabel(1)).toBe('Keese');
        expect(mmKeeseLabel(0x8000)).toBe('Fire Keese');
        expect(mmKeeseLabel(0x8004)).toBe('Ice Keese');
        expect(mmKeeseLabel(3)).toBe('Keese');
    });
});

describe('zeldaPosition', () => {
    it('only places Link in phases with a position and inside the world', () => {
        const pos = { x: 1.26, y: 2, z: -3 };
        expect(zeldaPosition(pos, 0x8000, 3, 'in_stage')).toEqual({
            x: 1.3,
            y: 2,
            z: -3,
            headingDeg: 180,
            roomId: 3,
        });
        expect(zeldaPosition(pos, 0, 3, 'menu')).toBeNull();
        expect(zeldaPosition({ ...pos, x: 40000 }, 0, 3, 'in_stage')).toBeNull();
    });
});
