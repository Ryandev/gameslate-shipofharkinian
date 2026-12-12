import type { Condition } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { mmRoomClearedBy, mmSwitchSetBy, ootRoomClearedBy, ootSwitchSetBy } from '../../live.js';
import type { ZeldaGame } from '../icons.js';
import { DOOR_ACTORS, doorPlan, doorYaw, LABELS } from './door-rules.js';
import type { Crossing, DoorScene } from './door-rules.js';
import type { TransitionActor } from './scene-commands.js';

/* Hand-made doors (no game data): what each door type needs, one row per branch. */

const SCENE = 0x1b;
const FRONT = 4;
const BACK = 3;

const door = (id: number, params: number, over: Partial<TransitionActor> = {}): TransitionActor => ({
    front: FRONT,
    back: BACK,
    id,
    x: 0,
    y: 0,
    z: 0,
    rotY: 0,
    params,
    ...over,
});

const scene = (game: ZeldaGame, doors: TransitionActor[], sceneKey = 'Z2_TEST'): DoorScene => ({
    game,
    sceneNum: SCENE,
    sceneKey,
    doors,
});

/** The ways through, as [from, to, kind, requires, label] rows. */
const ways = (s: DoorScene, i = 0) =>
    doorPlan(s, i).crossings.map((c: Crossing) => [c.from, c.to, c.kind, c.requires, c.requiresLabel]);

const SMALL_KEY: Condition = { counter: 'smallKeys', gte: 1 };
const BOSS_KEY: Condition = { flag: 'has_boss_key' };
const B2F = [BACK, FRONT];
const F2B = [FRONT, BACK];

/* MM-06, OOT-10: what each door needs, as the game decides it */
describe('Door_Shutter: a type holds from the back room into the front, swapped in the front room', () => {
    const MM = DOOR_ACTORS.mm.doorShutter;
    const OOT = DOOR_ACTORS.oot.doorShutter;
    const mm = (type: number, flag = 0x3d) => scene('mm', [door(MM, (type << 7) | flag)]);
    const oot = (type: number, flag = 0x12) => scene('oot', [door(OOT, (type << 6) | flag)]);
    const mmSwitch = mmSwitchSetBy(SCENE, 0x3d);
    const ootSwitch = ootSwitchSetBy(SCENE, 0x12);

    it.each([
        ['MM 0, plain', mm(0), [[...B2F, 'door', undefined, undefined], [...F2B, 'door', undefined, undefined]]],
        ['MM 1, the back room cleared', mm(1), [[...B2F, 'door', mmRoomClearedBy(SCENE, BACK), LABELS.clear], [...F2B, 'door', undefined, undefined]]],
        ['MM 2, the switch from the back', mm(2), [[...B2F, 'door', mmSwitch, LABELS.switch], [...F2B, 'door', undefined, undefined]]],
        ['MM 3, unopenable from the back', mm(3), [[...F2B, 'door', undefined, undefined]]],
        ['MM 4, key-locked both ways', mm(4), [[...B2F, 'door', { any: [mmSwitch, SMALL_KEY] }, LABELS.smallKey], [...F2B, 'door', { any: [mmSwitch, SMALL_KEY] }, LABELS.smallKey]]],
        ['MM 5, the boss door, one way', mm(5), [[...B2F, 'door', { any: [mmSwitch, BOSS_KEY] }, LABELS.bossKey]]],
        ['MM 6, hearts from the back (left out), the front room cleared', mm(6), [[...B2F, 'door', undefined, undefined], [...F2B, 'door', mmRoomClearedBy(SCENE, FRONT), LABELS.clear]]],
        ['MM 7, the switch from the back, the front room cleared', mm(7), [[...B2F, 'door', mmSwitch, LABELS.switch], [...F2B, 'door', mmRoomClearedBy(SCENE, FRONT), LABELS.clear]]],
        ['OoT 0, plain', oot(0), [[...B2F, 'door', undefined, undefined], [...F2B, 'door', undefined, undefined]]],
        ['OoT 1, the back room cleared', oot(1), [[...B2F, 'door', ootRoomClearedBy(SCENE, BACK), LABELS.clear], [...F2B, 'door', undefined, undefined]]],
        ['OoT 2, the switch from the back', oot(2), [[...B2F, 'door', ootSwitch, LABELS.switch], [...F2B, 'door', undefined, undefined]]],
        ['OoT 3, unopenable from the back', oot(3), [[...F2B, 'door', undefined, undefined]]],
        ['OoT 5, the boss door, one way', oot(5), [[...B2F, 'door', { any: [ootSwitch, BOSS_KEY] }, LABELS.bossKey]]],
        ['OoT 7, the switch from the back, the front room cleared', oot(7), [[...B2F, 'door', ootSwitch, LABELS.switch], [...F2B, 'door', ootRoomClearedBy(SCENE, FRONT), LABELS.clear]]],
        ['OoT 11, key-locked both ways', oot(11), [[...B2F, 'door', { any: [ootSwitch, SMALL_KEY] }, LABELS.smallKey], [...F2B, 'door', { any: [ootSwitch, SMALL_KEY] }, LABELS.smallKey]]],
    ])('%s', (_, s, expected) => {
        expect(ways(s)).toEqual(expected);
    });

    it('names what a route leaves out: MM 6 hearts, an OoT switch flag the save does not keep', () => {
        expect(doorPlan(mm(6), 0).unmodelled).toMatch(/heart containers/);
        expect(doorPlan(mm(4), 0).unmodelled).toBeUndefined();
        /* OoT keeps switch flags 0x00-0x1F: a lock on 0x20 needs the key alone; a switch door on
         * one has no condition */
        expect(ways(oot(11, 0x20))[0]?.[3]).toEqual(SMALL_KEY);
        expect(ways(oot(2, 0x20))[0]?.[3]).toBeUndefined();
        expect(doorPlan(oot(2, 0x20), 0).unmodelled).toMatch(/0x20 is not kept/);
    });

    it('refuses a type the games never put between two rooms', () => {
        expect(() => doorPlan(oot(4), 0)).toThrow(/Door_Shutter of type 4/);
        expect(() => doorPlan(oot(6), 0)).toThrow(/Door_Shutter of type 6/);
    });

    it("reads the actor id under its flag bits, in both games", () => {
        expect(ways(scene('mm', [door(0x2000 | MM, (4 << 7) | 0x3d)]))).toHaveLength(2);
        expect(ways(scene('oot', [door(0x2000 | OOT, (11 << 6) | 0x12)]))).toHaveLength(2);
    });
});

describe('En_Door', () => {
    const MM = DOOR_ACTORS.mm.enDoor;
    const OOT = DOOR_ACTORS.oot.enDoor;
    const free = [[...B2F, 'door', undefined, undefined], [...F2B, 'door', undefined, undefined]];

    it.each([
        ['OoT 0, opens', scene('oot', [door(OOT, 0 << 7)]), free],
        ['OoT 1, key-locked both ways', scene('oot', [door(OOT, (1 << 7) | 0x05)]), [[...B2F, 'door', { any: [ootSwitchSetBy(SCENE, 5), SMALL_KEY] }, LABELS.smallKey], [...F2B, 'door', { any: [ootSwitchSetBy(SCENE, 5), SMALL_KEY] }, LABELS.smallKey]]],
        ['OoT 2, opens', scene('oot', [door(OOT, 2 << 7)]), free],
        ['OoT 4, ajar: never', scene('oot', [door(OOT, 4 << 7)]), []],
        ['OoT 5, checkable: never', scene('oot', [door(OOT, 5 << 7)]), []],
        ['OoT 7, opens', scene('oot', [door(OOT, 7 << 7)]), free],
        ['MM 1, key-locked both ways (a 7-bit flag)', scene('mm', [door(MM, (1 << 7) | 0x45)]), [[...B2F, 'door', { any: [mmSwitchSetBy(SCENE, 0x45), SMALL_KEY] }, LABELS.smallKey], [...F2B, 'door', { any: [mmSwitchSetBy(SCENE, 0x45), SMALL_KEY] }, LABELS.smallKey]]],
        ['MM 0, by the day (left out)', scene('mm', [door(MM, 0 << 7)]), free],
        ['MM 5, by the schedule (left out)', scene('mm', [door(MM, 5 << 7)]), free],
    ])('%s', (_, s, expected) => {
        expect(ways(s)).toEqual(expected);
    });

    it("says MM's clock doors open only at times, and refuses an unknown type", () => {
        expect(doorPlan(scene('mm', [door(MM, 5 << 7)]), 0).unmodelled).toMatch(/certain times/);
        expect(() => doorPlan(scene('oot', [door(OOT, 6 << 7)]), 0)).toThrow(/En_Door of type 6/);
    });
});

describe('En_Holl: halls and holes', () => {
    const OOT = DOOR_ACTORS.oot.enHoll;
    const MM = DOOR_ACTORS.mm.enHoll;
    const walk = [[...B2F, 'walk', undefined, undefined], [...F2B, 'walk', undefined, undefined]];
    const drop = [[...F2B, 'drop', undefined, undefined]];

    it.each([
        ['OoT 0, a narrow hall', scene('oot', [door(OOT, 0 << 6)]), walk, 100],
        ['OoT 4, a hall', scene('oot', [door(OOT, 4 << 6)]), walk, 200],
        /* MM-07, OOT-11: a hole's front room is above it (sides[0] when the player is higher):
         * dropped through, never climbed by the data alone */
        ['OoT 2, a hole: down to the back room only', scene('oot', [door(OOT, 2 << 6)]), drop, 120],
        ['OoT 5, a covered hole: down to the back room only', scene('oot', [door(OOT, 5 << 6)]), drop, 120],
        ['OoT 1, the large hole: down to the back room only', scene('oot', [door(OOT, 1 << 6)]), drop, 500],
        ['OoT 3, the switch hall', scene('oot', [door(OOT, (3 << 6) | 7)]), [[...B2F, 'walk', ootSwitchSetBy(SCENE, 7), LABELS.switch], [...F2B, 'walk', ootSwitchSetBy(SCENE, 7), LABELS.switch]], 200],
        ['MM 0, a hall', scene('mm', [door(MM, 0 << 7)]), walk, 150],
        ['MM 0, a hall in Ikana Canyon', scene('mm', [door(MM, 0 << 7)], 'Z2_IKANA'), walk, 280],
        ['MM 2, a transparent hall', scene('mm', [door(MM, 2 << 7)]), walk, 200],
        ['MM 1, a hole: down to the back room only', scene('mm', [door(MM, 1 << 7)]), drop, 120],
        ['MM 3, a covered hole: down to the back room only', scene('mm', [door(MM, 3 << 7)]), drop, 120],
        ['MM 4, out of the scene', scene('mm', [door(MM, 4 << 7)]), [], 0],
    ])('%s', (_, s, expected, halfWidth) => {
        expect(ways(s)).toEqual(expected);
        expect(doorPlan(s, 0).halfWidth).toBe(halfWidth);
    });

    it("says a hole that could be climbed is only dropped through; OoT's large hole can't be", () => {
        expect(doorPlan(scene('mm', [door(MM, 1 << 7)]), 0).unmodelled).toMatch(/way back up/);
        expect(doorPlan(scene('oot', [door(OOT, 5 << 6)]), 0).unmodelled).toMatch(/way back up/);
        expect(doorPlan(scene('oot', [door(OOT, 1 << 6)]), 0).unmodelled).toBeUndefined();
    });
});

describe("MM's staircases", () => {
    const SPIRAL = DOOR_ACTORS.mm.doorSpiral;

    it('lead to the transition actor their params name, in its front room', () => {
        const up = door(SPIRAL, (1 << 10) | 0xbf, { front: 1, back: 1, x: 570, z: -720 });
        const down = door(SPIRAL, (0 << 10) | 0x3f, { front: 10, back: 10, x: 575, z: -715 });
        const s = scene('mm', [up, down]);
        expect(doorPlan(s, 0).crossings).toEqual([{ from: 1, to: 10, kind: 'teleport', dest: [575, -715] }]);
        expect(doorPlan(s, 1).crossings).toEqual([{ from: 10, to: 1, kind: 'teleport', dest: [570, -720] }]);
    });

    it('refuse one that names no transition actor', () => {
        const s = scene('mm', [door(SPIRAL, (5 << 10) | 0xbf, { front: 1, back: 1 })]);
        expect(() => doorPlan(s, 0)).toThrow(/names transition actor 5/);
    });
});

describe('doors with no way between two rooms', () => {
    it('have no crossing out of the scene or within one room', () => {
        const shutter = DOOR_ACTORS.mm.doorShutter;
        expect(ways(scene('mm', [door(shutter, 4 << 7, { back: null })]))).toEqual([]);
        expect(ways(scene('mm', [door(shutter, 4 << 7, { back: FRONT })]))).toEqual([]);
    });

    it('refuse an actor that is no door', () => {
        expect(() => doorPlan(scene('oot', [door(0x0123, 0)]), 0)).toThrow(/transition actor 0x123/);
    });
});

describe('doorYaw', () => {
    it.each([
        ['oot', 0x4000, Math.PI / 2],
        ['oot', -0x8000, -Math.PI],
        /* MM: whole degrees in bits 7-15, a cutscene id below */
        ['mm', (90 << 7) | 0x7f, Math.PI / 2],
        ['mm', -30849, (270 * Math.PI) / 180],
    ] as const)('%s %i', (game, rotY, rad) => {
        expect(doorYaw(game, rotY)).toBeCloseTo(rad);
    });
});
