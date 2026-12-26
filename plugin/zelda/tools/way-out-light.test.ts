import { afterAll, describe, expect, it } from 'vitest';
import { drawnBatches, layerTask, locationMap } from './assets.js';
import { drawnResources, level, type FixtureShape } from './fixture-drawn.js';
import type { ZeldaGame } from './icons.js';
import { ARCHIVES, archiveInput, closeArchives } from './map/archive-files.js';
import { facesUp } from './scene-ground.js';
import { ZeldaResources } from './resources.js';

/* Made-up rooms (no game data): a floor, and a doorway off it that is the way out. */

const EXIT_1 = 1 << 8;
const FLOOR = level([-1000, 1000], [-1000, 1000], 0);
const DOORWAY = level([1000, 1160], [-80, 80], 0);
const STONE: [number, number, number] = [90, 80, 70];
const stone: FixtureShape = { tris: FLOOR, texel: STONE };
/* the geometry mode's command, its lighting off: light is drawn in its own colours */
const UNLIT = [0xd9fdffff, 0];
const WHITE: [number, number, number] = [250, 250, 250];

function drawn(shapes: readonly FixtureShape[]) {
    const res = drawnResources('oot', {
        sceneKey: 'spot01_scene',
        floors: [{ tris: FLOOR }, { tris: DOORWAY, surface: EXIT_1 }],
        exits: [0xea],
        shapes,
        actors: [{ id: 0x10, pos: [0, 0, 0], params: 0 }],
    });
    const { spec, map, data } = locationMap(res, 'oot', 'kakariko_village');
    if (!map) throw new Error('the place has a map');
    const tris = drawnBatches(res, layerTask(spec.scene, map, 0), data.collision).flatMap(b => b.tris);
    return tris.filter(t => t.v.some(p => p.x > 1000));
}

describe('OOT-125, MM-127: daylight at a way out', () => {
    it.each([
        ['of a white texture', { texel: WHITE, drawnBy: UNLIT }],
        ['in plain white', { plain: WHITE, drawnBy: UNLIT }],
    ])('a white sheet %s gives way to the floor drawn under it', (_, look) => {
        const under: FixtureShape = { tris: DOORWAY, texel: STONE };
        const sheet: FixtureShape = { tris: level([1000, 1160], [-80, 80], 1), ...look };
        const left = drawn([stone, under, sheet]);
        expect(left).toHaveLength(2);
        expect(left.every(t => t.v.every(p => p.y === 0) && t.tex !== null)).toBe(true);
    });

    it('where the sheet is the floor, that goes on in the colour of the ground it joins', () => {
        const floor: FixtureShape = { tris: [...FLOOR, [[1000, 0, -1000], [1000, 0, -80], [1000, 0, 80]]], texel: STONE };
        const beside: FixtureShape = { tris: [[[1000, 0, -80], [900, 0, -80], [1000, 0, 80]]], texel: STONE };
        const left = drawn([floor, beside, { tris: DOORWAY, texel: WHITE, drawnBy: UNLIT }]).filter(t => facesUp(t.v) > 0.9);
        expect(left).toHaveLength(2);
        for (const t of left) {
            expect(t.tex).toBeNull();
            t.prim.slice(0, 3).forEach((v, k) => expect(Math.abs(v - (STONE[k] ?? 0))).toBeLessThan(16));
        }
    });

    it('a floor of another colour, and white that reaches past the way out, stay', () => {
        expect(drawn([stone, { tris: DOORWAY, texel: STONE }])).toHaveLength(2);
        const snow: FixtureShape = { tris: level([900, 1160], [-80, 80], 0), texel: WHITE, drawnBy: UNLIT };
        expect(drawn([stone, snow]).every(t => t.tex !== null)).toBe(true);
    });
});

afterAll(closeArchives);
const TIMEOUT_MS = 120_000;

/* the player's own archives (local tier): each place, and the sheet it ends in or the plain white of it */
const LIGHTS: ReadonlyArray<[ZeldaGame, string, string | null]> = [
    ['oot', 'deku_tree', 'gYdanTex_00BA18'],
    ['oot', 'inside_ganons_castle', 'ganontika_room_0Tex_008A10'],
    ['oot', 'ganons_castle_collapse', 'ganontikasonogo_room_1Tex_009720'],
    ['oot', 'windmill_dampes_grave', null],
    ['oot', 'grottos', null],
    ['mm', 'beneath_the_graveyard', 'Z2_HAKASHITA_room_00Tex_0061A8'],
];

describe.skipIf(!ARCHIVES.oot || !ARCHIVES.mm)('OOT-125, MM-127: the light in the games', () => {
    it.each(LIGHTS)('%s %s ends in floor', { timeout: TIMEOUT_MS }, (game, place, sheet) => {
        const file = ARCHIVES[game];
        if (!file) throw new Error(`no archive for ${game}`);
        const input = archiveInput(file);
        const resources = ZeldaResources.open([input], game, input);
        const { spec, map, data } = locationMap(resources, game, place);
        if (!map) throw new Error('the place has a map');
        if (sheet) expect([...resources.base.paths()].some(p => p.endsWith(`/${sheet}`))).toBe(true);
        const tris = map.layers.flatMap((_, i) => drawnBatches(resources, layerTask(spec.scene, map, i), data.collision).flatMap(b => b.tris));
        expect(tris.length).toBeGreaterThan(0);
        const plainWhite = (t: (typeof tris)[number]) =>
            facesUp(t.v) > 0.9 && t.tex === null && !t.lighting && !t.mix && t.prim.slice(0, 3).every(v => v === 255) && t.v.some(p => p.r > 200);
        expect(tris.filter(t => (sheet ? t.tex?.endsWith(`/${sheet}`) : plainWhite(t)))).toEqual([]);
    });
});
