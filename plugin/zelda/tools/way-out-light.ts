import { boxOf, placeOf, type Box } from './map/floors.js';
import type { Collision } from './map/collision.js';
import { waysOutByExit } from './map/exit-pins.js';
import type { ZeldaResources } from './resources.js';
import { flatTriangle, type Batch, type SceneTriangle } from './scene.js';
import { facesUp } from './scene-ground.js';
import { colourOf } from './scenery.js';

/*
 * Daylight at a way out. The games end a dark place in a sheet of white: by its doorway, or in the
 * beam under the hole Link fell through. From above it is a white block where the way out is. It is
 * left out, for the floor under it; where it is the floor, that goes on in the colour of the
 * ground it joins.
 */

/* the sheets that run from dark to white, which their colours alone don't tell from snow or a carpet */
const DAYLIGHT: ReadonlySet<string> = new Set([
    'gYdanTex_00BA18',
    'ganontika_room_0Tex_008A10',
    'ganontikasonogo_room_1Tex_009720',
]);

/** every part of a white sheet's colour is at least this */
const WHITE = 170;
const LEVEL = 0.9;
/** how far under a sheet its floor may be drawn */
const UNDER = 60;

function isWhite(resources: ZeldaResources, t: SceneTriangle): boolean {
    const pixels = resources.texture(t.tex, t.tlut, 32)?.image.pixels;
    return pixels
        ? pixels.every((v, i) => i % 4 === 3 || v >= WHITE)
        : t.prim.slice(0, 3).every(v => v >= WHITE);
}

const liesOn = ({ v }: SceneTriangle, { min, max }: Box): boolean =>
    v.every(p => (['x', 'y', 'z'] as const).every(k => p[k] >= min[k] - 1 && p[k] <= max[k] + 1));

/* whether a floor is drawn under a sheet's middle */
function coversFloor(sheet: SceneTriangle, drawn: readonly SceneTriangle[]): boolean {
    const [x, y, z] = (['x', 'y', 'z'] as const).map(k => (sheet.v[0][k] + sheet.v[1][k] + sheet.v[2][k]) / 3);
    if (x === undefined || y === undefined || z === undefined) return false;
    return drawn.some(({ v }) => {
        if (facesUp(v) <= LEVEL || v.every(p => p.y > y) || v.every(p => p.y < y - UNDER)) return false;
        const sides = v.map((a, i) => {
            const b = v[(i + 1) % 3] ?? a;
            return (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
        });
        return sides.every(s => s >= 0) || sides.every(s => s <= 0);
    });
}

/** The batches without the light at the scene's ways out. */
export function withoutLight(resources: ZeldaResources, batches: readonly Batch[], collision: Collision): Batch[] {
    const wayOuts = waysOutByExit(collision).flatMap(([, ways]) => ways.flatMap(w => boxOf(w) ?? []));
    const isLight = (t: SceneTriangle): boolean =>
        DAYLIGHT.has(t.tex?.split('/').pop() ?? '') ||
        /* the way out's own floor, drawn plain white */
        (!t.lighting && facesUp(t.v) > LEVEL && wayOuts.some(w => liesOn(t, w)) && isWhite(resources, t));
    const light = new Set(batches.flatMap(b => b.tris).filter(isLight));
    if (!light.size) return [...batches];
    const rest = batches.map(b => ({ ...b, tris: b.tris.filter(t => !light.has(t)) })).filter(b => b.tris.length > 0);
    const drawn = rest.flatMap(b => b.tris);
    const floor = [...light].filter(t => !coversFloor(t, drawn));
    if (!floor.length) return rest;
    const edge = new Set(floor.flatMap(t => t.v.map(placeOf)));
    const beside = drawn.find(t => facesUp(t.v) > LEVEL && t.v.some(p => edge.has(placeOf(p))));
    const tris = floor.map(t => flatTriangle(t.v, beside && colourOf(resources, beside)));
    return [{ translucent: false, tris }, ...rest];
}
