import { floorTriangles, placeOf } from './map/floors.js';
import type { SceneData } from './map/scene-data.js';
import type { Batch, SceneTriangle } from './scene.js';
import { facesUp } from './scene-ground.js';
import { joined, SceneGrid } from './scene-grid.js';

/*
 * The thatch of Clock Town's houses. The game draws only the edge of each roof, as Link sees it from the
 * street: from above, long strips of straw over nothing, and over the streets under them. A thatch he can
 * stand on (a stall, a porch) has a floor of its own, and stays, and so does West Clock Town's: whole awnings
 * along the shops, which are what that street looks like. By name, as other places' roofs, hills and
 * treetops are over his head too, and are what those places look like.
 */
const THATCH: ReadonlySet<string> = new Set([
    'Z2_CLOCKTOWERTex_016D80',
    'Z2_CLOCKTOWERTex_01CE00',
    'Z2_BACKTOWNTex_00B3E0',
    'Z2_BACKTOWNTex_00BBE0',
    'Z2_TOWNTex_015810',
    'Z2_TOWNTex_018090',
]);

/** how far from a thatch the floor of its own may lie */
const NEAR_FLOOR = 60;

const isThatch = (t: SceneTriangle): boolean => THATCH.has(t.tex?.split('/').pop() ?? '');

/** The batches without the thatch nobody can stand on. */
export function withoutEaves(drawn: Batch[], data: SceneData): Batch[] {
    const thatch = drawn.flatMap(b => b.tris).filter(isThatch);
    if (!thatch.length) return drawn;
    const floor = floorTriangles(data.collision);
    const grid = new SceneGrid(floor);
    const heights = new Map<number, number[]>();
    for (const t of floor) grid.under(t, (cell, y) => heights.set(cell, [...(heights.get(cell) ?? []), y]));
    const hasFloor = (t: SceneTriangle): boolean => {
        let on = false;
        if (facesUp(t.v) > 0) grid.under(t.v, (cell, y) => (on ||= heights.get(cell)?.some(at => Math.abs(at - y) < NEAR_FLOOR) ?? false));
        return on;
    };
    const eaves = new Set(joined(thatch, t => t.v.map(placeOf)).filter(piece => !piece.some(hasFloor)).flat());
    return drawn.map(b => ({ ...b, tris: b.tris.filter(t => !eaves.has(t)) })).filter(b => b.tris.length > 0);
}
