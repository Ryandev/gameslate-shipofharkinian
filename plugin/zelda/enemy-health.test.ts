import { Bytes, type PlacedActor } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';
import { describe, expect, it } from 'vitest';
import { enemyHealth, UNREAD, recordedHealthReader, withHealth, type HealthRule, type ObjectNotesLayout } from './enemy-health.js';
import { fakeNotes, type FakeNote } from './fake-notes.js';
import type { ListedActor } from './live.js';

const LAYOUT: ObjectNotesLayout = { instance: 0x2000, maximumHealthId: 0x1000, library: 'libstdc++' };
const ACTOR = 0x7f00_1234_5670n;

function memoryOf(notes: readonly FakeNote[], buckets?: number, blocked?: bigint, layout = LAYOUT) {
    const fake = fakeNotes(layout, notes, buckets);
    const reads: bigint[] = [];
    const memory: GameMemory = {
        buildId: null,
        commandLine: [],
        moduleBase: fake.moduleBase,
        read: (at, n) => {
            reads.push(at);
            const got = at === blocked ? null : fake.read(at, n);
            return got ? new Bytes(got) : null;
        },
        isValidRange: () => true,
        resolveSymbol: () => null,
        refreshMappings: () => undefined,
    };
    return { memory, reads };
}

/* enough actors, one apart as the game's heap gives them, that buckets share and chains form */
const CROWD: FakeNote[] = Array.from({ length: 40 }, (_, i) => ({
    object: ACTOR + BigInt(i) * 0x250n,
    value: i + 1,
}));

describe.each<[ObjectNotesLayout['library'], number[], number]>([
    ['libstdc++', [1, 13, 97], 0],
    ['msvc', [2, 8, 64], 8],
])('the full health a port built with %s noted', (library, tables, onward) => {
    const layout = { ...LAYOUT, library };
    /* the fewest buckets, so the longest chains, and enough of them to have several */
    const [few = 0, table] = tables;
    const readerOf = (notes: readonly FakeNote[], buckets?: number, blocked?: bigint) =>
        recordedHealthReader(memoryOf(notes, buckets, blocked, layout).memory, layout);

    it.each(tables)('finds each actor’s own, in a map of %i buckets', buckets => {
        const full = readerOf(CROWD, buckets);
        expect(CROWD.map(n => full?.(n.object))).toEqual(CROWD.map(n => n.value));
    });

    it('is not known for an actor the port noted nothing of, nor from another kind of note', () => {
        const other: FakeNote = { object: ACTOR - 0x10n, value: 99, noteId: 3 };
        for (const buckets of tables) {
            const full = readerOf([...CROWD, other], buckets);
            expect(full?.(ACTOR + 1n)).toBeUndefined();
            expect(full?.(other.object)).toBeUndefined();
        }
        expect(readerOf([])?.(ACTOR)).toBeUndefined();
    });

    it('is a failed read, never "not known", when any address on the way can’t be read', () => {
        for (const { object, value } of CROWD) {
            const { memory, reads } = memoryOf(CROWD, table, undefined, layout);
            expect(recordedHealthReader(memory, layout)?.(object)).toBe(value);
            /* the id, the map, a bucket and a node at least */
            expect(reads.length).toBeGreaterThanOrEqual(4);
            for (const blocked of reads) {
                const full = readerOf(CROWD, table, blocked);
                expect(full === null || full(object) === UNREAD).toBe(true);
            }
        }
    });

    it('gives up on a chain that never ends', () => {
        /* one bucket's worth of nodes, the last made to follow itself */
        const { memory } = memoryOf(CROWD, few, undefined, layout);
        const looped: GameMemory = {
            ...memory,
            read: (at, n) => {
                const got = memory.read(at, n);
                if (!got || at < 0x7100_0000n || at >= 0x7200_0000n || n < 0x28) return got;
                const view = new Uint8Array(got.length).map((_, i) => got.readUInt8(i));
                new DataView(view.buffer).setBigUint64(onward, at, true);
                return new Bytes(view);
            },
        };
        const full = recordedHealthReader(looped, layout);
        expect(CROWD.map(n => full?.(n.object)).filter(v => v === UNREAD).length).toBeGreaterThan(CROWD.length - 3);
    });
});

describe('what an enemy’s health says', () => {
    it.each<[string, Parameters<typeof enemyHealth>, ReturnType<typeof enemyHealth>]>([
        ['hurt', [3, 10, false], { health: { left: 3, full: 10 } }],
        ['never touched, at full', [10, 10, false], { health: { left: 10, full: 10 } }],
        ['with no full amount known', [3, undefined, false], { health: { left: 3 } }],
        ['with more left than the full amount', [11, 10, false], { health: { left: 11 } }],
        ['dead', [0, 10, false], {}],
        ['dead, taken below 0', [-2, 10, false], {}],
        ['a boss before its fight', [10, 10, true], { health: { left: 10, full: 10 }, boss: true }],
        ['a boss once hurt', [9, 10, true], { health: { left: 9, full: 10 }, boss: true }],
        ['a boss with no full amount', [9, undefined, true], { health: { left: 9 }, boss: true }],
        ['a beaten boss', [0, 10, true], {}],
    ])('%s', (_, args, expected) => {
        expect(enemyHealth(...args)).toEqual(expected);
    });
});

describe('a list of enemies with their health', () => {
    const HEALTH_AT = 0x8;
    const OWN_COUNT = 0x200;
    const INIT_AT = 0x10;
    const DRAW_AT = 0x18;
    const enemy = (at: bigint, left: number, init = 0, draw = 1): ListedActor => {
        const bytes = new Uint8Array(0x20);
        bytes[DRAW_AT] = draw;
        bytes[INIT_AT] = init;
        bytes[HEALTH_AT] = left;
        const actor: PlacedActor = { id: at.toString(16), label: 'Enemy', x: 0, y: 0, z: 0, headingDeg: 0 };
        return { actor, id: 1, params: 0, at, bytes: new Bytes(bytes) };
    };
    const read = (
        rule: HealthRule | null,
        left: number,
        notes: FakeNote[] = [{ object: ACTOR, value: 8 }],
        init = 0,
        draw = 1,
    ) =>
        withHealth(memoryOf(notes).memory, [enemy(ACTOR, left, init, draw)], {
            healthAt: HEALTH_AT,
            initAt: INIT_AT,
            drawAt: DRAW_AT,
            notes: LAYOUT,
            ruleFor: () => rule,
        })?.map(({ health, boss }) => ({ health, boss }));

    it('takes the port’s note, or the number the rule gives', () => {
        expect(read({ full: 'recorded' }, 5)).toEqual([{ health: { left: 5, full: 8 } }]);
        expect(read({ full: 6 }, 5)).toEqual([{ health: { left: 5, full: 6 } }]);
        expect(read({ full: 'recorded', ifUnrecorded: 6 }, 5)).toEqual([{ health: { left: 5, full: 8 } }]);
        expect(read({ full: 'recorded', ifUnrecorded: 6 }, 5, [])).toEqual([{ health: { left: 5, full: 6 } }]);
        expect(read({ full: 'recorded' }, 5, [])).toEqual([{ health: { left: 5 } }]);
    });

    it('says nothing of an enemy with no rule, nor of one the game took below 0', () => {
        expect(read(null, 5)).toEqual([{}]);
        expect(read({ full: 'recorded' }, 0xfe)).toEqual([{}]);
    });

    it('says nothing of one the game has not set up yet, whose health is a default', () => {
        expect(read({ full: 10, boss: true }, 8, [], 1)).toEqual([{}]);
        expect(read({ full: 10, boss: true }, 8, [], 0)).toEqual([{ health: { left: 8, full: 10 }, boss: true }]);
    });

    it('says nothing of one that isn’t drawn, unless it is a boss out of sight', () => {
        const notes = [{ object: ACTOR, value: 8 }];
        expect(read({ full: 'recorded' }, 5, notes, 0, 0)).toEqual([{}]);
        expect(read({ full: 'recorded', boss: true }, 5, notes, 0, 0)).toEqual([
            { health: { left: 5, full: 8 }, boss: true },
        ]);
    });

    it('says nothing once the fight is over, where it ends above 0', () => {
        expect(read({ full: 50, beatenAt: 10 }, 11)).toEqual([{ health: { left: 11, full: 50 } }]);
        expect(read({ full: 50, beatenAt: 10 }, 10)).toEqual([{}]);
    });

    it('is a failed read when the actor’s own count can’t be read', () => {
        expect(read({ full: 12, ownCountAt: OWN_COUNT }, 5)).toBeUndefined();
    });
});
