import { describe, expect, it } from 'vitest';
import { mmSavedSwitchSetBy } from '../../live.js';
import type { Collision } from './collision.js';
import { isWalkedExit, mmExitLabel, mmExitPins, mmWayTo, mmGibdoPins, mmHeartPieces, mmPortalPins, mmActorWayPins } from './mm-pins.js';

const entrance = (scene: number, spawn: number, layer = 0) => (scene << 9) | (spawn << 4) | layer;

const NO_ROOMS = { vertices: new Map(), doors: [] };

describe('mmExitLabel', () => {
    it("names the entrance's scene, or the spawn when it is a place of its own", () => {
        expect(mmExitLabel(entrance(0x6c, 3, 2))).toBe('Exit to South Clock Town');
        expect(mmExitLabel(entrance(0x5e, 0))).toBe('Exit to Stock Pot Inn');
        expect(mmExitLabel(entrance(0x5e, 1))).toBe('Stock Pot Inn (Upstairs)');
        expect(mmExitLabel(entrance(0x0a, 16))).toBe('Exit to Lone Peak Shrine');
        expect(mmExitLabel(0xffff)).toBe('Exit (back the way you came)');
    });

    it('MM-104: the way in to each temple’s boss names no boss', () => {
        const lairs = [0x1c, 0x41, 0x5c, 0x33];
        expect(lairs.map(scene => mmExitLabel(entrance(scene, 0)))).toEqual(lairs.map(() => 'Exit to the boss'));
    });

    it('refuses an entrance to no scene', () => {
        expect(() => mmExitLabel(entrance(0x08, 0))).toThrow(/no scene/);
        expect(() => mmExitLabel(entrance(0x6e, 0))).toThrow(/no scene/);
    });
});

describe('mmExitPins', () => {
    const col: Collision = {
        vertices: [
            { x: 0, y: 0, z: 0 },
            { x: 10, y: 0, z: 0 },
            { x: 0, y: 3, z: 10 },
            { x: 100, y: 0, z: 100 },
        ],
        polys: [
            { type: 1, vertices: [0, 1, 2], normalY: 0 },
            { type: 1, vertices: [1, 3, 2], normalY: 0 },
            { type: 0, vertices: [0, 1, 3], normalY: 1 },
            { type: 2, vertices: [0, 1, 3], normalY: 1 },
        ],
        surfaces: [0, 2 << 8, 1 << 8],
        waterBoxes: [],
    };

    it('pins each exit at the mean of its polygons’ corners, rounded to a tenth', () => {
        expect(mmExitPins(col, [entrance(0x2a, 0), entrance(0x69, 1)], { rooms: NO_ROOMS })).toEqual([
            {
                id: 'ex_1',
                label: 'Exit to Termina Field',
                opensPlace: 'termina_field',
                world: [36.7, 0, 33.3],
                kind: 'exit',
                spoilerFree: true,
            },
            {
                id: 'ex_2',
                label: 'Exit to East Clock Town',
                opensPlace: 'east_clock_town',
                world: [20, 1, 20],
                kind: 'exit',
                spoilerFree: true,
            },
        ]);
    });

    it('pins an exit in several places once in each, a doorway cut in pieces once', () => {
        const tri = (x: number) => [{ x, y: 0, z: 0 }, { x: x + 10, y: 0, z: 0 }, { x, y: 0, z: 10 }];
        /* 0 and 180 are one doorway once 90 joins them; 900 is another */
        const spread: Collision = {
            vertices: [0, 180, 900, 90].flatMap(tri),
            polys: [0, 3, 6, 9].map(i => ({ type: 1, vertices: [i, i + 1, i + 2], normalY: 0 })),
            surfaces: [0, 1 << 8],
            waterBoxes: [],
        };
        expect(mmExitPins(spread, [entrance(0x69, 1)], { rooms: NO_ROOMS }).map(p => [p.id, p.world[0]])).toEqual([
            ['ex_1', 93.3],
            ['ex_1_2', 903.3],
        ]);
    });

    it('refuses an exit the exit list lacks', () => {
        expect(() => mmExitPins(col, [entrance(0x2a, 0)], { rooms: NO_ROOMS })).toThrow(/exit 2/);
    });
});

describe('mmHeartPieces', () => {
    it('MM-26: a flag past the saved word is no condition: it would read the next scene', () => {
        const heart = { id: 0x000e, x: 1, y: 2, z: 3, rotX: 0, rotZ: 0, params: 0x2006 };
        expect(mmHeartPieces(0x50, new Map([[0, [heart]]]))[0]).not.toHaveProperty('collectedBy');
    });

    it('MM-26: pins the collectibles that are Pieces of Heart, each by its own flag', () => {
        const actors = new Map([
            [2, [{ id: 0x000e | 0x2000, x: -5, y: 1, z: 7, rotX: 0, rotZ: 0, params: 0x1e06 }]],
            [0, [
                { id: 0x000e, x: 1, y: 2, z: 3, rotX: 0, rotZ: 0, params: 0x0006 },
                { id: 0x000e, x: 1, y: 2, z: 3, rotX: 0, rotZ: 0, params: 0x0003 },
                { id: 0x000f, x: 1, y: 2, z: 3, rotX: 0, rotZ: 0, params: 0x0006 },
            ]],
        ]);
        expect(mmHeartPieces(0x5a, actors)).toEqual([
            { id: 'hp_r0_0', label: 'Piece of Heart', world: [1, 2, 3], kind: 'poi', cell: 'room-0' }, // flag 0 is never set
            {
                id: 'heart_c30',
                label: 'Piece of Heart',
                world: [-5, 1, 7],
                kind: 'poi',
                /* Mountain Village in spring keeps its flags under the winter one's scene */
                collectedBy: { bit: { set: 'collect', index: 0x50 * 4 + 3, mask: 0x40 } },
                cell: 'room-2',
            },
        ]);
    });
});

describe('MM-121: ways out by where they lead', () => {
    const door = (scene: number, spawn: number) => [entrance(scene, spawn)];
    const col: Collision = {
        vertices: [{ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, { x: 0, y: 0, z: 10 }],
        polys: [{ type: 0, vertices: [0, 1, 2], normalY: 0 }],
        surfaces: [1 << 8],
        waterBoxes: [],
    };

    it('takes the name of a way back into the scene from who knows its floors', () => {
        const ownLabel = (e: number) => (e >> 9 === 0x1a ? 'Way to 2F' : undefined);
        const labels = (exits: number[]) => mmExitPins(col, exits, { rooms: NO_ROOMS, ownLabel }).map(p => p.label);
        expect(labels(door(0x1a, 3))).toEqual(['Way to 2F']);
        expect(labels(door(0x10, 8))).toEqual(['Exit to Ikana Canyon']);
    });

    it('leaves out the exits no step of his takes', () => {
        const walked = (e: number) => isWalkedExit('Z2_DEKU_KING', e);
        expect([1, 2, 3, 4].map(walked)).toEqual([true, true, false, false]);
        expect(isWalkedExit('Z2_IKANA', 21)).toBe(true);
        expect(mmExitPins(col, door(0x1a, 3), { rooms: NO_ROOMS, walked: () => false })).toEqual([]);
    });

    it('pins an open portal by the exit its params name, and no other kind of portal', () => {
        const portal = (params: number) => ({ id: 0x4038, x: 1, y: 2, z: 3, rotX: 0, rotZ: 0, params });
        const pins = mmPortalPins([entrance(0x64, 0)], new Map([[4, [portal(0x0102), portal(0)]]]));
        expect(pins).toEqual([
            { id: 'portal_r4_1', label: 'Exit to The Moon', opensPlace: 'the_moon', world: [1, 2, 3], kind: 'exit', spoilerFree: true, cell: 'room-4' },
        ]);
        expect(() => mmPortalPins([], new Map([[0, [portal(0)]]]))).toThrow('exit 0');
    });
});

describe('MM-123: the Gibdos that ask for something', () => {
    const WELL = 0x4b;
    const gibdo = (params: number) => ({ id: 0x1da, x: 1, y: 2, z: 3, rotX: 0, rotZ: 0, params });
    const pinsOf = (...params: number[]) => mmGibdoPins(WELL, new Map([[5, params.map(gibdo)]]));

    it('are each named by what they want, and ticked by their own switch', () => {
        expect(pinsOf((33 << 4) | 1, (34 << 4) | 9)).toMatchObject([
            { id: 'gibdo_r5_0', label: 'Gibdo: wants 5 Magic Beans', world: [1, 2, 3], cell: 'room-5', spoilerFree: false },
            { id: 'gibdo_r5_1', label: 'Gibdo: wants Milk' },
        ]);
        expect(pinsOf(33 << 4)[0]?.collectedBy).toEqual(mmSavedSwitchSetBy(WELL, 33));
    });

    it('refuses one that asks for what the table lacks', () => {
        expect(() => pinsOf(12)).toThrow('item 12');
    });
});

describe('MM-181, MM-198: the ways out that no exit marks', () => {
    const at = (id: number, params: number) => ({ id, params, x: 10, y: -20, z: 30, rotX: 0, rotY: 0, rotZ: 0 });

    it('marks the turtle to Great Bay’s, whatever flags its id carries', () =>
        expect(mmActorWayPins('zora_cape', new Map([[0, [at(0x01c1, 0), at(0x819a, 0)]]]))).toEqual([
            { id: 'temple_way_in', label: 'Exit to Great Bay Temple', opensPlace: 'great_bay_temple', world: [10, -20, 30], kind: 'exit', spoilerFree: true, cell: expect.any(String) },
        ]));

    it('MM-198: and the turtle in the temple, which carries Link back to the cape', () =>
        expect(mmActorWayPins('great_bay_temple', new Map([[13, [at(0x019a, 0)]]]))).toEqual([
            { id: 'turtle_way_out', label: 'Exit to Zora Cape', opensPlace: 'zora_cape', world: [10, -20, 30], kind: 'exit', spoilerFree: true, cell: 'room-13' },
        ]));

    it('MM-212: and the light the Deku Scrubs’ playground is left by, no other of its kind', () =>
        expect(mmActorWayPins('deku_scrub_playground', new Map([[0, [at(0x0116, 0x03c1), at(0x0116, 0x83c0)]]]))).toMatchObject([
            { id: 'playground_way_out', label: 'Exit to North Clock Town', opensPlace: 'north_clock_town', kind: 'exit' },
        ]));

    it.each([
        ['stone_tower', 'stone_tower_inverted', 'Exit to Stone Tower (Inverted)'],
        ['stone_tower_inverted', 'stone_tower', 'Exit to Stone Tower'],
    ])('MM-198: the emblem of %s opens %s, and says how', (place, opensPlace, label) => {
        /* a sun switch of another kind is no way out */
        const pins = mmActorWayPins(place, new Map([[0, [at(0x00b2, 0x1408), at(0x00b2, 0x1418)]]]));
        expect(pins).toMatchObject([{ id: 'tower_turns', label, opensPlace, kind: 'exit', cell: 'room-0' }]);
        expect(pins[0]?.context).toContain('Light Arrow');
    });

    it('marks the temple’s own part of Woodfall’s lake, not its poison or its stage', () =>
        expect(mmActorWayPins('woodfall', new Map([[2, [at(0x0193, 0), at(0x0193, 2)]]])).map(p => p.label)).toEqual(['Exit to Woodfall Temple']));

    it('has none anywhere else, and stops the build where the actor is missing', () => {
        expect(mmActorWayPins('snowhead', new Map())).toEqual([]);
        expect(() => mmActorWayPins('woodfall', new Map([[2, [at(0x0193, 0)]]]))).toThrow(/has 0 of the actor behind/);
    });
});

describe('MM-163: where a way out leads', () => {
    it('MM-208: back to the map the player tapped in from, where the game keeps no place', () => expect(mmWayTo(0xffff)).toEqual({ backTo: 'came-from' }));

    const entrance = (scene: number, spawn: number) => (scene << 9) | (spawn << 4);

    it.each([
        [entrance(0x6c, 3), 'south_clock_town'],
        [entrance(0x5e, 1), 'stock_pot_inn'],
        [entrance(0x1c, 0), 'odolwas_lair'],
        /* a grotto, the ranch's house or barn, one of the Zoras' rooms: the map wouldn't say which */
        [entrance(0x0a, 16), undefined],
        [entrance(0x03, 1), undefined],
        [entrance(0x49, 0), undefined],
    ])('%i: %s', (e, opensPlace) => expect(mmWayTo(e)).toEqual(opensPlace === undefined ? {} : { opensPlace }));

    it.each([
        [entrance(0x23, 0), 'fairy_fountain'],
        [entrance(0x05, 0), 'beneath_the_graveyard'],
        [entrance(0x2d, 1), 'dampes_house'],
        [entrance(0x20, 2), 'pirates_fortress_interior'],
    ])('%i: %s, in parts that a door may not reach, so only its area', (e, area) => expect(mmWayTo(e)).toEqual({ area }));

    it('refuses an entrance to nowhere', () => {
        expect(() => mmWayTo(entrance(0x08, 0))).toThrow(/no scene/);
        expect(() => mmWayTo(entrance(0x6e, 0))).toThrow(/no scene/);
    });
});
