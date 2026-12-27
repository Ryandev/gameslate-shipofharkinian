import { MapLayerSchema } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { MM_WORLD_MAP } from '../../2ship2harkinian/world-map.js';
import { OOT_WORLD_MAP } from '../../ship-of-harkinian/world-map.js';
import { sharedWorldLayer, standIns } from './world-map-opens.js';

/* the Whole map as core #794 will take it; no build uses it yet */
describe.each([
    { game: 'Hyrule', spec: OOT_WORLD_MAP, inside: 'forest_temple', door: 'sacred_forest_meadow' },
    { game: 'Termina', spec: MM_WORLD_MAP, inside: 'stock_pot_inn', door: 'south_clock_town' },
])('the shared Whole map of $game', ({ spec, inside, door }) => {
    const layer = sharedWorldLayer(spec, { headingOffsetDeg: 180, headingSign: -1 });

    it('has one pin for every spot, and each place on it has one pin that opens it or stands for it', () => {
        expect(MapLayerSchema.safeParse(layer).success).toBe(true);
        expect(layer.landmarks).toHaveLength(spec.areas.length);
        const spoken = layer.landmarks.flatMap(p => [p.opensPlace, ...p.standsFor]);
        expect(spoken.sort()).toEqual([...layer.places].sort());
        expect(new Set(spoken).size).toBe(spoken.length);
    });

    it('says which place stands for a dungeon or a house', () => {
        expect(standIns(spec)[inside]).toBe(door);
        expect(standIns(spec)).not.toHaveProperty(door);
    });

    it('has every pin on its own canvas, which is the picture’s shape', () => {
        const [width, height] = layer.viewBox;
        expect(width / height).toBeCloseTo(216 / 128);
        const [scale] = layer.affine;
        for (const { world: [x, , z] } of layer.landmarks) expect(x > 0 && z > 0 && x * scale < width && z * scale < height).toBe(true);
    });
});
