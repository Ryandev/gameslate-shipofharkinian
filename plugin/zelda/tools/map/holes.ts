import { extent } from '@mabelguide/sdk';
import type { Condition } from '@mabelguide/sdk';
import { LABELS, switchCondition } from './door-rules.js';
import type { Crossing, DoorScene } from './door-rules.js';
import type { Collision } from './collision.js';
import { wallTypeOf } from './collision.js';
import type { ActorSpawn, TransitionActor } from './scene-commands.js';

/*
 * What the scene keeps at a hole between two rooms (OOT-59, MM-70): a wall the game marks as climbed
 * running up through it, a lift riding in it, or a thing over it until its switch flag is set. Read
 * from the actors' code in Ship of Harkinian 9.1.2 (z_bg_ydan_sp.c, z_bg_hidan_hrock.c,
 * z_bg_hidan_kowarerukabe.c, z_bg_mori_elevator.c, z_bg_jya_lift.c, z_bg_jya_1flift.c, z_bg_haka_megane.c,
 * z_obj_timeblock.c)
 * and 2 Ship 2 Harkinian at 99a989d (z_bg_ikana_bombwall.c, z_bg_ikninside.c, z_bg_f40_block.c).
 */

/* the wall types Link climbs: a ladder (its wall flag 1) and a climbing wall or vine (its wall flag 3),
 * z_bgcheck.c in both ports: D_80119D90 in Ocarina of Time's, sWallFlags in Majora's Mask's */
const LADDER = 2;
const CLIMBING_WALL = 4;
/* a hole's climb runs down its side: the actor stands mid-hole, a wall within this of it */
const CLIMB_REACH = 250;
/* Link gets on or off a climb this far from a floor (he jumps for it, or drops off its foot) */
const LEDGE = 160;
/* a wall is climbed on across a seam */
const SEAM = 10;
/* a cover or a lift stands at its hole */
const AT_HOLE = 200;

type Way = Pick<Crossing, 'requires' | 'requiresLabel'>;

/** What a scene has at its holes. */
export interface HoleScene {
    collision: Collision;
    actors: ReadonlyMap<number, readonly ActorSpawn[]>;
    /** the heights a room has floor at; none for a room without */
    floorHeights: (room: number) => readonly number[];
}

interface Point {
    x: number;
    y: number;
    z: number;
}

const across = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

/* the heights the climbed walls by a point run between, joined where they meet */
function climbsBy(col: Collision, at: Point): Array<[low: number, high: number]> {
    const spans = col.polys.flatMap((p): Array<[number, number]> => {
        const surface = col.surfaces[p.type];
        if (surface === undefined) throw new Error('a polygon names a missing surface type');
        const wall = wallTypeOf(surface);
        if (wall !== LADDER && wall !== CLIMBING_WALL) return [];
        const corners = p.vertices.flatMap(v => col.vertices[v] ?? []);
        if (!corners.some(c => across(c, at) <= CLIMB_REACH)) return [];
        const { min, max } = extent(corners.map(c => c.y), 'a climbed wall');
        return [[min, max]];
    });
    const joined: Array<[number, number]> = [];
    for (const [low, high] of spans.sort((a, b) => a[0] - b[0])) {
        const last = joined.at(-1);
        if (last && low <= last[1] + SEAM) last[1] = Math.max(last[1], high);
        else joined.push([low, high]);
    }
    return joined;
}

/** Whether a climbed wall runs up past the hole from a floor of the room below. */
export function isClimbed(col: Collision, hole: Point, floorsBelow: readonly number[]): boolean {
    return climbsBy(col, hole).some(
        ([low, high]) => high >= hole.y && floorsBelow.some(y => y >= low - LEDGE && y < hole.y),
    );
}

/** What an actor over a hole waits for: the switch flag that takes it away, and what that is to the player. */
interface Cover {
    /** undefined for one that covers no hole */
    flag: (params: number) => number | undefined;
    label: string;
}
const LOW6 = 0x3f;
const byHighBits = (params: number) => (params & 0xfe00) >> 9;

/* A false floor (Bg_Haka_Megane) is no cover: its mesh's polygons are marked for actors to pass through
 * (COLPOLY_IGNORE_ENTITY), so Link falls with the Lens of Truth or without. */
const COVERS: Record<DoorScene['game'], ReadonlyMap<number, Cover>> = {
    oot: new Map<number, Cover>([
        /* Bg_Ydan_Sp: a web, over a floor (type 0) or on a wall */
        [0x000f, { flag: p => (p >> 12 === 0 ? p & LOW6 : undefined), label: LABELS.web }],
        /* Bg_Hidan_Hrock: a pillar standing in the hole */
        [0x0041, { flag: p => p & LOW6, label: LABELS.pillar }],
        /* Bg_Hidan_Kowarerukabe: a cracked floor (type 0), or a wall */
        [0x00cf, { flag: p => ((p & 0xff) === 0 ? (p >> 8) & LOW6 : undefined), label: LABELS.cracked }],
        /* Bg_Jya_Lift: hangs in the hole, then stays down */
        [0x0157, { flag: p => p & LOW6, label: LABELS.lift }],
        /* Obj_Timeblock: a Song of Time block there from the start and gone for an adult once its flag is set
         * (bit 15, without bits 6 and 10), as the ones by a hole are; the other kinds go by other rules */
        [0x01d1, { flag: p => ((p & 0x8440) === 0x8000 ? p & LOW6 : undefined), label: LABELS.songBlock }],
    ]),
    mm: new Map<number, Cover>([
        /* Bg_Ikana_Bombwall: a cracked floor (bit 8), or a wall */
        [0x0255, { flag: p => ((p >> 8) & 1 ? p & 0x7f : undefined), label: LABELS.cracked }],
        /* Bg_Ikninside: a cracked roof */
        [0x0285, { flag: byHighBits, label: LABELS.cracked }],
        /* Bg_F40_Block: a block that slides off */
        [0x0245, { flag: byHighBits, label: LABELS.switch }],
    ]),
};

/* Bg_Mori_Elevator rides once the last Poe Sister's torch is lit again (POE_TORCH_FLAG); Bg_Jya_1flift
 * once its own flag is set, and for a child who comes back it stands still at the top */
const POE_TORCH_FLAG = 0x1c;
const ADULT: Condition = { flag: 'is_adult' };
type LiftNeed = (s: DoorScene, params: number) => Condition | undefined;
const OOT_LIFTS: ReadonlyMap<number, LiftNeed> = new Map<number, LiftNeed>([
    [0x0087, s => switchCondition(s, POE_TORCH_FLAG)],
    [
        0x018e,
        (s, params) => {
            const working = switchCondition(s, params & LOW6);
            return working ? { all: [working, ADULT] } : ADULT;
        },
    ],
]);

const ACTOR_ID_MASK = 0x1fff;

/** The actors of these rooms standing at a place, by id. */
function actorsAt(inside: Pick<HoleScene, 'actors'>, rooms: readonly number[], at: Point): ActorSpawn[] {
    return rooms
        .flatMap(r => inside.actors.get(r) ?? [])
        .filter(a => across(a, at) <= AT_HOLE)
        .map(a => ({ ...a, id: a.id & ACTOR_ID_MASK }));
}

/** What has to be out of the way before Link can go through a hole; nothing for an open one. */
export function coverOver(
    s: DoorScene,
    inside: Pick<HoleScene, 'actors'>,
    { rooms, at }: { rooms: readonly number[]; at: Point },
): Way {
    for (const actor of actorsAt(inside, rooms, at)) {
        const cover = COVERS[s.game].get(actor.id);
        const flag = cover?.flag(actor.params);
        const requires = flag === undefined ? undefined : switchCondition(s, flag);
        if (cover && requires) return { requires, requiresLabel: cover.label };
    }
    return {};
}

/** The ways through a hole, given the way down through it: with its cover, its lift or its climb. */
export function holeWays(s: DoorScene, hole: TransitionActor, down: Crossing, inside: HoleScene): Crossing[] {
    const rooms = [down.from, down.to];
    const up = { from: down.to, to: down.from };
    if (s.game === 'oot') {
        for (const actor of actorsAt(inside, rooms, hole)) {
            const requires = OOT_LIFTS.get(actor.id)?.(s, actor.params);
            if (!requires) continue;
            const ride = { kind: 'lift', requires, requiresLabel: LABELS.lift } as const;
            return [
                { ...down, ...ride },
                { ...up, ...ride },
            ];
        }
    }
    const cover = coverOver(s, inside, { rooms, at: hole });
    const climbed = isClimbed(inside.collision, hole, inside.floorHeights(down.to));
    return [{ ...down, ...cover }, ...(climbed ? [{ ...up, kind: 'walk', ...cover } as const] : [])];
}
