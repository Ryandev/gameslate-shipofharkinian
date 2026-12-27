import { cellViewFor, createEvaluationContext, evaluate, isFloorWithheld, reachedAreas, selectMapLayer, worldToMapPoint, type Catalogue, type GameState, type MapLayer } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { decodeTwoShipSnapshot } from '../../2ship2harkinian/decode.js';
import { mmSnapshot } from '../../2ship2harkinian/fixtures/snapshots.js';
import { MM_REGIONS } from '../../2ship2harkinian/data/world-map-record.js';
import { MM_NOT_ON_WORLD_MAP, MM_WORLD_MAP } from '../../2ship2harkinian/world-map.js';
import { decodeSohSnapshot } from '../../ship-of-harkinian/decode.js';
import { sohSnapshot } from '../../ship-of-harkinian/fixtures/snapshots.js';
import { OOT_NOT_ON_WORLD_MAP, OOT_WORLD_MAP } from '../../ship-of-harkinian/world-map.js';
import { catalogueOf } from '../../testing/file-kinds.js';
import { joinedToLast } from '../../testing/floor-transition.js';
import { MM_SCENES } from './data/mm-scenes.js';
import { OOT_SCENES } from './data/oot-scenes.js';
import type { RgbaImage } from './otex.js';
import type { Texture } from './resources.js';
import { outlinesOf } from './world-map-outline.js';
import { buildWorldMap, frameOf, hasWorldMap, withoutPaper } from './world-map-picture.js';
import type { WorldMapSpec } from './world-map-spec.js';
import { exploredWhen, goalId, NO_HEIGHTS, withWorldLayer, worldLayer } from './world-map.js';

/* OOT-180 to OOT-185 and MM-190 to MM-195: the Whole map, on a made-up world and by each game's own table */

const flat = (width: number, height: number, texel: readonly number[]): RgbaImage => ({
    width, height, pixels: Uint8Array.from({ length: width * height * 4 }, (_, i) => texel[i % 4] ?? 0),
});
const texture = (image: RgbaImage, width = image.width, height = image.height): Texture => ({ image, width, height });
const been = (id: string) => ({ flag: id });

/* a world 20 by 10: a cloud over its left half with ground for two, and the start at its right */
const SPEC: WorldMapSpec = {
    picture: { texture: 'world', palette: 'colours', size: [20, 10] },
    cloudsBy: 'alpha',
    start: [12, 0, 8, 10],
    fog: [{ clouds: [['cloud', 0, 0]], ground: [{ at: [2, 5], liftedWhen: been('west') }, { at: [8, 5], liftedWhen: been('middle') }] }],
    areas: [
        { at: [15, 5], places: ['town', 'house'], walked: [12, 0, 8, 10], reached: { town: been('town') } },
        { at: [5, 5], places: ['cave'] },
    ],
    names: [{ label: 'Town', place: 'town' }, { label: 'Cave', place: 'cave' }],
    goals: [{ locationId: 'cave', pinId: 'chest_0' }, { locationId: 'nowhere', pinId: 'chest_1' }],
};
const TEXTURES: Record<string, Texture> = { world: texture(flat(20, 10, [40, 90, 30, 255])), cloud: texture(flat(10, 10, [255, 255, 255, 255])) };
const archiveOf = (textures: Record<string, Texture>) => ({ texture: (path: string | null) => textures[path ?? ''] ?? null });
const archive = archiveOf(TEXTURES);

const drawingOf = (textures: Record<string, Texture>, spec = SPEC) => {
    const [picture, plan] = buildWorldMap(archiveOf(textures), spec);
    if (picture?.kind !== 'image' || plan?.kind !== 'floorplan') throw new Error('no picture and drawing');
    const layer = plan.drawing.layers[0];
    const across = (id: string) => {
        const path = layer?.paths[layer.cells?.indexOf(id) ?? -1] ?? '';
        const u = [...path.matchAll(/(-?[\d.]+),/g)].map(m => Number(m[1]));
        return [Math.min(...u), Math.max(...u)];
    };
    return { picture, cells: layer?.cells, across };
};

const OWN: MapLayer = {
    id: 'town-main', name: 'Main Floor', priority: 1, rooms: [0], svg: 'maps/town-main.svg', affine: [0.1, 0, 500, 0, 0.1, 495],
    headingOffsetDeg: 180, headingSign: -1, landmarks: [],
};
const layerFrom = (from: string) => {
    const layer = worldLayer(SPEC, from, OWN, id => `the ${id}`);
    if (!layer) throw new Error(`${from} is not on it`);
    return layer;
};
const spotOn = (layer: MapLayer, [x, y, z]: readonly [number, number, number]) => {
    const { u, v } = worldToMapPoint(layer, { x, y, z, headingDeg: 0 });
    return [u, v];
};

describe('OOT-180, MM-190: the picture is the game’s own', () => {
    it('is there only where the files have it and every cloud', () => {
        expect(hasWorldMap(archive, SPEC)).toBe(true);
        for (const gone of Object.keys(TEXTURES)) {
            const { [gone]: _gone, ...rest } = TEXTURES;
            expect(hasWorldMap(archiveOf(rest), SPEC)).toBe(false);
        }
    });

    it('draws the start, and the ground under a cloud shared between the regions in it', () => {
        const { picture, cells, across } = drawingOf(TEXTURES);
        expect(picture).toMatchObject({ id: 'whole_map', purpose: 'map', width: 100, height: 95 });
        expect(cells).toEqual(['start', 'g0_0', 'g0_1']);
        /* halfway between the two spots at 2 and 8 is 5 of 20, and each is drawn one pixel wider; land beside the
         * cloud under none, 10 to 12, goes with it */
        expect(across('g0_0')).toEqual([0, 300]);
        expect(across('g0_1')).toEqual([200, 650]);
        expect(across('start')).toEqual([550, 1000]);
    });

    it('takes a texture pack’s larger pictures over the same ground', () => {
        const packed = { world: texture(flat(80, 40, [40, 90, 30, 255]), 20, 10), cloud: texture(flat(40, 40, [255, 255, 255, 255]), 10, 10) };
        const [ours, theirs] = [drawingOf(TEXTURES), drawingOf(packed)];
        expect(theirs.cells).toEqual(ours.cells);
        for (const id of ours.cells ?? []) expect(theirs.across(id)).toEqual(ours.across(id));
        expect([theirs.picture.width, theirs.picture.height]).toEqual([ours.picture.width, ours.picture.height]);
    });

    it('takes away paper that reaches the edge, and keeps what is as bright inside the land', () => {
        const picture = flat(7, 7, [250, 250, 245, 255]);
        for (let y = 1; y < 6; y++) for (let x = 1; x < 6; x++) if (x !== 3 || y !== 3) picture.pixels.set([40, 90, 30, 255], (y * 7 + x) * 4);
        const { pixels } = withoutPaper(picture);
        const alphaAt = (x: number, y: number) => pixels[(y * 7 + x) * 4 + 3];
        expect([alphaAt(0, 0), alphaAt(3, 3), alphaAt(1, 1)]).toEqual([0, 255, 255]);
    });

    it('takes away a mark on the paper, and keeps an island', () => {
        const picture = flat(60, 60, [250, 250, 245, 255]);
        const land = (x0: number, y0: number, size: number) => {
            for (let y = y0; y < y0 + size; y++) for (let x = x0; x < x0 + size; x++) picture.pixels.set([40, 90, 30, 255], (y * 60 + x) * 4);
        };
        land(5, 5, 20);
        land(40, 40, 3);
        land(50, 10, 1);
        const { pixels } = withoutPaper(picture);
        expect([[10, 10], [41, 41], [50, 10]].map(([x = 0, y = 0]) => pixels[(y * 60 + x) * 4 + 3])).toEqual([255, 255, 0]);
    });

    it('runs a hole the other way round', () => {
        const area = (loop: ReadonlyArray<readonly [number, number]>) =>
            loop.reduce((sum, [x, y], i) => sum + x * (loop[(i + 1) % loop.length]?.[1] ?? 0) - (loop[(i + 1) % loop.length]?.[0] ?? 0) * y, 0);
        const loops = outlinesOf({ width: 20, height: 20, has: (x, y) => x < 6 || y < 6 || x > 14 || y > 14 });
        expect(loops.map(l => Math.sign(area(l))).sort()).toEqual([-1, 1]);
    });
});

describe('OOT-181, MM-191: the Whole map as a place carries it', () => {
    const frame = frameOf(SPEC.picture.size);

    it.each(['town', 'house', 'cave'])('names a place at the same spot from %s', from => {
        const layer = layerFrom(from);
        const cave = layer.placeNames?.find(n => n.label === 'Cave');
        const [u, v] = spotOn(layer, cave?.world ?? [NaN, NaN, NaN]);
        expect(u).toBeCloseTo(frame.u(5), 0);
        expect(v).toBeCloseTo(frame.v(5), 0);
    });

    it('puts Link in the part he walks in, and at its spot from inside a house', () => {
        const u = (from: string, x: number) => spotOn(layerFrom(from), [x, 0, 0])[0] ?? NaN;
        expect(u('town', 4000) - u('town', -4000)).toBeGreaterThan(300);
        expect(u('house', 4000)).toBeCloseTo(frame.u(15), -2);
    });

    it('has a pin for each step’s goal that is on it, named by its place', () => {
        const goals = layerFrom('town').landmarks;
        expect(goals).toMatchObject([{ label: 'the cave', goal: { locationId: 'cave', pinId: 'chest_0' } }]);
    });

    it('goes after the place’s own maps, with the save’s word for the place, and only where the place is on it', () => {
        const place = { name: 'Town', map: { viewBox: [1000, 950] as [number, number], hysteresisMs: 1, layers: [OWN] } };
        const nameOf = (id: string) => id;
        const town = withWorldLayer(SPEC, 'town', place, nameOf);
        expect(town.map?.layers.map(l => l.name)).toEqual(['Town (Local map)', 'Whole map']);
        expect(town.reachedWhen).toEqual(been('town'));
        expect(withWorldLayer(SPEC, 'house', place, nameOf)).not.toHaveProperty('reachedWhen');
        expect(withWorldLayer(SPEC, 'moon', place, nameOf)).toBe(place);
    });
});

describe('OOT-181, MM-191: the place’s own floors stay as they were', () => {
    const nameOf = (id: string) => id;
    const at = (more: object) => ({ x: 0, y: 3000, z: 0, headingDeg: 0, ...more });
    const mapWith = (...layers: MapLayer[]) => {
        const { map } = withWorldLayer(SPEC, 'town', { name: 'Town', map: { viewBox: [1000, 950], hysteresisMs: 0, layers } }, nameOf);
        if (!map) throw new Error('no map');
        return map;
    };
    const one = mapWith({ ...OWN, yRange: [-500, 500] });
    const two = mapWith({ ...OWN, id: 'up', rooms: [1], priority: 0, yRange: [400, 900] }, { ...OWN, id: 'down', yRange: [-500, 100] });

    it('a place’s one floor says no heights, so nobody on it is sorted off it; the floors of a building keep theirs', () => {
        expect(one.layers[0]).not.toHaveProperty('yRange');
        expect(two.layers.slice(0, 2).map(l => l.yRange)).toEqual([[400, 900], [-500, 100]]);
    });

    it.each([
        ['no place read', null, 'town-main', 'up'],
        ['no room read', at({}), 'town-main', 'up'],
        ['a room no floor lists', at({ roomId: 7 }), 'town-main', 'up'],
        ['a known room', at({ roomId: 0 }), 'town-main', 'down'],
    ])('opens on the place’s own with %s, and never flips to the Whole map', (_, position, single, double) => {
        expect(selectMapLayer(one, position, null, 0).layerId).toBe(single);
        expect(selectMapLayer(two, position, null, 0).layerId).toBe(double);
        const before = { layerId: single, switchedAtMs: 0 };
        expect(selectMapLayer(one, position, before, 9999).layerId).toBe(single);
    });

    it('opens on a floor that is offered where an older wrapper withholds the Whole map', () => {
        const opened = one.layers.find(l => l.id === selectMapLayer(one, null, null, 0).layerId);
        expect(opened && isFloorWithheld('left', opened, oot(undefined))).toBe(false);
    });

    it('changes to the Whole map and back with the view left as it is, from one floor or several', () => {
        const [low, high]: [number, number][] = [[-500, 100], [400, 900]];
        const floors = (n: number): MapLayer[] => [{ ...OWN, yRange: low }, { ...OWN, id: 'up', rooms: [1], priority: 0, yRange: high }].slice(0, n);
        for (const spec of [SPEC, OOT_WORLD_MAP, MM_WORLD_MAP]) {
            for (const id of spec.areas.flatMap(a => a.places)) {
                for (const count of [1, 2]) {
                    const { map } = withWorldLayer(spec, id, { name: 'Town', map: { viewBox: [1000, 950], hysteresisMs: 0, layers: floors(count) } }, nameOf);
                    expect([id, map?.layers.length, joinedToLast(map?.layers ?? [], [1000, 950])]).toEqual([id, count + 1, []]);
                }
            }
        }
    });

    it('has heights nobody is at beside one floor, so people in no room stay off it, and none beside a building’s', () => {
        expect(one.layers.at(-1)?.yRange).toEqual(NO_HEIGHTS);
        expect(two.layers.at(-1)).not.toHaveProperty('yRange');
    });
});

const GAMES = [
    { game: 'Hyrule', spec: OOT_WORLD_MAP, scenes: OOT_SCENES, not: OOT_NOT_ON_WORLD_MAP },
    { game: 'Termina', spec: MM_WORLD_MAP, scenes: MM_SCENES, not: MM_NOT_ON_WORLD_MAP },
];

describe.each(GAMES)('OOT-182, MM-192: every place of $game', ({ spec, scenes, not }) => {
    const places = spec.areas.flatMap(a => a.places);

    it('is at one spot on the picture, or on the list of those that aren’t', () => {
        expect([...places, ...Object.keys(not)].sort()).toEqual(scenes.map(s => s.id).sort());
    });

    it('has a goal pin of its own for every step’s, whatever step is put before it', () => {
        const ids = spec.goals.map(goalId);
        expect(new Set(ids).size).toBe(new Set(spec.goals.map(g => `${g.locationId}/${g.pinId}`)).size);
        expect(new Set(ids).size).toBe(ids.length);
        expect(goalId({ locationId: 'cave', pinId: 'chest_0' })).toBe('goal_59hstt');
    });

    it('has its spot and its name inside the picture', () => {
        const [width, height] = spec.picture.size;
        for (const { at: [x, y] } of spec.areas) expect(x > 0 && y > 0 && x < width && y < height).toBe(true);
        expect(spec.names.filter(n => !places.includes(n.place))).toEqual([]);
        expect(new Set(spec.names.map(n => n.place)).size).toBe(spec.names.length);
    });

    it('is taken for reached only where it is a place of that spot', () => {
        for (const area of spec.areas) for (const id of Object.keys(area.reached ?? {})) expect(area.places).toContain(id);
    });
});

const oot = (worldAreas: number | undefined, more: object = {}): GameState =>
    decodeSohSnapshot({ ...sohSnapshot(), ...(worldAreas === undefined ? {} : { worldAreas }), ...more });
const mm = (regions: readonly (keyof typeof MM_REGIONS)[], more: object = {}): GameState =>
    decodeTwoShipSnapshot({
        ...mmSnapshot(),
        regionsVisited: regions.reduce((bits, r) => bits | (1 << MM_REGIONS[r]), 0),
        liftedClouds: 0,
        owlActivationFlags: 0,
        ...more,
    });
const placeOf = (spec: WorldMapSpec, catalogue: Catalogue) => ({
    reached: (state: GameState): string[] => {
        const locations = Object.fromEntries(
            spec.areas.flatMap(a => Object.entries(a.reached ?? {}).map(([id, reachedWhen]) => [id, { reachedWhen }])),
        );
        return [...reachedAreas(locations, state, createEvaluationContext(catalogue, state))].sort();
    },
    ground: (state: GameState): string[] => {
        const view = cellViewFor({ exploredWhen: exploredWhen(spec) }, state, 'left');
        return Object.keys(exploredWhen(spec)).filter(id => view(id) === 'shown');
    },
});

describe('OOT-183: the places of Hyrule reached', () => {
    const { reached, ground } = placeOf(OOT_WORLD_MAP, catalogueOf('oot'));

    it('are those the save marks, one by one', () => {
        expect(reached(oot(0))).toEqual([]);
        expect(ground(oot(0))).toEqual([]);
        expect(reached(oot(1 << 0))).toEqual(['hyrule_field']);
        expect(ground(oot(1 << 0))).toHaveLength(1);
        expect(reached(oot(1 << 3))).toEqual(['zoras_river']);
        /* the gatehouse marks Castle Town before the market is seen */
        expect(reached(oot(1 << 14))).toEqual(['market_entrance']);
        expect(reached(oot(1 << 21))).toEqual(['outside_ganons_castle']);
        expect(ground(oot(0x3fffff))).toHaveLength(OOT_WORLD_MAP.fog.length);
    });

    it('OOT-184: are the same in a randomizer, whose file marks them as the plain game’s does', () => {
        expect(reached(oot(1 << 3, { questId: 2 }))).toEqual(['zoras_river']);
    });
});

describe('MM-193: the places of Termina reached', () => {
    const { reached, ground } = placeOf(MM_WORLD_MAP, catalogueOf('mm'));
    const beyond = (state: GameState) => reached(state).filter(id => id !== 'south_clock_town');

    it('are those a region can’t be marked without', () => {
        expect(reached(mm([]))).toEqual([]);
        /* the Clock Tower's inside marks the town before Link is out in it */
        expect(reached(mm(['clock_town']))).toEqual([]);
        expect(reached(mm(['clock_town'], { owlActivationFlags: 1 << 4 }))).toEqual(['south_clock_town']);
        expect(reached(mm([], { questItems: 1 << 13 }))).toEqual(['south_clock_town']);
        /* being anywhere else says he has been out in the town */
        expect(reached(mm(['romani_ranch']))).toContain('south_clock_town');
        expect(beyond(mm(['romani_ranch']))).toEqual(['milk_road']);
        expect(beyond(mm(['snowhead']))).toEqual(['mountain_village']);
        expect(beyond(mm(['great_bay']))).toEqual(['great_bay_coast']);
        /* the Woods of Mystery mark the palace's region, and the graves mark the canyon's */
        expect(beyond(mm(['woodfall', 'deku_palace']))).toEqual(['southern_swamp']);
        expect(beyond(mm(['ikana_graveyard', 'ikana_canyon']))).toEqual(['ikana_graveyard']);
        expect(beyond(mm(['ikana_canyon', 'stone_tower']))).toEqual(['ikana_canyon', 'stone_tower']);
    });

    it('and those with a statue struck, or something had only there', () => {
        expect(reached(mm([], { owlActivationFlags: 1 << 6 }))).toEqual(['woodfall']);
        expect(reached(mm([], { owlActivationFlags: 1 << 2 }))).toEqual(['snowhead']);
        expect(reached(mm([], { owlActivationFlags: 1 << 8 }))).toEqual(['ikana_canyon']);
        const bit = (n: number) => ({ questItems: 1 << n });
        expect([0, 1, 6, 14].map(n => reached(mm([], bit(n))))).toEqual([['woodfall'], ['snowhead'], ['deku_palace'], ['romani_ranch']]);
    });

    it('lifts a region’s own ground, not its neighbours’ under the same clouds; a map of Tingle’s lifts all of it', () => {
        expect(ground(mm([]))).toEqual([]);
        expect(ground(mm(['great_bay']))).toHaveLength(1);
        expect(ground(mm(['great_bay', 'zora_hall']))).toHaveLength(2);
        expect(ground(mm([], { liftedClouds: 0x1e00 }))).toEqual(ground(mm(['great_bay', 'zora_hall'])));
        expect(ground(mm(['clock_town'], { liftedClouds: 0x7fff }))).toHaveLength(MM_WORLD_MAP.fog.flatMap(f => f.ground).length);
    });

    it('MM-194: in a randomizer none is told by the save, for a statue found elsewhere warps past the way in', () => {
        const shuffled = { saveType: 1, owlActivationFlags: 0x3ff, questItems: 0xffff };
        expect(reached(mm(['great_bay', 'clock_town', 'stone_tower'], shuffled))).toEqual([]);
        expect(ground(mm(['great_bay'], shuffled))).toHaveLength(1);
    });
});

describe.each([
    { game: 'oot' as const, id: 'OOT-185', spec: OOT_WORLD_MAP, none: oot(0), unread: oot(undefined) },
    { game: 'mm' as const, id: 'MM-195', spec: MM_WORLD_MAP, none: mm([]), unread: decodeTwoShipSnapshot(mmSnapshot()) },
])('$id: before a place of $game is reached', ({ game, spec, none, unread }) => {
    const layer = (() => {
        const home = spec.areas[0]?.places[0] ?? '';
        const made = worldLayer(spec, home, OWN, id => id);
        if (!made) throw new Error(`${home} is not on it`);
        return made;
    })();

    it('its name waits for it, and every pin is a goal’s, drawn only while Next is there', () => {
        expect(layer.placeNames?.map(n => n.area)).toEqual(spec.names.map(n => n.place));
        expect(layer.landmarks.length).toBeGreaterThan(3);
        expect(layer.landmarks.filter(p => !p.goal)).toEqual([]);
        expect(placeOf(spec, catalogueOf(game)).ground(none)).toEqual([]);
    });

    it('nothing in the ids of the ground or the pins says what it is', () => {
        const ids = [...Object.keys(layer.exploredWhen ?? {}), ...layer.landmarks.map(p => p.id)];
        expect(ids.filter(id => !/^(g\d+_\d+|goal_[a-z0-9]+)$/.test(id))).toEqual([]);
    });

    it('the map isn’t offered where an older wrapper sends no record of it: the app would take all of it for explored', () => {
        expect(evaluate(layer.exploredWhen?.['g0_0'] ?? { flag: '' }, unread)).toBe('unknown');
        expect(isFloorWithheld('left', layer, unread)).toBe(true);
        expect(isFloorWithheld('left', layer, none)).toBe(false);
    });
});
