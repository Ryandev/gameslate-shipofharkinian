import type { NavGraph, NavLink } from '@gameslate/sdk';
import type { RoomGeom } from './geometry.js';
import { doorPlan, doorYaw } from './door-rules.js';
import type { Crossing, DoorScene } from './door-rules.js';

/*
 * A layer's walk graph (sdk NavGraph) for routing room to room: one area per room on the layer,
 * its floor outlines at its floor height, and a link for each way through a door between two of
 * the layer's rooms. A door to a room on another layer, or out of the scene, has no link: the
 * core routes within one layer's graph.
 */

/** A way through a door, placed: its opening's two ends (x, z). */
export interface PlacedCrossing extends Crossing {
    a: [number, number];
    b: [number, number];
}

/** Every way through every door of a scene, with each door's opening across its position. */
export function sceneCrossings(s: DoorScene): PlacedCrossing[] {
    return s.doors.flatMap((door, i) => {
        const plan = doorPlan(s, i);
        const yaw = doorYaw(s.game, door.rotY);
        /* the opening runs along the door's own x axis (Actor_WorldToActorCoords) */
        const dx = Math.cos(yaw) * plan.halfWidth;
        const dz = -Math.sin(yaw) * plan.halfWidth;
        const a: [number, number] = [door.x - dx, door.z - dz];
        const b: [number, number] = [door.x + dx, door.z + dz];
        return plan.crossings.map(c => ({ ...c, a, b }));
    });
}

/** The doors' conditions the routes leave out, for the README's Limitations and the tests. */
export function unmodelledDoors(s: DoorScene): string[] {
    return s.doors.flatMap((_, i) => doorPlan(s, i).unmodelled ?? []);
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/** A layer's graph and the room each of its areas is. */
export interface LayerNav {
    graph: NavGraph;
    /** area index → room number */
    rooms: number[];
}

/** One layer's graph: its rooms with floors, in room order, and the crossings between them. */
export function layerNavGraph(
    rooms: ReadonlyMap<number, RoomGeom>,
    layerRooms: readonly number[],
    crossings: readonly PlacedCrossing[],
): LayerNav {
    const floored = [...layerRooms].filter(r => rooms.has(r)).sort((x, y) => x - y);
    const areaOf = new Map(floored.map((r, i) => [r, i]));
    const areas = floored.map(r => {
        const room = rooms.get(r);
        if (!room) throw new Error(`room ${r} has no floor`);
        return { floor: room.medY, loops: room.loops.map(loop => loop.flat()) };
    });
    const links: NavLink[] = [];
    for (const c of crossings) {
        const from = areaOf.get(c.from);
        const to = areaOf.get(c.to);
        if (from === undefined || to === undefined) continue;
        links.push({
            from,
            to,
            a: [round1(c.a[0]), round1(c.a[1])],
            b: [round1(c.b[0]), round1(c.b[1])],
            kind: c.kind,
            ...(c.dest ? { dest: c.dest } : {}),
            ...(c.requires ? { requires: c.requires } : {}),
            ...(c.requiresLabel ? { requiresLabel: c.requiresLabel } : {}),
        });
    }
    return { graph: { schemaVersion: 1, areas, links }, rooms: floored };
}
