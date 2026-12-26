import type { ZeldaGame } from '../icons.js';
import type { LayerPlan } from './layers.js';
import type { MapRoom } from './scene-commands.js';

/*
 * What a dungeon's floors are called: the floors the game's own pause map numbers its rooms on
 * (OOT-58, MM-69). A floor of the game's is a number here, 0 for 1F, 1 for 2F, -1 for B1.
 *
 * Majora's Mask counts them from each room's height in the scene's map data (command 0x1C;
 * MapDisp_InitSceneFloorData, z_map_disp.c), up from the lowest, which is 1F but for the temples
 * its code numbers from a basement. Ocarina of Time's are in its code alone (z_map_data.c), so the
 * floor each room is on is listed here, which room is on which floor and no height (ids commit: the
 * core's data-licensing.md, 2026-12-06); a room it shows on several is on the one it is drawn at.
 * `floor-names-archive.test.ts` holds Ocarina of Time's list to that code, and Majora's Mask's names to
 * the ones read off its map data.
 */

/** Ocarina of Time's rooms by the floor its pause map has them on. */
export const OOT_ROOM_FLOORS: Readonly<Record<string, Readonly<Record<string, readonly number[]>>>> = {
    deku_tree: { '3F': [10], '2F': [1, 2], '1F': [0], B1: [3, 4, 5, 6, 7, 8], B2: [9] },
    dodongos_cavern: { '2F': [2, 5, 6, 9, 10, 12], '1F': [0, 1, 3, 4, 7, 8, 11, 13, 14, 15] },
    jabu_jabu: { '1F': [0, 1, 2, 4, 5, 7, 8, 9, 10, 11, 12], B1: [3, 6, 13, 14] },
    forest_temple: {
        '2F': [6, 10, 11, 12, 13, 14, 19, 20],
        '1F': [0, 1, 2, 3, 4, 5, 7, 8, 15, 16, 18, 21],
        B1: [9],
        B2: [17],
    },
    fire_temple: {
        '5F': [8, 13],
        '4F': [7, 12, 14],
        '3F': [5, 9, 10, 11, 16, 23, 24, 25],
        '2F': [4, 6],
        '1F': [0, 1, 2, 3, 15, 17, 18, 19, 20, 21, 22],
    },
    water_temple: {
        '3F': [0, 4, 5, 6, 7, 10, 11, 13, 17, 19, 20],
        '2F': [21],
        '1F': [3, 8, 9, 12, 14, 16],
        B1: [15],
    },
    spirit_temple: {
        '4F': [22, 23, 24, 25, 26],
        '3F': [7, 8, 9, 10, 11, 16, 17, 18, 19, 20, 21],
        '2F': [4, 5, 6, 15],
        '1F': [0, 1, 2, 3, 12, 13, 14, 27],
    },
    shadow_temple: {
        B1: [0, 1, 2, 4],
        B2: [5, 6, 7, 8],
        B3: [9, 16],
        B4: [3, 10, 11, 12, 13, 14, 15, 17, 18, 19, 20, 21],
    },
    ice_cavern: { '1F': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
};

/** The floor the lowest of each temple's is, where the game has a pause map of floors (MM). */
export const MM_LOWEST_FLOOR: Readonly<Record<string, number>> = {
    Z2_MITURIN: 0,
    Z2_HAKUGIN: -1,
    Z2_SEA: -2,
    Z2_INISIE_N: -1,
    Z2_INISIE_R: 0,
};

/* heights nearer than this are one floor of MM's map */
const SAME_FLOOR = 5;

/** The game's floors a room is on: the one it is drawn at, and the lowest it reaches down to. */
export interface RoomFloors {
    drawnAt: number;
    lowest: number;
}

export const floorNumber = (name: string): number =>
    name.startsWith('B') ? -Number(name.slice(1)) : Number.parseInt(name, 10) - 1;
export const floorLabel = (n: number): string => (n < 0 ? `B${-n}` : `${n + 1}F`);

function mmRoomFloors(
    lowestFloor: number,
    rooms: ReadonlyArray<MapRoom | null>,
    drawnY: (room: number) => number | undefined,
): Map<number, RoomFloors> {
    const heights: number[] = [];
    for (const y of rooms.flatMap(r => (r ? [r.y] : [])).sort((a, b) => a - b)) {
        const below = heights.at(-1);
        if (below === undefined || y - below >= SAME_FLOOR) heights.push(y);
    }
    const out = new Map<number, RoomFloors>();
    rooms.forEach((room, n) => {
        const drawn = drawnY(n);
        if (!room || drawn === undefined) return;
        const own = heights.filter(y => y <= room.y).length - 1;
        const reached = heights.slice(own, own + room.extraFloors + 1).filter((y, i) => i === 0 || y <= drawn);
        out.set(n, { drawnAt: lowestFloor + own + reached.length - 1, lowest: lowestFloor + own });
    });
    return out;
}

/** Each room's floors in the game's own map; undefined for a place it numbers no floors of. */
export function roomFloors(
    { game, locId, sceneKey }: { game: ZeldaGame; locId: string; sceneKey: string },
    mapRooms: ReadonlyArray<MapRoom | null>,
    drawnY: (room: number) => number | undefined,
): Map<number, RoomFloors> | undefined {
    if (game === 'mm') {
        const lowest = MM_LOWEST_FLOOR[sceneKey];
        return lowest === undefined ? undefined : mmRoomFloors(lowest, mapRooms, drawnY);
    }
    const listed = OOT_ROOM_FLOORS[locId];
    if (!listed) return undefined;
    return new Map(
        Object.entries(listed).flatMap(([name, rooms]) => {
            const n = floorNumber(name);
            return rooms.map((r): [number, RoomFloors] => [r, { drawnAt: n, lowest: n }]);
        }),
    );
}

/* "1F"; "B1/1F"; "B1-2F" for three or more that follow on; "2F/3F/5F" */
function nameOf(floors: ReadonlySet<number>): string {
    const sorted = [...floors].sort((a, b) => a - b);
    const [first, last] = [sorted[0], sorted.at(-1)];
    if (first === undefined || last === undefined) throw new Error("none of a floor's rooms is on the game's map");
    const followsOn = sorted.length > 2 && last - first === sorted.length - 1;
    return followsOn ? `${floorLabel(first)}-${floorLabel(last)}` : sorted.map(floorLabel).join('/');
}

/**
 * The layers (top first) named by the game's floors their rooms are on. A floor only the bottoms of
 * tall rooms are on goes to the lowest layer with one of those. The lower of two with one name says so.
 */
export function nameFloors(layers: readonly LayerPlan[], floors: ReadonlyMap<number, RoomFloors>): LayerPlan[] {
    const on = layers.map(l => new Set(l.rooms.flatMap(r => floors.get(r)?.drawnAt ?? [])));
    for (const n of new Set([...floors.values()].map(f => f.lowest))) {
        if (on.some(s => s.has(n))) continue;
        const reaching = layers.map(l => l.rooms.some(r => floors.get(r)?.lowest === n));
        on[reaching.lastIndexOf(true)]?.add(n);
    }
    const taken = new Set<string>();
    return layers.map((layer, i) => {
        const name = nameOf(on[i] ?? new Set());
        const free = taken.has(name) ? `Lower ${name}` : name;
        if (taken.has(free)) throw new Error(`three floors are all ${name}`);
        taken.add(free);
        return { ...layer, name: free };
    });
}
