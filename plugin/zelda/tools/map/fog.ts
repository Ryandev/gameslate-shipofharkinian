import type { Condition } from '@gameslate/sdk';
import {
    mmDungeonMapHeld,
    mmRoomEnteredBy,
    ootDungeonMapHeld,
    ootRoomEnteredBy,
} from '../../live.js';
import type { ZeldaGame } from '../icons.js';
import type { SceneGeom } from './geometry.js';
import { cellLoops } from './raster.js';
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
}

/** Whether the player has seen a room of the scene; undefined where the game keeps no rooms. */
function roomSeenBy(game: ZeldaGame, scene: number): ((room: number) => Condition) | undefined {
    const map = game === 'oot' ? ootDungeonMapHeld(scene) : mmDungeonMapHeld(scene);
    if (map === undefined) return undefined;
    const entered = game === 'oot' ? ootRoomEnteredBy : mmRoomEnteredBy;
    return room => ({ any: [entered(scene, room), map] });
}

const cellId = (rooms: readonly number[]): string => `room-${rooms.join('.')}`;

/**
 * A layer's rooms as cells, each `room-<n>`; undefined where the game keeps no rooms entered. Where
 * rooms lie over one another, or several draw the same floor, the shared part is a cell of its own
 * (`room-2.5`), seen with any of them, so the fog of one never covers another the player has been in.
 */
export function layerFog(
    where: { game: ZeldaGame; sceneNum: number },
    scene: Pick<SceneGeom, 'grid' | 'rooms' | 'roomWater'>,
    rooms: readonly number[],
): LayerFog | undefined {
    const seenBy = roomSeenBy(where.game, where.sceneNum);
    if (!seenBy) return undefined;
    const roomsOver = new Map<number, Set<number>>();
    for (const room of rooms) {
        for (const part of [scene.rooms.get(room), scene.roomWater.get(room)]) {
            for (const square of part?.cells ?? []) {
                roomsOver.set(square, (roomsOver.get(square) ?? new Set()).add(room));
            }
        }
    }
    const exploredWhen: Record<string, Condition> = {};
    const shapesOf = (cellsOf: (room: number) => Cells | undefined): CellShape[] => {
        const parts = new Map<string, Cells>();
        for (const square of new Set(rooms.flatMap(r => [...(cellsOf(r) ?? [])]))) {
            const over = [...(roomsOver.get(square) ?? [])].sort((a, b) => a - b);
            const id = cellId(over);
            exploredWhen[id] = over.length === 1 ? seenBy(over[0] ?? 0) : { any: over.map(seenBy) };
            parts.set(id, (parts.get(id) ?? new Set()).add(square));
        }
        return [...parts].map(([cell, squares]) => ({ cell, loops: cellLoops(squares, scene.grid) }));
    };
    const water = shapesOf(r => scene.roomWater.get(r)?.cells);
    const floors = shapesOf(r => scene.rooms.get(r)?.cells);
    const outlines = rooms.flatMap(room => {
        const loops = (scene.rooms.get(room) ?? scene.roomWater.get(room))?.loops ?? [];
        exploredWhen[cellId([room])] = seenBy(room);
        return loops.length ? [{ cell: cellId([room]), loops }] : [];
    });
    return { shapes: { water, floors, outlines }, exploredWhen };
}
