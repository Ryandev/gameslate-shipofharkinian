import { extent } from '@mabelguide/sdk';
import type { Collision, CollisionPoly, Vec3 } from './map/collision.js';
import { exitIndexOf } from './map/collision.js';
import { boxOf, cornersOf, floorPolys, placeOf, type Box, type Triangle } from './map/floors.js';
import type { SceneData } from './map/scene-data.js';
import type { Corners } from './painted-view.js';
import type { SceneTriangle } from './scene.js';
import { joined, type SceneGrid } from './scene-grid.js';

/*
 * Which of a scene's floors are ground, and what the game draws on them. Collision also holds floors
 * nobody can be on: the lid over a cutscene's shaft, the tops of the walls round a place not entered
 * here. They're told by all four: the game draws nothing on them, nothing stands or starts there (in the
 * setups played) and no way out is on them, nobody could step, jump or climb there from any other floor,
 * and they are dead level or pitched like a roof. Rolling ground was shaped for feet: a fight may lift
 * the player there, as Twinmold's does a giant Link, and draw it with the boss.
 */

/** A drawn slope is coarser than its collision: this far apart they are one. */
const SLOPE_SLACK = 150;
const LEVEL_SLACK = 20;
const LEVEL_NORMAL_Y = 0.98;
/** a floor with less than this share drawn is undrawn */
const DRAWN_SHARE = 0.2;
/** farther than Link jumps, and higher than he climbs */
const JUMP = 150;
const CLIMB = 100;
/** how far below and above a thing's own place its floor may lie */
const STANDS_BELOW = 150;
const STANDS_ABOVE = 40;

const normalYOf = ([a, b, c]: Corners): number => {
    const nx = (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y);
    const ny = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
    const nz = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    return ny / Math.max(1e-6, Math.hypot(nx, ny, nz));
};

/** How far down a triangle faces up: 1 level, 0 a wall, below 0 a ceiling. */
export const facesUp = (corners: Corners): number => normalYOf(corners);

/** What a scene draws facing up, by the cell it is over. */
export class DrawnGround {
    private readonly surfaces = new Map<number, Array<{ y: number; by: SceneTriangle }>>();

    constructor(
        readonly grid: SceneGrid,
        drawn: readonly SceneTriangle[],
    ) {
        for (const by of drawn) {
            if (facesUp(by.v) <= 0) continue;
            grid.under(by.v, (cell, y) => {
                const here = this.surfaces.get(cell);
                if (here) here.push({ y, by });
                else this.surfaces.set(cell, [{ y, by }]);
            });
        }
    }

    /** What is drawn at a cell within `slack` of a height. */
    near(cell: number, y: number, slack: number): SceneTriangle[] {
        return (this.surfaces.get(cell) ?? []).filter(s => Math.abs(s.y - y) < slack).map(s => s.by);
    }

    /** The cells a floor is over, and how many of them have it drawn. */
    drawnOf(floor: Triangle, slack: number): { cells: number; drawn: number } {
        let [cells, drawn] = [0, 0];
        this.grid.under(floor, (cell, y) => {
            cells++;
            if (this.near(cell, y, slack).length) drawn++;
        });
        return { cells, drawn };
    }

    /** Whether anything is drawn over or under this floor; one too small to cover a cell's middle goes by the cells it touches. */
    crosses(floor: Triangle): boolean {
        const { cells, drawn } = this.drawnOf(floor, Infinity);
        if (cells > 0) return drawn > 0;
        let any = false;
        this.grid.touching(floor, cell => (any ||= this.surfaces.has(cell)));
        return any;
    }

    /** Whether the game draws this floor, but for a few cells at its edges. */
    draws(floor: Triangle): boolean {
        const { cells, drawn } = this.drawnOf(floor, facesUp(floor) >= LEVEL_NORMAL_Y ? LEVEL_SLACK : SLOPE_SLACK);
        return cells > 0 && drawn === cells;
    }
}

const cross = (o: Vec3, a: Vec3, b: Vec3): number => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);

/** Whether a place is over or under a triangle. */
function over(p: Vec3, [a, b, c]: Triangle): boolean {
    const [i, j, k] = [cross(a, b, p), cross(b, c, p), cross(c, a, p)];
    return (i >= 0 && j >= 0 && k >= 0) || (i <= 0 && j <= 0 && k <= 0);
}

const edgesOf = ([a, b, c]: Triangle) => [[a, b], [b, c], [c, a]] as const;

function toEdge(p: Vec3, a: Vec3, b: Vec3): number {
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const length2 = dx * dx + dz * dz;
    const k = length2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / length2)) : 0;
    return Math.hypot(p.x - a.x - k * dx, p.z - a.z - k * dz);
}

const meet = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): boolean =>
    cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0;

/** How far apart two floors lie, seen from above. */
export function gapBetween(s: Triangle, t: Triangle): number {
    if (s.some(p => over(p, t)) || t.some(p => over(p, s))) return 0;
    if (edgesOf(s).some(([a, b]) => edgesOf(t).some(([c, d]) => meet(a, b, c, d)))) return 0;
    const least = (from: Triangle, to: Triangle) =>
        extent(from.flatMap(p => edgesOf(to).map(([a, b]) => toEdge(p, a, b))), 'the distances between two floors').min;
    return Math.min(least(s, t), least(t, s));
}

const lowest = (t: Triangle): number => Math.min(t[0].y, t[1].y, t[2].y);
const highest = (t: Triangle): number => Math.max(t[0].y, t[1].y, t[2].y);

/** Floors joined at their corners. */
interface Floor {
    polys: CollisionPoly[];
    tris: Triangle[];
    box: Box;
}

const clear = (a: Box, b: Box): boolean =>
    a.min.x - b.max.x > JUMP || b.min.x - a.max.x > JUMP || a.min.z - b.max.z > JUMP || b.min.z - a.max.z > JUMP;

const reaches = (from: Floor, to: Floor): boolean =>
    !clear(from.box, to.box) &&
    to.tris.some(t => from.tris.some(s => lowest(t) - highest(s) <= CLIMB && gapBetween(s, t) <= JUMP));

function floorsOf(col: Collision): Floor[] {
    return joined(floorPolys(col), p => cornersOf(col, p).map(placeOf)).map(polys => {
        const tris = polys.map(p => cornersOf(col, p));
        const box = boxOf(tris.flat());
        if (!box) throw new Error('a floor of no triangles');
        return { polys, tris, box };
    });
}

/* everything that shows someone gets there: what stands in the scene, its doors and its entrances */
const witnesses = (data: SceneData): Vec3[] => [
    ...[...data.actors.values()].flat(),
    ...[...data.otherSetupActors.values()].flat(),
    ...data.transitionActors,
    ...data.starts,
];

function used(floor: Floor, col: Collision, seen: readonly Vec3[]): boolean {
    if (floor.polys.some(p => exitIndexOf(col.surfaces[p.type] ?? 0) > 0)) return true;
    return floor.tris.some(t =>
        seen.some(p => p.y >= lowest(t) - STANDS_ABOVE && p.y <= highest(t) + STANDS_BELOW && over(p, t)),
    );
}

function undrawn(floor: Floor, ground: DrawnGround): boolean {
    const shares = floor.tris.map(t => ground.drawnOf(t, SLOPE_SLACK));
    const cells = shares.reduce((sum, s) => sum + s.cells, 0);
    return cells > 0 && shares.reduce((sum, s) => sum + s.drawn, 0) < cells * DRAWN_SHARE;
}

/** Floors apart from all others, each as its polygons. */
export interface Apart {
    /** those nobody can be on (see above) */
    lids: CollisionPoly[][];
    /** those that roll: ground, that the scene itself doesn't draw */
    aloft: CollisionPoly[][];
}

/* dead level, or with nowhere near level on it */
const isTop = ({ box, tris }: Floor): boolean =>
    box.max.y - box.min.y < 1 || tris.every(t => facesUp(t) < LEVEL_NORMAL_Y);

export function floorsApart(data: SceneData, ground: DrawnGround): Apart {
    const seen = witnesses(data);
    const col = data.collision;
    let lids: Floor[] = [];
    const kept: Floor[] = [];
    for (const floor of floorsOf(col)) (undrawn(floor, ground) && !used(floor, col, seen) ? lids : kept).push(floor);
    if (!kept.length) return { lids: [], aloft: [] };
    /* one that can be reached may lead on to another */
    for (let from = kept; from.length; ) {
        const next = lids.filter(l => from.some(k => reaches(k, l)));
        lids = lids.filter(l => !next.includes(l));
        from = next;
    }
    const polysOf = (floors: readonly Floor[]) => floors.map(f => f.polys);
    return { lids: polysOf(lids.filter(isTop)), aloft: polysOf(lids.filter(f => !isTop(f))) };
}

/** The scene without these floors. */
export function withoutLids(data: SceneData, lids: readonly CollisionPoly[][]): SceneData {
    const gone = new Set(lids.flat());
    return { ...data, collision: { ...data.collision, polys: data.collision.polys.filter(p => !gone.has(p)) } };
}
