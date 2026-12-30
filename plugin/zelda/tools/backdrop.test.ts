import { describe, expect, it } from 'vitest';
import type { AssetOutput } from '@mabelguide/sdk';
import { layerTask, locationMap, wholeBatches, zeldaExtractor } from './assets.js';
import { drawnArchive, drawnResources, level, type DrawnScene, type Place } from './fixture-drawn.js';
import { jpegOf } from './fixture-jpeg.js';

/*
 * A made-up room kept as Ocarina of Time keeps its painted ones: plain shapes in marker colours, a
 * picture, and the fixed camera it was painted from. The camera stands at one end, high up, and looks
 * along +z and halfway down; -x is then on the picture's right. The picture is drawn here by asking,
 * for each of its pixels, which surface a line from the camera meets first.
 */

const [W, H] = [640, 480];
const EYE: Place = [0, 220, -150];
const DOWN = 0x2000;
const PAINT = { left: [200, 60, 40], right: [40, 70, 190] } as const;
const MARKER: Place = [0, 255, 0];
const FOV_DEG = 60;

/** A level part of the room, and its paint at a place. */
interface Painted {
    x: [number, number];
    z: [number, number];
    y: number;
    paint: (x: number) => readonly [number, number, number];
}
const FLOOR: Painted = { x: [-100, 100], z: [-100, 100], y: 0, paint: x => (x > 0 ? PAINT.left : PAINT.right) };

function pictureOf(surfaces: readonly Painted[]): Uint8Array {
    const focal = H / 2 / Math.tan((FOV_DEG * Math.PI) / 360);
    const half = Math.SQRT1_2;
    const colours = Array.from({ length: W * H }, (_, i): readonly [number, number, number] => {
        const [across, up] = [((i % W) + 0.5 - W / 2) / focal, (H / 2 - Math.floor(i / W) - 0.5) / focal];
        const ray = { x: -across, y: -half + up * half, z: half + up * half };
        const met = surfaces
            .map(s => ({ s, far: (s.y - EYE[1]) / ray.y }))
            .map(({ s, far }) => ({ s, far, x: EYE[0] + ray.x * far, z: EYE[2] + ray.z * far }))
            .filter(({ s, far, x, z }) => far > 0 && x >= s.x[0] && x <= s.x[1] && z >= s.z[0] && z <= s.z[1])
            .sort((a, b) => a.far - b.far)[0];
        return met ? met.s.paint(met.x) : [8, 8, 8];
    });
    return jpegOf(W, H, (x, y) => colours[Math.min(y, H - 1) * W + Math.min(x, W - 1)] ?? [0, 0, 0]);
}

const room = (over: Partial<DrawnScene> = {}): DrawnScene => ({
    sceneKey: 'link_home_scene',
    floors: [{ tris: level([-100, 100], [-100, 100], 0) }, { tris: level([40, 80], [-20, 20], 40) }],
    shapes: [{ tris: level([-100, 100], [-100, 100], 0), plain: MARKER }],
    pictures: [pictureOf([FLOOR])],
    cameras: [{ setting: 0, at: 0 }, { setting: 25, at: 3 }],
    /* a place, a turn (binary angles, down first) and the settings: field of view × 100, no picture named */
    cameraWords: [[9, 9, 9], [9, 9, 9], [9, 9, 9], EYE, [DOWN, 0, 0], [FOV_DEG * 100, -1, -1]],
    ...over,
});

function mapOf(scene: DrawnScene): Extract<AssetOutput, { kind: 'image' }> {
    const outputs = zeldaExtractor('oot').buildAsset('render.links_house', [drawnArchive('oot', scene)]);
    const map = outputs.find(o => o.kind === 'image' && o.purpose === 'map');
    if (map?.kind !== 'image') throw new Error('the room has a map');
    return map;
}

/* the room's map, asked for its colour over a place in the room */
function drawn(scene: DrawnScene): (x: number, z: number) => number[] {
    const { map } = locationMap(drawnResources('oot', scene), 'oot', 'links_house');
    if (!map) throw new Error('the room has a floor');
    const task = layerTask(scene.sceneKey, map, 0);
    const picture = mapOf(scene);
    const [a, b, tx, c, d, ty] = task.affine;
    const k = picture.width / task.viewBox[0];
    return (x, z) => {
        const at = (Math.round((c * x + d * z + ty) * k) * picture.width + Math.round((a * x + b * z + tx) * k)) * 4;
        return [...picture.pixels.subarray(at, at + 3)];
    };
}

const redder = ([r = 0, , b = 0]: number[]) => r > b * 1.5;
const bluer = ([r = 0, , b = 0]: number[]) => b > r * 1.5;

/* each test draws a whole room, seconds of work even alone: room for a loaded machine, not a budget */
describe('OOT-43: a room the game shows as a painted picture', { timeout: 120_000 }, () => {
    it('wears its picture from above, each side on its own side', () => {
        const over = drawn(room());
        expect(redder(over(60, 60))).toBe(true);
        expect(bluer(over(-60, 60))).toBe(true);
    });

    it('shows none of the marker colours its shapes are kept in', () => {
        const { pixels } = mapOf(room());
        let marked = 0;
        for (let i = 0; i < pixels.length; i += 4) if ((pixels[i + 1] ?? 0) > 1.6 * Math.max(pixels[i] ?? 0, pixels[i + 2] ?? 0)) marked++;
        expect(marked).toBe(0);
    });

    it('draws what only the collision holds, a table, with an edge round it', () => {
        const over = drawn(room());
        const light = (rgb: number[]) => rgb.reduce((a, b) => a + b, 0);
        const sides = Array.from({ length: 9 }, (_, i) => light(over(36 + i, 0)));
        expect(Math.min(...sides)).toBeLessThan(light(over(60, 0)) * 0.6);
        expect(Math.min(...sides)).toBeLessThan(light(over(25, 0)) * 0.6);
    });

    it("gives the floor behind a table the floor's look, not the table's", () => {
        const table: Painted = { x: [-60, 60], z: [-20, 0], y: 60, paint: () => [240, 240, 240] };
        const floor: Painted = { ...FLOOR, paint: () => PAINT.left };
        const over = drawn(room({
            floors: [{ tris: level(FLOOR.x, FLOOR.z, FLOOR.y) }, { tris: level(table.x, table.z, table.y) }],
            pictures: [pictureOf([floor, table])],
        }));
        const [r = 0, g = 0, b = 0] = over(0, -10);
        expect(Math.min(r, g, b)).toBeGreaterThan(150);
        /* in a line from the camera over the table's far edge to the floor */
        for (const z of [8, 25, 40]) expect(redder(over(40, z)), `${z} behind it`).toBe(true);
    });

    it('is drawn in plain neutral colours when it has no picture, what stands on the floor lighter', () => {
        const over = drawn(room({ pictures: [], cameras: [], cameraWords: [] }));
        const [floor, table] = [over(-60, 60), over(60, 0)];
        for (const rgb of [floor, table]) expect(Math.max(...rgb) - Math.min(...rgb)).toBeLessThan(40);
        expect(table[0]).toBeGreaterThan(floor[0] ?? 255);
    });

    it('stops on a picture that is missing or no picture, and takes a room of real textures as it is', () => {
        const scene = room();
        const textured = room({ shapes: [{ tris: level([-100, 100], [-100, 100], 0), texel: [90, 60, 30] }] });
        const res = drawnResources('oot', textured);
        const { whole } = locationMap(res, 'oot', 'links_house');
        const texels = whole && wholeBatches(res, textured.sceneKey, whole).flatMap(b => b.tris.map(t => t.tex));
        expect(texels?.some(t => t?.startsWith('painted/'))).toBe(false);
        const lost = drawnResources('oot', { ...scene, more: { 'scenes/shared/link_home_scene/picture_0': new Uint8Array(80) } });
        const { whole: broken } = locationMap(lost, 'oot', 'links_house');
        expect(() => broken && wholeBatches(lost, scene.sceneKey, broken)).toThrow(/not a JPEG/);
        const missing = broken && { ...broken, data: { ...broken.data, pictures: ['scenes/none'] } };
        expect(() => missing && wholeBatches(lost, scene.sceneKey, missing)).toThrow(/has no scenes\/none/);
    });
});
