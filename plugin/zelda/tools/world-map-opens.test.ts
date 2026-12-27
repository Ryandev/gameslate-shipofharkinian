import { createEvaluationContext, findPinArea, isFloorWithheld, MapLayerSchema, reachedAreas, spoilerView } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { MM_WORLD_MAP } from '../../2ship2harkinian/world-map.js';
import { OOT_WORLD_MAP } from '../../ship-of-harkinian/world-map.js';
import { decodeTwoShipSnapshot } from '../../2ship2harkinian/decode.js';
import { mmSnapshot } from '../../2ship2harkinian/fixtures/snapshots.js';
import { decodeSohSnapshot } from '../../ship-of-harkinian/decode.js';
import { sohSnapshot } from '../../ship-of-harkinian/fixtures/snapshots.js';
import { catalogueOf } from '../../testing/file-kinds.js';
import { sharedWorldLayer, standIns } from './world-map-opens.js';

/* the Whole map as core #794 will take it; no build uses it yet */
const GAMES = [
    {
        game: 'oot' as const, spec: OOT_WORLD_MAP, inside: 'forest_temple', door: 'sacred_forest_meadow',
        unread: decodeSohSnapshot(sohSnapshot()), early: decodeSohSnapshot({ ...sohSnapshot(), worldAreas: 1 }), open: ['hyrule_field'],
    },
    {
        game: 'mm' as const, spec: MM_WORLD_MAP, inside: 'stock_pot_inn', door: 'south_clock_town',
        unread: decodeTwoShipSnapshot(mmSnapshot()), open: ['south_clock_town'],
        early: decodeTwoShipSnapshot({ ...mmSnapshot(), regionsVisited: 0, liftedClouds: 0, owlActivationFlags: 1 << 4 }),
    },
];
describe.each(GAMES)('the shared Whole map of $game', ({ game, spec, inside, door, unread, early, open }) => {
    const layer = sharedWorldLayer(spec, { headingOffsetDeg: 180, headingSign: -1 });

    it('has one pin for every spot, and each place on it has one pin that opens it or stands for it', () => {
        expect(MapLayerSchema.safeParse(layer).success).toBe(true);
        expect(layer.landmarks).toHaveLength(spec.areas.length);
        const spoken = layer.landmarks.flatMap(p => [p.opensPlace, ...(p.standsFor ?? [])]);
        expect(spoken.sort()).toEqual([...layer.places].sort());
        expect(new Set(spoken).size).toBe(spoken.length);
        /* the sdk refuses an empty list */
        expect(layer.landmarks.filter(p => p.standsFor?.length === 0)).toEqual([]);
    });

    it('names only the places reached to somebody who keeps to what he has found', () => {
        const catalogue = catalogueOf(game);
        const locations = Object.fromEntries(spec.areas.flatMap(a => Object.entries(a.reached ?? {})).map(([id, reachedWhen]) => [id, { reachedWhen }]));
        const been = reachedAreas(locations, early, createEvaluationContext(catalogue, early));
        const named = layer.landmarks.filter(pin => {
            const area = findPinArea({ ...pin, kind: 'poi' }, [], early);
            return spoilerView('left', { found: 'none', kind: 'title', namesUnseen: area !== undefined && !been.includes(area) }) === 'shown';
        });
        expect(named.map(p => p.opensPlace)).toEqual(open);
    });

    it('has ids that say nothing, and is withheld where the record isn’t read', () => {
        const ids = [...layer.landmarks.map(p => p.id), ...Object.keys(layer.exploredWhen ?? {})];
        expect(ids.filter(id => !/^(place_\d+|g\d+_\d+)$/.test(id))).toEqual([]);
        expect(isFloorWithheld('left', layer, unread)).toBe(true);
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
