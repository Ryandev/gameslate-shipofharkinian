import { guardNotNull, type NavGraph, type NavLink } from '@mabelguide/sdk';
import { cellId } from '../../live.js';
import type { RoomGeom } from './geometry.js';
import { doorPlan, doorYaw } from './door-rules.js';
import type { Crossing, DoorScene } from './door-rules.js';
import { holeWays } from './holes.js';
import type { HoleScene } from './holes.js';

/*
 * Each layer's walk graph (sdk NavGraph) for routing room to room: one area per room on the layer,
 * its floor outlines at its floor height, and a link for each way through a door between two
 * rooms, in the graph of the floor it leaves from. A way to a room on another layer names that
 * layer (`toLayer`, sdk 0.4.9). A door out of the scene, or to a room with no floor, has no link.
 */

/** A way through a door, placed: its opening's two ends (x, z). */
export interface PlacedCrossing extends Crossing {
    a: [number, number];
    b: [number, number];
}

/** Every way through every door of a scene, with each door's opening across its position. */
export function sceneCrossings(s: DoorScene, inside: HoleScene): PlacedCrossing[] {
    return s.doors.flatMap((door, i) => {
        const plan = doorPlan(s, i);
        const yaw = doorYaw(s.game, door.rotY);
        /* the opening runs along the door's own x axis (Actor_WorldToActorCoords) */
        const dx = Math.cos(yaw) * plan.halfWidth;
        const dz = -Math.sin(yaw) * plan.halfWidth;
        const a: [number, number] = [door.x - dx, door.z - dz];
        const b: [number, number] = [door.x + dx, door.z + dz];
        return plan.crossings
            .flatMap(c => (c.kind === 'drop' ? holeWays(s, door, c, inside) : [c]))
            .map(c => ({ ...c, a, b }));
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

/** The graph of a map that hides rooms: each way through names the cell of the room it leaves, so the app
 * keeps its tag back with the room (the core's MAP-340). */
export function navInCells({ graph, rooms }: LayerNav): LayerNav {
    const links = graph.links.map(l => {
        const room = rooms[l.from];
        guardNotNull(room, `a way through leaves area ${l.from}, which is no room`);
        return { ...l, cell: cellId([room]) };
    });
    return { graph: { ...graph, links }, rooms };
}

/** A layer as the walk graphs see it: its map id and the rooms the map puts on it. */
export interface NavLayer {
    id: string;
    rooms: readonly number[];
}

interface AreaRef {
    layer: string;
    area: number;
}

/* where each floored room's area is: the layer it's on and its index there */
function areaIndex(rooms: ReadonlyMap<number, RoomGeom>, layers: readonly NavLayer[]): {
    floored: number[][];
    areaOf: Map<number, AreaRef>;
} {
    const areaOf = new Map<number, AreaRef>();
    const floored = layers.map(l => {
        const own = [...new Set(l.rooms)].filter(r => rooms.has(r)).sort((x, y) => x - y);
        own.forEach((r, area) => {
            const there = areaOf.get(r);
            if (there) throw new Error(`room ${r} is on floors ${there.layer} and ${l.id}`);
            areaOf.set(r, { layer: l.id, area });
        });
        return own;
    });
    return { floored, areaOf };
}

/** Every layer's graph, in the layers' order: its floored rooms in room order, and the crossings
 * that leave from them. */
export function sceneNavs(
    rooms: ReadonlyMap<number, RoomGeom>,
    layers: readonly NavLayer[],
    crossings: readonly PlacedCrossing[],
): LayerNav[] {
    const { floored, areaOf } = areaIndex(rooms, layers);
    return layers.map((layer, li) => {
        const own = floored[li] ?? [];
        const areas = own.map(r => {
            const room = rooms.get(r);
            if (!room) throw new Error(`room ${r} has no floor`);
            return { floor: room.medY, loops: room.loops.map(loop => loop.flat()) };
        });
        const links: NavLink[] = [];
        for (const c of crossings) {
            const from = areaOf.get(c.from);
            const to = areaOf.get(c.to);
            if (from?.layer !== layer.id || to === undefined) continue;
            links.push({
                from: from.area,
                to: to.area,
                ...(to.layer !== layer.id ? { toLayer: to.layer } : {}),
                a: [round1(c.a[0]), round1(c.a[1])],
                b: [round1(c.b[0]), round1(c.b[1])],
                kind: c.kind,
                ...(c.dest ? { dest: c.dest } : {}),
                ...(c.requires ? { requires: c.requires } : {}),
                ...(c.requiresLabel ? { requiresLabel: c.requiresLabel } : {}),
            });
        }
        return { graph: { schemaVersion: 1, areas, links }, rooms: own };
    });
}
