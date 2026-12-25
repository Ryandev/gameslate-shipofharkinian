import { pyRound } from '../../../shared/py.js';
import type { Triangle } from './floors.js';

/*
 * Floors drawn as squares of a grid aligned to world 0: cell (i, j) covers x from i·g to (i+1)·g
 * and z from j·g to (j+1)·g, and is filled when its centre is inside a floor triangle (edges
 * included). A set of cells is outlined by its boundary loops, along the cell edges.
 */

/** Grid cells per scene, along its longer side. */
const CELLS_ACROSS = 100;

/* (i, j) packed into one number: coordinates stay within ±OFFSET (s16 world units, g ≥ 1) */
const OFFSET = 40_000;
const SPAN = 2 * OFFSET;
const cellKey = (i: number, j: number): number => (i + OFFSET) * SPAN + (j + OFFSET);
const cellOf = (key: number): [number, number] => [
    Math.floor(key / SPAN) - OFFSET,
    (key % SPAN) - OFFSET,
];

export type Cells = Set<number>;
export type Point = [number, number];
/** A closed outline in world (x, z), its last point joining its first. */
export type Loop = Point[];

/** The grid size for floors spanning this much: about CELLS_ACROSS cells, at least 1 unit. */
export const gridSize = (spanX: number, spanZ: number): number =>
    Math.max(1, pyRound(Math.max(spanX, spanZ) / CELLS_ACROSS));

export function addTriangleCells(t: Triangle, g: number, out: Cells): void {
    const [a, b, c] = t;
    const d = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    if (d === 0) return;
    const i0 = Math.floor(Math.min(a.x, b.x, c.x) / g - 0.5);
    const i1 = Math.ceil(Math.max(a.x, b.x, c.x) / g - 0.5);
    const j0 = Math.floor(Math.min(a.z, b.z, c.z) / g - 0.5);
    const j1 = Math.ceil(Math.max(a.z, b.z, c.z) / g - 0.5);
    for (let i = i0; i <= i1; i++) {
        const px = (i + 0.5) * g;
        for (let j = j0; j <= j1; j++) {
            const pz = (j + 0.5) * g;
            const w0 = (b.x - a.x) * (pz - a.z) - (b.z - a.z) * (px - a.x);
            const w1 = (c.x - b.x) * (pz - b.z) - (c.z - b.z) * (px - b.x);
            const w2 = (a.x - c.x) * (pz - c.z) - (a.z - c.z) * (px - c.x);
            if ((w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0)) {
                out.add(cellKey(i, j));
            }
        }
    }
}

export function trianglesToCells(tris: readonly Triangle[], g: number): Cells {
    const out: Cells = new Set();
    for (const t of tris) addTriangleCells(t, g, out);
    return out;
}

/** The same squares cut in `parts` along each side: the cells of a grid `parts` times finer. */
export function refineCells(cells: Cells, parts: number): Cells {
    const out: Cells = new Set();
    for (const key of cells) {
        const [i, j] = cellOf(key);
        for (let n = 0; n < parts * parts; n++) {
            out.add(cellKey(i * parts + (n % parts), j * parts + Math.floor(n / parts)));
        }
    }
    return out;
}

/* each cell side facing an empty cell, as a corner-to-corner edge with the cell on its left */
const SIDES: ReadonlyArray<[number, number, [number, number], [number, number]]> = [
    [0, -1, [0, 0], [1, 0]],
    [1, 0, [1, 0], [1, 1]],
    [0, 1, [1, 1], [0, 1]],
    [-1, 0, [0, 1], [0, 0]],
];

function boundaryEdges(cells: Cells): Map<number, number[]> {
    const from = new Map<number, number[]>();
    for (const key of cells) {
        const [i, j] = cellOf(key);
        for (const [di, dj, [ai, aj], [bi, bj]] of SIDES) {
            if (cells.has(cellKey(i + di, j + dj))) continue;
            const start = cellKey(i + ai, j + aj);
            const list = from.get(start);
            const end = cellKey(i + bi, j + bj);
            if (list) list.push(end);
            else from.set(start, [end]);
        }
    }
    return from;
}

/* corners where the outline turns; straight runs keep only their ends */
function corners(keys: readonly number[]): Array<[number, number]> {
    const pts = keys.map(cellOf);
    return pts.filter((p, n) => {
        const prev = pts[(n - 1 + pts.length) % pts.length];
        const next = pts[(n + 1) % pts.length];
        if (!prev || !next) return true;
        return (p[0] - prev[0]) * (next[1] - p[1]) !== (p[1] - prev[1]) * (next[0] - p[0]);
    });
}

/**
 * The outlines of a set of cells in world units: outer edges and holes alike, so an even-odd
 * fill draws the cells exactly (where two loops touch at a corner, either pairing fills the same).
 */
export function cellLoops(cells: Cells, g: number): Loop[] {
    const from = boundaryEdges(cells);
    const loops: Loop[] = [];
    for (const [start, ends] of from) {
        while (ends.length) {
            const keys = [start];
            let at = ends.pop();
            while (at !== undefined && at !== start) {
                keys.push(at);
                at = from.get(at)?.pop();
            }
            if (at === undefined) throw new Error('a cell outline did not close');
            loops.push(corners(keys).map(([i, j]) => [i * g, j * g]));
        }
    }
    return loops;
}
