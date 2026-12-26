import type { WaterBox } from './map/collision.js';
import type { Batch, SceneTriangle } from './scene.js';

/*
 * The top of water, told by the scene's own water boxes. A map paints it solid though the game draws it
 * see-through: from above, water has to read as water at a glance. Water's texture is a whole
 * sheet: what lies by it at its height with a shape in its texture's alpha (a path, foam, a glare) isn't water.
 */

/** How far off a box's surface its water is drawn: a river's sheets climb from one box to the next. */
const SURFACE_SLACK = 20;

/** Whether a surface lies along the top of a water box. */
export function isWaterTop({ v }: SceneTriangle, boxes: readonly WaterBox[]): boolean {
    /* touching its bounds, not inside them: a pool's sheet may reach past its box */
    return boxes.some(
        b =>
            v.every(p => Math.abs(p.y - b.ySurface) <= SURFACE_SLACK) &&
            v.some(p => p.x >= b.xMin) &&
            v.some(p => p.x <= b.xMin + b.xLength) &&
            v.some(p => p.z >= b.zMin) &&
            v.some(p => p.z <= b.zMin + b.zLength),
    );
}

/** The batches with the top of water painted solid, all else as the game draws it. One drawn as a decal
 * over a bed stays a veil over it. */
export function withWaterPainted(
    batches: readonly Batch[],
    boxes: readonly WaterBox[],
    isSheet: (t: SceneTriangle) => boolean,
): Batch[] {
    const out = batches.flatMap(({ translucent, tris }): Batch[] => {
        if (!translucent) return [{ translucent, tris }];
        const water = new Set(tris.filter(t => isWaterTop(t, boxes) && isSheet(t)));
        const painted = [...water].map(({ mix: _, ...t }) => t);
        return [
            { translucent: false, tris: painted.filter(t => !t.decal) },
            { translucent: true, tris: painted.filter(t => t.decal) },
            { translucent: true, tris: tris.filter(t => !water.has(t)) },
        ];
    }).filter(b => b.tris.length > 0);
    /* stable: solid before translucent, each in walk order */
    return [...out.filter(b => !b.translucent), ...out.filter(b => b.translucent)];
}
