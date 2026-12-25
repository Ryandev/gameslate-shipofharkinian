import type { Condition, MapLandmark } from '@gameslate/sdk';
import {
    mmDungeonMapHeld,
    mmRoomEnteredBy,
    ootDungeonMapHeld,
    ootRoomEnteredBy,
} from '../../live.js';
import type { ZeldaGame } from '../icons.js';
import type { SceneGeom } from './geometry.js';
import { cellLoops, refineCells, trianglesToCells } from './raster.js';
import type { Cells, Loop } from './raster.js';

/*
 * A dungeon floor's rooms as map cells the player has or hasn't been in (MAP-19 in the core): both
 * games' saves keep a bit for each dungeon room entered, which their own dungeon maps colour rooms
 * by, and show every room once the Dungeon Map is held (z_map_exp.c in both, z_map_disp.c in Majora's
 * Mask). Neither keeps rooms anywhere else, so no other place has fog.
 */

export interface CellShape {
    cell: string;
    loops: Loop[];
}

export interface FogShapes {
    water: CellShape[];
    floors: CellShape[];
    /** each room's own edge: its floor's, or its water's where it is all water */
    outlines: CellShape[];
}

export interface LayerFog {
    shapes: FogShapes;
    exploredWhen: Record<string, Condition>;
    /** seen once any of these rooms is */
    seenWith: (rooms: readonly number[]) => Condition;
}

/** Whether the player has seen a room of the scene; undefined where the game keeps no rooms. */
function roomSeenBy(game: ZeldaGame, scene: number): ((room: number) => Condition) | undefined {
    const map = game === 'oot' ? ootDungeonMapHeld(scene) : mmDungeonMapHeld(scene);
    if (map === undefined) return undefined;
    const entered = game === 'oot' ? ootRoomEnteredBy : mmRoomEnteredBy;
    return room => ({ any: [entered(scene, room), map] });
}

/* the grid's square is cut in this many along each side where water meets another room's floor */
const WATER_PARTS = 4;

/** The cell of what these rooms share: a floor each draws, a pin in each. */
export const cellId = (rooms: readonly number[]): string => `room-${rooms.join('.')}`;

/** The rooms `cellId` made a cell of. */
export const cellRooms = (cell: string): number[] => cell.replace('room-', '').split('.').map(Number);

/**
 * A pin as a layer's map holds it (the core's MAP-99): on a map that hides rooms, with the cell of the
 * rooms it is in, and the layer told when that cell is seen where no shape of it has said so (a pin of
 * two rooms, or of a room another floor draws). Any other map has no cells, so the pin names none.
 */
export function pinOnLayer(pin: MapLandmark, fog: LayerFog | undefined): MapLandmark {
    const { cell, ...rest } = pin;
    if (!fog || cell === undefined) return rest;
    fog.exploredWhen[cell] ??= fog.seenWith(cellRooms(cell));
    return pin;
}

/**
 * A layer's rooms as cells, each `room-<n>`; undefined where the game keeps no rooms entered. Where
 * rooms lie over one another, or several draw the same floor, the shared part is a cell of its own
 * (`room-2.5`), seen with any of them, so the fog of one never covers another the player has been in.
 * Water is cut finer, to another room's floor as it lies: the app's shaded ground follows the floor's own
 * line, so by the grid's squares a strip of a hidden room's water would show beside it, or that water's
 * fog cover the edge of a floor the player has been on.
 */
export function layerFog(
    where: { game: ZeldaGame; sceneNum: number },
    scene: Pick<SceneGeom, 'grid' | 'rooms' | 'roomWater' | 'floors'>,
    rooms: readonly number[],
): LayerFog | undefined {
    const seenBy = roomSeenBy(where.game, where.sceneNum);
    if (!seenBy) return undefined;
    const floorOf = (room: number): Cells => scene.rooms.get(room)?.cells ?? new Set();
    const waterOf = (room: number): Cells => scene.roomWater.get(room)?.cells ?? new Set();
    const roomsAt = (cellsOf: ReadonlyArray<(room: number) => Cells>): Map<number, Set<number>> => {
        const over = new Map<number, Set<number>>();
        for (const room of rooms) {
            for (const square of cellsOf.flatMap(of => [...of(room)])) {
                over.set(square, (over.get(square) ?? new Set()).add(room));
            }
        }
        return over;
    };
    const seenWith = (some: readonly number[]): Condition => {
        const [only, ...others] = some;
        return only !== undefined && others.length === 0 ? seenBy(only) : { any: some.map(seenBy) };
    };
    const exploredWhen: Record<string, Condition> = {};
    const shapesOf = (cellsOf: (room: number) => Cells, roomsOver: Map<number, Set<number>>, grid: number): CellShape[] => {
        const parts = new Map<string, Cells>();
        for (const square of new Set(rooms.flatMap(r => [...cellsOf(r)]))) {
            const over = [...(roomsOver.get(square) ?? [])].sort((a, b) => a - b);
            const id = cellId(over);
            exploredWhen[id] = seenWith(over);
            parts.set(id, (parts.get(id) ?? new Set()).add(square));
        }
        return [...parts].map(([cell, squares]) => ({ cell, loops: cellLoops(squares, grid) }));
    };
    const fine = scene.grid / WATER_PARTS;
    const fineWater = new Map(rooms.map(r => [r, refineCells(waterOf(r), WATER_PARTS)]));
    const fineWaterOf = (room: number): Cells => fineWater.get(room) ?? new Set();
    const wet = new Set([...fineWater.values()].flatMap(cells => [...cells]));
    /* only where there is water: cutting every floor this fine slows a build by a third */
    const fineFloorOf = (room: number): Cells => {
        const floor = wet.size > 0 ? trianglesToCells(scene.floors.byRoom.get(room) ?? [], fine) : [];
        return new Set([...floor].filter(square => wet.has(square)));
    };
    const water = shapesOf(fineWaterOf, roomsAt([fineFloorOf, fineWaterOf]), fine);
    const floors = shapesOf(floorOf, roomsAt([floorOf, waterOf]), scene.grid);
    const outlines = rooms.flatMap(room => {
        const loops = (scene.rooms.get(room) ?? scene.roomWater.get(room))?.loops ?? [];
        exploredWhen[cellId([room])] = seenBy(room);
        return loops.length ? [{ cell: cellId([room]), loops }] : [];
    });
    return { shapes: { water, floors, outlines }, exploredWhen, seenWith };
}
