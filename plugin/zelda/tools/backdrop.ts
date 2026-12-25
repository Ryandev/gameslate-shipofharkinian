import type { Vec3 } from './map/collision.js';
import { floorTriangles } from './map/floors.js';
import type { SceneData } from './map/scene-data.js';
import { decodeJpeg } from './jpeg.js';
import type { Corners, PaintedView } from './painted-view.js';
import type { ZeldaResources } from './resources.js';
import { paintRoom, type PaintedRoom } from './room-paint.js';
import { facesUp } from './scene-ground.js';
import type { Batch, SceneTriangle, SceneVertex } from './scene.js';

/*
 * The rooms Ocarina of Time shows as a painted picture (Link's House, the shops, the Market): what it
 * keeps of them is plain shapes in marker colours, never seen in play. Told by just that: a scene
 * whose every shape is without a texture. Each is painted from above (room-paint.ts) with its pictures.
 */

/** the camera setting of a picture's own, fixed camera */
const PICTURE_CAMERA = 25;
/** a picture resource's header, before its JPEG */
const PICTURE_HEADER_BYTES = 68;
const TURN = Math.PI / 32768;

/** The Market's picture is a ring of four round one camera that turns, each a quarter turn. */
const RINGS: Readonly<Record<string, readonly string[]>> = { market_day_scene: ['', '2', '3', '4'] };
/** the camera setting of a ring's middle */
const RING_CAMERA = 26;
const ringFace = (n: string) => `textures/vr_MDVR_static/gMarketDay${n}BgTex`;
const ringPalette = (n: string) => `textures/vr_MDVR_pal_static/gMarketDayBg${n}TLUT`;

function ringViews(resources: ZeldaResources, sceneKey: string, { collision }: SceneData): PaintedView[] {
    const ring = RINGS[sceneKey];
    if (!ring) return [];
    const camera = collision.cameras.find(c => c.setting === RING_CAMERA);
    const eye = camera && collision.cameraWords[camera.at];
    if (!eye) throw new Error(`${sceneKey} has no camera in the middle of its pictures`);
    return ring.map((n, i) => {
        const face = resources.texture(ringFace(n), ringPalette(n), 256);
        if (!face) throw new Error(`${resources.base.name} has no picture ${i + 1} of the Market`);
        return { eye, yaw: Math.PI - (i * Math.PI) / 2, pitch: 0, fovDeg: 90, picture: face.image };
    });
}

/* each fixed camera's place, turn and settings (its field of view in hundredths, its picture or -1) */
function pictureViews(resources: ZeldaResources, data: SceneData): PaintedView[] {
    const { cameras, cameraWords } = data.collision;
    return cameras
        .filter(c => c.setting === PICTURE_CAMERA)
        .flatMap((camera, i) => {
            const [eye, turn, settings] = cameraWords.slice(camera.at, camera.at + 3);
            if (!eye || !turn || !settings) throw new Error('a fixed camera without its settings');
            const path = data.pictures[settings.y >= 0 ? settings.y : i];
            if (path === undefined) return [];
            /* from the game's own archive: a pack's picture may be of any size and kind */
            const file = resources.base.read(path);
            if (!file) throw new Error(`${resources.base.name} has no ${path}`);
            const picture = decodeJpeg(file.subarray(PICTURE_HEADER_BYTES));
            return [{ eye, yaw: turn.y * TURN, pitch: -turn.x * TURN, fovDeg: settings.x / 100, picture }];
        });
}

/** Whether what a scene draws only stands in for a picture. */
export const standsIn = (drawn: readonly Batch[]): boolean =>
    drawn.length > 0 && drawn.every(b => b.tris.every(t => !t.tex));

/** texture coordinates are 32 to a texel */
const TEXEL = 32;
const CLAMP = 2;
/** the walls, as a share of the room's own light */
const WALL_SHADE = 0.72;

function painted(corners: Corners, name: string, room: PaintedRoom): SceneTriangle {
    const vertex = (p: Vec3): SceneVertex => ({
        x: p.x, y: p.y, z: p.z,
        s: ((p.x - room.x0) / room.unit) * TEXEL,
        t: ((p.z - room.z0) / room.unit) * TEXEL,
        r: 255, g: 255, b: 255, a: 255,
    });
    const top = facesUp(corners) > FACES_UP;
    const [r, g, b] = room.mean;
    return {
        v: [vertex(corners[0]), vertex(corners[1]), vertex(corners[2])],
        tex: top ? name : null,
        tlut: null,
        cms: CLAMP, cmt: CLAMP, scaleS: 1, scaleT: 1, uls: 0, ult: 0,
        lighting: true,
        prim: [r * WALL_SHADE, g * WALL_SHADE, b * WALL_SHADE, 255],
        secTex: null, cms1: 0, cmt1: 0, uls1: 0, ult1: 0,
    };
}

/** steeper than this is a wall: seen from above, a line */
const FACES_UP = 0.05;

/**
 * A stand-in scene as its map draws it: its shapes and its floors (tables and beds are often only
 * there), the ones facing up wearing the room's picture from above. Collision's walls are left out: the
 * camera often stands behind one.
 */
export function paintedScene(resources: ZeldaResources, sceneKey: string, data: SceneData, drawn: readonly Batch[]): Batch[] {
    const shapes: Corners[] = [...drawn.flatMap(b => b.tris.map(t => t.v)), ...floorTriangles(data.collision)];
    const views = [...pictureViews(resources, data), ...ringViews(resources, sceneKey, data)];
    const room = paintRoom(shapes.filter(t => facesUp(t) > FACES_UP), shapes, views);
    if (!room) return [...drawn];
    const name = `painted/${sceneKey}`;
    resources.bake(name, room.picture);
    return [{ translucent: false, tris: shapes.map(t => painted(t, name, room)) }];
}
