import { guardNotNull } from '@mabelguide/sdk';

type Point = readonly [number, number];

export interface Mask {
    width: number;
    height: number;
    has: (x: number, y: number) => boolean;
}

/* a corner this near the line between its neighbours is dropped, in the mask's pixels */
const STRAIGHT_PX = 0.35;
const PAST = 2;

/**
 * The outlines of a mask, their inside on the same hand, so a hole runs the other way round. Each goes through
 * the middles of the pixels' edges, which turns stairs into slopes. The mask is one pixel wider than asked, so
 * two that meet leave no line between them, and runs on past the picture's edge, where its outline is cut straight.
 */
export function outlinesOf({ width, height, has }: Mask): Point[][] {
    const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const;
    const within = (v: number, size: number) => Math.min(size - 1, Math.max(0, v));
    const inside = (x: number, y: number) =>
        x >= -PAST && y >= -PAST && x < width + PAST && y < height + PAST &&
        near.some(([dx, dy]) => has(within(x + dx, width), within(y + dy, height)));
    /* each edge by the corner it starts from; two start from one corner where pixels touch only there */
    const from = new Map<string, Point[]>();
    const edge = (a: Point, b: Point) => from.set(a.join(), [...(from.get(a.join()) ?? []), b]);
    for (let y = -PAST; y < height + PAST; y++) {
        for (let x = -PAST; x < width + PAST; x++) {
            if (!inside(x, y)) continue;
            if (!inside(x, y - 1)) edge([x, y], [x + 1, y]);
            if (!inside(x + 1, y)) edge([x + 1, y], [x + 1, y + 1]);
            if (!inside(x, y + 1)) edge([x + 1, y + 1], [x, y + 1]);
            if (!inside(x - 1, y)) edge([x, y + 1], [x, y]);
        }
    }
    const loops: Point[][] = [];
    for (const start of from.keys()) {
        while ((from.get(start)?.length ?? 0) > 0) {
            const loop: Point[] = [];
            let at = start;
            do {
                const next = from.get(at)?.pop();
                guardNotNull(next, 'an outline that does not close');
                const [x, y] = at.split(',').map(Number);
                loop.push([((x ?? 0) + next[0]) / 2, ((y ?? 0) + next[1]) / 2]);
                at = next.join();
            } while (at !== start);
            loops.push(withoutStraights(loop.map(([x, y]) => [Math.min(width, Math.max(0, x)), Math.min(height, Math.max(0, y))])));
        }
    }
    return loops.filter(l => l.length > 2);
}

const offLine = ([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): number =>
    Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / (Math.hypot(bx - ax, by - ay) || 1);

function withoutStraights(all: readonly Point[]): Point[] {
    const loop = all.filter((p, i) => p.join() !== all.at(i - 1)?.join());
    const kept: Point[] = [];
    loop.forEach((p, i) => {
        const [before, after] = [kept.at(-1) ?? loop.at(-1), loop[(i + 1) % loop.length]];
        if (before && after && offLine(p, before, after) < STRAIGHT_PX && Math.hypot(p[0] - before[0], p[1] - before[1]) < 6) return;
        kept.push(p);
    });
    return kept;
}
