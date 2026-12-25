import type { CollisionPoly } from './map/collision.js';
import { boxOf, cornersOf, floorPolys, floorTriangles, placeOf, type Box, type Triangle } from './map/floors.js';
import type { SceneData } from './map/scene-data.js';
import type { ZeldaResources } from './resources.js';
import { flatTriangle, isVoidSquare, type Batch, type SceneTriangle } from './scene.js';
import { DrawnGround, facesUp, type Apart } from './scene-ground.js';
import { joined, SceneGrid } from './scene-grid.js';

/*
 * What a whole scene's map draws of it: not the scenery that stands off by itself beyond the ground (a
 * mountain hung in the sky, a castle's far towers), not the black the game closes a pit with, not what lies
 * over a floor nobody can be on; and under it all, the floors the game leaves to things that move or
 * to nothing at all, in the colour of the ground beside them.
 */

type Rgb = [number, number, number];

/** scenery is far when it is this many units off the ground, and this many of the grid's cells */
const FAR_UNITS = 150;
const FAR_CELLS = 2;
const LEVEL = 0.9;
const BLACK = 12;
/** darker than this the ground beside a floor is a shadow, and lends it nothing */
const DARK = 40;
/** the neutral colour of a floor the game keeps in the dark */
const IN_THE_DARK: Rgb = [84, 79, 71];
/** how far round an undrawn floor the ground lends it its colour, in cells */
const BESIDE_CELLS = 6;
const BESIDE_SLACK = 60;
const HIDING_SHARE = 0.5;

/* a level sheet of black, plain or of a texture that is black all over: a pit's bottom, a hall's dark */
function isFlatBlack(resources: ZeldaResources, t: SceneTriangle): boolean {
    if (Math.abs(facesUp(t.v)) <= LEVEL) return false;
    const pixels = resources.texture(t.tex, t.tlut, 32)?.image.pixels;
    if (!pixels) return t.prim[0] + t.prim[1] + t.prim[2] === 0;
    return pixels.every((v, i) => i % 4 === 3 || v <= BLACK);
}

const above = (t: SceneTriangle, { min, max }: Box): boolean =>
    t.v.every(p => p.y >= min.y - 1 && p.x >= min.x && p.x <= max.x && p.z >= min.z && p.z <= max.z);

/* the extent of a lid that lies over most of the ground: what is drawn on it hides the place */
function roofOver(grid: SceneGrid, lid: readonly Triangle[], floor: readonly Triangle[]): Box | undefined {
    const [ground, under] = [new Set<number>(), new Set<number>()];
    for (const t of floor) grid.under(t, i => ground.add(i));
    for (const t of lid) grid.under(t, i => ground.has(i) && under.add(i));
    return under.size > ground.size * HIDING_SHARE ? boxOf(lid.flat()) : undefined;
}

/* the pieces that touch the ground, or stand on drawn land that does, or lie near it */
function besideGround(drawn: readonly SceneTriangle[], floor: readonly Triangle[], grid: SceneGrid): Set<SceneTriangle> {
    const pieces = joined(drawn, t => t.v.map(placeOf)).map(tris => {
        const cells = new Set<number>();
        for (const t of tris) grid.touching(t.v, i => cells.add(i));
        return { tris, cells };
    });
    const ground = new Set<number>();
    for (const t of floor) grid.touching(t, i => ground.add(i));
    const land = new Set(pieces.flatMap(p => [...p.cells]));
    const off = grid.distances(ground);
    const far = Math.max(FAR_CELLS, FAR_UNITS / grid.cell);
    const reached = new Set(ground);
    for (const { cells } of pieces) {
        if ([...cells].some(i => (off[i] ?? Infinity) < far)) for (const i of cells) reached.add(i);
    }
    for (const i of reached) for (const n of grid.round(i)) if (land.has(n)) reached.add(n);
    return new Set(pieces.filter(p => [...p.cells].some(i => reached.has(i))).flatMap(p => p.tris));
}

/** A triangle's own colour: its texture's mean, under its corners' light. */
function colourOf(resources: ZeldaResources, t: SceneTriangle): Rgb {
    const pixels = resources.texture(t.tex, t.tlut, 32)?.image.pixels;
    if (!pixels) return [t.prim[0], t.prim[1], t.prim[2]];
    const sum: Rgb = [0, 0, 0];
    let weight = 0;
    for (let i = 0; i < pixels.length; i += 4) {
        const a = pixels[i + 3] ?? 0;
        weight += a;
        for (const k of [0, 1, 2] as const) sum[k] += (pixels[i + k] ?? 0) * a;
    }
    const light = (k: 'r' | 'g' | 'b') => (t.lighting ? 1 : 0.44 + (0.62 * (t.v[0][k] + t.v[1][k] + t.v[2][k])) / 765);
    const mean = (k: 0 | 1 | 2) => sum[k] / Math.max(1, weight);
    return [mean(0) * light('r'), mean(1) * light('g'), mean(2) * light('b')];
}

/* the ground there is most of over these cells, each at its height */
function mostOver(ground: DrawnGround, cells: ReadonlyMap<number, number>): SceneTriangle | undefined {
    const kinds = new Map<string, { cells: number; by: SceneTriangle }>();
    for (const [cell, y] of cells) {
        for (const by of ground.near(cell, y, BESIDE_SLACK)) {
            const known = kinds.get(by.tex ?? '');
            if (known) known.cells++;
            else kinds.set(by.tex ?? '', { cells: 1, by });
        }
    }
    return [...kinds.values()].sort((a, b) => b.cells - a.cells)[0]?.by;
}

/* the cells round these ones, each at the height of the one it is next to */
function besideCells(grid: SceneGrid, cells: ReadonlyMap<number, number>): Map<number, number> {
    const all = new Map(cells);
    let edge = [...cells];
    for (let ring = 0; ring < BESIDE_CELLS; ring++) {
        const next: Array<[number, number]> = [];
        for (const [cell, y] of edge) {
            for (const n of grid.round(cell)) {
                if (all.has(n)) continue;
                all.set(n, y);
                next.push([n, y]);
            }
        }
        edge = next;
    }
    for (const cell of cells.keys()) all.delete(cell);
    return all;
}

/* the colour of what is drawn see-through on a floor, else of the ground beside it; undefined for neither */
function colourFor(resources: ZeldaResources, ground: DrawnGround, floor: readonly Triangle[]): Rgb | undefined {
    const cells = new Map<number, number>();
    for (const t of floor) ground.grid.under(t, (i, y) => cells.set(i, y));
    const most = mostOver(ground, cells) ?? mostOver(ground, besideCells(ground.grid, cells));
    const rgb = most && colourOf(resources, most);
    return rgb && Math.max(rgb[0], rgb[1], rgb[2]) >= DARK ? rgb : undefined;
}

/** The floors the game draws nothing on, just under where they are, coloured as the ground beside them. */
function bareFloor(
    resources: ZeldaResources,
    { floor, aloft, grid, batches, black }: { floor: readonly Triangle[]; aloft: readonly Triangle[]; grid: SceneGrid; batches: readonly Batch[]; black: readonly SceneTriangle[] },
): SceneTriangle[] {
    const solid = new DrawnGround(grid, batches.filter(b => !b.translucent).flatMap(b => b.tris));
    const any = new DrawnGround(grid, batches.flatMap(b => b.tris));
    const bare = [
        ...floor.filter(t => !solid.draws(t) && !(floor.length > 24 && isVoidSquare(t))),
        /* ground aloft never hides what is drawn under it */
        ...aloft.filter(t => solid.drawnOf(t, Infinity).drawn === 0),
    ];
    const dark = new Set<number>();
    for (const t of black) grid.under(t.v, i => dark.add(i));
    return joined(bare, t => t.map(placeOf)).flatMap(tris => {
        let hidden = false;
        for (const t of tris) grid.under(t, i => (hidden ||= dark.has(i)));
        const rgb = colourFor(resources, any, tris) ?? (hidden ? IN_THE_DARK : undefined);
        return tris.map(t => flatTriangle(t, rgb));
    });
}

/**
 * A whole scene's batches as its map draws them; the lids are already left out of
 * `data`, and a floor aloft isn't painted over the ground it lies above.
 */
export function sceneryOf(
    resources: ZeldaResources,
    data: SceneData,
    drawn: readonly Batch[],
    { lids, aloft }: Apart,
): Batch[] {
    const floor = floorTriangles(data.collision);
    const grid = new SceneGrid(floor);
    const over = lids.map(polys => polys.map(p => cornersOf(data.collision, p))).flatMap(l => roofOver(grid, l, floor) ?? []);
    const shown = drawn.flatMap(b => b.tris).filter(t => !over.some(box => above(t, box)));
    const black = new Set(shown.filter(t => isFlatBlack(resources, t)));
    const kept = besideGround(shown.filter(t => !black.has(t)), floor, grid);
    const batches = drawn
        .map(b => ({ ...b, tris: b.tris.filter(t => kept.has(t)) }))
        .filter(b => b.tris.length > 0);
    const cornersIn = (polys: readonly CollisionPoly[]) => polys.map(p => cornersOf(data.collision, p));
    const lifted = new Set(aloft.flat());
    const bare = bareFloor(resources, {
        floor: cornersIn(floorPolys(data.collision).filter(p => !lifted.has(p))),
        aloft: cornersIn([...lifted]),
        grid,
        batches,
        black: [...black],
    });
    return bare.length ? [{ translucent: false, tris: bare }, ...batches] : batches;
}
