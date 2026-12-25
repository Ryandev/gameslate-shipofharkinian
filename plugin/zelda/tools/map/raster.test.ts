import { describe, expect, it } from 'vitest';
import type { Triangle } from './floors.js';
import { cellLoops, gridSize, refineCells, trianglesToCells } from './raster.js';
import type { Cells, Loop } from './raster.js';

const tri = (a: [number, number], b: [number, number], c: [number, number]): Triangle => [
    { x: a[0], y: 0, z: a[1] },
    { x: b[0], y: 0, z: b[1] },
    { x: c[0], y: 0, z: c[1] },
];


/* even-odd fill of loops at a point */
function inside(loops: readonly Loop[], x: number, z: number): boolean {
    let odd = false;
    for (const loop of loops) {
        loop.forEach(([x1, z1], k) => {
            const [x2, z2] = loop[(k + 1) % loop.length] ?? [x1, z1];
            if (z1 > z !== z2 > z && x < x1 + ((z - z1) * (x2 - x1)) / (z2 - z1)) odd = !odd;
        });
    }
    return odd;
}

describe('gridSize', () => {
    it('is about a hundredth of the longer side, at least 1, rounding half to even', () => {
        expect(gridSize(1000, 4000)).toBe(40);
        expect(gridSize(50, 20)).toBe(1);
        expect(gridSize(250, 0)).toBe(2);
        expect(gridSize(350, 0)).toBe(4);
    });
});

describe('trianglesToCells', () => {
    it('fills the cells whose centres a triangle covers, edges included', () => {
        /* a right triangle over cells (0..3, 0..3): its hypotenuse passes through the diagonal
         * cells' centres */
        const cells = trianglesToCells([tri([0, 0], [40, 0], [0, 40])], 10);
        expect(cells.size).toBe(10);
        expect(trianglesToCells([tri([0, 0], [10, 0], [20, 0])], 10).size).toBe(0);
    });
});

describe('cellLoops', () => {
    it('outlines a block as one loop of its four corners', () => {
        const loops = cellLoops(trianglesToCells([tri([0, 0], [40, 0], [40, 40]), tri([0, 0], [40, 40], [0, 40])], 10), 10);
        expect(loops).toHaveLength(1);
        expect(new Set(loops[0]?.map(p => p.join(',')))).toEqual(
            new Set(['0,0', '40,0', '40,40', '0,40']),
        );
    });

    it('outlines a hole as a loop of its own, so even-odd leaves it empty', () => {
        const block = (x0: number, x1: number) => [
            tri([x0, x0], [x1, x0], [x1, x1]),
            tri([x0, x0], [x1, x1], [x0, x1]),
        ];
        const ring: Cells = trianglesToCells(block(0, 30), 10);
        for (const key of trianglesToCells(block(12, 18), 10)) ring.delete(key);
        expect(ring.size).toBe(8);
        const loops = cellLoops(ring, 10);
        expect(loops).toHaveLength(2);
        expect(inside(loops, 5, 5)).toBe(true);
        expect(inside(loops, 15, 15)).toBe(false);
        expect(inside(loops, 35, 35)).toBe(false);
    });

    it('closes loops that touch at a corner', () => {
        const g = 10;
        const diagonal = trianglesToCells(
            [
                tri([0, 0], [10, 0], [10, 10]),
                tri([0, 0], [10, 10], [0, 10]),
                tri([10, 10], [20, 10], [20, 20]),
                tri([10, 10], [20, 20], [10, 20]),
            ],
            g,
        );
        const loops = cellLoops(diagonal, g);
        expect(loops.flat()).toHaveLength(8);
        expect(inside(loops, 5, 5)).toBe(true);
        expect(inside(loops, 15, 15)).toBe(true);
        expect(inside(loops, 15, 5)).toBe(false);
    });

    it('cuts cells finer without moving their outline', () => {
        const block = trianglesToCells([tri([-20, 0], [50, 0], [50, 50]), tri([-20, 0], [50, 50], [-20, 50])], 10);
        const fine = refineCells(block, 4);
        expect(fine.size).toBe(block.size * 16);
        expect(cellLoops(fine, 2.5)).toEqual(cellLoops(block, 10));
    });

    it('draws nothing for no cells', () => {
        expect(cellLoops(new Set(), 10)).toEqual([]);
    });
});
