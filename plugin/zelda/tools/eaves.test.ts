import { afterAll, describe, expect, it } from 'vitest';
import { drawnBatches, layerTask, locationMap } from './assets.js';
import { withoutEaves } from './eaves.js';
import { drawnResources, level, type FixtureTriangle } from './fixture-drawn.js';
import { ARCHIVES, archiveInput, closeArchives } from './map/archive-files.js';
import { ZeldaResources } from './resources.js';
import type { SceneTriangle, SceneVertex } from './scene.js';

/* A made-up square (no game data): the street, and a stall's roof Link can stand on. */
const STREET = level([0, 1000], [0, 1000], 0);
const STALL = level([200, 400], [200, 400], 160);
const THATCH = 'scenes/nonmq/Z2_CLOCKTOWER/Z2_CLOCKTOWERTex_016D80';
const { data } = locationMap(
    drawnResources('mm', {
        sceneKey: 'Z2_CLOCKTOWER',
        floors: [{ tris: [...STREET, ...STALL] }],
        shapes: [{ tris: STREET, texel: [90, 80, 70] }],
        actors: [{ id: 0x10, pos: [500, 0, 500], params: 0 }],
    }),
    'mm',
    'south_clock_town',
);

const corner = ([x, y, z]: FixtureTriangle[number]): SceneVertex => ({ x, y, z, s: 0, t: 0, r: 255, g: 255, b: 255, a: 255 });
const drawnAs = (tex: string) => ([a, b, c]: FixtureTriangle): SceneTriangle => ({
    v: [corner(a), corner(b), corner(c)],
    tex, tlut: null, cms: 0, cmt: 0, scaleS: 1, scaleT: 1, uls: 0, ult: 0, lighting: false,
    prim: [255, 255, 255, 255], secTex: null, cms1: 0, cmt1: 0, uls1: 0, ult1: 0,
});
const left = (tris: SceneTriangle[]) => withoutEaves([{ translucent: false, tris }], data).flatMap(b => b.tris);

describe("MM-129: the edges of Clock Town's roofs", () => {
    it('go, over the street and past the town', () => {
        const over = level([0, 1000], [700, 900], 400).map(drawnAs(THATCH));
        const beyond = level([1100, 1300], [0, 1000], 400).map(drawnAs(THATCH));
        expect(left([...over, ...beyond])).toEqual([]);
    });

    it('a thatch Link can stand on stays, with its sides', () => {
        const stall = STALL.map(drawnAs(THATCH));
        const side = drawnAs(THATCH)([[200, 160, 200], [200, 160, 400], [190, 120, 400]]);
        expect(left([...stall, side])).toEqual([...stall, side]);
    });

    it('any other roof stays', () => {
        const tower = level([0, 1000], [700, 900], 400).map(drawnAs('scenes/nonmq/Z2_CLOCKTOWER/Z2_CLOCKTOWERTex_014000'));
        expect(left(tower)).toEqual(tower);
    });
});

afterAll(closeArchives);

/* each part's thatch and its underside; West Clock Town's awnings are what its street looks like */
const PARTS = [
    { id: 'south_clock_town', thatch: ['Z2_CLOCKTOWERTex_016D80', 'Z2_CLOCKTOWERTex_01CE00'], stands: true, goes: true },
    { id: 'north_clock_town', thatch: ['Z2_BACKTOWNTex_00B3E0', 'Z2_BACKTOWNTex_00BBE0'], stands: false, goes: true },
    { id: 'east_clock_town', thatch: ['Z2_TOWNTex_015810', 'Z2_TOWNTex_018090'], stands: true, goes: true },
    { id: 'west_clock_town', thatch: ['Z2_ICHIBATex_00C440'], stands: true, goes: false },
];
/** over every thatch with a floor of its own */
const HIGHEST_STOOD_ON = 380;

describe.skipIf(!ARCHIVES.mm)("MM-129: Clock Town from the player's own archive", () => {
    it.each(PARTS)('$id', { timeout: 120_000 }, ({ id, thatch, stands, goes }) => {
        if (!ARCHIVES.mm) throw new Error('no archive');
        const input = archiveInput(ARCHIVES.mm);
        const resources = ZeldaResources.open([input], 'mm', input);
        const place = locationMap(resources, 'mm', id);
        if (!place.map || !place.whole) throw new Error('the town has a map');
        const isThatch = (t: SceneTriangle) => thatch.some(name => t.tex?.endsWith(`/${name}`));
        const before = drawnBatches(resources, layerTask(place.spec.scene, place.map, 0), place.data.collision).flatMap(b => b.tris).filter(isThatch);
        const after = place.whole.drawn.flatMap(b => b.tris).filter(isThatch);
        for (const name of thatch) expect(before.some(t => t.tex?.endsWith(`/${name}`)), name).toBe(true);
        expect(after.length > 0).toBe(stands);
        expect(after.length < before.length).toBe(goes);
        if (goes) expect(after.filter(t => t.v.some(p => p.y > HIGHEST_STOOD_ON))).toEqual([]);
    });
});
