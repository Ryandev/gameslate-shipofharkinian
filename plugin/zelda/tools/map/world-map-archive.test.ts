import { isValidAssetOutput, LocationMetaSchema, type Condition } from '@mabelguide/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { MM_NOT_ON_WORLD_MAP, MM_WORLD_MAP } from '../../../2ship2harkinian/world-map.js';
import { OOT_NOT_ON_WORLD_MAP, OOT_WORLD_MAP } from '../../../ship-of-harkinian/world-map.js';
import { worldAreaReached } from '../../../ship-of-harkinian/foe-records.js';
import { zeldaExtractor } from '../assets.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import type { ZeldaGame } from '../icons.js';
import { sceneDir } from '../scene.js';
import { canvasOf, cellId } from '../world-map-picture.js';
import type { Spot } from '../world-map-spec.js';
import { ARCHIVES, archiveInput, closeArchives, openArchive } from './archive-files.js';
import { readSceneCommands } from './scene-commands.js';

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
        others: { lost_woods: 'sacred_forest_meadow', haunted_wasteland: 'desert_colossus', outside_ganons_castle: 'hyrule_castle', death_mountain_crater: 'death_mountain_trail' },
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

describe.each(GAMES)('OOT-182, MM-192: $game', ({ game, spec, not, start, grounds, others }) => {
    describe.runIf(ARCHIVES[game])('from its archive', () => {
        const extractor = zeldaExtractor(game, spec);
        it('draws ground for every cloud, and each place’s spot is on its own ground but for those named', () => {
            const outputs = extractor.buildAsset('whole_map', inputsOf(game));
            const plan = outputs.find(o => o.kind === 'floorplan');
            if (plan?.kind !== 'floorplan') throw new Error('no drawing');
            for (const o of outputs) expect(isValidAssetOutput(o)).toBe(true);
            const { cells = [], paths = [] } = plan.drawing.layers[0] ?? {};
            const wanted = spec.fog.flatMap(({ ground }, n) => ground.map((_, part) => cellId(n, part)));
            expect(cells).toEqual([...start, ...wanted]);
            const { scale, canvas } = canvasOf(spec.picture.size);
            /* the drawing and the picture are the shape of the floor its pins stand on, or they'd be beside their ground */
            const [floor] = outputs.flatMap(o => (o.kind === 'sharedLayers' ? o.layers : []));
            expect([plan.drawing.width, plan.drawing.height]).toEqual(floor?.viewBox);
            const picture = outputs.find(o => o.kind === 'image');
            expect(picture?.kind === 'image' && picture.height / picture.width).toBeCloseTo(canvas[1] / canvas[0], 5);
            const names = [...start.map(() => 'kokiri_forest'), ...grounds];
            const groundAt = ([x, y]: Spot) => names.filter((_, i) => isInPath(paths[i] ?? '', x * scale, y * scale));
            const astray = spec.areas
                .map(a => ({ place: a.places[0] ?? '', on: groundAt(a.at) }))
                .filter(({ place, on }) => !on.includes(place));
            expect(Object.fromEntries(astray.map(({ place, on }) => [place, on.join()]))).toEqual(others);
        });

        it('the Whole map is one floor, offered in every place with a map but those listed, and no place has it for its own', () => {
            const shared = extractor.buildAsset('whole_map', inputsOf(game)).flatMap(o => (o.kind === 'sharedLayers' ? o.layers : []));
            expect(shared.map(l => l.id)).toEqual(['whole_map']);
            const offered = new Set(shared[0]?.places);
            const without: string[] = [];
            const opens = new Set(shared[0]?.landmarks.flatMap(p => p.opensPlace ?? []));
            expect(opens.size).toBe(spec.areas.length);
            for (const { id } of extractor.listAssets(inputsOf(game), 'folder').assets.filter(a => a.id.startsWith('map.'))) {
                const place = extractor.buildAsset(id, inputsOf(game)).find(o => o.kind === 'location');
                if (place?.kind !== 'location') throw new Error(`${id} has no map`);
                expect(LocationMetaSchema.safeParse(place.location).success).toBe(true);
                expect(place.location.map?.layers.map(l => l.id)).not.toContain('whole_map');
                if (!offered.has(place.id)) without.push(place.id);
                opens.delete(place.id);
            }
            /* every place its pins open has a map */
            expect([...opens]).toEqual([]);
            expect(without.sort()).toEqual(Object.keys(not).sort());
        }, ALL_MAPS_MS);
    });
});

describe.runIf(ARCHIVES.oot)('OOT-182: the areas the game’s own scenes say they are in', () => {
    /* what the scenes with no area of their own say: a dungeon 0, the windmill 20 */
    const UNSAID = 0;
    const OWN_NUMBER: Readonly<Record<number, string>> = { 20: 'kakariko_village' };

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
