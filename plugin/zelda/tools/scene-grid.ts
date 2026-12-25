import type { Vec3 } from './map/collision.js';
import { boxOf } from './map/floors.js';
import { eachPixel, type Corners } from './painted-view.js';

/* A scene seen from above on a square grid, laid over its floor with a margin round it. */

const CELLS = 256;
const MARGIN_SHARE = 0.12;

export class SceneGrid {
    readonly w: number;
    readonly h: number;
    /** one cell's side, in the scene's units */
    readonly cell: number;
    private readonly x0: number;
    private readonly z0: number;

    constructor(floor: readonly Corners[]) {
        const box = boxOf(floor.flat());
        if (!box) throw new Error('a grid over no floor');
        const [spanX, spanZ] = [box.max.x - box.min.x, box.max.z - box.min.z];
        const margin = Math.max(spanX, spanZ, 1) * MARGIN_SHARE;
        this.cell = (Math.max(spanX, spanZ, 1) + 2 * margin) / CELLS;
        this.w = Math.ceil((spanX + 2 * margin) / this.cell);
        this.h = Math.ceil((spanZ + 2 * margin) / this.cell);
        this.x0 = box.min.x - margin;
        this.z0 = box.min.z - margin;
    }

    private place(p: Vec3): [number, number] {
        return [(p.x - this.x0) / this.cell, (p.z - this.z0) / this.cell];
    }

    /** Calls `at` with each cell whose middle a triangle covers, and its height there. */
    under([a, b, c]: Corners, at: (cell: number, y: number) => void): void {
        eachPixel([a, b, c].map(p => this.place(p)), this, (i, wa, wb, wc) => at(i, a.y * wa + b.y * wb + c.y * wc));
    }

    /** Calls `at` with each cell a triangle's edges cross too, so a wall or a sliver counts. */
    touching(corners: Corners, at: (cell: number) => void): void {
        this.under(corners, at);
        corners.forEach((p, i) => {
            const [u, v] = this.place(p);
            const [u1, v1] = this.place(corners[(i + 1) % 3] ?? p);
            const steps = Math.ceil(Math.max(Math.abs(u1 - u), Math.abs(v1 - v))) + 1;
            for (let k = 0; k <= steps; k++) {
                const [x, y] = [Math.floor(u + ((u1 - u) * k) / steps), Math.floor(v + ((v1 - v) * k) / steps)];
                if (x >= 0 && y >= 0 && x < this.w && y < this.h) at(y * this.w + x);
            }
        });
    }

    /** The cells round one, on the grid. */
    round(cell: number): number[] {
        const [x, y] = [cell % this.w, Math.floor(cell / this.w)];
        const out: number[] = [];
        for (let j = Math.max(0, y - 1); j <= Math.min(this.h - 1, y + 1); j++) {
            for (let i = Math.max(0, x - 1); i <= Math.min(this.w - 1, x + 1); i++) out.push(j * this.w + i);
        }
        return out;
    }

    /** How many cells each cell lies from the nearest of these. */
    distances(from: ReadonlySet<number>): Float32Array {
        const out = new Float32Array(this.w * this.h).fill(Infinity);
        for (const i of from) out[i] = 0;
        const queue = [...from];
        for (const i of queue) {
            for (const n of this.round(i)) {
                if (out[n] !== Infinity) continue;
                out[n] = (out[i] ?? 0) + 1;
                queue.push(n);
            }
        }
        return out;
    }
}

/** Items joined where they share a corner's place. */
export function joined<T>(items: readonly T[], placesOf: (item: T) => readonly string[]): T[][] {
    const parent = items.map((_, i) => i);
    const root = (i: number): number => {
        let at = i;
        while (parent[at] !== at) at = parent[at] = parent[parent[at] ?? at] ?? at;
        return at;
    };
    const first = new Map<string, number>();
    items.forEach((item, i) => {
        for (const place of placesOf(item)) {
            const j = first.get(place);
            if (j === undefined) first.set(place, i);
            else parent[root(i)] = root(j);
        }
    });
    const groups = new Map<number, T[]>();
    items.forEach((item, i) => {
        const group = groups.get(root(i));
        if (group) group.push(item);
        else groups.set(root(i), [item]);
    });
    return [...groups.values()];
}
