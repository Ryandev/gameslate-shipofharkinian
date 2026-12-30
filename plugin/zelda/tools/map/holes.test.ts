import type { Condition } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { mmSwitchSetBy, ootSwitchSetBy } from '../../live.js';
import type { ZeldaGame } from '../icons.js';
import type { Collision, Vec3 } from './collision.js';
import { DOOR_ACTORS, LABELS } from './door-rules.js';
import type { DoorScene } from './door-rules.js';
import type { HoleScene } from './holes.js';
import { sceneCrossings } from './nav.js';
import type { ActorSpawn, TransitionActor } from './scene-commands.js';

/* Hand-made holes (no game data): room 0 above, room 1 below, the hole at y 500 between them. */

const SCENE = 6;
const HOLE: TransitionActor = { front: 0, back: 1, id: 0, x: 0, y: 500, z: 0, rotY: 0, params: 0 };
const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const WALL_TYPE_SHIFT = 21;

/** Walls of one wall type, each a triangle this far from the hole between two heights. */
const walls = (type: number, spans: ReadonlyArray<[low: number, high: number]>, away = 100): Collision => ({
    vertices: spans.flatMap(([low, high]) => [v(away, low, 0), v(away, high, 0), v(away + 20, low, 0)]),
    polys: spans.map((_, i) => ({ type: 0, vertices: [i * 3, i * 3 + 1, i * 3 + 2], normalY: 0 })),
    surfaces: [type << WALL_TYPE_SHIFT],
    waterBoxes: [],
});
const BARE = walls(0, [[0, 1000]]);
const actor = (id: number, params: number, x = 0): ActorSpawn => ({ id, params, x, y: 0, z: 0, rotX: 0, rotZ: 0 });

function ways(game: ZeldaGame, { collision = BARE, above = [], below = [], floors = [0] }: {
    collision?: Collision;
    above?: ActorSpawn[];
    below?: ActorSpawn[];
    floors?: number[];
} = {}) {
    const type = game === 'oot' ? { id: DOOR_ACTORS.oot.enHoll, params: 2 << 6 } : { id: DOOR_ACTORS.mm.enHoll, params: 1 << 7 };
    const s: DoorScene = { game, sceneNum: SCENE, sceneKey: 'Z2_TEST', doors: [{ ...HOLE, ...type }] };
    const inside: HoleScene = {
        collision,
        actors: new Map([[0, above], [1, below]]),
        floorHeights: r => (r === 1 ? floors : []),
    };
    return sceneCrossings(s, inside).map(c => [c.from, c.to, c.kind, c.requires, c.requiresLabel]);
}
const down = (requires?: Condition, label?: string) => [0, 1, 'drop', requires, label];
const up = (requires?: Condition, label?: string) => [1, 0, 'walk', requires, label];

describe('OOT-59, MM-70: up a hole where the scene marks a wall there as climbed', () => {
    it.each([
        ['nothing to climb: down only', { collision: BARE }, [down()]],
        ['a ladder', { collision: walls(2, [[0, 600]]) }, [down(), up()]],
        ['a vine', { collision: walls(4, [[0, 600]]) }, [down(), up()]],
        ['a wall that only stops a jump', { collision: walls(1, [[0, 600]]) }, [down()]],
        ['one in pieces that meet', { collision: walls(4, [[300, 600], [0, 300]]) }, [down(), up()]],
        ['one with a gap in it', { collision: walls(4, [[300, 600], [0, 200]]) }, [down()]],
        ['one that stops short of the hole', { collision: walls(4, [[0, 400]]) }, [down()]],
        ['one too far off the ground', { collision: walls(4, [[300, 600]]) }, [down()]],
        ['one that starts at a ledge', { collision: walls(4, [[300, 600]]), floors: [0, 200] }, [down(), up()]],
        ['one somewhere else', { collision: walls(4, [[0, 600]], 400) }, [down()]],
    ])('%s', (_, scene, expected) => {
        expect(ways('oot', scene)).toEqual(expected);
        expect(ways('mm', scene)).toEqual(expected);
    });
});

describe('OOT-59, MM-70: what a hole waits for, and the lifts', () => {
    const oot = (flag: number) => ootSwitchSetBy(SCENE, flag);
    const mm = (flag: number) => mmSwitchSetBy(SCENE, flag);
    const climb = walls(4, [[0, 600]]);

    it('waits for what is over it, on the way down and back up', () => {
        const web = [oot(5), LABELS.web] as const;
        expect(ways('oot', { collision: climb, above: [actor(0x000f, 0x0fc5)] })).toEqual([down(...web), up(...web)]);
    });

    it.each([
        ['a web on a wall covers nothing', 'oot', actor(0x000f, 0x1fc5), down()],
        ['one elsewhere in the room covers nothing', 'oot', actor(0x000f, 0x0fc5, 300), down()],
        ['a pillar', 'oot', actor(0x0041, 0x000e), down(oot(0x0e), LABELS.pillar)],
        ['a cracked floor', 'oot', actor(0x00cf, 0x0700), down(oot(7), LABELS.cracked)],
        ['a cracked wall covers nothing', 'oot', actor(0x00cf, 0x0701), down()],
        ['a lift that stays down', 'oot', actor(0x0157, 0x0017), down(oot(0x17), LABELS.lift)],
        ['a false floor, which Link falls through', 'oot', actor(0x00ae, 7), down()],
        ['a Song of Time block', 'oot', actor(0x01d1, 0xb80c), down(oot(0x0c), LABELS.songBlock)],
        ['a block of the other kinds is not told', 'oot', actor(0x01d1, 0x380c), down()],
        ['a flag the save does not keep', 'oot', actor(0x0041, 0x0020), down()],
        ['a cracked floor in Ikana, its id with flag bits', 'mm', actor(0x2255, 0x0108), down(mm(8), LABELS.cracked)],
        ['a cracked wall in Ikana covers nothing', 'mm', actor(0x0255, 0x0008), down()],
        ["the castle's roof", 'mm', actor(0x0285, 0x4a00), down(mm(0x25), LABELS.cracked)],
        ['a sliding block', 'mm', actor(0x0245, 0x4e00), down(mm(0x27), LABELS.switch)],
    ] as const)('%s', (_, game, over, expected) => {
        expect(ways(game, { above: [over] })).toEqual([expected]);
    });

    it('rides a lift both ways: the Forest Temple’s with the last Poe’s torch, the Spirit Temple’s as an adult', () => {
        const both = (requires: Condition) => [
            [0, 1, 'lift', requires, LABELS.lift],
            [1, 0, 'lift', requires, LABELS.lift],
        ];
        expect(ways('oot', { below: [actor(0x0087, 0x1b)] })).toEqual(both(oot(0x1c)));
        expect(ways('oot', { above: [actor(0x018e, 0x0b)] })).toEqual(both({ all: [oot(0x0b), { flag: 'is_adult' }] }));
        /* those ids are other things in Majora's Mask */
        expect(ways('mm', { above: [actor(0x0087, 0x1b), actor(0x018e, 0x0b)] })).toEqual([down()]);
    });
});
