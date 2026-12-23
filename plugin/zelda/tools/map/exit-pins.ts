import { append, type MapLandmark } from '@gameslate/sdk';
import { roundTo } from './affine.js';
import type { Collision, Vec3 } from './collision.js';
import { exitIndexOf } from './collision.js';
import { boxOf, type Box } from './floors.js';

/** What an exit is called, when that's safe to say (absent: from the start), and when it's not there. */
export interface ExitName extends Pick<MapLandmark, 'revealWhen' | 'hiddenWhen'> {
    label: string;
}

/* polygons of one exit nearer than this are one way out: a doorway is often cut in several */
const SAME_WAY_OUT = 100;

const mean = (points: readonly Vec3[], f: (p: Vec3) => number): number =>
    roundTo(points.reduce((s, p) => s + f(p), 0) / points.length, 1);

const gapBetween = (a: Box, b: Box): number => {
    const d = (k: keyof Vec3) => Math.max(a.min[k] - b.max[k], b.min[k] - a.max[k], 0);
    return Math.hypot(d('x'), d('y'), d('z'));
};

function polygonCorners(col: Collision, vertices: readonly number[]): Vec3[] {
    return vertices.map(v => {
        const at = col.vertices[v];
        if (!at) throw new Error('a polygon names a missing vertex');
        return at;
    });
}

const boxAround = (points: readonly Vec3[]): Box => {
    const box = boxOf(points);
    if (!box) throw new Error('a polygon has no corners');
    return box;
};

/* an exit's polygons as its separate ways out, each by its corners, in the polygons' order */
function waysOut(polygons: readonly Vec3[][]): Vec3[][] {
    let ways: Vec3[][] = [];
    for (const corners of polygons) {
        const near = (way: Vec3[]) => gapBetween(boxAround(way), boxAround(corners)) < SAME_WAY_OUT;
        const [first, ...others] = ways.filter(near);
        if (!first) {
            ways.push([...corners]);
            continue;
        }
        /* this one may join ways that were apart */
        for (const joined of [...others, corners]) append(first, joined);
        ways = ways.filter(w => !others.includes(w));
    }
    return ways;
}

/**
 * One pin per way out the scene's collision holds (its polygons that load another scene), at the
 * mean of their corners. One exit can be in many places (every grotto's, the Lost Woods' wrong
 * turns): the first keeps the exit's own id. `exits` is the scene's exit list: collision exit n
 * leads to entrance exits[n - 1].
 */
export function exitPins(
    col: Collision,
    exits: readonly number[],
    nameOf: (entrance: number) => ExitName,
): MapLandmark[] {
    const polygons = new Map<number, Vec3[][]>();
    for (const p of col.polys) {
        const surface = col.surfaces[p.type];
        if (surface === undefined) throw new Error('a polygon names a missing surface type');
        const exit = exitIndexOf(surface);
        if (!exit) continue;
        const list = polygons.get(exit) ?? [];
        list.push(polygonCorners(col, p.vertices));
        polygons.set(exit, list);
    }
    return [...polygons]
        .sort((a, b) => a[0] - b[0])
        .flatMap(([exit, list]) => {
            const entrance = exits[exit - 1];
            if (entrance === undefined) throw new Error(`exit ${exit} is not in the exit list`);
            const { label, revealWhen, hiddenWhen } = nameOf(entrance);
            return waysOut(list).map(
                (pts, i): MapLandmark => ({
                    id: i === 0 ? `ex_${exit}` : `ex_${exit}_${i + 1}`,
                    label,
                    world: [mean(pts, p => p.x), mean(pts, p => p.y), mean(pts, p => p.z)],
                    kind: 'exit',
                    ...(revealWhen ? { revealWhen } : { spoilerFree: true }),
                    ...(hiddenWhen ? { hiddenWhen } : {}),
                }),
            );
        });
}
