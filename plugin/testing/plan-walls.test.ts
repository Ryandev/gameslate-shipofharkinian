import { encodeHeights, type FloorplanDrawingOutput, type FloorplanLayer } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { unmarkedLines } from './plan-walls.js';

const heightsWith = (walls: number[][]) => ({
    data: encodeHeights({ triangles: [[0, 0, 0, 9, 0, 0, 0, 9, 0]], walls }),
    reach: 900,
});
const WALLS = heightsWith([[0, 0, 9, 9, 0, 0]]);
const plan = (layer: Partial<FloorplanLayer>, heights: FloorplanDrawingOutput['heights'] = WALLS): FloorplanDrawingOutput => ({
    width: 10,
    height: 10,
    background: '#090d16',
    layers: [{ paths: ['M0,0L9,9'], ...layer }],
    heights,
});

describe('unmarkedLines', () => {
    it.each<[string, FloorplanDrawingOutput, string[]]>([
        ['a line with no mark', plan({ stroke: '#6E7586' }), ['#6e7586']],
        ['a wall', plan({ stroke: '#6e7586', walls: true }), []],
        ["the ground's own outline", plan({ stroke: '#38bdf8', ground: true }), []],
        ["a line in a fill's ink, as a grid is", plan({ stroke: '#131c2e' }), []],
        ['a fill', plan({ fill: '#6e7586' }), []],
        ['a plan with no heights, whose lines are all drawn', { ...plan({ stroke: '#6e7586' }), heights: undefined }, []],
        ['a wall the heights file has nothing for', plan({ stroke: '#6e7586', walls: true }, heightsWith([])), ['#6e7586']],
    ])('%s', (_, drawing, want) => expect(unmarkedLines(drawing)).toEqual(want));
    it('leaves out an ink the pack means to draw at every height', () => {
        expect(unmarkedLines(plan({ stroke: '#1e3a5f' }), ['#1E3A5F'])).toEqual([]);
    });
});
