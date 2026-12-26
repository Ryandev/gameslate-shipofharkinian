import { describe, expect, it } from 'vitest';
import { locationMap } from './assets.js';
import { drawnResources, type FixtureShape, type FixtureTriangle } from './fixture-drawn.js';
import { SceneView } from './scene-view.js';

const SKY = { top: [0, 0, 255], low: [0, 0, 255] } as const;
const RED: [number, number, number] = [200, 0, 0];
const GREEN: [number, number, number] = [0, 200, 0];

/* a board across the view, facing a camera that looks down the scene's -z */
const board = (z: number, [x0, x1]: [number, number], [y0, y1]: [number, number]): FixtureTriangle[] => [
    [[x0, y0, z], [x1, y0, z], [x1, y1, z]],
    [[x0, y0, z], [x1, y1, z], [x0, y1, z]],
];

/* the made-up place seen from a hundred up, looking down -z, a hundred by a hundred */
function seen(...shapes: FixtureShape[]) {
    const res = drawnResources('oot', {
        sceneKey: 'spot04_scene',
        floors: [{ tris: [[[-900, 0, -900], [-900, 0, 900], [900, 0, 900]]] }],
        shapes,
    });
    const { whole } = locationMap(res, 'oot', 'kokiri_forest');
    const view = new SceneView(res, { eye: { x: 0, y: 100, z: 0 }, yaw: Math.PI, pitch: 0, fovDeg: 90 }, { width: 100, height: 100 });
    view.drawScene(whole?.drawn ?? []);
    const picture = view.picture(SKY);
    return (x: number, y: number) => [...picture.pixels.subarray((y * 100 + x) * 4, (y * 100 + x) * 4 + 3)];
}
const isRed = ([r = 0, g = 0, b = 0]: number[]) => r > 50 && g < 20 && b < 20;
const isGreen = ([r = 0, g = 0, b = 0]: number[]) => g > 50 && r < 20 && b < 20;
const isSky = ([r, g, b]: number[]) => r === 0 && g === 0 && b === 255;

describe('OOT-143, MM-143: a place as someone standing in it sees it', () => {
    it('draws a thing half as large twice as far off, with the sky round it', () => {
        /* 90 degrees across: at 200 off, 200 is the picture's half */
        const near = seen({ tris: board(-200, [-100, 100], [0, 200]), plain: RED });
        expect([near(27, 50), near(73, 50)].every(isRed)).toBe(true);
        expect([near(22, 50), near(78, 50)].every(isSky)).toBe(true);
        const far = seen({ tris: board(-400, [-100, 100], [0, 200]), plain: RED });
        expect([far(39, 50), far(61, 50)].every(isRed)).toBe(true);
        expect([far(35, 50), far(65, 50)].every(isSky)).toBe(true);
    });

    it('puts what is nearer over what is further, whichever is drawn first', () => {
        const [front, back] = [{ tris: board(-200, [-50, 50], [50, 150]), plain: RED }, { tris: board(-400, [-300, 300], [-100, 300]), plain: GREEN }];
        for (const at of [seen(front, back), seen(back, front)]) {
            expect(isRed(at(50, 50))).toBe(true);
            expect(isGreen(at(25, 50))).toBe(true);
        }
    });

    it('cuts a floor that runs on behind the camera, and shows nothing that is behind it', () => {
        const floor: FixtureTriangle[] = [[[-900, 0, 900], [900, 0, 900], [900, 0, -900]], [[-900, 0, 900], [900, 0, -900], [-900, 0, -900]]];
        const at = seen({ tris: floor, plain: GREEN });
        expect(isGreen(at(50, 95))).toBe(true);
        expect(isSky(at(50, 40))).toBe(true);
        const behind = seen({ tris: board(200, [-100, 100], [0, 200]), plain: RED });
        expect(isSky(behind(50, 50))).toBe(true);
    });
});
