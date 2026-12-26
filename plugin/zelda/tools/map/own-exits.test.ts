import { describe, expect, it } from 'vitest';
import { mmSwitchSetBy } from '../../live.js';
import type { Vec3 } from './collision.js';
import type { Box } from './floors.js';
import { LABELS } from './door-rules.js';
import type { DoorScene } from './door-rules.js';
import { ownExitLabel, ownExitWays } from './own-exits.js';
import type { SceneData } from './scene-data.js';

/* A hand-made castle (no game data): room 0 with two ways out, room 1 beside it, room 2 beyond. */

const CASTLE = 0x1d;
const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const box = (x: number): Box => ({ min: v(x, -10, 0), max: v(x + 400, 10, 400) });
const entrance = (scene: number, spawn: number) => (scene << 9) | (spawn << 4);
const s: DoorScene = { game: 'mm', sceneNum: CASTLE, sceneKey: 'Z2_CASTLE', doors: [] };
const start = (x: number) => ({ id: 0, x, y: 0, z: 50, rotX: 0, rotZ: 0, params: 0 });

/** One way out in room 0, wide in x, leading to `exit`. */
const data = (exit: number, over: Partial<SceneData> = {}): SceneData => ({
    collision: {
        vertices: [v(100, 0, 100), v(300, 0, 100), v(100, 0, 140)],
        polys: [{ type: 0, vertices: [0, 1, 2], normalY: 1 }],
        surfaces: [1 << 8],
        waterBoxes: [],
        cameras: [],
        cameraWords: [],
    },
    actors: new Map(),
    otherSetupActors: new Map(),
    transitionActors: [],
    starts: [start(10), start(950)],
    spawns: [
        { start: 0, room: 0 },
        { start: 1, room: 2 },
    ],
    mapRooms: [],
    pictures: [],
    exits: [exit],
    roomBoxes: new Map([[0, box(0)], [1, box(400)], [2, box(800)]]),
    roomVertices: new Map(),
    ...over,
});
const way = { from: 0, to: 2, kind: 'teleport', a: [100, 120], b: [300, 120], dest: [950, 50] };

describe('MM-70: a way out that leads back into the same place', () => {
    it('joins its room to the one it leads to, landing where that entrance does', () => {
        expect(ownExitWays(s, data(entrance(0x1a, 1)))).toEqual([way]);
    });

    it('waits for what is over it', () => {
        const over = new Map([[0, [{ ...start(200), id: 0x0285, params: 0x4a00 }]]]);
        expect(ownExitWays(s, data(entrance(0x1a, 1), { actors: over }))).toEqual([
            { ...way, requires: mmSwitchSetBy(CASTLE, 0x25), requiresLabel: LABELS.cracked },
        ]);
    });

    it('is none out of the scene, into its own room, by a door between the two, or in Ocarina of Time', () => {
        const back = data(entrance(0x1a, 1));
        const door = { front: 2, back: 0, id: 0x1e, x: 250, y: 0, z: 120, rotY: 0, params: 0 };
        expect(ownExitWays(s, data(entrance(0x10, 1)))).toEqual([]);
        expect(ownExitWays(s, data(entrance(0x1a, 0)))).toEqual([]);
        expect(ownExitWays({ ...s, doors: [door] }, back)).toEqual([]);
        expect(ownExitWays({ ...s, doors: [{ ...door, back: 1 }] }, back)).toEqual([way]);
        expect(ownExitWays({ ...s, game: 'oot' }, back)).toEqual([]);
        expect(() => ownExitWays(s, data(entrance(0x1a, 7)))).toThrow(/no start for its own entrance/);
    });
});

describe('MM-121: what a way back into the same place is called', () => {
    const floors = [
        { name: '1F', rooms: [0, 1] },
        { name: '2F', rooms: [2] },
    ];
    const whole = floors.slice(0, 1).map(f => ({ ...f, rooms: [0, 1, 2] }));

    const canyon = { game: 'mm', sceneKey: 'Z2_IKANA' } as const;
    const [low, high] = floors;
    const [all] = whole;
    /* a second way out at x 800, by where spawn 1 puts him, leading to spawn 0, by the first */
    const tunnel = (first: number, second: number): SceneData => {
        const one = data(first);
        return {
            ...one,
            collision: {
                ...one.collision,
                vertices: [...one.collision.vertices, v(900, 0, 100), v(1000, 0, 100), v(900, 0, 140)],
                polys: [...one.collision.polys, { type: 1, vertices: [3, 4, 5], normalY: 1 }],
                surfaces: [1 << 8, 2 << 8],
            },
            exits: [first, second],
        };
    };

    it('names the floor it leads to, unless it is drawn on that one', () => {
        const up = entrance(0x1a, 1);
        const same = entrance(0x1a, 0);
        expect(ownExitLabel(s, data(up), floors)(up, low)).toBe('Way to 2F');
        expect(ownExitLabel(s, data(up), floors)(up, high)).toBe('Turns you back');
        expect(ownExitLabel(s, data(same), floors)(same, low)).toBe('Turns you back');
    });

    it('is a way through at the mouth of another, never at its own, and turns him back anywhere else', () => {
        const [near, far] = [entrance(0x10, 0), entrance(0x10, 1)];
        const label = ownExitLabel(canyon, tunnel(far, near), whole);
        expect([label(far, all), label(near, all)]).toEqual(['Way through', 'Way through']);
        /* the only mouth near where it leads is its own: a pit by the start */
        expect(ownExitLabel(canyon, data(near), whole)(near, all)).toBe('Turns you back');
        expect(ownExitLabel(canyon, data(far), whole)(far, all)).toBe('Turns you back');
        /* and one out of the place near it is no mouth of a tunnel */
        expect(ownExitLabel(canyon, tunnel(far, entrance(0x34, 0)), whole)(far, all)).toBe('Turns you back');
    });

    it('leaves every other way out its own name', () => {
        const out = entrance(0x10, 1);
        expect(ownExitLabel(s, data(out), floors)(out, low)).toBeUndefined();
        expect(ownExitLabel({ ...s, game: 'oot' }, data(out), floors)(entrance(0x1a, 1), low)).toBeUndefined();
    });
});
