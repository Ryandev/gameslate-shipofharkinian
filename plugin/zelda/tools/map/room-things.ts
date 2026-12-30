import type { Condition, RoomThing } from '@mabelguide/sdk';
import { clearCondition, DOOR_ACTORS, switchCondition, type DoorScene } from './door-rules.js';
import { roundTo } from './affine.js';
import { mmTurnOf, type ActorSpawn, type TransitionActor } from './scene-commands.js';

/*
 * The switches of each room and what they raise or open, for the chat (core CHAT-20): ids only, whose
 * words are the pack's (../../room-things.ts). Read from the decompilations, zeldaret/oot at 2c78bc78
 * and zeldaret/mm at c632c7af:
 *
 * - Obj_Switch (z_obj_switch.h, both games): type in params bits 0-2, subtype in 4-6, bit 7 frozen,
 *   the switch flag from bit 8 (six bits in OoT, seven in MM). Type 0 floor, 1 rusty floor (OoT's takes
 *   only the hammer's damage, 0x40000040; MM never uses it), 2 eye, 3 and 4 crystal, 5 MM's large
 *   floor switch (DynaPolyActor_IsHeavySwitchPressed: a Goron). Subtypes 2 and 3 of a floor switch
 *   hold only while something is on it, 3 with the flag the other way round. MM's bit 3 hides the
 *   switch until the Lens of Truth shows it.
 *   Stone Tower is built both ways up, so some floor switches hang from the ceiling (turned 180 about x),
 *   where nobody can stand on them.
 * - MM's Bg_Hakugin_Switch (z_bg_hakugin_switch.c), Snowhead's Goron switches: bits 0-2 are its row,
 *   bit 4 is set for what is a pillar's size, the switch flag is bits 8-14. Without bit 4 it is a
 *   yellow switch. With it, row 0 is a yellow switch and row 4 a green one (up while the flag is
 *   clear, and pounding sets it); row 1 the yellow pillar (up while it is set, and pounding clears it);
 *   row 2 a yellow block (up while it is set; bit 0 of its settings lets no pound reach it); row 3 the
 *   green block (up while it is set, for 480 frames, 24 s at 20 a second; pounding clears the flag).
 *   All are 180 high (1800 at a scale of 0.1). A pillar and a block move, so no height is said of one (the
 *   pack's `moves`).
 * - A yellow block beside a door on its own level stands in it while it is raised, whatever the door itself
 *   asks for: the door names it, and the pillar of its flag, which sinks it. A door with a lock of its own
 *   (a key, the boss key, hearts, the clock) isn't placed for it: that nothing stands in it would read as open.
 * - A door barred until a switch flag is set or a fight is won, from the room it is barred from (door-rules.ts).
 *
 * The room files are the plain game's, so a dungeon Master Quest lays out anew has none of it there.
 */

const OBJ_SWITCH = { oot: 0x012a, mm: 0x0093 } as const;
const MM_BG_HAKUGIN_SWITCH = 0x01e4;
const ACTOR_ID_MASK = 0x1fff;
const HELD = 2;
const HELD_INVERTED = 3;
/** a block this near a door (world units, on the ground) stands in its way */
const AT_DOOR = 150;
/** the height of a block: a door further up or down than this is another floor's */
const BLOCK_HEIGHT = 180;
/* the most the sdk takes of each */
const MAX_CHANGES = 8;
const MAX_BARS = 4;
const MAX_MOVERS = 4;

/** What a thing is, and what its flag does with the others of the room that share it. */
interface Found {
    kind: string;
    flag: number;
    /** `works` sets the flag, `undoes` clears it, `follows` only moves with it */
    part: 'works' | 'undoes' | 'follows';
    /** used while the flag is clear */
    inverted?: boolean;
    /** only the Lens of Truth shows it */
    isHidden?: boolean;
    /** a floor switch hanging from the ceiling */
    isOverhead?: boolean;
}

const FLOOR_KINDS: Record<number, string> = { [HELD]: 'held_floor_switch', [HELD_INVERTED]: 'held_floor_switch' };

/* MM keeps a turn in whole degrees unless the id's bit says the word is a setting */
const ROT_X_IS_A_SETTING = 0x4000;
const isUpsideDown = (a: ActorSpawn) => (a.id & ROT_X_IS_A_SETTING) === 0 && mmTurnOf(a.rotX) === 180;

function objSwitch(s: DoorScene, a: ActorSpawn): Found | undefined {
    const { params } = a;
    const type = params & 7;
    const subtype = (params >> 4) & 7;
    const isFrozen = ((params >> 7) & 1) === 1;
    const kinds: Record<number, string | undefined> = {
        0: FLOOR_KINDS[subtype] ?? 'floor_switch',
        1: s.game === 'oot' ? 'rusty_floor_switch' : undefined,
        2: isFrozen ? 'frozen_eye_switch' : 'eye_switch',
        3: 'crystal_switch',
        4: 'crystal_switch',
        5: s.game === 'mm' ? (subtype === HELD ? 'held_big_floor_switch' : 'big_floor_switch') : undefined,
    };
    const isOverhead = s.game === 'mm' && (type === 0 || type === 5) && isUpsideDown(a);
    const kind = isOverhead ? 'ceiling_switch' : kinds[type];
    if (kind === undefined) return undefined;
    return {
        kind,
        flag: (params >> 8) & (s.game === 'mm' ? 0x7f : 0x3f),
        part: 'works',
        inverted: (type === 0 || type === 5) && subtype === HELD_INVERTED,
        isHidden: s.game === 'mm' && ((params >> 3) & 1) === 1,
        isOverhead,
    };
}

const GORON_ROWS: Record<number, Pick<Found, 'kind' | 'part'>> = {
    0: { kind: 'yellow_goron_switch', part: 'works' },
    1: { kind: 'yellow_pillar', part: 'undoes' },
    2: { kind: 'yellow_block', part: 'follows' },
    3: { kind: 'green_block', part: 'follows' },
    4: { kind: 'green_goron_switch', part: 'works' },
};

function goronSwitch(params: number): Found {
    const isPillarSized = ((params >> 4) & 1) === 1;
    const row = GORON_ROWS[isPillarSized ? params & 7 : 0];
    if (!row) throw new Error(`a Bg_Hakugin_Switch of row ${params & 7}`);
    return { ...row, flag: (params >> 8) & 0x7f };
}

function found(s: DoorScene, a: ActorSpawn): Found | undefined {
    const id = a.id & ACTOR_ID_MASK;
    if (id === OBJ_SWITCH[s.game]) return objSwitch(s, a);
    if (s.game === 'mm' && id === MM_BG_HAKUGIN_SWITCH) return goronSwitch(a.params);
    return undefined;
}

type Place = Pick<ActorSpawn, 'x' | 'y' | 'z'>;
const worldOf = (p: Place): RoomThing['world'] => [roundTo(p.x, 1), roundTo(p.y, 1), roundTo(p.z, 1)];

interface Placed {
    thing: RoomThing;
    flag?: number;
    part: Found['part'];
    /** a switch the player can't see yet, or can't reach this way up */
    isOutOfReach?: boolean;
    /** the door it stands in while it is up, by its place in the scene's list */
    inDoor?: number;
}

/* the room's nearest door the block stands at, by its place in the scene's list; -1 for none */
function doorBeside(a: Place, s: DoorScene, room: number): number {
    const off = (d: TransitionActor) => Math.hypot(d.x - a.x, d.z - a.z);
    const { doorShutter, enDoor } = DOOR_ACTORS[s.game];
    /* the list also holds what only changes rooms (Snowhead's 0x100, an ice wall) */
    const isDoor = (d: TransitionActor) => [doorShutter, enDoor].some(id => id === (d.id & ACTOR_ID_MASK));
    const near = s.doors.filter(
        d =>
            isDoor(d) &&
            (d.front === room || d.back === room) &&
            off(d) < AT_DOOR &&
            Math.abs(d.y - a.y) < BLOCK_HEIGHT,
    );
    const [nearest] = near.sort((p, q) => off(p) - off(q));
    return nearest ? s.doors.indexOf(nearest) : -1;
}

function switchesIn(s: DoorScene, room: number, actors: readonly ActorSpawn[]): Placed[] {
    return actors.flatMap((a, i): Placed[] => {
        const it = found(s, a);
        if (!it) return [];
        const set = switchCondition(s, it.flag);
        const usedWhen: Condition | undefined = set && it.inverted ? { not: set } : set;
        const inDoor = it.kind === 'yellow_block' ? doorBeside(a, s, room) : -1;
        const kind = inDoor >= 0 ? 'yellow_door_block' : it.kind;
        const thing: RoomThing = {
            id: `sw_r${room}_${i}`,
            kind,
            room,
            world: worldOf(a),
            ...(usedWhen ? { usedWhen } : {}),
            /* known once it has been worked */
            ...(it.isHidden && usedWhen ? { revealWhen: usedWhen } : {}),
        };
        return [{ thing, flag: it.flag, part: it.part, isOutOfReach: it.isHidden || it.isOverhead, ...(inDoor >= 0 ? { inDoor } : {}) }];
    });
}

const doorId = (index: number, room: number) => `door_${index}_r${room}`;

/* What a door asks for from this room besides what stands in it (door-rules.ts): `other` is a lock of its
 * own, or no way through at all. */
type Ask = { kind: 'free' } | { kind: 'clear' } | { kind: 'switch'; flag: number } | { kind: 'other' };

function shutterAsk(mm: boolean, type: number, flag: number, isBack: boolean): Ask {
    /* the front room's type is swapped: 7, and MM's 6, wait there for that room's fight */
    if (!isBack && (type === 7 || (mm && type === 6))) return { kind: 'clear' };
    if (!isBack && type <= 3) return { kind: 'free' };
    if (type === 0) return { kind: 'free' };
    if (type === 1) return { kind: 'clear' };
    return type === 2 || type === 7 ? { kind: 'switch', flag } : { kind: 'other' };
}

function askOf(s: DoorScene, d: TransitionActor, room: number): Ask {
    const mm = s.game === 'mm';
    const id = d.id & ACTOR_ID_MASK;
    const flag = d.params & (mm ? 0x7f : 0x3f);
    if (id === DOOR_ACTORS[s.game].doorShutter)
        return shutterAsk(mm, mm ? (d.params >> 7) & 0x7 : (d.params >> 6) & 0xf, flag, d.back === room);
    /* OoT's 0, 2 and 7 just open; MM's go by the clock */
    const opens = id === DOOR_ACTORS[s.game].enDoor && !mm && [0, 2, 7].includes((d.params >> 7) & 0x7);
    return { kind: opens ? 'free' : 'other' };
}

const barredKind = (s: DoorScene, room: number, ask: Ask): Pick<RoomThing, 'kind' | 'usedWhen'> | undefined => {
    if (ask.kind === 'clear') return { kind: 'clear_door', usedWhen: clearCondition(s, room) };
    if (ask.kind !== 'switch') return undefined;
    const usedWhen = switchCondition(s, ask.flag);
    return { kind: 'barred_door', ...(usedWhen ? { usedWhen } : {}) };
};

/* the doors of a room that a switch or a fight bars from it */
function barredDoorsIn(s: DoorScene, room: number): Placed[] {
    return s.doors.flatMap((d, i): Placed[] => {
        if (d.back === null || d.front === null || d.front === d.back) return [];
        if (d.back !== room && d.front !== room) return [];
        const ask = askOf(s, d, room);
        const barred = barredKind(s, room, ask);
        if (!barred) return [];
        const thing = { id: doorId(i, room), room, world: worldOf(d), ...barred };
        return [{ thing, part: 'follows', ...(ask.kind === 'switch' ? { flag: ask.flag } : {}) }];
    });
}

/* what working it moves in the same room: a switch, all that shares its flag but other switches; a pillar,
 * the blocks that sink with it */
function changedBy(p: Placed, all: readonly Placed[]): string[] {
    if (p.part === 'follows') return [];
    return all
        .filter(o => o !== p && o.flag === p.flag && o.part !== 'works' && (p.part === 'works' || o.part === 'follows'))
        .map(o => o.thing.id)
        .slice(0, MAX_CHANGES);
}

/* each door a block stands in says so, with what sinks the block: on the door already placed for a bar of its
 * own, or on one placed for this */
function withBlockedDoors(s: DoorScene, room: number, all: readonly Placed[]): Placed[] {
    const out = [...all];
    for (const block of all) {
        const { inDoor } = block;
        const door = inDoor === undefined ? undefined : s.doors[inDoor];
        if (inDoor === undefined || !door || askOf(s, door, room).kind === 'other') continue;
        const until = all
            .filter(o => o.part === 'undoes' && o.flag === block.flag)
            .map(o => o.thing.id)
            .slice(0, MAX_MOVERS);
        const bar = { thing: block.thing.id, ...(until.length > 0 ? { until } : {}) };
        const id = doorId(inDoor, room);
        const at = out.findIndex(p => p.thing.id === id);
        const placed: Placed = out[at] ?? { thing: { id, kind: 'door', room, world: worldOf(door) }, part: 'follows' };
        const thing = { ...placed.thing, barredBy: [...(placed.thing.barredBy ?? []), bar].slice(0, MAX_BARS) };
        out.splice(at < 0 ? out.length : at, 1, { ...placed, thing });
    }
    return out;
}

/* a yellow switch with a pillar of its flag here is the one the pack says raises it */
function withPillarSwitches(all: readonly Placed[]): Placed[] {
    const raised = new Set(all.filter(p => p.part === 'undoes').map(p => p.flag));
    return all.map(p =>
        p.thing.kind === 'yellow_goron_switch' && raised.has(p.flag)
            ? { ...p, thing: { ...p.thing, kind: 'yellow_pillar_switch' } }
            : p,
    );
}

/* A door's flag is often set by something else than a switch (the Gibdos beneath the well, a web, a guard), or
 * from another room: only a switch in this room is said to open it, and none the player can't see (the Lens of
 * Truth) or reach. */
function withSwitchDoors(all: readonly Placed[]): Placed[] {
    const worked = new Set(all.filter(p => p.part === 'works' && !p.isOutOfReach).map(p => p.flag));
    return all.map(p =>
        p.thing.kind === 'barred_door' && worked.has(p.flag) ? { ...p, thing: { ...p.thing, kind: 'switch_door' } } : p,
    );
}

/** The things to use in each of these rooms; `when` holds for them all (the plain game's layout). */
export function roomThings(
    s: DoorScene,
    actors: ReadonlyMap<number, readonly ActorSpawn[]>,
    { rooms, when }: { rooms: readonly number[]; when?: Condition },
): RoomThing[] {
    return rooms.flatMap(room => {
        const switches = withPillarSwitches(switchesIn(s, room, actors.get(room) ?? []));
        const all = withBlockedDoors(s, room, withSwitchDoors([...switches, ...barredDoorsIn(s, room)]));
        return all.map(p => {
            const changes = changedBy(p, all);
            return { ...p.thing, ...(when ? { when } : {}), ...(changes.length > 0 ? { changes } : {}) };
        });
    });
}
