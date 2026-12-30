import type { FloorplanDrawingOutput, FloorplanLayer } from '@mabelguide/sdk';
import { roundTo, toU, toV, VIEW_H, VIEW_W } from './affine.js';
import type { Affine } from './affine.js';
import type { CellShape, FogShapes } from './fog.js';
import type { Segment } from './heights.js';
import type { Loop } from './raster.js';

/*
 * The schematic floorplan of one layer: a grid, the water, the scene's other floors ghosted, and
 * this layer's rooms outlined. Floorplans have no opacity for fills, so the see-through colours
 * are mixed over the background here.
 */

const BACKGROUND = '#090d16';
const GRID = { colour: '#131c2e', start: 50, step: 75 };
const WATER = { fill: '#0a192f', stroke: '#1e3a5f', opacity: 0.55 };
const GHOST = { fill: '#0e1624', stroke: '#1c2a42', opacity: 0.5 };
const ROOM = { fill: '#13263e', stroke: '#38bdf8', strokeWidth: 1.5 };
/* where the floors end, for an app that doesn't draw the lines itself from the heights */
const SHADED_EDGE = { stroke: '#6e7586', strokeWidth: 2 };
/* the same under the ground the app shades: it keeps the darkest of it, and the water, apart from the
 * page. In the rooms' own fill, which Hybrid doesn't take for a line (the core's MAP-240) */
const SHADED_RIM = { stroke: ROOM.fill, strokeWidth: 2 };

const hex2 = (n: number): string => Math.round(n).toString(16).padStart(2, '0');

/** `colour` at `opacity` over `under`, as one colour. */
export function mix(colour: string, opacity: number, under: string): string {
    const channel = (c: string, i: number) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16);
    return `#${[0, 1, 2]
        .map(i => hex2(channel(colour, i) * opacity + channel(under, i) * (1 - opacity)))
        .join('')}`;
}

const num = (x: number): string => String(roundTo(x, 1));

/** A closed loop as path data in map units. */
export function loopPath(affine: Affine, loop: Loop): string {
    const pts = loop.map(([x, z]) => `${num(toU(affine, x))},${num(toV(affine, z))}`);
    return `M${pts.join('L')}Z`;
}

function gridPaths(): string[] {
    const out: string[] = [];
    for (let g = GRID.start; g < VIEW_W; g += GRID.step) out.push(`M${g},0V${VIEW_H}`);
    for (let g = GRID.start; g < VIEW_H; g += GRID.step) out.push(`M0,${g}H${VIEW_W}`);
    return out;
}

/** The loops of each shape (a room, or all the water) as one even-odd path, holes and all. */
const shapePath = (affine: Affine, loops: readonly Loop[]): string =>
    loops.map(l => loopPath(affine, l)).join('');

type Shapes = ReadonlyArray<readonly Loop[]>;

function filledWithEdge(
    affine: Affine,
    shapes: Shapes,
    fill: string,
    stroke: string,
    edge: Partial<FloorplanLayer>,
): FloorplanLayer[] {
    const paths = shapes.filter(s => s.length).map(s => shapePath(affine, s));
    if (!paths.length) return [];
    return [
        { fill, fillRule: 'evenodd', paths },
        { stroke, strokeWidth: 1, ...edge, paths },
    ];
}

/* shapes that name the map cell they draw (MAP-19) */
const cellShapes = (affine: Affine, shapes: readonly CellShape[]) => ({
    paths: shapes.map(s => shapePath(affine, s.loops)),
    cells: shapes.map(s => s.cell),
});

const gridLayer = (): FloorplanLayer => ({ stroke: GRID.colour, strokeWidth: 1, paths: gridPaths() });
const canvas = { width: VIEW_W, height: VIEW_H, background: BACKGROUND };
const waterFill = mix(WATER.fill, WATER.opacity, BACKGROUND);

/**
 * A floor whose rooms the map hides until they're entered (fog.ts): the grid, then its rooms' water
 * and floors, each shape naming its cell. The scene's other floors aren't ghosted here: a ghost would
 * tell of a room not entered, and its fog would lie over this floor's.
 */
export function foggedDrawing(affine: Affine, { water, floors, outlines }: FogShapes): FloorplanDrawingOutput {
    const drawn = (layer: Partial<FloorplanLayer>, shapes: readonly CellShape[]): FloorplanLayer[] =>
        shapes.length ? [{ ...layer, ...cellShapes(affine, shapes) }] : [];
    return {
        ...canvas,
        layers: [
            gridLayer(),
            ...drawn({ fill: waterFill, fillRule: 'evenodd' }, water),
            ...drawn({ fill: ROOM.fill, fillRule: 'evenodd' }, floors),
            ...drawn({ stroke: ROOM.stroke, strokeWidth: ROOM.strokeWidth }, outlines),
        ],
    };
}

/** Where one room's floor and water end; `cell` is left out where the map hides no rooms. */
export interface EdgeShape {
    cell?: string;
    ends: readonly Segment[];
}

/**
 * A drawing with its floors' heights: an app that shades the ground draws that in place of the rooms
 * (their fills and outlines, marked `ground`), and the floors' ends near Link's height in place of
 * `edges` (marked `walls`), over a quiet rim. Any other draws them all, the rooms over the ends, which
 * then show where a floor's own line leaves the grid's squares.
 */
export function shadedDrawing(
    affine: Affine,
    flat: FloorplanDrawingOutput,
    { heights, edges }: { heights: NonNullable<FloorplanDrawingOutput['heights']>; edges: readonly EdgeShape[] },
): FloorplanDrawingOutput {
    const isRoom = (l: FloorplanLayer): boolean => l.fill === ROOM.fill || l.stroke === ROOM.stroke;
    const at = (x: number, z: number): string => `${num(toU(affine, x))},${num(toV(affine, z))}`;
    const drawn = edges.filter(e => e.ends.length > 0);
    const cells = drawn.flatMap(e => (e.cell === undefined ? [] : [e.cell]));
    const ends = {
        lineCap: 'round' as const,
        paths: drawn.map(e => e.ends.map(([a, b]) => `M${at(a.x, a.z)}L${at(b.x, b.z)}`).join('')),
        ...(cells.length > 0 ? { cells } : {}),
    };
    return {
        ...flat,
        layers: [
            ...flat.layers.filter(l => !isRoom(l)),
            ...(drawn.length > 0
                ? [
                      { ...SHADED_RIM, ...ends },
                      { ...SHADED_EDGE, ...ends, walls: true as const },
                  ]
                : []),
            ...flat.layers.filter(isRoom).map((l): FloorplanLayer => ({ ...l, ground: true })),
        ],
        heights,
    };
}

export interface LayerDrawingInput {
    affine: Affine;
    waterLoops: readonly Loop[];
    /** the other layers' rooms, each room's loops */
    ghostRooms: ReadonlyArray<readonly Loop[]>;
    rooms: ReadonlyArray<readonly Loop[]>;
}

export function layerDrawing({
    affine,
    waterLoops,
    ghostRooms,
    rooms,
}: LayerDrawingInput): FloorplanDrawingOutput {
    return {
        ...canvas,
        layers: [
            gridLayer(),
            ...filledWithEdge(
                affine,
                [waterLoops],
                waterFill,
                WATER.stroke,
                { strokeOpacity: WATER.opacity },
            ),
            ...filledWithEdge(
                affine,
                ghostRooms,
                mix(GHOST.fill, GHOST.opacity, BACKGROUND),
                GHOST.stroke,
                { strokeOpacity: GHOST.opacity },
            ),
            ...filledWithEdge(affine, rooms, ROOM.fill, ROOM.stroke, {
                strokeWidth: ROOM.strokeWidth,
            }),
        ],
    };
}
