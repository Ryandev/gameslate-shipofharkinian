import type { Condition, NavLink } from '@mabelguide/sdk';
import type { ZeldaGame } from '../icons.js';
import {
    mmRoomClearedBy,
    mmSwitchSetBy,
    MM_SWITCH_FLAGS,
    OOT_SAVED_SWITCH_FLAGS,
    ootRoomClearedBy,
    ootSwitchSetBy,
} from '../../live.js';
import type { TransitionActor } from './scene-commands.js';

/*
 * How each door between two rooms (a transition actor) is crossed, and what it needs, as the games
 * decide it. Read from the decompilations, zeldaret/oot at 2c78bc78 and zeldaret/mm at c632c7af:
 *
 * - Door_Shutter (OoT z_door_shutter.c DoorShutter_SetupDoor, MM func_808A0900 and
 *   DoorShutter_SetupDoor): the actor's room is the room the player is in. In the front room
 *   (sides[0]) its type is swapped for a plain one (a boss door for an unopenable one; a
 *   switch-and-clear door for a clear one, of that room), so a type's own condition holds only
 *   from the back room (sides[1]) into the front. A key-locked type is never swapped: it needs its
 *   switch flag set (unlocked once) or a small key (dungeonKeys[mapIndex] > 0), from either side;
 *   a boss door its switch flag or the boss key (CHECK_DUNGEON_ITEM(DUNGEON_BOSS_KEY, mapIndex)).
 * - En_Door (z_en_door.c): a locked door needs its switch flag or a small key, from either side
 *   (EnDoor_SetupType, EnDoor_Idle); an ajar or a checkable one never opens; the rest just open.
 *   MM's day, night and schedule doors open by the clock, which a route doesn't model.
 * - En_Holl (z_en_holl.c): a loading hall, walked through either way, except OoT's switch hall
 *   (EnHoll_HorizontalBgCoverSwitchFlag: open once its switch flag is set); or a loading hole, whose
 *   front room is the one above it (OoT EnHoll_VerticalBgCover and _VerticalInvisible, MM
 *   EnHoll_VerticalIdle and _VerticalBgCoverIdle load sides[0] when the player is higher), dropped
 *   through into the back room. OoT's large hole loads only sides[1]
 *   (EnHoll_VerticalDownBgCoverLarge); the others are gone back up where the scene has a way
 *   (`holeWays`, holes.ts).
 * - MM's Door_Spiral (z_door_spiral.c, z_player.c): a staircase that puts the player at another
 *   transition actor, the one its params name (params >> 10), in that one's front room.
 *
 * A switch flag counts only where the live state streams it: OoT's saved flags (below 0x20), MM's
 * current scene's. The opening's half-width is the door's own reach: |x| < 20 for En_Door and the
 * shutters' rangeSides 20, the halls' half-widths and the holes' radii.
 */

/** One way through a door, between rooms, before it is placed on a layer. */
export interface Crossing {
    from: number;
    to: number;
    kind: NavLink['kind'];
    requires?: Condition;
    requiresLabel?: string;
    /** a staircase: where it puts the player (x, z) */
    dest?: [number, number];
}

/** A door's ways through, how wide it is, and what a route can't tell about it. */
export interface DoorPlan {
    crossings: Crossing[];
    halfWidth: number;
    /** a condition the game checks that the route leaves out (README, Limitations) */
    unmodelled?: string;
}

export interface DoorScene {
    game: ZeldaGame;
    /** the game's scene number, which names the scene's flags */
    sceneNum: number;
    sceneKey: string;
    /** every transition actor of the scene, in list order (a staircase names another by index) */
    doors: readonly TransitionActor[];
}

/** The actor ids that are transition actors in each game (actor_table.h). */
export const DOOR_ACTORS = {
    oot: { enDoor: 0x0009, enHoll: 0x0023, doorShutter: 0x002e },
    mm: { enDoor: 0x0005, enHoll: 0x0018, doorShutter: 0x001e, doorSpiral: 0x0100 },
} as const;

/* a transition actor's id may carry flag bits above the actor id: both games' Actor_SpawnTransitionActors
 * mask them off */
const ACTOR_ID_MASK = 0x1fff;
const DOOR_HALF_WIDTH = 20;
const OOT_HALL_HALF_WIDTH = 200;
const OOT_NARROW_HALL_HALF_WIDTH = 100;
const OOT_DOWN_HOLE_RADIUS = 500;
const HOLE_RADIUS = 120;
const MM_HALL_HALF_WIDTH = 150;
const MM_IKANA_HALL_HALF_WIDTH = 280;
const MM_TRANSPARENT_HALL_HALF_WIDTH = 200;
const MM_IKANA_CANYON = 'Z2_IKANA';
/* MM Door_Spiral: the transition actor it leads to */
const SPIRAL_DEST_SHIFT = 10;

const SMALL_KEY: Condition = { counter: 'smallKeys', gte: 1 };
const BOSS_KEY: Condition = { flag: 'has_boss_key' };
export const LABELS = {
    smallKey: 'a small key',
    bossKey: 'the boss key',
    switch: 'the switch that opens it',
    /* true of a Deku Scrub too, whom the Map shows as a person: the door waits for all the game counts (Flags_GetClear) */
    clear: 'everything in the room beaten',
    web: 'the web over it broken',
    pillar: 'the pillar over it knocked down',
    cracked: 'the cracked floor over it broken',
    lift: 'the lift working',
    songBlock: 'the Song of Time played to move the block',
} as const;

/** The door's switch flag as a condition, or undefined when the live state doesn't stream it. */
export function switchCondition(s: DoorScene, flag: number): Condition | undefined {
    if (s.game === 'oot') return flag < OOT_SAVED_SWITCH_FLAGS ? ootSwitchSetBy(s.sceneNum, flag) : undefined;
    if (flag >= MM_SWITCH_FLAGS) throw new Error(`MM switch flag 0x${flag.toString(16)}`);
    return mmSwitchSetBy(s.sceneNum, flag);
}

/** A room's enemies all beaten, as a condition. */
export const clearCondition = (s: DoorScene, room: number): Condition =>
    s.game === 'oot' ? ootRoomClearedBy(s.sceneNum, room) : mmRoomClearedBy(s.sceneNum, room);

/** What a locked door needs: unlocked once (its switch flag), or the key. */
export function lockCondition(s: DoorScene, flag: number, key: Condition): Condition {
    const unlocked = switchCondition(s, flag);
    return unlocked ? { any: [unlocked, key] } : key;
}

/** What one way through needs: nothing, a condition, or no way at all (null). */
type Need = { requires: Condition; requiresLabel: string } | 'free' | 'never';

interface Rule {
    /** from the back room (sides[1]) into the front (sides[0]) */
    forward: Need;
    /** from the front room into the back */
    back: Need;
    kind: NavLink['kind'];
    halfWidth: number;
    unmodelled?: string;
}

interface Ctx {
    s: DoorScene;
    door: TransitionActor;
    front: number;
    back: number;
}

const free = (kind: NavLink['kind'], halfWidth: number, unmodelled?: string): Rule => ({
    forward: 'free',
    back: 'free',
    kind,
    halfWidth,
    ...(unmodelled ? { unmodelled } : {}),
});

const needs = (requires: Condition, requiresLabel: string): Need => ({ requires, requiresLabel });

/* a switch-barred way: its switch flag, or no condition where the state doesn't stream it */
function switchNeed(c: Ctx, flag: number): { need: Need; unmodelled?: string } {
    const cond = switchCondition(c.s, flag);
    return cond
        ? { need: needs(cond, LABELS.switch) }
        : { need: 'free', unmodelled: `switch flag 0x${flag.toString(16)} is not kept in the save` };
}

function shutterRule(c: Ctx, type: number, flag: number, game: ZeldaGame): Rule {
    const clearBack = needs(clearCondition(c.s, c.back), LABELS.clear);
    const clearFront = needs(clearCondition(c.s, c.front), LABELS.clear);
    const key = needs(lockCondition(c.s, flag, SMALL_KEY), LABELS.smallKey);
    const boss = needs(lockCondition(c.s, flag, BOSS_KEY), LABELS.bossKey);
    const sw = switchNeed(c, flag);
    const rule = (forward: Need, back: Need, unmodelled?: string): Rule => ({
        forward,
        back,
        kind: 'door',
        halfWidth: DOOR_HALF_WIDTH,
        ...(unmodelled ? { unmodelled } : {}),
    });
    /* OoT's DoorShutterType and MM's DOORSHUTTER_TYPE_* share 0-3, 5 and 7; the key-locked type
     * is OoT's 11 and MM's 4; MM's 6 asks for heart containers from the back */
    const keyType = game === 'oot' ? 11 : 4;
    if (type === 0) return rule('free', 'free');
    if (type === 1) return rule(clearBack, 'free');
    if (type === 2) return rule(sw.need, 'free', sw.unmodelled);
    if (type === 3) return rule('never', 'free');
    if (type === 5) return rule(boss, 'never');
    if (type === 7) return rule(sw.need, clearFront, sw.unmodelled);
    if (type === keyType) return rule(key, key);
    if (game === 'mm' && type === 6) return rule('free', clearFront, 'opens from the back only with enough heart containers');
    throw new Error(`a Door_Shutter of type ${type} between rooms ${c.back} and ${c.front}`);
}

function enDoorRule(c: Ctx, type: number, flag: number, game: ZeldaGame): Rule | null {
    const LOCKED = 1;
    const AJAR = 4;
    if (type === LOCKED) {
        const key = needs(lockCondition(c.s, flag, SMALL_KEY), LABELS.smallKey);
        return { forward: key, back: key, kind: 'door', halfWidth: DOOR_HALF_WIDTH };
    }
    if (type === AJAR) return null;
    if (game === 'oot') {
        /* DOOR_ROOMLOAD, DOOR_ROOMLOAD2, DOOR_ROOMLOAD7; DOOR_CHECKABLE never opens */
        if (type === 0 || type === 2 || type === 7) return free('door', DOOR_HALF_WIDTH);
        if (type === 5) return null;
    } else {
        /* ENDOOR_TYPE_WHOLE_DAY, _DAY, _NIGHT and _SCHEDULE open by the clock */
        if (type === 0 || type === 2 || type === 3 || type === 5)
            return free('door', DOOR_HALF_WIDTH, 'opens only at certain times');
    }
    throw new Error(`an En_Door of type ${type} between rooms ${c.back} and ${c.front}`);
}

/* a loading hole: from the room above (the front) down into the back room only */
const hole = (halfWidth: number): Rule => ({ forward: 'never', back: 'free', kind: 'drop', halfWidth });

function ootHollRule(c: Ctx, type: number, flag: number): Rule {
    if (type === 0 || type === 6) return free('walk', OOT_NARROW_HALL_HALF_WIDTH);
    if (type === 4) return free('walk', OOT_HALL_HALF_WIDTH);
    if (type === 2 || type === 5) return hole(HOLE_RADIUS);
    if (type === 1) return hole(OOT_DOWN_HOLE_RADIUS);
    if (type === 3) {
        const sw = switchNeed(c, flag);
        return {
            forward: sw.need,
            back: sw.need,
            kind: 'walk',
            halfWidth: OOT_HALL_HALF_WIDTH,
            ...(sw.unmodelled ? { unmodelled: sw.unmodelled } : {}),
        };
    }
    throw new Error(`an En_Holl of type ${type} between rooms ${c.back} and ${c.front}`);
}

function mmHollRule(c: Ctx, type: number): Rule | null {
    if (type === 0)
        return free('walk', c.s.sceneKey === MM_IKANA_CANYON ? MM_IKANA_HALL_HALF_WIDTH : MM_HALL_HALF_WIDTH);
    if (type === 2) return free('walk', MM_TRANSPARENT_HALL_HALF_WIDTH);
    if (type === 1 || type === 3) return hole(HOLE_RADIUS);
    /* EN_HOLL_TYPE_SCENE_CHANGER: out of the scene */
    if (type === 4) return null;
    throw new Error(`an En_Holl of type ${type} between rooms ${c.back} and ${c.front}`);
}

function ruleFor(c: Ctx): Rule | null {
    const { game } = c.s;
    const p = c.door.params;
    const id = c.door.id & ACTOR_ID_MASK;
    if (game === 'oot') {
        const ids = DOOR_ACTORS.oot;
        if (id === ids.doorShutter) return shutterRule(c, (p >> 6) & 0xf, p & 0x3f, game);
        if (id === ids.enDoor) return enDoorRule(c, (p >> 7) & 0x7, p & 0x3f, game);
        if (id === ids.enHoll) return ootHollRule(c, (p >> 6) & 0x7, p & 0x3f);
    } else {
        const ids = DOOR_ACTORS.mm;
        if (id === ids.doorShutter) return shutterRule(c, (p >> 7) & 0x7, p & 0x7f, game);
        if (id === ids.enDoor) return enDoorRule(c, (p >> 7) & 0x7, p & 0x7f, game);
        if (id === ids.enHoll) return mmHollRule(c, (p >> 7) & 0x7);
    }
    throw new Error(`transition actor 0x${c.door.id.toString(16)} between rooms ${c.back} and ${c.front}`);
}

/* MM's staircase: to the transition actor its params name, in that one's front room */
function spiralPlan(s: DoorScene, door: TransitionActor): DoorPlan {
    const dest = s.doors[door.params >> SPIRAL_DEST_SHIFT];
    if (!dest || dest.front === null)
        throw new Error(`a Door_Spiral names transition actor ${door.params >> SPIRAL_DEST_SHIFT}`);
    if (door.front === null || dest.front === door.front) return { crossings: [], halfWidth: 0 };
    return {
        crossings: [{ from: door.front, to: dest.front, kind: 'teleport', dest: [dest.x, dest.z] }],
        halfWidth: 0,
    };
}

const isSpiral = (s: DoorScene, door: TransitionActor) =>
    s.game === 'mm' && (door.id & ACTOR_ID_MASK) === DOOR_ACTORS.mm.doorSpiral;

function crossing(from: number, to: number, kind: NavLink['kind'], need: Need): Crossing[] {
    if (need === 'never') return [];
    return [{ from, to, kind, ...(need === 'free' ? {} : need) }];
}

/**
 * The ways through one transition actor between two rooms. A door out of the scene, or within one
 * room, has none (MM's staircases excepted, which lead to another actor's room).
 */
export function doorPlan(s: DoorScene, index: number): DoorPlan {
    const door = s.doors[index];
    if (!door) throw new Error(`no transition actor ${index}`);
    if (isSpiral(s, door)) return spiralPlan(s, door);
    const { front, back } = door;
    if (front === null || back === null || front === back) return { crossings: [], halfWidth: 0 };
    const rule = ruleFor({ s, door, front, back });
    if (!rule) return { crossings: [], halfWidth: 0 };
    return {
        crossings: [
            ...crossing(back, front, rule.kind, rule.forward),
            ...crossing(front, back, rule.kind, rule.back),
        ],
        halfWidth: rule.halfWidth,
        ...(rule.unmodelled ? { unmodelled: rule.unmodelled } : {}),
    };
}

/** The door's facing in radians: OoT stores a binary angle, MM whole degrees in bits 7-15. */
export function doorYaw(game: ZeldaGame, rotY: number): number {
    const BINANG_TURN = 0x10000;
    const DEGREE_SHIFT = 7;
    const DEGREE_MASK = 0x1ff;
    return game === 'oot'
        ? (rotY / BINANG_TURN) * 2 * Math.PI
        : (((rotY >> DEGREE_SHIFT) & DEGREE_MASK) * Math.PI) / 180;
}
