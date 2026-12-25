import { waysOutByExit } from './exit-pins.js';
import { boxOf, roomOf } from './floors.js';
import type { Vec3 } from './collision.js';
import type { DoorScene } from './door-rules.js';
import { coverOver } from './holes.js';
import type { PlacedCrossing } from './nav.js';
import type { SceneData } from './scene-data.js';

/*
 * Ways out that lead back into the same scene (MM-70): they join two of its rooms as a staircase does,
 * without a door between them. Majora's Mask's only: an Ocarina of Time scene with floors has none but
 * the Lost Woods' wrong turns, which lead back to its start.
 */

/** The entrance scene (an entrance's bits 9 up, sSceneEntranceTable) of each scene that has one. */
export const OWN_ENTRANCE_SCENE: Readonly<Record<string, number>> = { Z2_CASTLE: 0x1a, Z2_INISIE_R: 0x15 };
/* ... and of the places drawn on one floor with one, which need no way between floors */
const ONE_FLOOR_ENTRANCE_SCENE: Readonly<Record<string, number>> = {
    Z2_SINKAI: 0x22,
    Z2_LAST_ZORA: 0x44,
    Z2_12HAKUGINMAE: 0x59,
    Z2_30GYOSON: 0x34,
    Z2_31MISAKI: 0x35,
    Z2_IKANA: 0x10,
};
const ENTRANCE_SCENE_SHIFT = 9;
const SPAWN_SHIFT = 4;
const SPAWN_MASK = 0x1f;
/* a way out this near a door between the same two rooms is that door's */
const DOOR_REACH = 200;
/* a start this near a way out is at its mouth */
const MOUTH_REACH = 500;

/* a way out's middle, and the ends of its longer side across it */
function opening(corners: readonly Vec3[]): { mid: Vec3; a: [number, number]; b: [number, number] } {
    const box = boxOf(corners);
    if (!box) throw new Error('a way out has no corners');
    const { min, max } = box;
    const mid = { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 };
    return max.x - min.x >= max.z - min.z
        ? { mid, a: [min.x, mid.z], b: [max.x, mid.z] }
        : { mid, a: [mid.x, min.z], b: [mid.x, max.z] };
}

type SceneOf = Pick<DoorScene, 'game' | 'sceneKey'>;
const leadsTo = (scene: number | undefined, entrance: number) => entrance >> ENTRANCE_SCENE_SHIFT === scene;

/* the room and place one of this scene's own entrances puts the player at */
function landing(s: SceneOf, data: SceneData, entrance: number): { room: number; at: Vec3 } {
    const spawn = data.spawns[(entrance >> SPAWN_SHIFT) & SPAWN_MASK];
    const at = spawn && data.starts[spawn.start];
    if (!spawn || !at) throw new Error(`${s.sceneKey} has no start for its own entrance ${entrance.toString(16)}`);
    return { room: spawn.room, at };
}

export function ownExitWays(s: DoorScene, data: SceneData): PlacedCrossing[] {
    return waysOutByExit(data.collision).flatMap(([exit, ways]) => {
        const entrance = data.exits[exit - 1];
        if (entrance === undefined) throw new Error(`exit ${exit} is not in the exit list`);
        if (s.game !== 'mm' || !leadsTo(OWN_ENTRANCE_SCENE[s.sceneKey], entrance)) return [];
        const to = landing(s, data, entrance);
        return ways.flatMap((corners): PlacedCrossing[] => {
            const { mid, a, b } = opening(corners);
            const from = roomOf([mid, mid, mid], data.roomBoxes);
            const byDoor = s.doors.some(
                d =>
                    [d.front, d.back].includes(from) &&
                    [d.front, d.back].includes(to.room) &&
                    Math.hypot(d.x - mid.x, d.z - mid.z) <= DOOR_REACH,
            );
            if (from === to.room || byDoor) return [];
            const cover = coverOver(s, data, { rooms: [from], at: mid });
            return [{ from, to: to.room, kind: 'teleport', a, b, dest: [to.at.x, to.at.z], ...cover }];
        });
    });
}

/**
 * What a way back into the scene is called, since "Exit to" where Link already is says nothing: the floor
 * it leads to, "Way through" when he comes out by another such way (a tunnel's two mouths), else "Turns you
 * back" (a current, a pit or a wrong turn puts him where he came in). Undefined for any other exit.
 */
export function ownExitLabel(
    s: SceneOf,
    data: SceneData,
    floors: readonly { name: string; rooms: readonly number[] }[],
): (entrance: number) => string | undefined {
    const own = OWN_ENTRANCE_SCENE[s.sceneKey] ?? ONE_FLOOR_ENTRANCE_SCENE[s.sceneKey];
    if (s.game !== 'mm' || own === undefined) return () => undefined;
    const isOwn = (exit: number) => leadsTo(own, data.exits[exit - 1] ?? -1);
    const mouths = waysOutByExit(data.collision)
        .filter(([exit]) => isOwn(exit))
        .flatMap(([, ways]) => ways.map(w => opening(w).mid));
    return entrance => {
        if (!leadsTo(own, entrance)) return undefined;
        const { room, at } = landing(s, data, entrance);
        const floor = floors.find(f => f.rooms.includes(room));
        if (floors.length > 1 && floor) return `Way to ${floor.name}`;
        const atMouth = mouths.some(m => Math.hypot(m.x - at.x, m.y - at.y, m.z - at.z) < MOUTH_REACH);
        return atMouth ? 'Way through' : 'Turns you back';
    };
}
