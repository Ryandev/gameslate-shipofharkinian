import { append, type MapLandmark } from '@gameslate/sdk';
import { cellId } from '../../live.js';
import { roundTo } from './affine.js';
import type { Collision, Vec3 } from './collision.js';
import { exitIndexOf } from './collision.js';
import { boxOf, placeOf, type Box, type DrawnRooms } from './floors.js';
import type { TransitionActor } from './scene-commands.js';

/** What an exit is called, when that's safe to say (absent: from the start), and when it's not there. */
export interface ExitName extends Pick<MapLandmark, 'revealWhen' | 'hiddenWhen'> {
    label: string;
    /** it leads back into the place itself, where two ways side by side lead apart: a tunnel's two mouths */
    within?: true;
    /** the place (our id) it leads to, by the game's own tables; undefined where they can't say one */
    leadsTo?: string | undefined;
}

/*
 * The core rings the way to Next by `leadsTo` (core #689). A core without the field reads a map all the
 * same and drops it, so it needs no newer `minSdk`; but maps built on such a core stay without it, so a
 * release with this goes out only after the core that knows the field. Once the sdk here has it,
 * `MapLandmark` does for this.
 */
export interface WayOutPin extends MapLandmark {
    leadsTo?: string;
}

export const leadingTo = (place: string | undefined): Pick<WayOutPin, 'leadsTo'> =>
    place === undefined ? {} : { leadsTo: place };

/** Where a way out's pin stands, and the cell of the rooms it is in, where they can be told. */
export type WayOutPlace = Pick<MapLandmark, 'world' | 'cell'>;

/* polygons of one exit nearer than this are one way out: a doorway is often cut in several */
const SAME_WAY_OUT = 100;

const mean = (points: readonly Vec3[], f: (p: Vec3) => number): number =>
    roundTo(points.reduce((s, p) => s + f(p), 0) / points.length, 1);

const gapBetween = (a: Box, b: Box): number => {
    const d = (k: keyof Vec3) => Math.max(a.min[k] - b.max[k], b.min[k] - a.max[k], 0);
    return Math.hypot(d('x'), d('y'), d('z'));
};

function polygonCorners(col: Collision, vertices: readonly number[]): Vec3[] {
    return vertices.map(v => {
        const at = col.vertices[v];
        if (!at) throw new Error('a polygon names a missing vertex');
        return at;
    });
}

const boxAround = (points: readonly Vec3[]): Box => {
    const box = boxOf(points);
    if (!box) throw new Error('a polygon has no corners');
    return box;
};

/* an exit's polygons as its separate ways out, each by its corners, in the polygons' order */
function waysOut(polygons: readonly Vec3[][]): Vec3[][] {
    let ways: Vec3[][] = [];
    for (const corners of polygons) {
        const near = (way: Vec3[]) => gapBetween(boxAround(way), boxAround(corners)) < SAME_WAY_OUT;
        const [first, ...others] = ways.filter(near);
        if (!first) {
            ways.push([...corners]);
            continue;
        }
        /* this one may join ways that were apart */
        for (const joined of [...others, corners]) append(first, joined);
        ways = ways.filter(w => !others.includes(w));
    }
    return ways;
}

/** What tells the room of a way out: what each room draws, and the doors, each naming its two rooms. */
export interface WayOutRooms {
    vertices: DrawnRooms['vertices'];
    doors: readonly Pick<TransitionActor, 'front' | 'back' | 'x' | 'y' | 'z'>[];
}

/* a boss's door stands this near the way out behind it; no other way out has a door as near */
const DOOR_REACH = 200;
const DOOR_STEP = 100;

/**
 * The rooms a way out is in: those that draw a corner of it, and the two of the one door beside it, so a
 * boss's door shows from the side Link comes to it by. None when neither tells: rooms' extents overlap, so
 * they don't say.
 */
export function roomsOfWayOut(corners: readonly Vec3[], { vertices, doors }: WayOutRooms): number[] {
    const drawing = [...vertices].filter(([, drawn]) => corners.some(p => drawn.has(placeOf(p)))).map(([room]) => room);
    const beside = doors.filter(d =>
        corners.some(p => Math.hypot(p.x - d.x, p.z - d.z) <= DOOR_REACH && Math.abs(p.y - d.y) <= DOOR_STEP),
    );
    const [door] = beside.length === 1 ? beside : [];
    const byDoor = [door?.front, door?.back].filter(r => typeof r === 'number');
    return [...new Set([...drawing, ...byDoor])].sort((a, b) => a - b);
}

/** Each exit's separate ways out, by their corners, in exit order. */
export function waysOutByExit(col: Collision): Array<[exit: number, ways: Vec3[][]]> {
    const polygons = new Map<number, Vec3[][]>();
    for (const p of col.polys) {
        const surface = col.surfaces[p.type];
        if (surface === undefined) throw new Error('a polygon names a missing surface type');
        const exit = exitIndexOf(surface);
        if (!exit) continue;
        const list = polygons.get(exit) ?? [];
        list.push(polygonCorners(col, p.vertices));
        polygons.set(exit, list);
    }
    return [...polygons].sort((a, b) => a[0] - b[0]).map(([exit, list]) => [exit, waysOut(list)]);
}

/**
 * One pin per way out the scene's collision holds (its polygons that load another scene), at the
 * mean of their corners. One exit can be in many places (every grotto's, the Lost Woods' wrong
 * turns): the first keeps the exit's own id. `exits` is the scene's exit list: collision exit n
 * leads to entrance exits[n - 1]. Each names the cell of the rooms it is in, where they can be told.
 * Two exits to one place that meet at a corner are one opening to Link (a path and the river beside it),
 * and have one pin, on the first.
 */
export function exitPins(
    col: Collision,
    exits: readonly number[],
    {
        nameOf,
        rooms,
        walked = () => true,
    }: {
        /** by where it leads, and where it is */
        nameOf: (entrance: number, at: WayOutPlace) => ExitName;
        rooms: WayOutRooms;
        walked?: (exit: number) => boolean;
    },
): WayOutPin[] {
    const pinned: Array<{ label: string; corners: ReadonlySet<string> }> = [];
    return waysOutByExit(col).flatMap(([exit, ways]) => {
        if (!walked(exit)) return [];
        const entrance = exits[exit - 1];
        if (entrance === undefined) throw new Error(`exit ${exit} is not in the exit list`);
        return ways.flatMap((pts, i): WayOutPin[] => {
            const inRooms = roomsOfWayOut(pts, rooms);
            const at: WayOutPlace = {
                world: [mean(pts, p => p.x), mean(pts, p => p.y), mean(pts, p => p.z)],
                ...(inRooms.length > 0 ? { cell: cellId(inRooms) } : {}),
            };
            const { label, within, revealWhen, hiddenWhen, leadsTo } = nameOf(entrance, at);
            const corners = new Set(pts.map(placeOf));
            if (!within && pinned.some(p => p.label === label && [...corners].some(c => p.corners.has(c)))) return [];
            pinned.push({ label, corners });
            return [
                {
                    id: i === 0 ? `ex_${exit}` : `ex_${exit}_${i + 1}`,
                    label,
                    kind: 'exit',
                    ...leadingTo(leadsTo),
                    ...(revealWhen ? { revealWhen } : { spoilerFree: true }),
                    ...(hiddenWhen ? { hiddenWhen } : {}),
                    ...at,
                },
            ];
        });
    });
}
