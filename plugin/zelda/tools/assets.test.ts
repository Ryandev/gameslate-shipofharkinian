import { AssetOutputSchema } from '@gameslate/sdk';
import type { InputFile } from '@gameslate/sdk';
import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { layerTask, zeldaExtractor } from './assets.js';
import { MM_SCENES } from './data/mm-scenes.js';
import { MM_PORTRAITS, OOT_PORTRAITS } from './data/portraits.js';
import { buildLocationMap } from './map/location.js';
import { readSceneData } from './map/scene-data.js';
import { O2rArchive } from './o2r.js';
import { rooftopScene } from './map/fixture-scene.js';

const archive = (name: string, files: Record<string, Uint8Array>): InputFile => {
    const bytes = zipSync(files);
    return { name, size: bytes.length, read: (o, n) => bytes.slice(o, o + n) };
};

describe('the Zelda extractor', () => {
    const rooftop = archive('mm.o2r', rooftopScene());
    const inputs = [rooftop];
    const ex = zeldaExtractor('mm');

    it("offers a map and a render for each location whose scene the archive has", () => {
        const ids = ex.listAssets(inputs, 'folder').assets.map(a => a.id);
        expect(ids.filter(id => /^(map|render)\./.test(id))).toEqual([
            'map.clock_tower_rooftop',
            'render.clock_tower_rooftop',
        ]);
    });

    it('builds a location entry whose layers name the floorplans built with it', () => {
        const outputs = ex.buildAsset('map.clock_tower_rooftop', inputs);
        for (const o of outputs) AssetOutputSchema.parse(o);
        const floorplans = outputs.filter(o => o.kind === 'floorplan').map(o => o.id);
        const location = outputs.find(o => o.kind === 'location');
        if (location?.kind !== 'location') throw new Error('no location output');
        expect(location.id).toBe('clock_tower_rooftop');
        expect(location.location.map?.layers.map(l => l.svg)).toEqual(
            floorplans.map(id => `maps/${id}.svg`),
        );
        /* MM-05: a walk graph for each layer, named as the layer (the core serves navs/<layer>.json) */
        const navs = outputs.filter(o => o.kind === 'nav').map(o => o.id);
        expect(navs).toEqual(floorplans);
    });

    it('renders each layer as its map frames it', () => {
        const spec = MM_SCENES.find(s => s.id === 'clock_tower_rooftop');
        const data = spec && readSceneData(O2rArchive.open(rooftop), 'mm', spec.scene);
        const map = spec && data && buildLocationMap('mm', spec, data);
        if (!map) throw new Error('the fixture has a map');
        expect(layerTask('Z2_OKUJOU', map, 0)).toEqual({
            id: 'clock_tower_rooftop-main',
            sceneKey: 'Z2_OKUJOU',
            rooms: [0, 1],
            yRange: null,
            wholeScene: true,
            affine: [0.42, 0, 80, 0, 0.42, 285],
            viewBox: [1000, 950],
        });
        const [only] = map.layers;
        if (!only) throw new Error('one layer');
        const upper = { ...only, plan: { ...only.plan, rooms: [], yRange: [5, 9] as [number, number] } };
        expect(layerTask('Z2_OKUJOU', { ...map, layers: [only, upper] }, 1)).toMatchObject({
            yRange: [5, 9],
            wholeScene: true,
        });
        expect(layerTask('Z2_OKUJOU', { ...map, layers: [only, upper] }, 0)).toMatchObject({
            yRange: only.plan.yRange,
            wholeScene: false,
        });
        /* the fixture's rooms name no display lists, so there is nothing to draw */
        expect(ex.buildAsset('render.clock_tower_rooftop', inputs)).toEqual([]);
    });

    /* an archive with two people's objects and a stray one: their portraits, no one else's */
    const withObjects = (name: string, dirs: string[]) =>
        archive(name, {
            ...rooftopScene(),
            ...Object.fromEntries(dirs.map(d => [`objects/${d}/gSkel`, new Uint8Array(64)])),
        });

    it("offers a portrait for each person the game's table pictures whose object the archive has", () => {
        const mm = withObjects('mm.o2r', [MM_PORTRAITS['skull_kid']?.objectDir ?? '', MM_PORTRAITS['anju']?.objectDir ?? '', 'object_nobody']);
        const ids = ex.listAssets([mm], 'folder').assets.map(a => a.id);
        expect(ids.filter(id => id.startsWith('portrait.'))).toEqual(['portrait.anju', 'portrait.skull_kid']);
        expect(ex.listAssets(inputs, 'folder').assets.filter(a => a.id.startsWith('portrait.'))).toEqual([]);
    });

    it("offers each game its own people's portraits, and refuses the other game's", () => {
        const oot = zeldaExtractor('oot');
        const ootFile = withObjects('oot.o2r', [OOT_PORTRAITS['saria']?.objectDir ?? '', MM_PORTRAITS['skull_kid']?.objectDir ?? '']);
        const ids = oot.listAssets([ootFile], 'folder').assets.map(a => a.id);
        expect(ids.filter(id => id.startsWith('portrait.'))).toEqual(['portrait.saria']);
        expect(() => oot.buildAsset('portrait.skull_kid', [ootFile])).toThrow(/no portrait skull_kid/);
        expect(() => ex.buildAsset('portrait.saria', inputs)).toThrow(/no portrait saria/);
    });

    it('refuses a portrait whose object the archive lacks, and one it does not know', () => {
        expect(() => ex.buildAsset('portrait.skull_kid', inputs)).toThrow(/portrait skull_kid: no object_stk in this archive/);
        expect(() => ex.buildAsset('portrait.nobody', inputs)).toThrow(/no portrait nobody/);
        expect(() => ex.buildAsset('portrait.constructor', inputs)).toThrow(/no portrait constructor/);
    });

    it('refuses a location it does not know, and one whose scene is missing', () => {
        expect(() => ex.buildAsset('map.nowhere', inputs)).toThrow(/no location nowhere/);
        expect(() => ex.buildAsset('map.great_bay_temple', inputs)).toThrow(/no scene Z2_SEA/);
    });
});
