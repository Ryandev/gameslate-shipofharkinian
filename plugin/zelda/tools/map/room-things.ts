import type { Condition, RoomThing } from '@gameslate/sdk';
import { clearCondition, DOOR_ACTORS, switchCondition, type DoorScene } from './door-rules.js';
import { roundTo } from './affine.js';
import { MM_ACTOR_ID_MASK, type ActorSpawn, type TransitionActor } from './scene-commands.js';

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
 * - MM's Bg_Hakugin_Switch (z_bg_hakugin_switch.c), Snowhead's Goron switches: bits 0-2 are its row,
 *   bit 4 is set for what is a pillar's size, the switch flag is bits 8-14. Without bit 4 it is a
 *   yellow switch. With it, row 0 is a yellow switch and row 4 a green one (up while the flag is
 *   clear, and pounding sets it); row 1 the yellow pillar (up while it is set, and pounding clears it);
 *   row 2 a yellow block (up while it is set; bit 0 of its settings lets no pound reach it); row 3 the
 *   green block (up while it is set, for 480 frames, 24 s at 20 a second; pounding clears the flag).
 *   All are 180 high (1800 at a scale of 0.1) and stand 60 into the ground when a pillar is raised
 *   (row 1's -60), so its top, where it is pounded, is 120 above its own place.
 * - A yellow block beside a door stands in it while it is raised, whatever the door itself asks for: the
 *   door names it, and the pillar of its flag, which sinks it.
 * - A door barred by a switch or by a fight, from the room it is barred from (door-rules.ts).
 */

const OBJ_SWITCH = { oot: 0x012a, mm: 0x0093 } as const;
const MM_BG_HAKUGIN_SWITCH = 0x01e4;
const OOT_ACTOR_ID_MASK = 0x1fff;
const HELD = 2;
const HELD_INVERTED = 3;
/** a block this near a door (world units, on the ground) stands in its way */
const AT_DOOR = 150;
const MAX_CHANGES = 8;
const RAISED_PILLAR_TOP = 180 - 60;

/** What a thing is, and what its flag does with the others of the room that share it. */
interface Found {
    kind: string;
    flag: number;
    /** `works` sets the flag, `undoes` clears it, `follows` only moves with it */
    part: 'works' | 'undoes' | 'follows';
    /** used while the flag is clear */
    inverted?: boolean;
    /** how far over its own place it is used */
    above?: number;
    /** only the Lens of Truth shows it */
    isHidden?: boolean;
}

const FLOOR_KINDS: Record<number, string> = { [HELD]: 'held_floor_switch', [HELD_INVERTED]: 'held_floor_switch' };

function objSwitch(s: DoorScene, params: number): Found | undefined {
    const type = params & 7;
    const subtype = (params >> 4) & 7;
    const isFrozen = ((params >> 7) & 1) === 1;
    const kinds: Record<number, string | undefined> = {
        0: FLOOR_KINDS[subtype] ?? 'floor_switch',
        1: s.game === 'oot' ? 'rusty_floor_switch' : undefined,
        2: isFrozen ? 'frozen_eye_switch' : 'eye_switch',
        3: 'crystal_switch',
        4: 'crystal_switch',
        5: s.game === 'mm' ? 'big_floor_switch' : undefined,
    };
    const kind = kinds[type];
    if (kind === undefined) return undefined;
    return {
        kind,
        flag: (params >> 8) & (s.game === 'mm' ? 0x7f : 0x3f),
        part: 'works',
        inverted: (type === 0 || type === 5) && subtype === HELD_INVERTED,
        isHidden: s.game === 'mm' && ((params >> 3) & 1) === 1,
    };
}

const GORON_ROWS: Record<number, Pick<Found, 'kind' | 'part' | 'above'>> = {
    0: { kind: 'yellow_goron_switch', part: 'works' },
    1: { kind: 'yellow_pillar', part: 'undoes', above: RAISED_PILLAR_TOP },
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
    const id = a.id & (s.game === 'mm' ? MM_ACTOR_ID_MASK : OOT_ACTOR_ID_MASK);
    if (id === OBJ_SWITCH[s.game]) return objSwitch(s, a.params);
    if (s.game === 'mm' && id === MM_BG_HAKUGIN_SWITCH) return goronSwitch(a.params);
    return undefined;
}

type Place = Pick<ActorSpawn, 'x' | 'y' | 'z'>;
const worldOf = (p: Place): RoomThing['world'] => [roundTo(p.x, 1), roundTo(p.y, 1), roundTo(p.z, 1)];

interface Placed {
    thing: RoomThing;
    flag?: number;
    part: Found['part'];
    /** the door it stands in while it is up, by its place in the scene's list */
    inDoor?: number;
}

/* the room's nearest door the block stands at, by its place in the scene's list; -1 for none */
function doorBeside(a: Place, doors: readonly TransitionActor[], room: number): number {
    const off = (d: TransitionActor) => Math.hypot(d.x - a.x, d.z - a.z);
    const near = doors.filter(d => (d.front === room || d.back === room) && off(d) < AT_DOOR);
    const [nearest] = near.sort((p, q) => off(p) - off(q));
    return nearest ? doors.indexOf(nearest) : -1;
}

function switchesIn(s: DoorScene, room: number, actors: readonly ActorSpawn[]): Placed[] {
    return actors.flatMap((a, i): Placed[] => {
        const it = found(s, a);
        if (!it) return [];
        const set = switchCondition(s, it.flag);
        const usedWhen: Condition | undefined = set && it.inverted ? { not: set } : set;
        const inDoor = it.kind === 'yellow_block' ? doorBeside(a, s.doors, room) : -1;
        const kind = inDoor >= 0 ? 'yellow_door_block' : it.kind;
        const thing: RoomThing = {
            id: `sw_r${room}_${i}`,
            kind,
            room,
            world: worldOf({ ...a, y: a.y + (it.above ?? 0) }),
            ...(usedWhen ? { usedWhen } : {}),
            /* known once it has been worked */
            ...(it.isHidden && usedWhen ? { revealWhen: usedWhen } : {}),
        };
        return [{ thing, flag: it.flag, part: it.part, ...(inDoor >= 0 ? { inDoor } : {}) }];
    });
}

const doorId = (index: number, room: number) => `door_${index}_r${room}`;

/* a shutter is barred only from its back room into its front one (door-rules.ts) */
function barredDoorsIn(s: DoorScene, room: number): Placed[] {
    const mm = s.game === 'mm';
    return s.doors.flatMap((d, i): Placed[] => {
        if (d.back !== room || d.front === null || d.front === room) return [];
        if ((d.id & OOT_ACTOR_ID_MASK) !== DOOR_ACTORS[s.game].doorShutter) return [];
        const type = mm ? (d.params >> 7) & 0x7 : (d.params >> 6) & 0xf;
        const flag = d.params & (mm ? 0x7f : 0x3f);
        const base = { id: doorId(i, room), room, world: worldOf(d) };
        if (type === 1)
            return [{ thing: { ...base, kind: 'clear_door', usedWhen: clearCondition(s, room) }, part: 'follows' }];
        if (type !== 2 && type !== 7) return [];
        const usedWhen = switchCondition(s, flag);
        return [{ thing: { ...base, kind: 'switch_door', ...(usedWhen ? { usedWhen } : {}) }, flag, part: 'follows' }];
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
        if (inDoor === undefined || !door) continue;
        const until = all.filter(o => o.part === 'undoes' && o.flag === block.flag).map(o => o.thing.id);
        const bar = { thing: block.thing.id, ...(until.length > 0 ? { until } : {}) };
        const id = doorId(inDoor, room);
        const at = out.findIndex(p => p.thing.id === id);
        const placed: Placed = out[at] ?? { thing: { id, kind: 'door', room, world: worldOf(door) }, part: 'follows' };
        const thing = { ...placed.thing, barredBy: [...(placed.thing.barredBy ?? []), bar] };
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

/** The things to use in each of these rooms. */
export function roomThings(
    s: DoorScene,
    actors: ReadonlyMap<number, readonly ActorSpawn[]>,
    rooms: readonly number[],
): RoomThing[] {
    return rooms.flatMap(room => {
        const all = withBlockedDoors(s, room, [
            ...withPillarSwitches(switchesIn(s, room, actors.get(room) ?? [])),
            ...barredDoorsIn(s, room),
        ]);
        return all.map(p => {
            const changes = changedBy(p, all);
            return { ...p.thing, ...(changes.length > 0 ? { changes } : {}) };
        });
    });
}
