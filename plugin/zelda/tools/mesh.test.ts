import { describe, expect, it } from 'vitest';
import { drawnResources, level } from './fixture-drawn.js';
import { buildMesh } from './mesh.js';
import type { SceneTriangle, SceneVertex } from './scene.js';

/* made-up surfaces (no game data), each with a texture of its own the size a texture pack's is brought to */
const PACK_SIDE = 128;
const SHADES = 100;

function brightnessTexture(brightness: number): Uint8Array {
    const texels = PACK_SIDE * PACK_SIDE;
    const raw = new Uint8Array(80 + texels).fill(brightness, 80);
    raw.set(Buffer.from('XETO', 'latin1'), 4);
    const view = new DataView(raw.buffer);
    [6, PACK_SIDE, PACK_SIDE, texels].forEach((v, i) => view.setUint32(64 + i * 4, v, true));
    return raw;
}

const corner = (x: number, z: number): SceneVertex => ({ x, y: 0, z, s: 0, t: 0, r: 255, g: 255, b: 255, a: 255 });
const surface = (tex: string): SceneTriangle => ({
    v: [corner(0, 0), corner(0, 10), corner(10, 10)],
    tex, tlut: null, cms: 0, cmt: 0, scaleS: 1, scaleT: 1, uls: 0, ult: 0,
    lighting: true, prim: [255, 255, 255, 255], secTex: null, cms1: 0, cmt1: 0, uls1: 0, ult1: 0,
});

/** Each surface's place in the atlas, and the brightness it finds there. */
function tilted(count: number) {
    const names = Array.from({ length: count }, (_, i) => `texture_${i}`);
    const floor = level([0, 10], [0, 10], 0);
    const res = drawnResources('oot', {
        sceneKey: 'spot01_scene',
        floors: [{ tris: floor }],
        shapes: [{ tris: floor }],
        more: Object.fromEntries(names.map((n, i) => [n, brightnessTexture(i + 1)])),
    });
    const built = buildMesh(res, [{ translucent: false, tris: names.map(surface) }], null);
    if (!built) throw new Error('the surfaces face up');
    const view = new DataView(built.mesh.buffer);
    return names.map((_, i) => {
        const at = 32 + i * 3 * 36;
        const [u = 0, v = 0, width = 0] = [20, 22, 24].map(k => view.getUint16(at + k, true));
        return { width, found: built.atlas.pixels[(v * built.atlas.width + u) * 4] };
    });
}

describe('OOT-124, MM-126: a tilted map with a texture pack', () => {
    it("gives every surface its own texture when a pack's don't all fit at full size", () => {
        const surfaces = tilted(SHADES);
        expect(surfaces.map(s => s.found)).toEqual(surfaces.map((_, i) => i + 1));
        expect(new Set(surfaces.map(s => s.width))).toEqual(new Set([64]));
    });

    it('keeps them at full size when they do', () => {
        expect(tilted(20)).toEqual(Array.from({ length: 20 }, (_, i) => ({ width: PACK_SIDE, found: i + 1 })));
    });
});
