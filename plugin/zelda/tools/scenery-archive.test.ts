import { afterAll, describe, expect, it } from 'vitest';
import { collisionSubfloor, type Batch, type SceneTriangle } from './scene.js';
import { buildLayer, drawnBatches, layerTask, locationMap, wholeBatches } from './assets.js';
import { MM_SCENES } from './data/mm-scenes.js';
import { OOT_SCENES } from './data/oot-scenes.js';
import type { ZeldaGame } from './icons.js';
import { ARCHIVES, archiveInput, closeArchives } from './map/archive-files.js';
import { exitIndexOf, type Vec3 } from './map/collision.js';
import { cornersOf, floorPolys, floorTriangles, type Triangle } from './map/floors.js';
import { buildLocationMap } from './map/location.js';
import { readSceneData, type SceneData } from './map/scene-data.js';
import { ZeldaResources } from './resources.js';
import { SceneGrid } from './scene-grid.js';

/*
 * Every place drawn whole, in both games, measured on the player's own archives (ZELDA_OOT_O2R /
 * ZELDA_MM_O2R; local tier, never committed): how much of its walkable floor its map shows as nothing
 * the game draws (marker colours, black, the map's plain grey), and that no floor anybody stands on,
 * enters by or leaves by is left out. A place is named only when it fails.
 */

afterAll(closeArchives);

const TIMEOUT_MS = 600_000;
/** the map's plain colour for a floor it knows nothing about */
const PLAIN = [158, 150, 134];
const BLACK = 12;
/** the most of a floor that may show as nothing the game draws: a doorway or two */
const MOST_UNKNOWN = 0.05;
/** a share this small is a cell at an edge */
const LEAST_SEEN = 0.005;

type Look = 'textured' | 'coloured' | 'plain' | 'black' | 'marker' | 'nothing';

function lookOf(resources: ZeldaResources, t: SceneTriangle): Look {
    const pixels = resources.texture(t.tex, t.tlut, 32)?.image.pixels;
    if (pixels) return pixels.every((v, i) => i % 4 === 3 || v <= BLACK) ? 'black' : 'textured';
    const [r, g, b] = t.prim;
    if (PLAIN.every((v, k) => v === t.prim[k])) return 'plain';
    if (Math.max(r, g, b) <= BLACK) return 'black';
    /* a colour no ground has: one of its three parts full and another out */
    return Math.max(r, g, b) >= 160 && Math.min(r, g, b) <= 16 ? 'marker' : 'coloured';
}

/* the share of the walkable floor whose topmost surface, seen from above, looks each way */
function sharesOf(resources: ZeldaResources, floor: readonly Triangle[], batches: readonly Batch[]): Record<Look, number> {
    const grid = new SceneGrid(floor);
    const ground = new Set<number>();
    for (const t of floor) grid.under(t, i => ground.add(i));
    const tops = new Map<number, { y: number; t: SceneTriangle }>();
    for (const t of batches.filter(b => !b.translucent).flatMap(b => b.tris)) {
        grid.under(t.v, (i, y) => {
            if (ground.has(i) && y > (tops.get(i)?.y ?? -Infinity)) tops.set(i, { y, t });
        });
    }
    const looks = new Map<SceneTriangle, Look>();
    const shares: Record<Look, number> = { textured: 0, coloured: 0, plain: 0, black: 0, marker: 0, nothing: 0 };
    for (const i of ground) {
        const t = tops.get(i)?.t;
        const look = t ? (looks.get(t) ?? lookOf(resources, t)) : 'nothing';
        if (t) looks.set(t, look);
        shares[look] += 1 / ground.size;
    }
    return shares;
}

const side = (a: Vec3, b: Vec3, p: Vec3): number => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
const holds = ([a, b, c]: Triangle, p: Vec3): boolean => {
    const sides = [side(a, b, p), side(b, c, p), side(c, a, p)];
    return sides.every(s => s >= 0) || sides.every(s => s <= 0);
};
/** how far down a thing's own floor is looked for */
const DROP = 200;
/* whether a floor lies at a place, or under it */
const standsOn = (floor: readonly Triangle[], p: Vec3): boolean =>
    floor.some(t => holds(t, p) && Math.max(...t.map(q => q.y)) > p.y - DROP && Math.min(...t.map(q => q.y)) < p.y + 40);

const everybody = (data: SceneData): Vec3[] =>
    [...data.actors.values(), ...data.otherSetupActors.values(), data.transitionActors, data.starts].flat();

/* the ground above the ground that is painted although the game draws something under its middle */
function paintedOver(floors: readonly Triangle[], drawn: readonly Batch[], after: readonly Batch[]): Triangle[] {
    const place = (t: readonly Vec3[], drop = 0) => t.map(p => `${p.x} ${Math.round((p.y - drop) * 2)} ${p.z}`).join();
    const plain = new Set(after.flatMap(b => b.tris).filter(t => t.tex === null).map(t => place(t.v)));
    const solid = drawn.filter(b => !b.translucent).flatMap(b => b.tris);
    return floors.filter(t => {
        const middle = { x: (t[0].x + t[1].x + t[2].x) / 3, y: 0, z: (t[0].z + t[1].z + t[2].z) / 3 };
        /* a plain floor is drawn 3.5 units down */
        return plain.has(place(t, 3.5)) && solid.some(s => s.tex !== null && holds(s.v, middle));
    });
}

/* every place drawn whole, as it was drawn before OOT-43 to OOT-46 and as it is now */
function* placesOf(game: ZeldaGame) {
    const file = ARCHIVES[game];
    if (!file) throw new Error(`no archive for ${game}`);
    const input = archiveInput(file);
    const resources = ZeldaResources.open([input], game, input);
    for (const spec of game === 'oot' ? OOT_SCENES : MM_SCENES) {
        const { map, whole } = locationMap(resources, game, spec.id);
        const data = readSceneData(resources.base, game, spec.scene);
        if (!map || !whole || !data) continue;
        const before: Batch[] = [{ translucent: false, tris: collisionSubfloor(resources.base, spec.scene) }, ...whole.drawn];
        yield { game, spec, id: spec.id, resources, map, whole, data, before, after: wholeBatches(resources, spec.scene, whole) };
    }
}

describe.each(['oot', 'mm'] as const)('every place of %s drawn whole, from its archive', game => {
    it.skipIf(!ARCHIVES[game])(
        'OOT-43 to OOT-46, MM-60 to MM-63: shows its floor as the game draws it, and drops none anybody uses',
        { timeout: TIMEOUT_MS },
        () => {
            const faulty: string[] = [];
            let places = 0;
            let mended = 0;
            for (const p of placesOf(game)) {
                places++;
                const kept = floorTriangles(p.whole.data.collision);
                const [before, after] = [sharesOf(p.resources, kept, p.before), sharesOf(p.resources, kept, p.after)];
                const bad = (s: Record<Look, number>) => s.marker + s.black + s.plain > MOST_UNKNOWN;
                if (bad(after) || after.nothing > before.nothing + LEAST_SEEN) faulty.push(p.id);
                if (bad(before) && !bad(after)) mended++;
                /* nobody loses the floor under them, no way out goes, and the place keeps its floors */
                const all = floorTriangles(p.data.collision);
                const lost = everybody(p.data).filter(a => standsOn(all, a) && !standsOn(kept, a));
                const exits = (d: SceneData) => floorPolys(d.collision).filter(q => exitIndexOf(d.collision.surfaces[q.type] ?? 0) > 0).length;
                expect({ id: p.id, lost, exits: exits(p.whole.data) }).toEqual({ id: p.id, lost: [], exits: exits(p.data) });
                expect(p.map.layers).toHaveLength(buildLocationMap(game, p.spec, p.data)?.layers.length ?? 0);
                const aloft = p.whole.aloft.flat().map(q => cornersOf(p.data.collision, q));
                expect({ id: p.id, over: paintedOver(aloft, p.whole.drawn, p.after).length }).toEqual({ id: p.id, over: 0 });
                /* no floor left out has anybody of its own */
                for (const q of p.whole.lids.flat()) {
                    const t = cornersOf(p.data.collision, q);
                    expect(everybody(p.data).some(a => standsOn([t], a) && !standsOn(kept, a)), p.id).toBe(false);
                }
                expect(layerTask(p.spec.scene, p.map, 0).wholeScene).toBe(true);
            }
            expect(places).toBeGreaterThan(0);
            expect(mended).toBeGreaterThan(0);
            expect(faulty).toEqual([]);
        },
    );

    it.runIf(ARCHIVES.oot !== undefined)("OOT-122: Gohma's Lair shows its floor through the mist, not a white slab", { timeout: TIMEOUT_MS }, () => {
        if (!ARCHIVES.oot) throw new Error('no archive');
        const input = archiveInput(ARCHIVES.oot);
        const resources = ZeldaResources.open([input], 'oot', input);
        const { spec, map, whole, data } = locationMap(resources, 'oot', 'deku_tree_boss');
        if (!map || !whole) throw new Error('the lair has a floor');
        const picture = buildLayer(resources, layerTask(spec.scene, map, 0), wholeBatches(resources, spec.scene, whole), data.collision).find(
            o => o.kind === 'image' && o.purpose === 'map',
        );
        if (picture?.kind !== 'image') throw new Error('the lair has a picture');
        const { pixels } = picture;
        let [seen, white] = [0, 0];
        for (let i = 0; i < pixels.length; i += 4) {
            if ((pixels[i + 3] ?? 0) < 200) continue;
            seen++;
            if (Math.min(pixels[i] ?? 0, pixels[i + 1] ?? 0, pixels[i + 2] ?? 0) > 200) white++;
        }
        expect(seen).toBeGreaterThan(0);
        expect(white / seen).toBeLessThan(0.05);
    });

    it.runIf(ARCHIVES.oot !== undefined)("OOT-122: Kokiri Forest's paths are see-through up to the pond, and its pond is painted", { timeout: TIMEOUT_MS }, () => {
        if (!ARCHIVES.oot) throw new Error('no archive');
        const input = archiveInput(ARCHIVES.oot);
        const resources = ZeldaResources.open([input], 'oot', input);
        const { spec, map, data } = locationMap(resources, 'oot', 'kokiri_forest');
        if (!map) throw new Error('the forest has a map');
        const task = layerTask(spec.scene, map, 0);
        const { waterBoxes } = data.collision;
        const [plain, painted] = [[], waterBoxes].map(boxes => drawnBatches(resources, task, { ...data.collision, waterBoxes: boxes }).flatMap(b => b.tris));
        const seeThrough = (tris: typeof plain) => (tris ?? []).filter(t => t.mix);
        const paths = seeThrough(plain).filter(t => t.decal);
        expect(paths.length).toBeGreaterThan(0);
        expect(seeThrough(painted).filter(t => t.decal)).toHaveLength(paths.length);
        /* the pond, level with its box */
        const pond = (tris: typeof plain) => seeThrough(tris).filter(t => waterBoxes.some(b => t.v.every(p => p.y === b.ySurface)));
        expect(pond(plain).length).toBeGreaterThan(0);
        expect(pond(painted)).toEqual([]);
    });
});
