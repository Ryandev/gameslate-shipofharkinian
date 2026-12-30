import { encodeHeights, type FloorplanDrawingOutput } from '@mabelguide/sdk';
import { toU, toV } from './affine.js';
import type { Affine } from './affine.js';
import type { Vec3 } from './collision.js';
import type { Triangle } from './floors.js';
import type { Point } from './raster.js';

/*
 * A layer's floors with their heights, beside its drawing, so the app shades the ground by its height
 * relative to Link (the core's MAP-65 to MAP-92): the collision's own floor triangles, and a line
 * where a room's floor ends. On a map that hides rooms each names the cell of the room it belongs to
 * (MAP-109), so the app leaves out a hidden room's.
 */

/** The height difference where the grey stops changing, in world units: about the climb from one
 * stretch of a dungeon to the next (Link stands 44 as a child, 60 or so grown). */
export const HEIGHTS_REACH = 900;

/** Floors of one cell of the map; `cell` is left out where the map hides no rooms. */
export interface FloorGroup {
    cell?: string;
    floors: readonly Triangle[];
    /** floors under water: not shaded, so the water shows, but lined as the others are */
    beds?: readonly Triangle[];
}

export type Segment = readonly [Vec3, Vec3];

/* floor this near past a side, and this near its height, goes on: two pieces meet there */
const PAST_SIDE = 2;
const STEP = 10;

const areaOf = ([a, b, c]: Triangle): number => (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);

/** The floor's height at a spot, or undefined when the triangle isn't over it. */
export function heightAt(t: Triangle, x: number, z: number): number | undefined {
    const area = areaOf(t);
    if (area === 0) return undefined;
    const [a, b, c] = t;
    const wb = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / area;
    const wc = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / area;
    if (wb < 0 || wc < 0 || wb + wc > 1) return undefined;
    return a.y + wb * (b.y - a.y) + wc * (c.y - a.y);
}

/* the floors by the squares they reach, so a spot looks only at those near it */
function floorsNear(floors: readonly Triangle[], size: number): (x: number, z: number) => readonly Triangle[] {
    const squares = new Map<string, Triangle[]>();
    const at = (n: number) => Math.floor(n / size);
    for (const t of floors) {
        const [a, b, c] = t;
        for (let i = at(Math.min(a.x, b.x, c.x)); i <= at(Math.max(a.x, b.x, c.x)); i++) {
            for (let j = at(Math.min(a.z, b.z, c.z)); j <= at(Math.max(a.z, b.z, c.z)); j++) {
                const list = squares.get(`${i},${j}`);
                if (list) list.push(t);
                else squares.set(`${i},${j}`, [t]);
            }
        }
    }
    return (x, z) => squares.get(`${at(x)},${at(z)}`) ?? [];
}

const between = (a: Vec3, b: Vec3, share: number): Vec3 => ({
    x: a.x + share * (b.x - a.x),
    y: a.y + share * (b.y - a.y),
    z: a.z + share * (b.z - a.z),
});

/**
 * Where floors end: the sides only one triangle has, less the stretches (each about `stretch` long)
 * where another floor goes on past them at the same height, as where one long side meets several.
 * Only `of`'s own sides, when it is given: some of the floors.
 */
export function floorEnds(floors: readonly Triangle[], stretch: number, of = floors): Segment[] {
    const solid = [...new Set(floors)].filter(t => areaOf(t) !== 0);
    const corner = (p: Vec3) => `${p.x},${p.y},${p.z}`;
    const sideKey = (a: Vec3, b: Vec3) => [corner(a), corner(b)].sort().join('|');
    const sidesOf = ([a, b, c]: Triangle): Segment[] => [[a, b], [b, c], [c, a]];
    const count = new Map<string, number>();
    for (const [a, b] of solid.flatMap(sidesOf)) count.set(sideKey(a, b), (count.get(sideKey(a, b)) ?? 0) + 1);
    const near = floorsNear(solid, stretch * 4);
    const ends: Segment[] = [];
    const asked = new Set(of);
    for (const t of solid.filter(o => asked.has(o))) {
        const turn = Math.sign(areaOf(t));
        for (const [a, b] of sidesOf(t)) {
            if (count.get(sideKey(a, b)) !== 1) continue;
            const [dx, dz] = [b.x - a.x, b.z - a.z];
            const long = Math.hypot(dx, dz);
            /* off the side, away from the triangle */
            const [ox, oz] = [(turn * dz * PAST_SIDE) / long, (-turn * dx * PAST_SIDE) / long];
            const parts = Math.ceil(long / stretch);
            const goesOn = (i: number): boolean => {
                const p = between(a, b, (i + 0.5) / parts);
                const [x, z] = [p.x + ox, p.z + oz];
                return near(x, z).some(o => {
                    const y = o === t ? undefined : heightAt(o, x, z);
                    return y !== undefined && Math.abs(y - p.y) <= STEP;
                });
            };
            let from: number | undefined;
            for (let i = 0; i <= parts; i++) {
                const open = i < parts && !goesOn(i);
                if (open) from ??= i;
                else if (from !== undefined) {
                    ends.push([between(a, b, from / parts), between(a, b, i / parts)]);
                    from = undefined;
                }
            }
        }
    }
    return ends;
}

/** The tallest face whose line is drawn from the floor it stands on: a bed, a table or a block, about
 * twice Link's height. A higher ledge is another storey, and is drawn from its own. */
export const FACE_MAX = 130;

/* where along an end the floor under it is looked for */
const LOOKED_AT = [0.25, 0.5, 0.75];

/**
 * Each end's lowest height, or that of the next floor under it where that is no further down than
 * FACE_MAX: the foot of the face between the two.
 */
export function feetOf(floors: readonly Triangle[], ends: readonly Segment[], stretch: number): number[] {
    const near = floorsNear(floors, stretch * 4);
    return ends.map(([a, b]) => {
        const lowest = Math.min(a.y, b.y);
        const long = Math.hypot(b.x - a.x, b.z - a.z);
        if (long === 0) return lowest;
        const [ox, oz] = [((b.z - a.z) * PAST_SIDE) / long, (-(b.x - a.x) * PAST_SIDE) / long];
        const under = LOOKED_AT.map(share => between(a, b, share)).flatMap(p =>
            [1, -1].flatMap(way => {
                const [x, z] = [p.x + way * ox, p.z + way * oz];
                return near(x, z).flatMap(t => {
                    const y = heightAt(t, x, z);
                    return y === undefined || p.y - y <= STEP ? [] : [{ y, drop: p.y - y }];
                });
            }),
        );
        const next = under.reduce((least, u) => (u.drop < least.drop ? u : least), { y: lowest, drop: Infinity });
        return next.drop <= FACE_MAX ? Math.min(lowest, next.y) : lowest;
    });
}

/** The most a line climbs before the next one starts: less than the app's reach for a line near Link. */
export const CLIMB_MAX = 40;

/* a sloping end as lines one above the other, so only the stretch at Link's height is drawn, and not
 * the whole side of a hill he is level with one end of */
function byHeight([a, b]: Segment): Segment[] {
    const parts = Math.max(1, Math.ceil(Math.abs(b.y - a.y) / CLIMB_MAX));
    return Array.from({ length: parts }, (_, i): Segment => [between(a, b, i / parts), between(a, b, (i + 1) / parts)]);
}

const onMap = (affine: Affine, p: Vec3): Point => [toU(affine, p.x), toV(affine, p.z)];

/**
 * The heights file of a drawing framed by `affine`: x and y in the drawing's units, heights in the game's.
 * The app draws a line while Link is near its span, so furniture's reaches down to the floor it stands on.
 */
export function heightsOf(
    affine: Affine,
    groups: readonly FloorGroup[],
    stretch: number,
): NonNullable<FloorplanDrawingOutput['heights']> {
    const floors = groups.flatMap(g => g.floors.map(t => ({ cell: g.cell, t })));
    const ends = groups.flatMap(g => {
        const beds = g.beds ?? [];
        const all = [...g.floors, ...beds];
        /* the shore is an end of the dry floor, though the ground goes on under the water */
        const sides = [...floorEnds(g.floors, stretch), ...floorEnds(all, stretch, beds)].flatMap(byHeight);
        const feet = feetOf(all, sides, stretch);
        return sides.map((side, i) => ({ cell: g.cell, side, foot: feet[i] ?? Math.min(side[0].y, side[1].y) }));
    });
    const named = groups.some(g => g.cell !== undefined);
    return {
        data: encodeHeights({
            triangles: floors.map(({ t }) => t.flatMap(p => [...onMap(affine, p), p.y])),
            walls: ends.map(({ side: [a, b], foot }) => [
                ...onMap(affine, a),
                ...onMap(affine, b),
                foot,
                Math.max(a.y, b.y),
            ]),
            ...(named ? { triangleCells: floors.map(f => f.cell), wallCells: ends.map(e => e.cell) } : {}),
        }),
        reach: HEIGHTS_REACH,
    };
}
