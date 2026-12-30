import type { Condition, NavLink } from '@mabelguide/sdk';
import { NavGraphSchema, navGraphProblems } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import type { RoomGeom } from './geometry.js';
import { sceneNavs } from './nav.js';
import type { PlacedCrossing } from './nav.js';

/* Hand-made rooms on two floors (no game data): which floor's graph each way through goes in. */

const room = (medY: number): RoomGeom => ({
    cells: new Set(),
    loops: [
        [
            [0, 0],
            [10, 0],
            [10, 10],
        ],
    ],
    medY,
    ownMedY: medY,
    minY: medY,
    maxY: medY,
    cx: 5,
    cz: 5,
    extent: { xMin: 0, xMax: 10, zMin: 0, zMax: 10 },
});

/* rooms 0 and 1 upstairs, 2 and 3 downstairs, 4 listed upstairs with no floor */
const ROOMS = new Map([
    [0, room(500)],
    [1, room(500)],
    [2, room(0)],
    [3, room(0)],
]);
const LAYERS = [
    { id: 'top', rooms: [0, 1, 4] },
    { id: 'low', rooms: [2, 3] },
];

const KEY: Condition = { counter: 'smallKeys', gte: 1 };
const at = { a: [1, 2] as [number, number], b: [3, 4] as [number, number] };
const way = (from: number, to: number, kind: NavLink['kind'], extra: Partial<PlacedCrossing> = {}): PlacedCrossing => ({
    from,
    to,
    kind,
    ...at,
    ...extra,
});

/** Each floor's links, by floor id. */
const linksOf = (crossings: PlacedCrossing[]): Record<string, NavLink[]> =>
    Object.fromEntries(
        sceneNavs(ROOMS, LAYERS, crossings).map((n, i): [string, NavLink[]] => [LAYERS[i]?.id ?? '?', n.graph.links]),
    );

/* MM-07, OOT-11: a way between rooms on two floors goes in its own floor's graph, naming the other */
describe('sceneNavs: ways through between floors', () => {
    it.each([
        ['a door on one floor', [way(0, 1, 'door')], { top: [{ from: 0, to: 1, kind: 'door', ...at }], low: [] }],
        [
            'a key-locked door between floors, both ways',
            [way(1, 2, 'door', { requires: KEY, requiresLabel: 'a small key' }), way(2, 1, 'door', { requires: KEY, requiresLabel: 'a small key' })],
            {
                top: [{ from: 1, to: 0, toLayer: 'low', kind: 'door', ...at, requires: KEY, requiresLabel: 'a small key' }],
                low: [{ from: 0, to: 1, toLayer: 'top', kind: 'door', ...at, requires: KEY, requiresLabel: 'a small key' }],
            },
        ],
        ['a hole dropped through, down only', [way(0, 3, 'drop')], { top: [{ from: 0, to: 1, toLayer: 'low', kind: 'drop', ...at }], low: [] }],
        [
            'a staircase to where it puts the player',
            [way(3, 1, 'teleport', { dest: [7, 8] })],
            { top: [], low: [{ from: 1, to: 1, toLayer: 'top', kind: 'teleport', ...at, dest: [7, 8] }] },
        ],
        ['a door to a room with no floor: none', [way(2, 4, 'door'), way(4, 2, 'door')], { top: [], low: [] }],
    ])('%s', (_, crossings, expected) => {
        expect(linksOf(crossings)).toEqual(expected);
    });

    it("gives each floor's rooms in order at their floor height, and leads nowhere that isn't there", () => {
        const navs = sceneNavs(ROOMS, LAYERS, [way(1, 2, 'door'), way(2, 1, 'door'), way(0, 3, 'drop')]);
        expect(navs.map(n => n.rooms)).toEqual([
            [0, 1],
            [2, 3],
        ]);
        expect(navs.map(n => n.graph.areas.map(a => a.floor))).toEqual([
            [500, 500],
            [0, 0],
        ]);
        for (const n of navs) expect(NavGraphSchema.parse(n.graph)).toEqual(n.graph);
        expect(navGraphProblems({ top: navs[0]!.graph, low: navs[1]!.graph })).toEqual([]);
    });

    it('refuses a room on two floors', () => {
        expect(() => sceneNavs(ROOMS, [...LAYERS, { id: 'again', rooms: [2] }], [])).toThrow(/room 2 is on floors low and again/);
    });
});
