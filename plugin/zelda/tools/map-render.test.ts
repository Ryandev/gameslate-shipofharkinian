import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { InputFile } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { buildLayer, layerBatches } from './assets.js';
import type { Collision } from './map/collision.js';
import { ZeldaResources } from './resources.js';
import type { LayerTask } from './scene.js';

/*
 * A map layer against the Python renderer's. layer-test.zip is a synthetic scene (no game data):
 * a room naming a textured floor drawn with vertex colours (lighting off) and a translucent water
 * triangle, with walkable collision under it; layer-test-registry.json places it as the
 * registry did; layer-test.json is what render_layer_task drew (sha256 of the map and atlas RGBA, and of the mesh). On the real
 * OoT archive with the Reloaded HD pack all 119 layers matched: renders, atlases and meshes.
 */

const fixtures = path.join(__dirname, '../fixtures');
const file = (name: string, from: string): InputFile => {
    const bytes = fs.readFileSync(path.join(fixtures, from));
    return { name, size: bytes.length, read: (o, n) => new Uint8Array(bytes.subarray(o, o + n)) };
};
const expected = JSON.parse(fs.readFileSync(path.join(fixtures, 'layer-test.json'), 'utf8')) as {
    map: string;
    atlas: string;
    mesh: string;
    mapSize: [number, number];
};
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

const fixtureTask = (): LayerTask => {
    const registry = JSON.parse(
        fs.readFileSync(path.join(fixtures, 'layer-test-registry.json'), 'utf8'),
    ) as {
        locations: Record<
            string,
            { map: { viewBox: [number, number]; layers: Array<{ id: string; rooms: number[]; affine: LayerTask['affine'] }> } }
        >;
    };
    const map = registry.locations['deku_tree']?.map;
    const layer = map?.layers[0];
    if (!map || !layer) throw new Error('the fixture places one layer');
    return {
        id: layer.id,
        sceneKey: 'ydan_scene',
        rooms: layer.rooms,
        yRange: null,
        wholeScene: true,
        affine: layer.affine,
        viewBox: map.viewBox,
    };
};

const emptyCollision: Collision = { vertices: [], polys: [], surfaces: [], waterBoxes: [] };

describe('map layers', () => {
    it('draws a layer exactly as the Python renderer does', () => {
        const zip = file('oot.o2r', 'layer-test.zip');
        const res = ZeldaResources.open([zip], 'oot', zip);
        const outputs = buildLayer(res, fixtureTask(), layerBatches(res, fixtureTask(), emptyCollision), emptyCollision);
        const map = outputs.find(o => o.kind === 'image' && o.purpose === 'map');
        const atlas = outputs.find(o => o.kind === 'image' && o.purpose === 'atlas');
        const mesh = outputs.find(o => o.kind === 'mesh');
        if (map?.kind !== 'image' || atlas?.kind !== 'image' || mesh?.kind !== 'mesh') {
            throw new Error('a layer builds a map, an atlas and a mesh');
        }
        expect([map.height, map.width]).toEqual(expected.mapSize);
        expect(sha(map.pixels)).toBe(expected.map);
        expect(sha(atlas.pixels)).toBe(expected.atlas);
        expect(sha(mesh.data)).toBe(expected.mesh);
    });
});
