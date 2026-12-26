import type { Collision } from './map/collision.js';
import { floorTriangles } from './map/floors.js';
import { BAND_SLACK, type Batch, type LayerTask, type SceneTriangle } from './scene.js';
import { facesUp } from './scene-ground.js';
import { SceneGrid } from './scene-grid.js';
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

/** The batches of a layer without the pits below it. */
export function withoutPits(batches: Batch[], task: LayerTask, collision: Collision): Batch[] {
    const lowest = lowestOf(task);
    const isBelow = ({ v }: SceneTriangle) => (v[0].y + v[1].y + v[2].y) / 3 < lowest;
    if (!batches.some(b => b.tris.some(isBelow))) return batches;
    const floor = floorTriangles(collision);
    if (!floor.length) return batches;
    const grid = new SceneGrid(floor);
    const heights = new Map<number, number[]>();
    for (const t of floor) grid.under(t, (cell, y) => heights.set(cell, [...(heights.get(cell) ?? []), y]));
    const floorAt = (cell: number, y: number) => heights.get(cell)?.some(at => Math.abs(at - y) < NEAR_FLOOR) ?? false;
    /* water is as high over its bed as it is deep */
    const bedUnder = (cell: number, y: number) => heights.get(cell)?.some(at => at < y) ?? false;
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
        /* a wall stands at the floor's edge, and one too small covers no cell's middle: by the floor beside its foot */
        const foot = Math.min(t.v[0].y, t.v[1].y, t.v[2].y);
        let beside = false;
        grid.touching(t.v, cell => (beside ||= grid.round(cell).some(c => floorAt(c, foot))));
        return beside;
    };
    return batches
        .map(b => ({ ...b, tris: b.tris.filter(t => !isBelow(t) || hasFloor(t)) }))
        .filter(b => b.tris.length > 0);
}
