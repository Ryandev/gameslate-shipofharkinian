import { isValidAssetOutput, LocationMetaSchema, worldToMapPoint, type Condition, type MapLayer } from '@gameslate/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { MM_NOT_ON_WORLD_MAP, MM_WORLD_MAP } from '../../../2ship2harkinian/world-map.js';
import { OOT_NOT_ON_WORLD_MAP, OOT_WORLD_MAP } from '../../../ship-of-harkinian/world-map.js';
import { worldAreaReached } from '../../../ship-of-harkinian/foe-records.js';
import { joinedToLast } from '../../../testing/floor-transition.js';
import { scenesOf, zeldaExtractor } from '../assets.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import type { ZeldaGame } from '../icons.js';
import { sceneDir } from '../scene.js';
import { cellId, frameOf } from '../world-map-picture.js';
import type { Spot } from '../world-map-spec.js';
import { ARCHIVES, archiveInput, closeArchives, openArchive } from './archive-files.js';
import { readSceneCommands } from './scene-commands.js';
import { readSceneData } from './scene-data.js';

/* The Whole map over the player's own archives (local tier, never committed): ZELDA_OOT_O2R / ZELDA_MM_O2R. */

afterAll(closeArchives);

/* the place each cloud's ground is lifted by, cloud by cloud (`grounds`), and the places whose spot is on another's
 * (`others`): the game has no cloud of their own for most, and the graveyard's point is under Clock Town's cloud, the
 * denser of the two there */
const liftedBy = (when: Condition) =>
    OOT_WORLD_MAP.areas.find(a => Object.values(a.reached ?? {}).some(c => JSON.stringify(c) === JSON.stringify(when)))?.places[0] ?? '';
const GAMES = [
    {
        game: 'oot' as const,
        spec: OOT_WORLD_MAP,
        not: OOT_NOT_ON_WORLD_MAP,
        start: ['start'],
        grounds: OOT_WORLD_MAP.fog.flatMap(f => f.ground.map(g => liftedBy(g.liftedWhen))),
        others: { lost_woods: 'sacred_forest_meadow', haunted_wasteland: 'desert_colossus', death_mountain_crater: 'death_mountain_trail' },
    },
    {
        game: 'mm' as const,
        spec: MM_WORLD_MAP,
        not: MM_NOT_ON_WORLD_MAP,
        start: [],
        grounds: [
            'south_clock_town', 'southern_swamp', 'deku_palace', 'mountain_village', 'goron_village', 'romani_ranch', 'great_bay_coast',
            'zora_hall', 'ikana_graveyard', 'ikana_canyon', 'stone_tower',
        ],
        others: {
            milk_road: 'south_clock_town,romani_ranch',
            woodfall: 'southern_swamp',
            snowhead: 'mountain_village',
            zora_cape: 'zora_hall',
            ikana_graveyard: 'south_clock_town',
        },
    },
];
const inputsOf = (game: ZeldaGame) => [archiveInput(ARCHIVES[game] ?? '')];
/* a map for every place of the game */
const ALL_MAPS_MS = 600_000;

/* whether a point is inside a drawing's path of closed loops, by the crossings to its right */
function isInPath(path: string, x: number, y: number): boolean {
    const loops = path.split('Z').filter(Boolean).map(l => l.slice(1).split('L').map(p => p.split(',').map(Number)));
    return loops.reduce((within, loop) => loop.reduce((w, [ax = 0, ay = 0], i) => {
        const [bx = 0, by = 0] = loop[(i + 1) % loop.length] ?? [];
        return ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay) ? !w : w;
    }, within), false);
}

/* the app's own rule for an actor in no room it knows (withinFloorHeight, packages/web/src/map/liveActors.ts in the
 * core), which the sdk doesn't export */
function isOnFloor(y: number, floor: MapLayer | undefined, floorCount: number): boolean {
    if (!floor?.yRange || floorCount <= 1) return true;
    const [low, high] = floor.yRange;
    const margin = Math.max(4, (high - low) * 0.2);
    return y >= low - margin && y <= high + margin;
}

describe.each(GAMES)('OOT-182, MM-192: $game', ({ game, spec, not, start, grounds, others }) => {
    describe.runIf(ARCHIVES[game])('from its archive', () => {
        const extractor = zeldaExtractor(game, spec);
        const plain = zeldaExtractor(game);
        /* the height of everything the place's rooms list, in every setup Link walks in */
        let base: ReturnType<typeof openArchive> | undefined;
        const actorsOf = (id: string): number[] => {
            base ??= openArchive(ARCHIVES[game] ?? '');
            const data = readSceneData(base, game, scenesOf(game).find(s => s.id === id)?.scene ?? '');
            if (!data) throw new Error(`no scene for ${id}`);
            return [data.actors, data.otherSetupActors].flatMap(rooms => [...rooms.values()].flat().map(a => a.y));
        };

        it('has places whose one floor would lose somebody by its ground’s heights, so the check below can fail', () => {
            const lose = scenesOf(game).filter(({ id }) => {
                const built = plain.buildAsset(`map.${id}`, inputsOf(game)).find(o => o.kind === 'location');
                const floors = built?.kind === 'location' ? (built.location.map?.layers ?? []) : [];
                return floors.length === 1 && actorsOf(id).some(y => !isOnFloor(y, floors[0], 2));
            });
            expect(lose.map(s => s.id)).toEqual(expect.arrayContaining(game === 'oot' ? ['death_mountain_trail'] : ['stone_tower']));
        }, ALL_MAPS_MS);

        it('draws ground for every cloud, and each place’s spot is on its own ground but for those named', () => {
            const outputs = extractor.buildAsset('whole_map', inputsOf(game));
            const plan = outputs.find(o => o.kind === 'floorplan');
            if (plan?.kind !== 'floorplan') throw new Error('no drawing');
            for (const o of outputs) expect(isValidAssetOutput(o)).toBe(true);
            const { cells = [], paths = [] } = plan.drawing.layers[0] ?? {};
            const wanted = spec.fog.flatMap(({ ground }, n) => ground.map((_, part) => cellId(n, part)));
            expect(cells).toEqual([...start, ...wanted]);
            const frame = frameOf(spec.picture.size);
            const names = [...start.map(() => 'kokiri_forest'), ...grounds];
            const groundAt = ([x, y]: Spot) => names.filter((_, i) => isInPath(paths[i] ?? '', frame.u(x), frame.v(y)));
            const astray = spec.areas
                .map(a => ({ place: a.places[0] ?? '', on: groundAt(a.at) }))
                .filter(({ place, on }) => !on.includes(place));
            expect(Object.fromEntries(astray.map(({ place, on }) => [place, on.join()]))).toEqual(others);
        });

        it('every place with a map has the Whole map after its own, Link on the picture and the view left as it is, but for those listed', () => {
            const parts = extractor.listAssets(inputsOf(game), 'folder').assets.filter(a => a.id.startsWith('map.'));
            const [without, joined, several]: [string[], string[], string[]] = [[], [], []];
            for (const { id } of parts) {
                const location = extractor.buildAsset(id, inputsOf(game)).find(o => o.kind === 'location');
                if (location?.kind !== 'location') throw new Error(`${id} has no map`);
                expect(LocationMetaSchema.safeParse(location.location).success).toBe(true);
                const layers = location.location.map?.layers ?? [];
                const world = layers.find(l => l.id === 'whole_map');
                if (!world) {
                    without.push(location.id);
                    continue;
                }
                expect(layers.at(-1)).toBe(world);
                expect(world.priority).toBe(Math.max(...layers.map(l => l.priority)));
                const lost = actorsOf(location.id).filter(y => layers.length === 2 && !isOnFloor(y, layers[0], layers.length));
                expect([location.id, lost]).toEqual([location.id, []]);
                /* beside several floors only its room keeps them off: heights there would make it a storey of theirs */
                const onWorld = actorsOf(location.id).filter(y => layers.length === 2 && isOnFloor(y, world, layers.length));
                expect([location.id, onWorld]).toEqual([location.id, []]);
                joined.push(...joinedToLast(layers, location.location.map?.viewBox ?? [0, 0]).map(kind => `${location.id} ${kind}`));
                if (layers.length > 2) several.push(location.id);
                /* the middle of the place's own map, on the Whole map */
                const [sx, , tx, , sz, ty] = layers[0]?.affine ?? [];
                const middle = { x: (500 - (tx ?? 0)) / (sx ?? 1), y: 0, z: (495 - (ty ?? 0)) / (sz ?? 1), headingDeg: 0 };
                const { u, v } = worldToMapPoint(world, middle);
                expect([location.id, u > 0 && u < 1000 && v > 170 && v < 780]).toEqual([location.id, true]);
            }
            expect(without.sort()).toEqual(Object.keys(not).sort());
            expect(several).toEqual(expect.arrayContaining(game === 'oot' ? ['deku_tree', 'jabu_jabu'] : ['deku_shrine']));
            expect(joined).toEqual([]);
        }, ALL_MAPS_MS);
    });
});

describe.runIf(ARCHIVES.oot)('OOT-182: the areas the game’s own scenes say they are in', () => {
    /* what the scenes with no area of their own say: a dungeon 0, the windmill 20, the castle seven years on 21 */
    const UNSAID = 0;
    const OWN_NUMBER: Readonly<Record<number, string>> = { 20: 'kakariko_village', 21: 'hyrule_castle' };

    it('are ours', () => {
        const base = openArchive(ARCHIVES.oot ?? '');
        const places = OOT_WORLD_MAP.areas.flatMap(a => a.places.map(id => ({ id, own: a.places[0] })));
        const told = places.map(({ id, own }) => {
            const scene = OOT_SCENES.find(s => s.id === id)?.scene ?? '';
            const bytes = base.read(`${sceneDir(base, scene) ?? ''}${scene}`);
            if (!bytes) throw new Error(`no scene ${scene}`);
            const area = readSceneCommands(bytes, 'oot').worldMapArea;
            if (area === undefined) throw new Error(`${scene} says no area`);
            return { id, own, area };
        });
        const saying = told.filter(t => t.area !== UNSAID || t.id === 'hyrule_field');
        /* the area numbered so on our map */
        const ours = (area: number) =>
            OWN_NUMBER[area] ?? OOT_WORLD_MAP.areas.find(a => Object.values(a.reached ?? {}).some(c => JSON.stringify(c) === JSON.stringify(worldAreaReached(area))))?.places[0];
        expect(saying.filter(t => ours(t.area) !== t.own)).toEqual([]);
        const dungeons = told.filter(t => !saying.includes(t)).map(t => t.id.replace(/_boss$/, ''));
        expect([...new Set(dungeons)].sort()).toEqual(['deku_tree', 'dodongos_cavern', 'fire_temple', 'forest_temple', 'jabu_jabu', 'shadow_temple', 'spirit_temple', 'water_temple']);
    });
});
