import { encodeHeights, type FloorplanDrawingOutput } from '@gameslate/sdk';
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
 */
export function floorEnds(floors: readonly Triangle[], stretch: number): Segment[] {
    const solid = [...new Set(floors)].filter(t => areaOf(t) !== 0);
    const corner = (p: Vec3) => `${p.x},${p.y},${p.z}`;
    const sideKey = (a: Vec3, b: Vec3) => [corner(a), corner(b)].sort().join('|');
    const sidesOf = ([a, b, c]: Triangle): Segment[] => [[a, b], [b, c], [c, a]];
    const count = new Map<string, number>();
    for (const [a, b] of solid.flatMap(sidesOf)) count.set(sideKey(a, b), (count.get(sideKey(a, b)) ?? 0) + 1);
    const near = floorsNear(solid, stretch * 4);
    const ends: Segment[] = [];
    for (const t of solid) {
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

const onMap = (affine: Affine, p: Vec3): Point => [toU(affine, p.x), toV(affine, p.z)];

/** The heights file of a drawing framed by `affine`: x and y in the drawing's units, heights in the game's. */
export function heightsOf(
    affine: Affine,
    groups: readonly FloorGroup[],
    stretch: number,
): NonNullable<FloorplanDrawingOutput['heights']> {
    const floors = groups.flatMap(g => g.floors.map(t => ({ cell: g.cell, t })));
    const ends = groups.flatMap(g => floorEnds(g.floors, stretch).map(side => ({ cell: g.cell, side })));
    const named = groups.some(g => g.cell !== undefined);
    return {
        data: encodeHeights({
            triangles: floors.map(({ t }) => t.flatMap(p => [...onMap(affine, p), p.y])),
            walls: ends.map(({ side: [a, b] }) => [
                ...onMap(affine, a),
                ...onMap(affine, b),
                Math.min(a.y, b.y),
                Math.max(a.y, b.y),
            ]),
            ...(named ? { triangleCells: floors.map(f => f.cell), wallCells: ends.map(e => e.cell) } : {}),
        }),
        reach: HEIGHTS_REACH,
    };
}
