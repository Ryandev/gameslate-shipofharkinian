import type { Collision } from './map/collision.js';
import { FLOOR_MIN_NORMAL_Y, floorTriangles, placeOf } from './map/floors.js';
import { BAND_SLACK, TILT_BELOW, type Batch, type LayerTask, type SceneTriangle } from './scene.js';
import { facesUp } from './scene-ground.js';
import { joined, SceneGrid } from './scene-grid.js';
import { isWaterTop } from './water-top.js';

/*
 * What a floor's rooms draw below the floor's height. A pipe or a shaft that Link follows down has a floor
 * at its bottom, and is part of the room; a pit that he is lost in has none, and stays a hole on the map.
 */

/** how far from a drawn surface its floor may lie */
const NEAR_FLOOR = 60;
/** a surface with less than this share over a floor is a pit's */
const FLOOR_SHARE = 0.5;

/** The lowest height a layer draws whatever lies there; below it, only what has a floor. */
const lowestOf = ({ yRange, rooms }: LayerTask): number =>
    yRange && rooms.length ? yRange[0] - BAND_SLACK : -Infinity;

/** What the picture and Tilt each draw of a layer. */
export interface Depths {
    /** no pit: seen from above, its bottom would read as floor */
    picture: readonly Batch[];
    /** a pit's walls too, as far down as Tilt goes: from the side they are what holds the room up. And all the
     * walls of a shaft that has a floor; but not a floor with no wall of its own, which would hang by itself */
    tilt: readonly Batch[];
}

/** A layer's batches by how deep each view of it goes. */
export function depthsOf(batches: readonly Batch[], task: LayerTask, collision: Collision): Depths {
    const lowest = lowestOf(task);
    const deep = deepSurfaces(batches.flatMap(b => b.tris), lowest, collision);
    if (!deep) return { picture: batches, tilt: batches };
    const without = (gone: (t: SceneTriangle) => boolean) =>
        batches.map(b => ({ ...b, tris: b.tris.filter(t => !gone(t)) })).filter(b => b.tris.length > 0);
    const isOutOfTilt = ({ v }: SceneTriangle) => Math.max(v[0].y, v[1].y, v[2].y) < lowest - TILT_BELOW;
    return { picture: without(deep.isPit), tilt: without(t => isOutOfTilt(t) && !deep.isOfShaft(t)) };
}

/* tells apart the surfaces below the lowest height; undefined when nothing lies below it */
function deepSurfaces(tris: readonly SceneTriangle[], lowest: number, collision: Collision) {
    const isBelow = ({ v }: SceneTriangle) => (v[0].y + v[1].y + v[2].y) / 3 < lowest;
    if (!tris.some(isBelow)) return undefined;
    const floor = floorTriangles(collision);
    if (!floor.length) return undefined;
    const grid = new SceneGrid(floor);
    const heights = new Map<number, number[]>();
    for (const t of floor) grid.under(t, (cell, y) => heights.set(cell, [...(heights.get(cell) ?? []), y]));
    const floorAt = (cell: number, y: number) => heights.get(cell)?.some(at => Math.abs(at - y) < NEAR_FLOOR) ?? false;
    /* water is as high over its bed as it is deep */
    const bedUnder = (cell: number, y: number) => heights.get(cell)?.some(at => at < y) ?? false;
    const footOf = ({ v }: SceneTriangle) => Math.min(v[0].y, v[1].y, v[2].y);
    /* a wall stands at a floor's edge, not over it */
    const beside = (t: SceneTriangle, holds: (cell: number) => boolean): boolean => {
        let any = false;
        grid.touching(t.v, cell => (any ||= grid.round(cell).some(holds)));
        return any;
    };
    const hasFloor = (t: SceneTriangle): boolean => {
        let [cells, over] = [0, 0];
        const holds = isWaterTop(t, collision.waterBoxes) ? bedUnder : floorAt;
        if (facesUp(t.v) > 0) {
            grid.under(t.v, (cell, y) => {
                cells++;
                if (holds(cell, y)) over++;
            });
        }
        if (cells > 0) return over >= cells * FLOOR_SHARE;
        /* a wall, or one too small to cover a cell's middle, goes by the floor beside its foot */
        const foot = footOf(t);
        return beside(t, cell => floorAt(cell, foot));
    };
    const isPit = (t: SceneTriangle): boolean => isBelow(t) && !hasFloor(t);
    const isWall = (t: SceneTriangle) => Math.abs(facesUp(t.v)) < FLOOR_MIN_NORMAL_Y;
    const floorsKept = tris.filter(t => isBelow(t) && facesUp(t.v) >= FLOOR_MIN_NORMAL_Y && !isPit(t));
    /* the heights at which walls end, by the cells they stand in */
    const feet = new Map<number, Set<number>>();
    for (const t of tris) {
        if (!isWall(t)) continue;
        const foot = footOf(t);
        grid.touching(t.v, cell => feet.set(cell, (feet.get(cell) ?? new Set()).add(foot)));
    }
    const isWalled = (t: SceneTriangle): boolean => {
        const near = (foot: number) => t.v.some(p => Math.abs(p.y - foot) < NEAR_FLOOR);
        return beside(t, cell => [...(feet.get(cell) ?? [])].some(near));
    };
    const loose = new Set(joined(floorsKept, t => t.v.map(placeOf)).filter(piece => !piece.some(isWalled)).flat());
    const lowestKept = new Map<number, number>();
    for (const t of floorsKept) {
        if (loose.has(t)) continue;
        grid.under(t.v, (cell, y) => lowestKept.set(cell, Math.min(lowestKept.get(cell) ?? Infinity, y)));
    }
    const isOverFloor = (t: SceneTriangle): boolean =>
        beside(t, cell => (lowestKept.get(cell) ?? Infinity) < footOf(t) + NEAR_FLOOR);
    return {
        isPit,
        /* what has a floor down there and walls round it, and those walls however far up */
        isOfShaft: (t: SceneTriangle) => (isPit(t) ? isWall(t) && isOverFloor(t) : !loose.has(t)),
    };
}
