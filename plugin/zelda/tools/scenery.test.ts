import { describe, expect, it } from 'vitest';
import { locationMap, wholeBatches } from './assets.js';
import { drawnResources, level, shapeFiles, type DrawnScene, type FixtureShape, type FixtureTriangle } from './fixture-drawn.js';
import type { SceneTriangle } from './scene.js';

/*
 * Made-up scenes (no game data) of what the games leave round a place: its far scenery, the black under
 * it, the lid over it and the floors they draw nothing on. The ground is a square of grass from -1000
 * to 1000 with somebody on it.
 */

type Rgb = [number, number, number];
const GRASS: Rgb = [60, 120, 40];
const ROCK: Rgb = [120, 90, 60];
const SQUARE: [number, number] = [-1000, 1000];
const GROUND = level(SQUARE, SQUARE, 0);
const grass: FixtureShape = { tris: GROUND, texel: GRASS };
const somebody = { id: 0x10, pos: [0, 0, 0] as Rgb, params: 0 };

const scene = (over: Partial<DrawnScene>): DrawnScene => ({
    sceneKey: 'spot01_scene',
    floors: [{ tris: GROUND }],
    shapes: [grass],
    actors: [somebody],
    ...over,
});

function mapOf(over: Partial<DrawnScene>, game: 'oot' | 'mm' = 'oot', place = 'kakariko_village') {
    const made = scene(over);
    const res = drawnResources(game, made);
    const { map, whole } = locationMap(res, game, place);
    if (!map || !whole) throw new Error('the scene has a map of one layer');
    const tris = wholeBatches(res, made.sceneKey, whole).flatMap(b => b.tris);
    return { map, whole, tris, res };
}

/* the drawn triangles lying at a height, less than a floor's drop under it */
const at = (tris: readonly SceneTriangle[], y: number) => tris.filter(t => t.v.every(p => Math.abs(p.y - y) < 4));
const texelOf = (made: ReturnType<typeof mapOf>, t: SceneTriangle | undefined): number[] | undefined => {
    const pixels = t && made.res.texture(t.tex, t.tlut, 32)?.image.pixels;
    return pixels && [...pixels.subarray(0, 3)];
};
const alike = (rgb: readonly number[], to: Rgb): boolean => rgb.slice(0, 3).every((v, k) => Math.abs(v - (to[k] ?? 0)) < 16);

describe('OOT-44, MM-61: scenery off by itself', () => {
    const slab = (x: number): FixtureShape => ({ tris: level([x, x + 200], [0, 200], 500), texel: ROCK });

    it('leaves out a slab hung beyond the ground, and keeps one near its edge', () => {
        expect(at(mapOf({ shapes: [grass, slab(1220)] }).tris, 500)).toEqual([]);
        expect(at(mapOf({ shapes: [grass, slab(1040)] }).tris, 500)).toHaveLength(2);
    });

    it('keeps the far end of land that runs on from the ground', () => {
        const [near, beyond] = [level([1000, 1185], [0, 200], 0), level([1194, 1235], [0, 200], 0)];
        const land = { shapes: [grass, { tris: near, texel: ROCK }, { tris: beyond, texel: ROCK }] };
        expect(at(mapOf(land).tris, 0).filter(t => t.v.some(p => p.x > 1200))).toHaveLength(2);
        /* and of land that only lies near the ground */
        const apart = { shapes: [grass, { tris: level([1050, 1185], [0, 200], 0), texel: ROCK }, { tris: beyond, texel: ROCK }] };
        expect(at(mapOf(apart).tris, 0).filter(t => t.v.some(p => p.x > 1200))).toHaveLength(2);
    });
});

describe('OOT-45, MM-60: floors nobody can be on', () => {
    const LID = 900;
    /* over most of the ground, high up: the floor of a shaft only a cutscene sees */
    const lid = { tris: level([-800, 1400], SQUARE, LID) };

    it('leaves out a lid over a place, what is drawn on it, and the room it took on the map', () => {
        const shaft: FixtureShape = { tris: level([-200, 200], [-200, 200], LID + 300), texel: ROCK };
        const plain = mapOf({});
        const under = mapOf({ floors: [{ tris: GROUND }, lid], shapes: [grass, shaft] });
        expect(under.whole.lids.flat()).toHaveLength(2);
        expect(under.tris.filter(t => t.v.some(p => p.y > 100))).toEqual([]);
        expect(under.map.layers[0]?.affine).toEqual(plain.map.layers[0]?.affine);
    });

    it('leaves out a pitched roof', () => {
        const pitched: FixtureTriangle[] = [
            [[1300, 600, 0], [1300, 600, 400], [1500, 800, 200]],
            [[1300, 600, 400], [1700, 600, 400], [1500, 800, 200]],
        ];
        expect(mapOf({ floors: [{ tris: GROUND }, { tris: pitched }] }).whole.lids.flat()).toHaveLength(2);
    });

    /* each is proof that somebody gets there */
    const used: Record<string, Partial<DrawnScene>> = {
        'the game draws it': { shapes: [grass, { tris: lid.tris, texel: ROCK }] },
        'something stands on it': { actors: [somebody, { ...somebody, pos: [600, LID + 20, 0] }] },
        'the player enters on it': { start: [600, LID, 0] },
        'a way out is on it': { floors: [{ tris: GROUND }, { ...lid, surface: 1 << 8 }], exits: [0x130] },
        'it is a climb above other ground': {
            floors: [{ tris: GROUND }, lid, { tris: level([1000, 1400], [-100, 100], LID - 90) }],
            shapes: [grass, { tris: level([1000, 1400], [-100, 100], LID - 90), texel: ROCK }],
        },
        'it is a jump from other ground': {
            floors: [{ tris: GROUND }, lid, { tris: level([1530, 1700], [-100, 100], LID) }],
            shapes: [grass, { tris: level([1530, 1700], [-100, 100], LID), texel: ROCK }],
        },
        'ground nobody is seen on, reached from other ground, leads on to it': {
            floors: [
                { tris: GROUND }, lid,
                { tris: level([1500, 1600], [-100, 100], LID) },
                { tris: level([1700, 1900], [-100, 100], LID) },
            ],
            shapes: [grass, { tris: level([1700, 1900], [-100, 100], LID), texel: ROCK }],
        },
    };
    it.each(Object.entries(used))('keeps the floor when %s', (_, over) => {
        const made = mapOf({ floors: [{ tris: GROUND }, lid], ...over });
        expect(made.whole.lids).toEqual([]);
        expect(at(made.tris, LID).length).toBeGreaterThan(0);
    });
});

describe("OOT-45, MM-60: ground above the ground", () => {
    it('stays on the map when it rolls, and is not painted over the ground under it', () => {
        /* a fight that lifts the player, whose ground is drawn with the boss */
        const mound: FixtureTriangle[] = [
            [[-500, 900, -500], [-500, 900, 500], [500, 960, 500]],
            [[-500, 900, -500], [500, 960, 500], [500, 900, -500]],
        ];
        const made = mapOf({ floors: [{ tris: GROUND }, { tris: mound }] });
        expect(made.whole.lids).toEqual([]);
        expect(made.whole.data.collision.polys).toHaveLength(4);
        expect(made.tris.filter(t => t.v.some(p => p.y > 100))).toEqual([]);
        /* with nothing under it there is nothing to hide */
        const bare = mapOf({ floors: [{ tris: GROUND }, { tris: mound }], shapes: [{ tris: level([600, 1000], SQUARE, 0), texel: GRASS }] });
        expect(bare.tris.filter(t => t.v.some(p => p.y > 100))).toHaveLength(2);
    });

    it('is judged by its smallest pieces too, each thinner than the grid they are looked up on', () => {
        /* a rolling strip of slivers, 3 units wide where a cell is nearly 10 */
        const height = (x: number) => 900 + (x % 2 ? 0.5 : 0);
        const slivers = Array.from({ length: 60 }, (_, i): FixtureTriangle => [
            [i * 3, height(i), 0], [i * 3, height(i), 3], [i * 3 + 3, height(i + 1), 3],
        ]);
        const slope: FixtureTriangle = [[0, 900, 3], [0, 960, 400], [400, 930, 400]];
        const floors = [{ tris: GROUND }, { tris: [...slivers, slope] }];
        const high = (made: ReturnType<typeof mapOf>) => made.tris.filter(t => t.v.some(p => p.y > 100)).length;
        const over = mapOf({ floors });
        expect(over.whole.aloft.flat().length).toBeGreaterThan(slivers.length);
        expect(high(over)).toBe(0);
        /* the same pieces over nothing are drawn, every one: none is left a hole */
        const aside = { tris: level([600, 1000], SQUARE, 0), texel: GRASS };
        expect(high(mapOf({ floors, shapes: [aside] }))).toBe(slivers.length + 1);
    });
});

describe('OOT-46, MM-62: floors with nothing or only black drawn on them', () => {
    const beside: [[number, number], [number, number]] = [[1000, 1400], [-200, 200]];
    const step = level(...beside, 0);

    it('draws one the game leaves bare in the colour of the ground beside it', () => {
        const made = mapOf({ floors: [{ tris: GROUND }, { tris: step }] });
        const bare = made.tris.filter(t => !t.tex);
        expect(bare).toHaveLength(2);
        expect(bare.every(t => alike(t.prim, GRASS))).toBe(true);
    });

    it.each([
        ['plain', { plain: [0, 0, 0] as Rgb }],
        ['textured', { texel: [4, 4, 4] as Rgb }],
    ])('leaves out a level sheet of %s black, and draws the floor under it as the ground beside', (_, black) => {
        const made = mapOf({
            floors: [{ tris: GROUND }, { tris: step }],
            shapes: [grass, { tris: step, ...black }],
        });
        const there = made.tris.filter(t => t.v.some(p => p.x > 1000));
        expect(there).toHaveLength(2);
        expect(there.every(t => t.tex === null && alike(t.prim, GRASS))).toBe(true);
    });

    it('draws the floor of a place all black in a plain colour that can be seen, darker than an unknown floor', () => {
        const made = mapOf({ shapes: [{ tris: GROUND, texel: [0, 0, 0] }, { tris: level([0, 50], [0, 50], 40), texel: [20, 20, 20] }] });
        const [floor] = at(made.tris, 0);
        expect(floor?.tex).toBeNull();
        const [r = 0] = floor?.prim ?? [];
        expect(r).toBeGreaterThan(50);
        expect(r).toBeLessThan(110);
    });

    it('keeps a black wall, and a level sheet only partly black', () => {
        const wall: FixtureTriangle[] = [[[0, 0, 500], [100, 0, 500], [100, 300, 500]]];
        expect(mapOf({ shapes: [grass, { tris: wall, texel: [0, 0, 0] }] }).tris.some(t => t.v.some(p => p.y === 300))).toBe(true);
        const rug = mapOf({ shapes: [grass, { tris: level([0, 200], [0, 200], 5), texel: [0, 0, 0], corner: [200, 40, 40] }] });
        expect(at(rug.tris, 5).filter(t => t.tex)).toHaveLength(2);
    });
});

describe("MM-63: Twinmold's sand", () => {
    it("is the boss's own floor, drawn in its lair", () => {
        const list = 'objects/object_inibs_object/gTwinmoldArenaNormalModeSandDL';
        const made = mapOf(
            {
                sceneKey: 'Z2_INISIE_BS',
                shapes: [{ tris: level([0, 50], [0, 50], 40), texel: ROCK }],
                more: shapeFiles([{ tris: GROUND, texel: [200, 180, 120] }], () => list),
                actors: [{ id: 0x12a, pos: [25, 40, 25], params: 0 }],
            },
            'mm',
            'twinmolds_lair',
        );
        expect(texelOf(made, at(made.tris, 0).find(t => t.tex))).toEqual([200, 180, 120]);
    });
});
