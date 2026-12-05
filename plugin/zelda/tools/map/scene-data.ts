import type { ZeldaGame } from '../icons.js';
import type { O2rArchive } from '../o2r.js';
import { readCollision } from './collision.js';
import type { Collision, Vec3 } from './collision.js';
import { boxOf } from './floors.js';
import type { Box } from './floors.js';
import { Reader } from './reader.js';
import { readSceneCommands } from './scene-commands.js';
import type { ActorSpawn } from './scene-commands.js';

/* What a map needs from one scene's files in the archive. */

export interface SceneData {
    collision: Collision;
    /** room number → its actor list (the room file's main header) */
    actors: Map<number, ActorSpawn[]>;
    /** the scene's exit list */
    exits: number[];
    /** room number → the extent of the room's drawn vertices (rooms with none are left out) */
    roomBoxes: Map<number, Box>;
}

/* a Vtx resource: after the 64-byte header a u32 version word, the count, then 16-byte vertices
 * (s16 x, y, z first) */
const VTX_COUNT_AT = 68;
const VTX_BYTES = 16;

export function readVertexPositions(bytes: Uint8Array): Vec3[] {
    const r = new Reader(bytes, VTX_COUNT_AT);
    const n = r.u32();
    if (VTX_COUNT_AT + 4 + n * VTX_BYTES !== bytes.length) {
        throw new Error(`a vertex list of ${n} doesn't fill ${bytes.length} bytes`);
    }
    return Array.from({ length: n }, () => {
        const x = r.i16();
        const y = r.i16();
        const z = r.i16();
        r.skip(VTX_BYTES - 6);
        return { x, y, z };
    });
}

/* the archive's files by folder, built once per archive: scanning every path per scene is slow */
const folders = new WeakMap<O2rArchive, Map<string, string[]>>();

function filesIn(base: O2rArchive, dir: string): string[] {
    let index = folders.get(base);
    if (!index) {
        index = new Map();
        for (const p of base.paths()) {
            const at = p.lastIndexOf('/') + 1;
            const list = index.get(p.slice(0, at));
            if (list) list.push(p);
            else index.set(p.slice(0, at), [p]);
        }
        folders.set(base, index);
    }
    return index.get(dir) ?? [];
}

/* the scene's folder: dungeons with Master Quest variants under `nonmq/`, the rest of OoT under
 * `shared/` (as sceneDir finds it, from the index) */
function sceneFolder(base: O2rArchive, sceneKey: string): string | undefined {
    return ['nonmq', 'shared']
        .map(v => `scenes/${v}/${sceneKey}/`)
        .find(dir => filesIn(base, dir).length > 0);
}

export const hasScene = (base: O2rArchive, sceneKey: string): boolean =>
    sceneFolder(base, sceneKey) !== undefined;

function mustRead(base: O2rArchive, path: string): Uint8Array {
    const bytes = base.read(path);
    if (!bytes) throw new Error(`${base.name} has no ${path}`);
    return bytes;
}

/** Undefined when the archive has no such scene. */
export function readSceneData(
    base: O2rArchive,
    game: ZeldaGame,
    sceneKey: string,
): SceneData | undefined {
    const dir = sceneFolder(base, sceneKey);
    if (!dir) return undefined;
    const scene = readSceneCommands(mustRead(base, `${dir}${sceneKey}`), game);
    if (!scene.collision) throw new Error(`${sceneKey} names no collision`);
    const files = filesIn(base, dir);
    const actors = new Map<number, ActorSpawn[]>();
    const roomBoxes = new Map<number, Box>();
    scene.rooms.forEach((room, n) => {
        actors.set(n, readSceneCommands(mustRead(base, room), game).actors);
        const vertices = files
            .filter(f => f.startsWith(`${room}Vtx_`))
            .flatMap(f => readVertexPositions(mustRead(base, f)));
        const box = boxOf(vertices);
        if (box) roomBoxes.set(n, box);
    });
    return {
        collision: readCollision(mustRead(base, scene.collision)),
        actors,
        exits: scene.exits,
        roomBoxes,
    };
}
