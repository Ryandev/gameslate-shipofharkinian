import fs from 'node:fs';
import path from 'node:path';
import {
    createEvaluationContext,
    findNextStep,
    goalPinMarked,
    isPinCollected,
    isPinHidden,
    isValidAssetOutput,
    LocationMetaSchema,
    NavGraphSchema,
    navGraphProblems,
    navLinkCellProblems,
    placePinMarked,
    signedTriangleArea2D,
    worldToMapPoint,
    type CollectibleEntry,
    type GameState,
    type MapLandmark,
    type MapLayer,
    type InputFile,
} from '@gameslate/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { MM_ACTOR_OBJECTS, OOT_ACTOR_OBJECTS, type ActorObject } from '../data/actor-tables.js';
import {
    MM_GUESSED_FACES,
    MM_PICTURED_TOKENS,
    MM_TOKENS_NOT_THEIR_PROP,
    OOT_GUESSED_FACES,
    OOT_PICTURED_TOKENS,
    OOT_TOKENS_NOT_THEIR_PROP,
} from '../data/pictured-tokens.js';
import { ITEM_TEXT } from '../../../2ship2harkinian/data/manual-text.js';
import { BOTTLE_SET } from '../../../2ship2harkinian/bottles.js';
import { HEARTS_SET } from '../../../2ship2harkinian/heart-containers.js';
import { FAIRY_SETS } from '../../../2ship2harkinian/fairies.js';
import { PIECES_OF_HEART } from '../../../2ship2harkinian/hearts.js';
import { KEY_SETS } from '../../../2ship2harkinian/keys.js';
import { SIZE_SETS } from '../../../2ship2harkinian/sizes.js';
import mmPack from '../../../2ship2harkinian/pack.js';
import sohPack from '../../../ship-of-harkinian/pack.js';
import { catalogueOf, holdingEverything, inPlay, MOVED_FILES, PLAIN_FILES, type FileKind } from '../../../testing/file-kinds.js';
import { SKULLTULA_SET } from '../../../2ship2harkinian/skulltulas.js';
import { MM_TEMPLES } from '../../../2ship2harkinian/temples.js';
import { MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import type { SceneSpec } from '../data/specs.js';
import type { ZeldaGame } from '../icons.js';
import { actorModel, magicOf, pickedModel, type ModelPick } from '../model.js';
import { modelTriangles } from '../display-list.js';
import { unmarkedLines } from '../../../testing/plan-walls.js';
import { getMmEnemyLabel, getMmNpcLabel } from '../../../2ship2harkinian/actors.js';
import { getOotEnemyLabel, getOotNpcLabel } from '../../../ship-of-harkinian/actors.js';
import { saveBefore as mmSaveBefore, STAGES, stateOf } from '../../../2ship2harkinian/fixtures/story.js';
import { decodeSohSnapshot } from '../../../ship-of-harkinian/decode.js';
import { ESCAPE_PLACES } from '../../../ship-of-harkinian/escape.js';
import { sohSnapshot } from '../../../ship-of-harkinian/fixtures/snapshots.js';
import { saveBefore as ootSaveBefore } from '../../../ship-of-harkinian/fixtures/story.js';
import { ZeldaResources } from '../resources.js';
import { renderToken } from '../token.js';
import { MM_PORTRAITS, OOT_PORTRAITS, portraitIcon, type Portrait } from '../data/portraits.js';
import { zeldaExtractor } from '../assets.js';
import { KEPT_BACK, MM_TOWNS, OOT_TOWNS } from '../../../../tools/zelda-registry/door-places.js';
import { PAST_THE_DOOR, UNRINGED_PEOPLE } from '../../../testing/step-marks.js';
import { MM_ALSO_MEANT, MM_SENT_INTO } from './mm-step-pins.js';
import { OOT_ALSO_MEANT } from './oot-step-pins.js';
import { ARCHIVES, archiveInput, closeArchives, openArchive } from './archive-files.js';
import { doorSays, FOUNTAIN_HOLE, NAMED_OTHERWISE } from './door-names.js';
import type { WayTo } from './exit-pins.js';
import { buildLocationMap } from './location.js';
import type { LocationMap } from './location.js';
import { MM_ENTRANCE_PLACES, MM_PARTED_PLACES, MM_UNTOLD_PLACES } from './mm-pins.js';
import { ENTRANCES, NAMED_ENTRANCE_PLACES, OOT_PARTED_PLACES, OOT_UNTOLD_PLACES, ootExitPins, ootHeartPieces, TEMPLE_HANDS } from './oot-pins.js';
import { ootKeyPins } from './oot-spawn-pins.js';
import { MM_ACTOR_ID_MASK } from './scene-commands.js';
import { readSceneData, standInRooms, type SceneData } from './scene-data.js';
import { getSceneNumber, sceneNumbersOf } from './scene-numbers.js';

/*
 * Every location's map built from the player's own archives, checked as the app will use it.
 * Gated on the archives (local tier, never committed):
 *   ZELDA_OOT_O2R / ZELDA_MM_O2R   the ports' oot.o2r and mm.o2r
 *   ZELDA_REFERENCE_REGISTRY       optional: a registry folder holding the maps published before
 *                                  the extractor (games/<id>/manifest.json), to compare with
 */

const REFERENCE = process.env['ZELDA_REFERENCE_REGISTRY'];
const GAME_IDS: Record<ZeldaGame, string> = { oot: 'ship-of-harkinian', mm: '2ship2harkinian' };

afterAll(closeArchives);

const built = new Map<ZeldaGame, Map<string, LocationMap>>();

/* every location's map, built once per game when a test first asks */
function buildAll(game: ZeldaGame): Map<string, LocationMap> {
    const ready = built.get(game);
    if (ready) return ready;
    const file = ARCHIVES[game];
    if (!file) throw new Error(`no archive for ${game}`);
    const base = openArchive(file);
    const out = new Map<string, LocationMap>();
    for (const spec of game === 'oot' ? OOT_SCENES : MM_SCENES) {
        const data = readSceneData(base, game, spec.scene);
        if (!data) throw new Error(`${file} has no scene ${spec.scene}`);
        const map = buildLocationMap(game, spec, data);
        if (!map) throw new Error(`${spec.scene} has no floor`);
        out.set(spec.id, map);
    }
    built.set(game, out);
    return out;
}

const layersOf = (maps: Map<string, LocationMap>, locId: string): MapLayer[] =>
    maps.get(locId)?.location.map?.layers ?? [];
const pinsOf = (maps: Map<string, LocationMap>, locId: string): MapLandmark[] =>
    layersOf(maps, locId).flatMap(l => l.landmarks.filter(lm => lm.kind !== 'calibration'));
const uvOf = (layer: MapLayer, lm: MapLandmark) =>
    worldToMapPoint(layer, { x: lm.world[0], y: lm.world[1], z: lm.world[2], headingDeg: 0 });

function checkLayer(game: string, layer: MapLayer): void {
    expect(layer.landmarks.length).toBeGreaterThanOrEqual(3);
    for (const lm of layer.landmarks) {
        const p = uvOf(layer, lm);
        const at = `${game}:${layer.id}:${lm.id}`;
        expect(p.u, `${at} u`).toBeGreaterThan(15);
        expect(p.u, `${at} u`).toBeLessThan(1000 - 15);
        expect(p.v, `${at} v`).toBeGreaterThan(15);
        expect(p.v, `${at} v`).toBeLessThan(950 - 15);
    }
    const [l0, l1, l2] = layer.landmarks;
    if (!l0 || !l1 || !l2) throw new Error(`${layer.id} has under 3 landmarks`);
    const worldArea = signedTriangleArea2D(
        { x: l0.world[0], y: l0.world[2] },
        { x: l1.world[0], y: l1.world[2] },
        { x: l2.world[0], y: l2.world[2] },
    );
    const [uv0, uv1, uv2] = [uvOf(layer, l0), uvOf(layer, l1), uvOf(layer, l2)];
    const svgArea = signedTriangleArea2D(
        { x: uv0.u, y: uv0.v },
        { x: uv1.u, y: uv1.v },
        { x: uv2.u, y: uv2.v },
    );
    expect(Math.abs(svgArea), `Collinear landmarks on ${layer.id}`).toBeGreaterThan(150);
    expect(Math.sign(svgArea), `Mirrored orientation on ${layer.id}`).toBe(Math.sign(worldArea));
}

/* MM-07, OOT-11: valid walk graphs, keyed by the map's own layer ids, whose links all lead to
 * an area that is there, on the same floor or another (the core's build fails otherwise) */
function checkNavs(locId: string, map: LocationMap): void {
    const ids = (map.location.map?.layers ?? []).map(l => l.id);
    expect(map.layers.map(l => l.layer.id), locId).toEqual(ids);
    for (const l of map.layers) expect(NavGraphSchema.parse(l.nav.graph)).toEqual(l.nav.graph);
    const graphs = Object.fromEntries(map.layers.map(l => [l.layer.id, l.nav.graph]));
    expect(navGraphProblems(graphs), locId).toEqual([]);
    expect(navLinkCellProblems(locId, graphs, map.layers.map(l => l.layer))).toEqual([]);
    /* OOT-61, MM-72: each names the room it leaves, on a map that hides rooms and on no other */
    for (const { layer, nav } of map.layers) {
        const rooms = nav.graph.links.map(l => (layer.exploredWhen ? `room-${nav.rooms[l.from]}` : undefined));
        expect(nav.graph.links.map(l => l.cell), layer.id).toEqual(rooms);
    }
}

const referenceLocations = (game: ZeldaGame): Record<string, { map?: { layers: MapLayer[] } }> =>
    REFERENCE
        ? z
              .object({ locations: z.record(z.string(), LocationMetaSchema) })
              .parse(
                  JSON.parse(
                      fs.readFileSync(path.join(REFERENCE, 'games', GAME_IDS[game], 'manifest.json'), 'utf8'),
                  ),
              ).locations
        : {};

/* the reference's pins this build lacks or places differently, as "location:pin" */
function referenceMisses(game: ZeldaGame, maps: Map<string, LocationMap>, prefix: string) {
    const misses: string[] = [];
    for (const [locId, loc] of Object.entries(referenceLocations(game))) {
        const ours = pinsOf(maps, locId);
        for (const pin of loc.map?.layers.flatMap(l => l.landmarks) ?? []) {
            if (!pin.id.startsWith(prefix)) continue;
            /* by place and label: chests and tokens are named by their flag since contract 4 */
            const same = ours.some(
                mine =>
                    mine.label === pin.label &&
                    mine.world.every((v, i) => Math.abs(v - (pin.world[i] ?? NaN)) < 0.051),
            );
            if (!same) misses.push(`${locId}:${pin.id}`);
        }
    }
    return misses.sort();
}

/* every pin ticked on every map, with all there is to hold in hand and no spot of the game's taken */
function tickedByHolding(file: FileKind): string[] {
    const { pinRules } = catalogueOf(file.game);
    const holding = holdingEverything(file, 0);
    /* a week event is a spot's own flag, so those are as in a new file */
    const { weekEvents = [] } = inPlay(file, 0).flagSets ?? {};
    const state = { ...holding, flagSets: { ...holding.flagSets, weekEvents } };
    const maps = buildAll(file.game);
    return [...maps.keys()].flatMap(locationId =>
        pinsOf(maps, locationId)
            .filter(p => isPinCollected(p, pinRules, { ...state, locationId }))
            .map(p => `${locationId}:${p.id}`),
    );
}
describe('OOT-91, MM-91: every pin of every map, with everything held and nothing taken', () => {
    for (const file of [...MOVED_FILES, ...PLAIN_FILES])
        it.skipIf(!ARCHIVES[file.game])(`${file.game}, ${file.kind}`, () => {
            const ticked = tickedByHolding(file);
            if (MOVED_FILES.includes(file)) expect(ticked).toEqual([]);
            else expect(ticked.length).toBeGreaterThan(5);
        }, 300_000); /* builds every map; not a time budget */
});

/* each step of a walkthrough that names a pin, and the place it is in */
const goalsOf = (game: ZeldaGame) =>
    (catalogueOf(game).walkthrough?.chapters ?? []).flatMap(c =>
        c.steps.flatMap(s => {
            const at = s.locationId ?? c.locationId;
            return s.pinId && at ? [{ step: s.id, at, pinId: s.pinId }] : [];
        }),
    );
/* the pin a step names, when the Map of its place would draw it for the player who has that step next */
function goalProblem(game: ZeldaGame, goal: { at: string; pinId: string }, save: GameState): string | undefined {
    const { pinRules = [], pinCategories = [] } = catalogueOf(game);
    const [pin, ...more] = pinsOf(buildAll(game), goal.at).filter(p => p.id === goal.pinId);
    if (!pin) return 'not on the map';
    if (more.length > 0) return 'on it twice';
    const state = { ...save, locationId: goal.at };
    if (isPinHidden(pin, pinRules, state)) return 'hidden';
    if (isPinCollected(pin, pinRules, state)) return 'done before the step is';
    if (pin.kind === 'enemy') return 'an enemy, which the Map leaves out';
    if (pinCategories.some(c => c.id === pin.category && !c.shownByDefault)) return 'in a category that is off';
    return undefined;
}
/* the spawn behind an `act_…` pin, and what the room's other setups hold */
function spawnOf(game: ZeldaGame, { at, pinId }: { at: string; pinId: string }) {
    const [, room, index] = /^act_r(\d+)_(\d+)$/.exec(pinId) ?? [];
    if (room === undefined || index === undefined) return undefined;
    const spec = (game === 'oot' ? OOT_SCENES : MM_SCENES).find(s => s.id === at);
    const data = spec && readSceneData(openArchive(ARCHIVES[game] ?? ''), game, spec.scene);
    const spawn = data?.actors.get(Number(room))?.[Number(index)];
    if (!data || !spawn) throw new Error(`no spawn behind ${at} ${pinId}`);
    return { spawn, others: data.otherSetupActors.get(Number(room)) ?? [] };
}

describe.each([
    ['OOT-133, OOT-198', 'oot', (id: string) => ootSaveBefore(id)],
    ['MM-134, MM-204', 'mm', (id: string) => stateOf(mmSaveBefore(id))],
] as const)('%s: a step’s pin is on the Map when the step is next', (_id, game, saveBefore) => {
    it.skipIf(!ARCHIVES[game])(`${game}, and is no enemy the step isn't about`, () => {
        const goals = goalsOf(game);
        expect(goals.length).toBeGreaterThan(55);
        const wrong = goals.flatMap(g => {
            const problem = goalProblem(game, g, saveBefore(g.step));
            return problem ? [`${g.step}: ${g.at} ${g.pinId} is ${problem}`] : [];
        });
        expect(wrong).toEqual([]);
    }, 300_000); /* builds every map; not a time budget */
});

/* every pin a map marks while the step is next, as the app does it (its MAP-388, 427, 573), by map */
function marksOf(game: ZeldaGame, goal: { at: string; pinId: string }, save: GameState) {
    const { pinRules = [] } = catalogueOf(game);
    const maps = buildAll(game);
    const next = { locationId: goal.at, pinId: goal.pinId };
    const own = pinsOf(maps, goal.at).find(p => p.id === goal.pinId);
    const leadsTo = own?.kind === 'exit' ? own.opensPlace : undefined;
    return [...maps.keys()].flatMap(place => {
        const marked = (p: MapLandmark) =>
            (place === goal.at && p.id === goal.pinId) ||
            goalPinMarked(p, next) ||
            (!(p.kind === 'exit' && place === leadsTo) && placePinMarked(p, next, () => true));
        return pinsOf(maps, place)
            .filter(p => marked(p) && !isPinHidden(p, pinRules, { ...save, locationId: place }))
            .map(p => ({ place, id: p.id }));
    });
}
/* the number of the start an entrance puts Link at: in MM the entrance says it, in OoT the game's table does */
let ootTable: Map<number, number> | undefined;
const startOf = (game: ZeldaGame, entrance: number): number | undefined =>
    game === 'mm' ? (entrance >> 4) & 0x1f : (ootTable ??= ootSpawns()).get(entrance);
/* a place's ways out by the ground: the pin, where it leads and at which start */
function waysOut(game: ZeldaGame, place: string) {
    const spec = (game === 'oot' ? OOT_SCENES : MM_SCENES).find(s => s.id === place);
    const data = spec && readSceneData(openArchive(ARCHIVES[game] ?? ''), game, spec.scene);
    if (!data) throw new Error(`no scene for ${place}`);
    const ways = pinsOf(buildAll(game), place).flatMap(pin => {
        const entrance = data.exits[Number(/^ex_(\d+)/.exec(pin.id)?.[1] ?? 0) - 1];
        const to = pin.opensPlace ?? pin.area;
        return pin.kind === 'exit' && entrance !== undefined && to ? [{ pin, to, start: startOf(game, entrance) }] : [];
    });
    return { ways, starts: data.spawns.map(s => data.starts[s.start]) };
}
/* the doors a step's marked places have on to another map it marks, where every mark is another door back */
function sentBack(game: ZeldaGame, goal: { at: string }, marks: ReadonlyArray<{ place: string; id: string }>): string[] {
    const places = [...new Set(marks.map(m => m.place))];
    return places.filter(on => on !== goal.at).flatMap(on => {
        const there = waysOut(game, on);
        const marked = marks.filter(m => m.place === on).map(m => m.id);
        return places.filter(p => p !== on).flatMap(from => {
            const back = there.ways.filter(w => w.to === from);
            if (marked.some(id => !back.some(w => w.pin.id === id))) return [];
            return waysOut(game, from).ways.filter(w => w.to === on).flatMap(({ pin, start }) => {
                const at = start === undefined ? undefined : there.starts[start];
                if (!at) return [];
                const away = (w: (typeof back)[number]) =>
                    Math.hypot(w.pin.world[0] - at.x, w.pin.world[1] - at.y, w.pin.world[2] - at.z);
                const [door] = [...back].sort((a, b) => away(a) - away(b));
                return door && marked.includes(door.pin.id) ? [] : [`${from} ${pin.id} to ${on}`];
            });
        });
    });
}
/* where the marked door is another than the one Link came out of, and why it still leads him on */
const MARKS_ACROSS: Readonly<Record<ZeldaGame, Readonly<Record<string, readonly string[]>>>> = {
    oot: {
        'the doors of the fortress all stand round one yard and its roofs': [3, 4, 9, 10, 11, 12].map(
            n => `thieves_hideout ex_${n} to gerudos_fortress`,
        ),
        'inside the temple from its feet or a hand, to the hand or the door the step is about': [2, 3, 4].map(
            n => `desert_colossus ex_${n} to spirit_temple`,
        ),
        'on a hand of the statue, over the sand: the way in at its feet is below': [3, 4].map(
            n => `spirit_temple ex_${n} to desert_colossus`,
        ),
    },
    mm: {
        'the yard is one open place, and the door the step is about is across it': [1, 2, 3, 4, 5, 6, 7, 8].map(
            n => `pirates_fortress_interior ex_${n} to pirates_fortress`,
        ),
        'the other grave: only the one marked leads to the composer': ['beneath_the_graveyard ex_1 to ikana_graveyard'],
    },
};
/* the steps no other map marks anything for, and why */
const NO_WAY_MARKED: Readonly<Record<ZeldaGame, Readonly<Record<string, string>>>> = {
    oot: {},
    mm: { last_fight: 'the child on the Moon takes Link there, and talking to him is the step before' },
};

describe.each([
    ['OOT-208', 'oot', (id: string) => ootSaveBefore(id)],
    ['MM-215', 'mm', (id: string) => stateOf(mmSaveBefore(id))],
] as const)('%s: the Map marks what Next asks for wherever the step sends Link', (_id, game, saveBefore) => {
    it.skipIf(!ARCHIVES[game])(`${game}: past the way in, and on the way to it from the next map out`, () => {
        const unmarked = goalsOf(game).flatMap(g => {
            const marks = marksOf(game, g, saveBefore(g.step));
            const past = PAST_THE_DOOR[game][g.step] ?? { over: 'its pin is no way out' };
            const into = 'into' in past ? past.into : 'unringed' in past ? past.unringed : undefined;
            const there = marks.filter(m => m.place === into);
            /* a person alone keeps no mark in play, so that step is listed as such */
            const lasting = there.some(m => !UNRINGED_PEOPLE[game][m.place]?.includes(m.id));
            const inside = into === undefined || (there.length > 0 && lasting === 'into' in past) ? [] : [`${g.step}: not so in ${into}`];
            const outside = marks.some(m => m.place !== g.at && m.place !== into);
            return [...inside, ...(outside ? [] : [g.step])];
        });
        expect(unmarked).toEqual(Object.keys(NO_WAY_MARKED[game]));
    }, 300_000); /* builds every map; not a time budget */

    /* Coming out of one of a place's doors on to a map whose marks are all other doors of that place, Link may be sent
     * back the way he came. Each such door is found, and looked at: the list says why the mark leads on from there. */
    it.skipIf(!ARCHIVES[game] || (game === 'oot' && !process.env['SOH_SOURCE']))(
        `${game}: from each start a step’s places bring Link to, the mark leads on`,
        () => {
            const seen = goalsOf(game).flatMap(g => sentBack(game, g, marksOf(game, g, saveBefore(g.step))));
            const known = MARKS_ACROSS[game];
            const found = [...new Set(seen)].sort();
            expect(found).toEqual(Object.values(known).flat().sort());
        },
        300_000,
    );

    it.skipIf(!ARCHIVES[game])(`${game}: each pin meant by a step is on its map`, () => {
        const also = game === 'oot' ? OOT_ALSO_MEANT : MM_ALSO_MEANT;
        const lost = Object.entries(also).flatMap(([place, pins]) => {
            const onMap = new Map(pinsOf(buildAll(game), place).map(p => [p.id, p.goal]));
            return Object.entries(pins).flatMap(([id, goal]) =>
                JSON.stringify(onMap.get(id)) === JSON.stringify({ ...goal, always: true }) ? [] : [`${place} ${id}`],
            );
        });
        expect(lost).toEqual([]);
    }, 300_000);
});

/* the core rings the live actor named as the pin is, where live people stand in for the pins (its MAP-388) */
describe.each([
    ['OOT-135', 'oot', getOotNpcLabel, getOotEnemyLabel, 9],
    ['MM-136', 'mm', getMmNpcLabel, getMmEnemyLabel, 15],
] as const)('%s: whoever a step names is called the same live as on the Map', (_id, game, npcLabel, enemyLabel, atLeast) => {
    it.skipIf(!ARCHIVES[game])(game, () => {
        const called = goalsOf(game).flatMap(g => {
            const pin = pinsOf(buildAll(game), g.at).find(p => p.id === g.pinId);
            const spawn = spawnOf(game, g)?.spawn;
            if (!spawn || (pin?.kind !== 'npc' && pin?.kind !== 'enemy')) return [];
            const id = game === 'mm' ? spawn.id & MM_ACTOR_ID_MASK : spawn.id;
            const live = (pin.kind === 'npc' ? npcLabel : enemyLabel)(id, spawn.params);
            return [{ step: g.step, pin: pin.label, live }];
        });
        expect(called.length).toBeGreaterThanOrEqual(atLeast);
        expect(called.filter(c => c.pin !== c.live)).toEqual([]);
    }, 300_000); /* builds every map; not a time budget */
});

describe.skipIf(!ARCHIVES.oot)("Ocarina of Time's maps from the oot.o2r in ZELDA_OOT_O2R", () => {
    const maps = () => buildAll('oot');

    it('builds a valid map for every location, its pins on screen and calibrated', () => {
        for (const [locId, map] of maps()) {
            LocationMetaSchema.parse(map.location);
            for (const l of map.layers) {
                expect(isValidAssetOutput({ kind: 'floorplan', id: l.layer.id, drawing: l.drawing }), l.layer.id).toBe(true);
                expect(l.drawing.heights, `${l.layer.id} has heights`).toBeDefined();
                /* the water's own edge is drawn whatever Link's height */
                expect(unmarkedLines(l.drawing, ['#1e3a5f']), l.layer.id).toEqual([]);
                checkLayer('oot', l.layer);
            }
            checkNavs(locId, map);
        }
    }, 300_000); /* builds every map; not a time budget */

    it("draws the Water Temple's floors with Zelda's yaw turned for the screen", () => {
        const [layer] = layersOf(maps(), 'water_temple');
        if (!layer) throw new Error('no Water Temple map');
        expect(layersOf(maps(), 'water_temple').length).toBeGreaterThanOrEqual(2);
        /* yaw 0 faces south (down the map), 90 east, 180 north, 270 west */
        const at = (headingDeg: number) =>
            worldToMapPoint(layer, { x: 0, y: 0, z: 0, headingDeg }).screenHeadingDeg;
        expect(at(0)).toBeCloseTo(180, 1);
        expect(at(90)).toBeCloseTo(90, 1);
        expect(at(180)).toBeCloseTo(0, 1);
        expect(at(270)).toBeCloseTo(270, 1);
    });

    it("pins the Water Temple's key chests and enemies", () => {
        const pins = pinsOf(maps(), 'water_temple');
        for (const label of ['Small Key Chest', 'Boss Key Chest']) {
            expect(
                pins.some(p => p.label === label && p.kind === 'objective' && p.collectedBy !== undefined),
                label,
            ).toBe(true);
        }
        expect(pins.some(p => p.kind === 'enemy')).toBe(true);
    });

    it("OOT-121: the chest on the roofs of Gerudo's Fortress is the Piece of Heart's", () => {
        const chests = pinsOf(maps(), 'gerudos_fortress').filter(p => p.id.startsWith('chest_'));
        expect(chests.map(p => [p.label, p.kind])).toEqual([['Piece of Heart Chest', 'objective']]);
    });

    /* what the scene's own data holds, by id, against what reached its map */
    const lostPins = (wanted: (data: SceneData, spec: SceneSpec) => MapLandmark[]): string[] => {
        const base = openArchive(ARCHIVES.oot ?? '');
        return OOT_SCENES.flatMap(spec => {
            const data = readSceneData(base, 'oot', spec.scene);
            if (!data) throw new Error(`no scene ${spec.scene}`);
            const onMap = new Set(pinsOf(maps(), spec.id).map(p => p.id));
            return wanted(data, spec)
                .filter(p => !onMap.has(p.id))
                .map(p => `${spec.id}:${p.id}`);
        });
    };

    it('OOT-26: every way out is on its map, one on each grotto', () => {
        expect(lostPins((data, spec) => ootExitPins(data.collision, data.exits, {
            placeId: spec.id,
            rooms: { vertices: data.roomVertices, doors: data.transitionActors },
        }))).toEqual([]);
        /* only the two last fights have no way out */
        const without = [...maps().keys()].filter(id => !pinsOf(maps(), id).some(p => p.kind === 'exit'));
        expect(without.sort()).toEqual(['ganon_boss', 'ganondorf_boss']);
        const perGrotto = layersOf(maps(), 'grottos').map(l => l.landmarks.filter(p => p.kind === 'exit').length);
        expect(perGrotto).toEqual(perGrotto.map(() => 1));
    });

    it('OOT-80: every small key and Boss Key is on its map once, each with a flag of its own', () => {
        expect(
            lostPins((data, spec) => ootKeyPins(getSceneNumber('oot', spec), [data.actors, data.otherSetupActors])),
        ).toEqual([]);
        const labelled = (...labels: string[]) =>
            [...maps().keys()]
                .filter(id => id !== 'treasure_box_shop')
                .flatMap(id => pinsOf(maps(), id).filter(p => labels.includes(p.label)));
        const small = labelled('Small Key', 'Small Key Chest');
        const boss = labelled('Boss Key Chest');
        /* the plain game's: six temples and the well, the training ground, the hideout and the castle */
        expect([small.length, boss.length]).toEqual([47, 6]);
        expect(new Set([...small, ...boss].map(p => JSON.stringify(p.collectedBy))).size).toBe(53);
        expect(small.filter(p => p.label === 'Small Key').map(p => p.kind)).toEqual(Array(7).fill('objective'));
    });

    it('OOT-80: the training ground’s loose key is on the floor of the maze it lies in, not the one above', () => {
        const [on, ...rest] = layersOf(maps(), 'gerudo_training_ground').filter(l => l.landmarks.some(p => p.id === 'key_c1'));
        expect(rest).toEqual([]);
        expect(on?.rooms).toContain(6);
    });

    it('OOT-85: the Lost Woods’ target is on the floor that draws the room it hangs in', () => {
        const [on, ...rest] = layersOf(maps(), 'lost_woods').filter(l => l.landmarks.some(p => p.id === 'woods_target'));
        expect(rest).toEqual([]);
        expect(on?.rooms).toContain(1);
    });

    it('OOT-133: a grown Link’s step names no one who is there for the child alone', () => {
        const grown = goalsOf('oot').filter(g => ootSaveBefore(g.step).inventory?.includes('master_sword'));
        expect(grown.length).toBeGreaterThan(25);
        const people = grown.flatMap(g => {
            const found = spawnOf('oot', g);
            return found ? [{ ...g, ...found }] : [];
        });
        expect(people.length).toBeGreaterThan(2);
        const gone = people.filter(
            ({ spawn: s, others }) =>
                others.length > 0 && !others.some(o => o.id === s.id && o.x === s.x && o.y === s.y && o.z === s.z),
        );
        expect(gone.map(g => g.step)).toEqual([]);
    });

    it('OOT-134: the letter is in the lake, and each trial’s orb in Ganon’s Castle, once', () => {
        const goalPins = [...maps().keys()].flatMap(id =>
            pinsOf(maps(), id)
                .filter(p => p.id === 'letter' || p.id.startsWith('trial_'))
                .map(p => `${id} ${p.id}`),
        );
        expect(goalPins.sort()).toEqual(
            [
                ...['fire', 'forest', 'light', 'shadow', 'spirit', 'water'].map(t => `inside_ganons_castle trial_${t}`),
                'lake_hylia letter',
            ].sort(),
        );
    });

    it('OOT-206: the altar is in the Temple of Time, and the way to it is marked from the market', () => {
        const altar = { locationId: 'temple_of_time', pinId: 'step_door_of_time' };
        expect(pinsOf(maps(), 'temple_of_time').find(p => p.id === altar.pinId)?.label).toBe('Altar');
        const marked = [...maps().keys()].flatMap(id =>
            pinsOf(maps(), id)
                .filter(p => goalPinMarked(p, altar) || placePinMarked(p, altar, () => true))
                .map(p => `${id} ${p.id}`),
        );
        expect(marked).toEqual(expect.arrayContaining(['market ex_3', 'temple_of_time_exterior ex_2', 'temple_of_time step_door_of_time']));
        expect(marked).toHaveLength(3);
    });

    it('OOT-81 to OOT-87: a list’s row or a slot names a pin its map has', () => {
        const { collectibles = [], itemGuide = [], reference } = sohPack.catalogue;
        const rows = [...collectibles.flatMap(s => s.entries ?? []), ...itemGuide, ...reference.flatMap(s => s.entries)]
            .flatMap(e => (e.pinId && e.locationId ? [[e.locationId, e.pinId] as const] : []));
        expect(rows).toEqual(
            expect.arrayContaining([
                ['gerudos_fortress', 'archery'],
                ['lost_woods', 'woods_target'],
                ['deku_tree', 'ex_2'],
            ]),
        );
        const count = (place: string, id: string) => pinsOf(maps(), place).filter(p => p.id === id).length;
        expect(rows.filter(([place, id]) => count(place, id) !== 1)).toEqual([]);
    });

    it('OOT-27: every Piece of Heart in the open is on its map, once and tracked', () => {
        expect(
            lostPins((data, spec) =>
                ootHeartPieces(getSceneNumber('oot', spec), [data.actors, data.otherSetupActors]),
            ),
        ).toEqual([]);
        const hearts = [...maps().keys()].flatMap(id => pinsOf(maps(), id).filter(p => p.id.startsWith('heart_')));
        expect(hearts.length).toBeGreaterThan(0);
        expect(hearts.filter(p => !p.collectedBy).map(p => p.id)).toEqual([]);
        expect(new Set(hearts.map(p => JSON.stringify(p.collectedBy))).size).toBe(hearts.length);
    });

    it.skipIf(!REFERENCE)('carries the published maps’ actor pins', () => {
        /* two enemies fell just inside the old frames' edges and just outside these */
        expect(referenceMisses('oot', maps(), 'act_')).toEqual([
            'jabu_jabu:act_r3_3',
            'shadow_temple:act_r5_0',
        ]);
    });
});

describe.skipIf(!ARCHIVES.mm)("Majora's Mask's maps from the mm.o2r in ZELDA_MM_O2R", () => {
    const maps = () => buildAll('mm');

    it('builds a valid map for every location, its pins on screen and calibrated', () => {
        for (const [locId, map] of maps()) {
            LocationMetaSchema.parse(map.location);
            for (const l of map.layers) {
                expect(isValidAssetOutput({ kind: 'floorplan', id: l.layer.id, drawing: l.drawing }), l.layer.id).toBe(true);
                expect(l.drawing.heights, `${l.layer.id} has heights`).toBeDefined();
                /* the water's own edge is drawn whatever Link's height */
                expect(unmarkedLines(l.drawing, ['#1e3a5f']), l.layer.id).toEqual([]);
                checkLayer('mm', l.layer);
            }
            checkNavs(locId, map);
        }
    }, 300_000); /* builds every map; not a time budget */

    it('MM-134: at every stage of the story, the next step’s pin is on the Map', () => {
        const { walkthrough } = mmPack.catalogue;
        if (!walkthrough) throw new Error('no walkthrough');
        const goals = new Map(goalsOf('mm').map(g => [g.step, g]));
        const wrong = STAGES.flatMap(([stage, save]) => {
            const state = stateOf(save);
            const next = findNextStep(walkthrough, state, createEvaluationContext(mmPack.catalogue, state))?.step;
            const goal = goals.get(next?.id ?? '');
            const problem = goal && goalProblem('mm', goal, state);
            return problem ? [`${stage}: ${goal.at} ${goal.pinId} is ${problem}`] : [];
        });
        expect(wrong).toEqual([]);
    });

    it('MM-134: whoever a step names is there on every day, but for those its text gives hours to', () => {
        /* a spawn's own days: a bit for each day and night from the eve of the first, highest first */
        const FIRST_DAWN = 1 << 7;
        const hours = [0, 1, 2, 3, 4, 5].map(i => FIRST_DAWN >> i);
        const sometimes = goalsOf('mm').flatMap(g => {
            /* MM-206: with the pins that stand for it where he is on another day */
            const also = Object.entries(MM_ALSO_MEANT).flatMap(([at, pins]) =>
                Object.entries(pins).flatMap(([pinId, goal]) => (goal.locationId === g.at && goal.pinId === g.pinId ? [{ ...g, at, pinId }] : [])),
            );
            if (!spawnOf('mm', g)) return [];
            const spawns = [g, ...also].flatMap(p => spawnOf('mm', p)?.spawn ?? []);
            const days = spawns.reduce((sum, s) => sum | ((s.rotX & 7) << 7) | (s.rotZ & 0x7f), 0);
            const there = hours.map(bit => ((days & bit) === 0 ? '-' : '+')).join('');
            return there === '++++++' ? [] : [`${g.step} ${there}`];
        });
        expect(sometimes).toEqual(['town_fairy +-+-+-', 'eponas_song +---+-', 'garos_mask +-+-+-']);
    }, 300_000);

    it('MM-206: what a step means besides the pin it names is marked with it, the elder in one place a day', () => {
        const goalAt = (at: string, id: string) => pinsOf(maps(), at).find(p => p.id === id)?.goal;
        const also = Object.entries(MM_ALSO_MEANT).flatMap(([at, pins]) => Object.entries(pins).map(([id, goal]) => ({ at, id, goal })));
        expect(also.map(({ at, id }) => goalAt(at, id))).toEqual(also.map(({ goal }) => ({ ...goal, always: true })));
        const elder = (day: number) =>
            ['path_to_goron_village', 'mountain_village'].flatMap(at =>
                pinsOf(maps(), at)
                    .filter(p => p.goal?.pinId === 'step_frozen_elder' && !isPinHidden(p, [], stateOf({ day })))
                    .map(p => `${at} ${p.id}`),
            );
        expect([1, 2, 3].map(elder)).toEqual([
            ['path_to_goron_village step_frozen_elder'],
            ['path_to_goron_village step_frozen_elder_day2'],
            ['mountain_village step_frozen_elder_day3'],
        ]);
    });

    it('MM-210: a trial marks a Moon Child, and its way back is by area alone', () => {
        for (const [id, pins] of Object.entries(MM_ALSO_MEANT).filter(([at]) => at.endsWith('_trial')))
            for (const pinId of Object.keys(pins)) expect(pinsOf(maps(), id).find(p => p.id === pinId)?.label, id).toBe('Moon Child');
        for (const [id, outside] of Object.entries(MM_SENT_INTO)) {
            const ways = pinsOf(maps(), id).filter(p => p.kind === 'exit');
            expect(ways.some(p => p.area === outside), id).toBe(true);
            expect(ways.filter(p => p.opensPlace === outside), id).toEqual([]);
        }
    }, 300_000);

    it('MM-210: Link’s trial marks the way up to the child, on the floor Link starts on', () => {
        const [first] = readSceneData(openArchive(ARCHIVES.mm ?? ''), 'mm', MM_SCENES.find(s => s.id === 'moon_link_trial')?.scene ?? '')?.spawns ?? [];
        const floor = layersOf(maps(), 'moon_link_trial').find(l => first && l.rooms.includes(first.room));
        expect(floor?.landmarks.filter(p => p.goal).map(p => [p.id, p.goal])).toEqual([
            ['step_trial_door', { locationId: 'the_moon', pinId: 'act_r0_0' }],
        ]);
    });

    it('MM-121: the pit in the twisted hallway drops Link back in it', () => {
        const pit = pinsOf(maps(), 'before_clock_town').find(p => p.id === 'ex_3');
        expect(pit?.label).toBe('Turns you back');
    });

    it('pins Stray Fairies, Owl Statues and the NPCs of the Woods of Mystery', () => {
        expect(pinsOf(maps(), 'woodfall_temple').some(p => p.label.startsWith('Stray Fairy'))).toBe(true);
        const owls = [...maps().keys()]
            .flatMap(id => pinsOf(maps(), id))
            .filter(p => p.label === 'Owl Statue' && p.kind === 'entry' && p.spoilerFree);
        expect(owls.length).toBeGreaterThanOrEqual(5);
        const npcs = pinsOf(maps(), 'woods_of_mystery').filter(p => p.kind === 'npc');
        expect(npcs.some(p => p.label === 'Koume' && p.id.startsWith('act_r7_'))).toBe(true);
        expect(npcs.some(p => p.label === 'Monkey')).toBe(true);
    });

    /* the game's own totals: a fairy or token missed, or two sharing a flag, breaks the count */
    it.each([
        ['MM-24', 'woodfall_temple', 'Stray Fairy', 15],
        ['MM-24', 'snowhead_temple', 'Stray Fairy', 15],
        ['MM-24', 'great_bay_temple', 'Stray Fairy', 15],
        ['MM-24', 'stone_tower_temple', 'Stray Fairy', 15],
        /* the other four are in rooms it has only the right way up (MM-122) */
        ['MM-24', 'stone_tower_temple_inverted', 'Stray Fairy', 11],
        ['MM-25', 'swamp_spider_house', 'Gold Skulltula', 30],
        ['MM-25', 'oceanside_spider_house', 'Gold Skulltula', 30],
    ])('%s: pins every one of %s’s %ss, each with a flag of its own', (_, locId, label, total) => {
        const pins = pinsOf(maps(), locId).filter(p => p.label.startsWith(label));
        const flags = pins.map(p => JSON.stringify(p.collectedBy));
        expect(pins.filter(p => !p.collectedBy).map(p => p.id)).toEqual([]);
        expect(new Set(flags).size).toBe(total);
        expect(pins).toHaveLength(total);
    });

    /* what a temple holds, pinned and listed: a pin with no row, a row whose pin is gone, or two that
     * disagree on the flag */
    const templeMaps = MM_TEMPLES.flatMap(t => (t.inverted === undefined ? [t.at] : [t.at, t.inverted]));
    const pinnedAndListed = (label: string, rows: readonly CollectibleEntry[], on: readonly string[] = templeMaps) => {
        const byText = (a: unknown, b: unknown) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);
        const pinned = on.flatMap(id =>
            pinsOf(maps(), id)
                .filter(p => p.label.startsWith(label))
                .map(p => [id, p.id, p.collectedBy]),
        );
        /* a pin on one of Stone Tower's two maps has a row for each way up */
        const listed = [
            ...new Map(rows.map(e => [`${e.locationId} ${e.pinId}`, [e.locationId, e.pinId, e.collectedBy]])).values(),
        ];
        return { pinned: pinned.sort(byText), listed: listed.sort(byText) };
    };

    it('MM-65: every Stray Fairy on a temple’s map is on its list, by the same flag', () => {
        const { pinned, listed } = pinnedAndListed('Stray Fairy', FAIRY_SETS.flatMap(s => s.entries ?? []));
        expect(pinned).toHaveLength(4 * 15 + 11);
        expect(listed).toEqual(pinned);
    });

    it('MM-85: every Gold Skulltula in the Spider Houses is on the list, by the same flag', () => {
        const houses = ['swamp_spider_house', 'oceanside_spider_house'];
        const { pinned, listed } = pinnedAndListed('Gold Skulltula', SKULLTULA_SET.entries ?? [], houses);
        expect(pinned).toHaveLength(60);
        expect(listed).toEqual(pinned);
    });

    it.each([
        ['small_keys', 'Small Key', 9 + 4],
        ['boss_keys', 'Boss Key', 4],
    ])('MM-66, MM-67: every key on a temple’s map is on its list, by the same flag: %s', (id, label, count) => {
        const rows = KEY_SETS.find(s => s.id === id)?.entries ?? [];
        const { pinned, listed } = pinnedAndListed(label, rows);
        /* Stone Tower's small keys are on both its maps, its Boss Key only upside down */
        expect(pinned).toHaveLength(count);
        expect(listed).toEqual(pinned);
    });

    /* a row is ticked by the item held, which outlasts the chest's flag; the pin is the chest's */
    it.each([
        ['dungeon_maps', 'Dungeon Map'],
        ['compasses', 'Compass'],
    ])('MM-84: every temple’s chest is on its list: %s', (id, label) => {
        const { pinned, listed } = pinnedAndListed(label, KEY_SETS.find(s => s.id === id)?.entries ?? []);
        const placed = (rows: unknown[][]) => rows.map(([at, pin]) => [at, pin]);
        expect(pinned).toHaveLength(4 + 1);
        expect(placed(listed)).toEqual(placed(pinned));
    });

    it('MM-68: each bottle’s Show on map finds a pin on its map', () => {
        const rows = (BOTTLE_SET.entries ?? []).filter(e => e.pinId !== undefined);
        expect(rows).toHaveLength(6);
        const labels = rows.map(e => {
            const pin = pinsOf(maps(), e.locationId ?? '').find(p => p.id === e.pinId);
            return [e.id, pin?.label];
        });
        expect(labels).toEqual([
            ['bottle_kotake', 'Kotake'],
            ['bottle_romani', 'Romani'],
            ['bottle_gold_dust', "Goron Elder's Son"],
            ['bottle_beavers', 'Beaver Bro'],
            ['bottle_dampe', 'Empty Bottle Chest'],
            ['bottle_aroma', 'Madame Aroma'],
        ]);
    });

    it('MM-83: each item’s Show on map finds its chest or whoever gives it', () => {
        const pinned = Object.entries(ITEM_TEXT).filter(([, t]) => t.pinId !== undefined);
        expect(pinned.length).toBeGreaterThan(0);
        const labels = pinned.map(([id, t]) => [id, pinsOf(maps(), t.locationId ?? '').find(p => p.id === t.pinId)?.label]);
        expect(Object.fromEntries(labels)).toEqual({
            heros_bow: "Hero's Bow Chest",
            hookshot: 'Hookshot Chest',
            lens_of_truth: 'Lens of Truth Chest',
            mirror_shield: 'Mirror Shield Chest',
            fire_arrows: 'Fire Arrow Chest',
            ice_arrows: 'Ice Arrow Chest',
            light_arrows: 'Light Arrow Chest',
            razor_sword: 'Zubora',
            heros_shield: 'Trading Post Shopkeeper',
            bombs: 'Bomb Shop Owner',
            bombchu: 'Bomb Shop Owner',
            deku_stick: 'Trading Post Shopkeeper',
            deku_nut: 'Trading Post Shopkeeper',
            magic_beans: 'Bean Seller',
            powder_keg: 'Goron',
            pictograph_box: 'Koume',
            great_fairys_sword: "Exit to Great Fairy's Fountain",
            song_lullaby_intro: "Goron Elder's Son",
            moons_tear: 'Prof. Shikashi',
            land_title_deed: 'Business Scrub',
            mountain_title_deed: 'Business Scrub',
            ocean_title_deed: 'Business Scrub',
            room_key: 'Anju',
            pendant_of_memories: "Kafei's Hideout",
            letter_to_mama: "Kafei's Hideout",
            spring_water: 'Bean Seller',
            gold_dust: "Goron Elder's Son",
            seahorse: 'Fisherman',
            bombers_notebook: 'Jim',
            swamp_title_deed: 'Business Scrub',
            deku_princess: 'Deku Princess',
            hot_spring_water: 'Gravestone and Hot Spring',
            chateau_romani: 'Mr. Barten',
            ocarina_of_time: 'Ocarina of Time',
            fierce_deity_sword: 'Moon Child',
            letter_to_kafei: 'Exit to Stock Pot Inn',
            magical_mushroom: 'Magical Mushroom',
        });
    });

    it('MM-97: each mask’s, remains’ and Gilded Sword’s Show on map finds who gives it, its chest or the way in', () => {
        const { itemGuide = [], reference } = mmPack.catalogue;
        const cards = [...itemGuide, ...reference.flatMap(s => s.entries)];
        const pinned = cards.filter(e => e.item !== undefined && e.pinId !== undefined && !(e.item in ITEM_TEXT));
        const labels = pinned.map(e => [e.item, pinsOf(maps(), e.locationId ?? '').find(p => p.id === e.pinId)?.label]);
        expect(Object.fromEntries(labels)).toEqual({
            all_night_mask: 'Curiosity Shop Man',
            blast_mask: 'Bomb Shop Lady',
            stone_mask: 'Shiro',
            great_fairys_mask: "Exit to Great Fairy's Fountain",
            deku_mask: 'Happy Mask Salesman',
            keaton_mask: "Kafei's Hideout",
            bremen_mask: 'Guru-Guru',
            bunny_hood: 'Grog',
            don_geros_mask: 'Goron (Don Gero)',
            mask_of_scents: 'Deku Butler',
            goron_mask: 'Gravestone and Hot Spring',
            circus_leaders_mask: 'Toto',
            kafeis_mask: 'Madame Aroma',
            couples_mask: 'Anju',
            mask_of_truth: 'Cursed Man',
            kamaros_mask: 'Kamaro',
            gibdo_mask: "Pamela's Father",
            garos_mask: 'Gorman Bros.',
            captains_hat: "Captain's Hat Chest",
            giants_mask: "Giant's Mask Chest",
            fierce_deity_mask: 'Moon Child',
            zora_mask: 'Zora Mask: where Mikau is laid to rest',
            postmans_hat: 'Exit to Milk Bar',
            romanis_mask: 'Cremia',
            remains_odolwa: 'Exit to the boss',
            remains_goht: 'Exit to the boss',
            remains_gyorg: 'Exit to the boss',
            remains_twinmold: 'Exit to the boss',
            gilded_sword: 'Zubora',
        });
    });

    it('MM-82: each size’s Show on map finds who gives it', () => {
        const rows = SIZE_SETS.flatMap(s => s.entries ?? []).filter(e => e.pinId !== undefined);
        const labels = rows.map(e => [e.id, pinsOf(maps(), e.locationId ?? '').find(p => p.id === e.pinId)?.label]);
        expect(labels).toEqual([
            ['walletTier_1', 'Bank Teller'],
            ['walletTier_2', 'Townsperson'],
            ['walletTier_1_other', 'Townsperson'],
            ['walletTier_2_other', 'Bank Teller'],
            ['quiverTier_1', "Hero's Bow Chest"],
            ['quiverTier_2', 'Shooting Gallery Owner'],
            ['quiverTier_3', 'Swamp Shooting Gallery Owner'],
            ['quiverTier_2_other', 'Swamp Shooting Gallery Owner'],
            ['quiverTier_3_other', 'Shooting Gallery Owner'],
            ['bombBagTier_1', 'Bomb Shop Owner'],
            ['bombBagTier_2', 'Bomb Shop Owner'],
            ['bombBagTier_3', 'Business Scrub'],
        ]);
    });

    it('MM-81: each Heart Container’s Show on map finds the way in to its boss', () => {
        const pins = (HEARTS_SET.entries ?? []).flatMap(e =>
            e.pinId === undefined ? [] : [pinsOf(maps(), e.locationId ?? '').find(p => p.id === e.pinId)?.label],
        );
        expect(pins).toEqual([
            'Exit to the boss',
            'Exit to the boss',
            'Exit to the boss',
            'Exit to the boss',
        ]);
    });

    /* a chest's or beehive's too: a pin with no row, a row whose pin is gone, or two that disagree */
    it('MM-27: every Piece of Heart on a map is on the checklist, by the same flag', () => {
        const pinned = [...maps().keys()].flatMap(id =>
            pinsOf(maps(), id)
                .filter(p => p.label.startsWith('Piece of Heart'))
                .map(p => [id, p.id, p.collectedBy]),
        );
        const listed = PIECES_OF_HEART.filter(e => e.pinId).map(e => [e.locationId, e.pinId, e.collectedBy]);
        const byText = (a: unknown, b: unknown) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);
        expect(pinned.sort(byText)).toEqual(listed.sort(byText));
    });

    it('MM-26: every freestanding Piece of Heart has a flag of its own', () => {
        const hearts = [...maps().keys()]
            .flatMap(id => pinsOf(maps(), id))
            .filter(p => /^Piece of Heart(?! Chest)/.test(p.label));
        expect(hearts.filter(p => !p.collectedBy).map(p => p.id)).toEqual([]);
        expect(new Set(hearts.map(p => JSON.stringify(p.collectedBy))).size).toBe(hearts.length);
    });

    it('MM-161: the seven Zora Eggs are marked, four in the fortress and three in the snakes’ holes', () => {
        const eggs = [...maps().keys()].flatMap(id =>
            pinsOf(maps(), id).filter(p => p.label === 'Zora Egg').map(p => [id, JSON.stringify(p.collectedBy)]),
        );
        const at = (place: string) => eggs.filter(([id]) => id === place).length;
        expect([eggs.length, at('pirates_fortress_interior'), at('pinnacle_rock')]).toEqual([7, 4, 3]);
        expect(new Set(eggs.map(([, flag]) => flag)).size).toBe(7);
    });

    it('MM-162: each hole to the shared grotto is named for its chest, and no two for one', () => {
        const chests = [...maps().keys()].flatMap(id => pinsOf(maps(), id).filter(p => p.id.startsWith('grotto_chest_')));
        expect(chests.length).toBeGreaterThan(10);
        expect(new Set(chests.map(p => p.id)).size).toBe(chests.length);
        expect(chests.filter(p => !/ Chest.*, down a hole$/.test(p.label) || p.collectedBy === undefined)).toEqual([]);
        /* what is left leads to the grottos of their own: the cows', the Gossip Stones', the peahat's */
        /* the village's one map is the winter's, which has no ground where spring's hole is */
        expect(pinsOf(maps(), 'mountain_village').filter(p => p.label.includes('hole'))).toEqual([]);
        const termina = pinsOf(maps(), 'termina_field').map(p => p.id);
        expect(termina.filter(id => id.startsWith('grotto_chest_'))).toHaveLength(2);
    });

    it('MM-121: no way out names the place it is in, but one that says it is another part of it', () => {
        const named = MM_SCENES.flatMap(({ id, name }) =>
            pinsOf(maps(), id).filter(p => p.kind === 'exit' && p.label === `Exit to ${name}`).map(p => `${id}: ${p.id}`),
        );
        expect(named).toEqual([]);
        for (const id of ['moon_deku_trial', 'moon_goron_trial', 'moon_zora_trial', 'moon_link_trial'])
            expect(pinsOf(maps(), id).filter(p => p.label === 'Exit to The Moon'), id).toHaveLength(1);
    });

    it('MM-123: every Gibdo that asks for something is on the Well’s map, each by a switch of its own', () => {
        const wanting = [...maps().keys()].flatMap(id =>
            pinsOf(maps(), id).filter(p => p.id.startsWith('gibdo_')).map(p => [id, JSON.stringify(p.collectedBy)]),
        );
        const listed = readSceneData(openArchive(ARCHIVES.mm ?? ''), 'mm', 'Z2_REDEAD')?.actors ?? new Map();
        const inFiles = [...listed.values()].flat().filter(x => (x.id & 0xfff) === 0x1da);
        expect(inFiles.length).toBeGreaterThan(0);
        expect(wanting.map(([id]) => id)).toEqual(inFiles.map(() => 'beneath_the_well'));
        expect(new Set(wanting.map(([, flag]) => flag)).size).toBe(inFiles.length);
    });

    it('MM-122: the rooms that only stand in are those of several with no door that draw next to nothing', () => {
        const base = openArchive(ARCHIVES.mm ?? '');
        for (const { id, scene } of MM_SCENES) {
            const data = readSceneData(base, 'mm', scene);
            if (!data || data.transitionActors.length === 0) continue;
            const joined = new Set(data.transitionActors.flatMap(d => [d.front, d.back]));
            const scraps = [...data.actors.keys()].filter(
                r => !joined.has(r) && (data.roomVertices.get(r)?.size ?? 0) <= 12,
            );
            expect(new Set(scraps), id).toEqual(standInRooms(scene));
            /* where a scene's entrances and its ways back into it put Link */
            for (const { room } of data.spawns) expect(scraps, `${id}: a start in room ${room}`).not.toContain(room);
        }
    });

    it('MM-122: every chest a stand-in lists is pinned once, on the way up that has its room', () => {
        const base = openArchive(ARCHIVES.mm ?? '');
        const temples = ['stone_tower_temple', 'stone_tower_temple_inverted'];
        const found = MM_SCENES.filter(s => temples.includes(s.id)).flatMap(({ id, scene }) => {
            const listed = readSceneData(base, 'mm', scene)?.actors;
            const chests = [...standInRooms(scene)].flatMap(r => (listed?.get(r) ?? []).filter(a => (a.id & 0xfff) === 6));
            return chests.map(a => {
                const pin = `chest_${a.params & 0x1f}`;
                const on = temples.flatMap(t => pinsOf(maps(), t).filter(p => p.id === pin).map(p => `${t} ${p.cell}: ${p.label}`));
                return [id, pin, on];
            });
        });
        expect(found.sort()).toEqual([
            ['stone_tower_temple', 'chest_30', ['stone_tower_temple_inverted room-11: Boss Key Chest']],
            ['stone_tower_temple_inverted', 'chest_11', ['stone_tower_temple room-7: Stray Fairy Chest']],
            ['stone_tower_temple_inverted', 'chest_13', ['stone_tower_temple room-9: Stray Fairy Chest']],
            ['stone_tower_temple_inverted', 'chest_15', ['stone_tower_temple room-7: Stray Fairy Chest']],
            ['stone_tower_temple_inverted', 'chest_25', ['stone_tower_temple room-9: Stray Fairy Chest']],
        ]);
    });

    it('pins the exits and the freestanding Pieces of Heart', () => {
        const all = [...maps().keys()].flatMap(id => pinsOf(maps(), id));
        expect(all.filter(p => p.kind === 'exit').length).toBeGreaterThanOrEqual(270);
        expect(all.filter(p => p.id.startsWith('heart_c') && p.label === 'Piece of Heart').length).toBe(17);
    });

    it.skipIf(!REFERENCE)('carries every published actor pin, exit and Piece of Heart', () => {
        expect(referenceMisses('mm', maps(), 'act_')).toEqual([]);
        expect(referenceMisses('mm', maps(), 'ex_')).toEqual([]);
        expect(referenceMisses('mm', maps(), 'hp_')).toEqual([]);
        /* the one other published pin was placed by hand on a moving platform (not derivable) */
        expect(referenceMisses('mm', maps(), 'grotto_')).toEqual(['deku_palace:grotto_bean_seller']);
    });
});

/* every actor token's model selection and posing from the real archive (not its drawing) */
describe.each<[ZeldaGame, Readonly<Record<string, ActorObject>>]>([
    ['oot', OOT_ACTOR_OBJECTS],
    ['mm', MM_ACTOR_OBJECTS],
])('%s actor models from the archive', (game, table) => {
    it.skipIf(!ARCHIVES[game])("selects and poses every actor's model without a throw", () => {
        const base = openArchive(ARCHIVES[game] ?? '');
        const failed: string[] = [];
        for (const [slug, entry] of Object.entries(table)) {
            try {
                actorModel(base, entry, game);
            } catch (err) {
                failed.push(`${slug}: ${err instanceof Error ? err.message : String(err)}`);
            }
        }
        expect(failed).toEqual([]);
        /* room for a loaded machine, not a budget */
    }, 300_000);
});

/* the token's pixels as the cog builds it, or why there are none */
function tokenPixels(game: ZeldaGame, input: InputFile, slug: string): Uint8Array | string {
    const [image, ...rest] = zeldaExtractor(game).buildAsset(`actor.${slug}`, [input]);
    if (rest.length || image?.kind !== 'image' || !(image.pixels instanceof Uint8Array))
        return 'built no single image';
    return image.pixels.some((v, i) => i % 4 === 3 && v > 0) ? image.pixels : 'no pixels drawn';
}

/* The tokens, drawn (OOT-24, MM-22): each draws something, from the skeleton its table entry
 * names where the object holds several (the first is often a prop: object_osn's is the Deku Mask),
 * and a person with a Characters picture is drawn as the picture. */
interface TokenSweep {
    game: ZeldaGame;
    id: string;
    table: Readonly<Record<string, ActorObject>>;
    pictured: Readonly<Record<string, string>>;
    notTheirProp: Readonly<Record<string, string>>;
    portraits: Readonly<Record<string, Portrait>>;
    picturesId: string;
    guessedFaces: Readonly<Record<string, readonly string[]>>;
    /** out of the framing (boots, trousers, swords), under a veil, the colour the next segment or the limb
     * before sets too (Ganon's tail, whose first link uses none), or white, which leaves the texture as it is */
    coloursUnseen: readonly string[];
    /** the lists no pick gives a colour they ask for, with why */
    coloursNotNamed: readonly string[];
    /** who has a list that mixes the colour in a way the walk doesn't follow: over a second texture (most of Ocarina's), or
     * with the primitive and the shade (most of Majora's) */
    mixesNotFollowed: readonly string[];
}

const TOKEN_SWEEPS: readonly TokenSweep[] = [
    {
        game: 'oot',
        id: 'OOT-24',
        table: OOT_ACTOR_OBJECTS,
        pictured: OOT_PICTURED_TOKENS,
        notTheirProp: OOT_TOKENS_NOT_THEIR_PROP,
        portraits: OOT_PORTRAITS,
        picturesId: 'OOT-23',
        guessedFaces: OOT_GUESSED_FACES,
        coloursUnseen: [
            'big_octo: its base',
            'ganon: gGanonTail1DL',
            'ganon: gGanonTail2DL',
            'ganon: gGanonTail3DL',
            'ganon: gGanonTail4DL',
            'ganon: gGanonTail5DL',
            'gerudo_thief: gGerudoRedSkelLimbsLimb_00A324DL_009B50',
            'gerudo_thief: gGerudoRedSkelLimbsLimb_00A360DL_0097D0',
            'gerudo_thief: gGerudoRedSkelLimbsLimb_00A39CDL_009460',
            'kokiri: segment 9',
            'phantom_ganon: its base',
            'skulltula_family: segment 8',
            'skulltula_family: segment 9',
            'townsperson: segment 8',
            'townsperson: segment 9',
        ],
        /* En_Bb sets one only for its flame, so the game shows whatever was left; a Kokiri's cap takes his arms' (EnKo_Draw
         * sets segments 8 and 9 alone) */
        coloursNotNamed: ['bubble: object_Bb_DL_000E08', 'kokiri: gKm1DL'],
        mixesNotFollowed: [
            'barinade',
            'boss_chest',
            'chest',
            'flare_dancer',
            'ganon',
            'morpha',
            'torch_slug',
            'volvagia',
        ],
    },
    {
        game: 'mm',
        id: 'MM-22',
        table: MM_ACTOR_OBJECTS,
        pictured: MM_PICTURED_TOKENS,
        notTheirProp: MM_TOKENS_NOT_THEIR_PROP,
        portraits: MM_PORTRAITS,
        picturesId: 'MM-21',
        guessedFaces: MM_GUESSED_FACES,
        coloursUnseen: ['bank_teller: segment 9', 'big_octo: its base', 'townsperson: segment 9'],
        /* En_Bb and En_Bbfall set one only for their flames, En_Sw none */
        coloursNotNamed: [
            'blue_bubble: gBubbleCraniumDL',
            'red_bubble: gBubbleCraniumDL',
            'skullwalltula: object_st_DL_001A40',
        ],
        mixesNotFollowed: [
            'chuchu',
            'eyegore',
            'gekko',
            'happy_mask_salesman',
            'igos_du_ikana',
            'kotake',
            'mad_jelly_gekko',
            'bomb_shop_owner',
            'picture happy_mask_salesman',
        ],
    },
];

describe.each(TOKEN_SWEEPS)('$game actor tokens from the archive ($id)', sweep => {
    const { game, id, table } = sweep;
    const file = ARCHIVES[game] ?? '';
    it.skipIf(!file)(`${id}: draws every token`, () => {
        const input = archiveInput(file);
        const failed = Object.keys(table).flatMap(slug => {
            const px = tokenPixels(game, input, slug);
            return typeof px === 'string' ? [`${slug}: ${px}`] : [];
        });
        expect(failed).toEqual([]);
    }, 300_000);

    it.skipIf(!file)(`${id}: names the skeleton, or the display lists, of every object that holds several`, () => {
        const base = openArchive(file);
        const held = new Map<string, { LKSO: number; TLDO: number }>();
        for (const p of base.paths()) {
            const [top, dir] = p.split('/');
            const magic = top === 'objects' ? magicOf(base.read(p)) : '';
            if (!dir || (magic !== 'LKSO' && magic !== 'TLDO')) continue;
            const counts = held.get(dir) ?? { LKSO: 0, TLDO: 0 };
            counts[magic]++;
            held.set(dir, counts);
        }
        /* the chest has fixed display lists (mmChest) or one skeleton, dressed (ootChestLimbs) */
        const entries = Object.entries(table).filter(([, [objectDir]]) => objectDir !== 'object_box');
        const unnamed = (magic: 'LKSO' | 'TLDO') =>
            entries
                .filter(([, [objectDir]]) => (held.get(objectDir)?.[magic] ?? 0) > 1)
                .filter(([, [objectDir]]) => magic === 'LKSO' || held.get(objectDir)?.LKSO === 0)
                .filter(([, [, , pick]]) => pick?.skel === undefined && pick?.lists === undefined)
                .map(([slug]) => slug);
        expect(unnamed('LKSO')).toEqual([]);
        expect(unnamed('TLDO')).toEqual([]);
    }, 300_000);

    it.skipIf(!file)(`${id}: draws each pictured person as the picture`, () => {
        const input = archiveInput(file);
        const differs = Object.entries(sweep.pictured).flatMap(([slug, personId]) => {
            const [picture] = zeldaExtractor(game).buildAsset(`portrait.${personId}`, [input]);
            const token = tokenPixels(game, input, slug);
            const same = picture?.kind === 'image' && token instanceof Uint8Array && Buffer.from(picture.pixels).equals(token);
            return same ? [] : [slug];
        });
        expect(differs).toEqual([]);
    }, 300_000);

    it.skipIf(!file)(`${id}: draws no token as its prop's skeleton (the Salesman, not his Deku Mask)`, () => {
        const input = archiveInput(file);
        const res = ZeldaResources.open([input], game, input);
        const asProp = Object.entries(sweep.notTheirProp).flatMap(([slug, skel]) => {
            const objectDir = table[slug]?.[0] ?? '';
            const prop = pickedModel(res.base, { objectDir, pick: { skel } }, game);
            const propPixels = prop && renderToken(res, modelTriangles(res, prop))?.pixels;
            const token = tokenPixels(game, input, slug);
            if (!(propPixels instanceof Uint8Array) || !(token instanceof Uint8Array))
                return [`${slug}: ${typeof token === 'string' ? token : 'its prop draws nothing'}`];
            return Buffer.from(propPixels).equals(token) ? [`${slug}: draws ${skel}`] : [];
        });
        expect(asProp).toEqual([]);
    }, 300_000);

    /* a face's textures come from its actor's code, not its lists: a guess took the first by name, so
     * Malon, Ruto and forty others slept, and Saria's mouth was an eye (#4). A texture picked by
     * hand is held by pictured-tokens.ts, and so is each one still guessed */
    it.skipIf(!file)(`${id}, ${sweep.picturesId}: draws every face with its eyes open, each part with its own texture`, () => {
        const input = archiveInput(file);
        const res = ZeldaResources.open([input], game, input);
        const pictures = Object.entries(sweep.portraits).map(
            ([person, { objectDir, pick }]): [string, ActorObject] => [`picture ${person}`, [objectDir, null, pick]],
        );
        const wrong: string[] = [];
        const guessed: Record<string, readonly string[]> = {};
        for (const [name, actor] of [...Object.entries(table), ...pictures]) {
            const model = actorModel(res.base, actor, game);
            if (!model) throw new Error(`${name}: no model`);
            const { eyes, mouth, segments = {} } = actor[2] ?? {};
            const picked: Record<string, string | undefined> = { 8: eyes, 9: mouth, ...segments };
            const guess: Record<string, string | null> = { 8: model.eyeTex, 9: model.mouthTex };
            /* the segments its lists load a texture from */
            const loaded = new Set<string>();
            const watched = new Proxy(model.segments ?? {}, {
                get: (own, key): unknown => {
                    loaded.add(String(key));
                    return Reflect.get(own, key);
                },
            });
            const drawn = modelTriangles(res, { ...model, segments: watched }).map(t => t.tex?.split('/').pop() ?? '');
            const left = [...loaded].filter(segment => picked[segment] === undefined).sort();
            wrong.push(...left.filter(s => !guess[s]).map(s => `${name}: nothing names segment ${Number(s)}`));
            const textures = left.flatMap(s => guess[s]?.split('/').pop() ?? []);
            if (textures.length) guessed[name] = textures;
            /* EnSyatekiMan_Draw sets no eyes: the operator's own head list loads them half shut */
            const byHand = [...Object.values(picked), name === 'shooting_gallery_operator' && 'gOssanEyeHalfTex'];
            const shut = drawn.filter(tex => /Eyes?(Closed|Closing|Half|Shut)/.test(tex) && !byHand.includes(tex));
            wrong.push(...[...new Set(shut)].map(tex => `${name}: ${tex}`));
        }
        expect(wrong).toEqual([]);
        expect(guessed).toEqual(sweep.guessedFaces);
    }, 300_000);

    /* the clothes an actor's code colours, and a mask it moves onto a face: a pick the lists never
     * use would be on record and draw nothing (#5) */
    it.skipIf(!file)(`${id}, ${sweep.picturesId}: shows every colour and every moved part a pick names`, () => {
        const input = archiveInput(file);
        const res = ZeldaResources.open([input], game, input);
        const drawnWith = (objectDir: string, pick: ModelPick) => {
            const model = pickedModel(res.base, { objectDir, pick }, game);
            const pixels = model && renderToken(res, modelTriangles(res, model), model)?.pixels;
            if (!pixels) throw new Error(`${objectDir} draws nothing`);
            return Buffer.from(pixels);
        };
        const picks = [
            ...Object.entries(table).map(([slug, [dir, , pick]]) => ({ name: slug, dir, pick })),
            ...Object.entries(sweep.portraits).map(([person, p]) => ({ name: `picture ${person}`, dir: p.objectDir, pick: p.pick })),
        ];
        const unseen: string[] = [];
        for (const { name, dir, pick = {} } of picks) {
            const { colours, placed, ...rest } = pick;
            if (!colours && !placed) continue;
            const shown = drawnWith(dir, pick);
            const { base, segments = {}, limbs } = colours ?? {};
            const without: Array<[string, ModelPick]> = Object.keys(segments).map(segment => {
                const others = Object.fromEntries(Object.entries(segments).filter(([key]) => key !== segment));
                return [`segment ${segment}`, { ...pick, colours: { ...colours, segments: others } }];
            });
            if (base) without.push(['its base', { ...pick, colours: { segments, ...(limbs ? { limbs } : {}) } }]);
            for (const limb of Object.keys(limbs ?? {})) {
                const others = Object.fromEntries(Object.entries(limbs ?? {}).filter(([key]) => key !== limb));
                without.push([limb, { ...pick, colours: { ...colours, limbs: others } }]);
            }
            if (placed) without.push(['its moved part', { ...rest, ...(colours ? { colours } : {}) }]);
            unseen.push(...without.filter(([, less]) => drawnWith(dir, less).equals(shown)).map(([what]) => `${name}: ${what}`));
        }
        expect(unseen).toEqual(sweep.coloursUnseen);
    }, 300_000);

    /* a list that asks for its actor's colour is drawn plain while no pick gives it. Each limb is drawn
     * alone, or the colour the limb before it left would hide the gap */
    it.skipIf(!file)(`${id}, ${sweep.picturesId}: names the colour of every list that takes one from its actor`, () => {
        const input = archiveInput(file);
        const res = ZeldaResources.open([input], game, input);
        const pictures = Object.entries(sweep.portraits).map(
            ([person, { objectDir, pick }]): [string, ActorObject] => [`picture ${person}`, [objectDir, null, pick]],
        );
        const missed: Record<'colour' | 'combiner', Set<string>> = { colour: new Set(), combiner: new Set() };
        for (const [name, actor] of [...Object.entries(table), ...pictures]) {
            const model = actorModel(res.base, actor, game);
            if (!model) throw new Error(`${name}: no model`);
            const runs = model.oneRun ? [model.calls] : model.calls.map(call => [call]);
            for (const calls of runs)
                for (const { missed: why } of modelTriangles(res, { ...model, calls }))
                    if (why) missed[why].add(`${name}: ${calls[0]?.dl.split('/').pop()}`);
        }
        expect([...missed.colour]).toEqual(sweep.coloursNotNamed);
        expect([...new Set([...missed.combiner].map(at => at.split(':')[0]))]).toEqual(sweep.mixesNotFollowed);
    }, 300_000);

    /* a skeleton whose object holds no animation stands in its bind pose, limbs folded into each
     * other (Kafei, the Kokiri, the Cucco Lady, Dark Link until 0.8.14) */
    it.skipIf(!file)(`${id}: poses every skeleton with an animation`, () => {
        const base = openArchive(file);
        const holds = new Map<string, Set<string>>();
        for (const p of base.paths()) {
            const [top, dir] = p.split('/');
            if (top === 'objects' && dir) holds.set(dir, (holds.get(dir) ?? new Set()).add(magicOf(base.read(p))));
        }
        const unposed = Object.entries(table)
            .filter(([, [objectDir, , pick]]) => pick?.lists === undefined && holds.get(objectDir)?.has('LKSO'))
            .filter(([, [objectDir, , pick]]) => pick?.anim === undefined && !holds.get(objectDir)?.has('MNAO'))
            .map(([slug]) => slug);
        expect(unposed).toEqual([]);
    }, 300_000);
});

/* the tentacle's tip is the lowest part of it: framed as any tall figure, its token was its root */
it.skipIf(!ARCHIVES.oot)('OOT-24: frames each hanging actor from its lower end, as the cog builds it (#4)', () => {
    const input = archiveInput(ARCHIVES.oot ?? '');
    const res = ZeldaResources.open([input], 'oot', input);
    const hanging = Object.entries(OOT_ACTOR_OBJECTS).filter(([, [, , pick]]) => pick?.hangs);
    expect(hanging.map(([slug]) => slug)).toEqual(['parasitic_tentacle']);
    for (const [slug, actor] of hanging) {
        const model = actorModel(res.base, actor, 'oot');
        const tris = model ? modelTriangles(res, model) : [];
        const token = tokenPixels('oot', input, slug);
        const same = (hangs: boolean) => {
            const px = renderToken(res, tris, { hangs })?.pixels;
            return px instanceof Uint8Array && token instanceof Uint8Array && Buffer.from(px).equals(token);
        };
        expect([slug, same(true), same(false)]).toEqual([slug, true, false]);
    }
}, 300_000);

/* every Characters picture built from the real archive as the cog builds it: its files found, a
 * posed skeleton (not the loose lists), and an icon under the id its Ref entry names, with pixels */
describe.each<[ZeldaGame, Readonly<Record<string, Portrait>>]>([
    ['oot', OOT_PORTRAITS],
    ['mm', MM_PORTRAITS],
])('%s portraits from the archive', (game, table) => {
    it.skipIf(!ARCHIVES[game])("builds every portrait, posed, as its entry's icon", () => {
        const file = ARCHIVES[game] ?? '';
        const base = openArchive(file);
        const input = archiveInput(file);
        const failed: string[] = [];
        for (const [id, portrait] of Object.entries(table)) {
            try {
                if (!pickedModel(base, portrait, game)?.flex.length) failed.push(`${id}: no posed limbs`);
                const out = zeldaExtractor(game).buildAsset(`portrait.${id}`, [input]);
                const [icon, ...rest] = out;
                if (rest.length || icon?.kind !== 'image' || icon.purpose !== 'icon' || icon.id !== portraitIcon(id))
                    failed.push(`${id}: built ${JSON.stringify(out.map(o => [o.kind, o.id]))}`);
                else if (!(icon.pixels instanceof Uint8Array) || !icon.pixels.some((v, i) => i % 4 === 3 && v > 0))
                    failed.push(`${id}: no pixels drawn`);
            } catch (err) {
                failed.push(`${id}: ${err instanceof Error ? err.message : String(err)}`);
            }
        }
        expect(failed).toEqual([]);
    }, 300_000);
});

describe.each(['oot', 'mm'] as const)('OOT-127, MM-128: the ways out of every place of %s', game => {
    it.skipIf(!ARCHIVES[game])('are never pinned twice by one name on almost one spot', { timeout: 300_000 }, () => {
        const [NEAR, STOREY] = [250, 100];
        const twice: string[] = [];
        let exits = 0;
        for (const [id, { location }] of buildAll(game)) {
            const pins = location.map?.layers.flatMap(l => l.landmarks ?? []).filter(p => p.kind === 'exit') ?? [];
            exits += pins.length;
            pins.forEach((p, i) => {
                const beside = pins.slice(i + 1).filter(q => {
                    if (!p.world || !q.world || p.label !== q.label) return false;
                    /* one for each of Link's ages, never both there */
                    if (q.id === `${p.id}_grown`) return false;
                    const [x, y, z] = p.world.map((v, k) => v - (q.world?.[k] ?? 0));
                    return Math.hypot(x ?? 0, z ?? 0) < NEAR && Math.abs(y ?? 0) < STOREY;
                });
                twice.push(...beside.map(q => `${id}: ${p.id} and ${q.id}`));
            });
        }
        expect(exits).toBeGreaterThan(0);
        expect(twice).toEqual([]);
    });
});

/* where an entrance leads by the game's table alone (entrances.test.ts holds the tables to its source) */
const tablePlace = (game: ZeldaGame, entrance: number): string | undefined =>
    game === 'mm'
        ? MM_ENTRANCE_PLACES[entrance >>> 9]
        : [ENTRANCES, NAMED_ENTRANCE_PLACES]
              .flatMap(t => Object.entries(t))
              .find(([, entrances]) => entrances.includes(entrance))?.[0];

/* "wherever Link came from": a grotto, a fountain, a shop two towns share */
const goesBack = (e: number, game: ZeldaGame): boolean => (game === 'mm' ? e === 0xffff : e >= 0x7ff9 && e <= 0x7fff);

/* a way out that is part of an actor, which no exit list names (MM-181, MM-198, MM-212) */
const ACTOR_WAY: Readonly<Record<string, string>> = {
    woodfall: 'woodfall_temple',
    zora_cape: 'great_bay_temple',
    great_bay_temple: 'zora_cape',
    stone_tower: 'stone_tower_inverted',
    stone_tower_inverted: 'stone_tower',
    deku_scrub_playground: 'north_clock_town',
};
const ACTOR_WAY_PINS = ['temple_way_in', 'turtle_way_out', 'tower_turns', 'playground_way_out'];

/* the village's own door to the windmill, whose place holds the grave too */
const WINDMILL = 0x453;

/* what a way out should say by the table: the place it opens, only its area, or neither */
function wayByTable(game: ZeldaGame, { entrance, from, grown }: { entrance: number; from: string; grown: boolean }): WayTo {
    const place = tablePlace(game, entrance);
    if (goesBack(entrance, game)) return { backTo: 'came-from' };
    if (place === from) return {};
    if (place === undefined) throw new Error(`entrance 0x${entrance.toString(16)} is in no table`);
    if (game === 'mm' && MM_SENT_INTO[from] === place) return { area: place };
    const [parted, untold] =
        game === 'oot' ? [OOT_PARTED_PLACES, OOT_UNTOLD_PLACES] : [MM_PARTED_PLACES, MM_UNTOLD_PLACES];
    if (parted.has(place) || (game === 'oot' && (TEMPLE_HANDS.has(entrance) || entrance === WINDMILL))) return { area: place };
    if (untold.has(place)) return {};
    return { opensPlace: place === 'hyrule_castle' && grown ? 'outside_ganons_castle' : place };
}

describe.each(['oot', 'mm'] as const)('OOT-162, MM-163: every way out of %s says where it leads', game => {
    it.skipIf(!ARCHIVES[game])('by its own entry in the exit list and the entrance table', { timeout: 300_000 }, () => {
        const file = ARCHIVES[game];
        if (!file) throw new Error(`no archive for ${game}`);
        const base = openArchive(file);
        const wrong: string[] = [];
        const count = { opens: 0, area: 0, nothing: 0 };
        const maps = buildAll(game);
        for (const spec of game === 'oot' ? OOT_SCENES : MM_SCENES) {
            const exits = readSceneData(base, game, spec.scene)?.exits ?? [];
            /* a step's own mark is on a door inside (OOT-198), no way out */
            const pins: MapLandmark[] = pinsOf(maps, spec.id).filter(p => p.kind === 'exit' && !p.id.startsWith('step_'));
            for (const pin of pins) {
                const at = `${spec.id}: ${pin.id}`;
                const target = pin.opensPlace ?? pin.area;
                if (target !== undefined && !maps.get(target)?.location.map?.layers.length) wrong.push(`${at}: ${target} has no map`);
                if ((pin.backTo === 'came-from') !== (pin.label === 'Exit (back the way you came)')) wrong.push(`${at}: ${pin.label}, back to ${pin.backTo}`);
                if (target === spec.id) wrong.push(`${at} opens the place it is in`);
                /* OOT-202, MM-207: on the built maps too, where a pin's words can come from elsewhere */
                const map = (game === 'oot' ? OOT_SCENES : MM_SCENES).find(s => s.id === target)?.name;
                const pair = `${doorSays(pin.label)} > ${map}`;
                if (map !== undefined && doorSays(pin.label) !== doorSays(`Exit to ${map}`) && pair !== FOUNTAIN_HOLE && !(pair in NAMED_OTHERWISE[game]))
                    wrong.push(`${at}: ${pair}`);
                const index = /^(?:hole_)?ex_(\d+)/.exec(pin.id)?.[1];
                /* a hole in the ground leads to a grotto, one id for many; the Moon's
                 * portals name their exit in the actor, not in the pin's id */
                if (index === undefined) {
                    if (pin.id.startsWith('portal_')) {
                        /* MM-210: by its area alone, so it is never marked as the way to Next */
                        if (pin.area !== 'the_moon' || pin.opensPlace !== undefined) wrong.push(`${at}: ${pin.opensPlace}`);
                        continue;
                    }
                    const place = ACTOR_WAY_PINS.includes(pin.id)
                          ? ACTOR_WAY[spec.id]
                          : pin.label === 'Hole to a fairy fountain'
                            ? 'fairys_fountain'
                            : undefined;
                    if (pin.opensPlace !== place || (place === undefined && !pin.id.startsWith('hole_at_'))) wrong.push(`${at}: ${pin.opensPlace}`);
                    continue;
                }
                const entrance = exits[Number(index) - 1];
                if (entrance === undefined) throw new Error(`${at} is not in the exit list`);
                const grown = spec.id === 'inside_ganons_castle' || pin.id.endsWith('_grown');
                const expected = wayByTable(game, { entrance, from: spec.id, grown });
                count[expected.opensPlace ? 'opens' : expected.area ? 'area' : 'nothing']++;
                if (pin.opensPlace !== expected.opensPlace || pin.area !== expected.area || pin.backTo !== expected.backTo)
                    wrong.push(`${at}: ${pin.opensPlace} ${pin.area}, not ${JSON.stringify(expected)}`);
            }
        }
        expect(wrong).toEqual([]);
        expect(count.opens).toBeGreaterThan(150);
        expect(count.area).toBeGreaterThan(5);
        expect(count.nothing).toBeGreaterThan(0);
    });
});

describe.skipIf(!ARCHIVES.oot)('OOT-203: the run down the falling tower, by the doors of the player’s own files', () => {
    const PLACES = [...ESCAPE_PLACES];
    const doorsOf = (place: string) => pinsOf(buildAll('oot'), place).filter(p => p.kind === 'exit');
    const onward = (p: MapLandmark) => p.label !== 'Way back up';

    it('goes down leg after leg to what waits below, one way on each', { timeout: 300_000 }, () => {
        const exits = new Map(PLACES.map(id => [id, readSceneData(openArchive(ARCHIVES.oot ?? ''), 'oot', OOT_SCENES.find(s => s.id === id)?.scene ?? '')?.exits ?? []]));
        const been: string[] = [];
        let entrance = 0x43f;
        for (let place = 'ganons_tower_exterior'; place !== 'ganon_boss'; ) {
            been.push(place);
            const state = decodeSohSnapshot({ ...sohSnapshot(), linkAge: 0, sceneNum: sceneNumbersOf('oot', place)[0] ?? -1, entranceIndex: entrance });
            const drawn = doorsOf(place).filter(p => !isPinHidden(p, [], state));
            const [on, ...others] = drawn.filter(onward);
            if (!on || others.length > 0 || been.length > 9) throw new Error(`leg ${been.length} has ${drawn.map(p => p.id).join(', ')}`);
            expect(drawn.length, `leg ${been.length}`).toBe(been.length === 1 ? 1 : 2);
            expect(on.goal !== undefined || on.id === 'ex_1').toBe(true);
            entrance = exits.get(place)?.[Number(on.id.slice(3)) - 1] ?? 0;
            place = on.opensPlace ?? '';
        }
        expect(been).toHaveLength(9);
    });

    /* She opens a gate before each way on, and none before a way back */
    it('goes by the doors Zelda opens the gates to', { timeout: 300_000 }, () => {
        const GATE = 0x177;
        const NEAR = 300;
        for (const place of PLACES) {
            const data = readSceneData(openArchive(ARCHIVES.oot ?? ''), 'oot', OOT_SCENES.find(s => s.id === place)?.scene ?? '');
            const gates = [...(data?.actors.values() ?? [])].flat().filter(a => a.id === GATE);
            const gated = doorsOf(place).filter(({ world: [x, y, z] }) => gates.some(g => Math.hypot(g.x - x, g.y - y, g.z - z) < NEAR));
            expect(gated.map(p => p.id), place).toEqual(doorsOf(place).filter(onward).map(p => p.id));
        }
    });

    it('marks no Zelda in every room at once: she is where the live one is', { timeout: 300_000 }, () => {
        for (const place of PLACES) expect(pinsOf(buildAll('oot'), place).filter(p => p.label === 'Princess Zelda'), place).toEqual([]);
    });
});

/*
 * The places no run of taps from the first town leads to, and why: these lists only get shorter. A tap is followed as
 * the app does it (the core's MAP-518): an exit's `opensPlace`, or with none its `area`.
 */
const NOT_LED_TO: Record<ZeldaGame, { from: string; places: Readonly<Record<string, string>> }> = {
    oot: {
        from: 'hyrule_field',
        places: {
            grottos: 'one map of many: a hole can’t say which',
            lon_lon_buildings: 'the house and the tower: a door can’t say which',
            ganons_tower_collapse: 'the last climb down, one way',
            ganons_tower_exterior: 'the last climb down, one way',
            ganons_castle_collapse: 'the last climb down, one way',
            ganon_boss: 'the last climb down, one way',
        },
    },
    mm: {
        from: 'south_clock_town',
        places: {
            grottos: 'one map of many: a hole can’t say which',
            ranch_buildings: 'the house and the barn: a door can’t say which',
            zora_hall_rooms: 'five rooms: a door can’t say which',
            lost_woods_intro: 'only before the first day',
            the_moon: 'the moon is entered by the story',
            moon_deku_trial: 'the moon is entered by the story',
            moon_goron_trial: 'the moon is entered by the story',
            moon_zora_trial: 'the moon is entered by the story',
            moon_link_trial: 'the moon is entered by the story',
            majoras_lair: 'the moon is entered by the story',
            giants_chamber: 'entered by the story, a temple won',
        },
    },
};

describe.each(['oot', 'mm'] as const)('OOT-187, MM-198: tapping ways out in %s', game => {
    it.skipIf(!ARCHIVES[game])('leads to every place but those listed', { timeout: 300_000 }, () => {
        const maps = buildAll(game);
        const { from, places } = NOT_LED_TO[game];
        const reached = new Set([from]);
        for (const at of reached) {
            for (const p of pinsOf(maps, at)) {
                const to = p.kind === 'exit' ? (p.opensPlace ?? p.area) : undefined;
                if (to !== undefined && maps.has(to)) reached.add(to);
            }
        }
        expect([...maps.keys()].filter(id => !reached.has(id)).sort()).toEqual(Object.keys(places).sort());
    });
});

/* the ways from a town to the land round it: a step, the save or a visit names those */
const ROADS = [
    'termina_field', 'hyrule_field', 'lost_woods', 'death_mountain_trail', 'graveyard', 'market_entrance', 'hyrule_castle', 'outside_ganons_castle',
    'temple_of_time_exterior',
];
describe.each([
    ['MM-203', 'mm', 'south_clock_town', MM_TOWNS],
    ['OOT-197', 'oot', 'market', OOT_TOWNS],
    ['OOT-197', 'oot', 'kakariko_village', OOT_TOWNS],
    ['OOT-197', 'oot', 'kokiri_forest', OOT_TOWNS],
] as const)('%s: every door of a town in %s, %s', (_id, game, street, towns) => {
    it.skipIf(!ARCHIVES[game])('is open to its street, or on the list of those that aren’t', { timeout: 300_000 }, () => {
        const town = towns.find(t => t.streets.includes(street));
        if (!town) throw new Error(`no town has ${street}`);
        const led = town.streets.flatMap(id =>
            pinsOf(buildAll(game), id).flatMap(p => (p.kind === 'exit' ? [p.opensPlace ?? p.area ?? `${id}: ${p.id}`] : [])),
        );
        const told = [...town.streets, ...town.doors, ...ROADS, ...Object.keys(KEPT_BACK)];
        expect(led.filter(to => !told.includes(to))).toEqual([]);
        expect(town.doors.filter(door => !led.includes(door))).toEqual([]);
    });
});

describe('OOT-188: a potion shop', () => {
    it.skipIf(!ARCHIVES.oot).each([
        ['market', 'market_potion_shop', 1],
        ['kakariko_village', 'potion_shop', 2],
    ] as const)('of %s has its own doors, both ways', { timeout: 300_000 }, (town, shop, doors) => {
        const maps = buildAll('oot');
        expect(pinsOf(maps, town).filter(p => p.opensPlace === shop)).toHaveLength(doors);
        expect(pinsOf(maps, shop).flatMap(p => (p.kind === 'exit' ? [p.opensPlace] : []))).toEqual(Array(doors).fill(town));
    });
});

describe('MM-181, MM-198, MM-212: the ways out that are part of an actor', () => {
    it.skipIf(!ARCHIVES.mm).each(Object.entries(ACTOR_WAY))('%s has one, to %s', { timeout: 300_000 }, (id, to) => {
        const ways = pinsOf(buildAll('mm'), id).filter(p => ACTOR_WAY_PINS.includes(p.id));
        expect(ways.map(p => p.opensPlace)).toEqual([to]);
    });
});

describe('MM-198: the emblem that turns the Stone Tower over', () => {
    const OBJ_WTURN = 0x0027;
    const SUN_SWITCH = 0x00b2;
    it.skipIf(!ARCHIVES.mm)('sets the one switch the tower waits for, either way up', () => {
        const base = openArchive(ARCHIVES.mm ?? '');
        const maps = buildAll('mm');
        for (const [id, scene] of [['stone_tower', 'Z2_F40'], ['stone_tower_inverted', 'Z2_F41']] as const) {
            const actors = [...(readSceneData(base, 'mm', scene)?.actors.values() ?? [])].flat();
            const [turner, ...more] = actors.filter(a => (a.id & MM_ACTOR_ID_MASK) === OBJ_WTURN);
            expect(more).toEqual([]);
            const pin = pinsOf(maps, id).find(p => p.id === 'tower_turns');
            const emblem = actors.find(
                a => (a.id & MM_ACTOR_ID_MASK) === SUN_SWITCH && a.x === pin?.world[0] && a.z === pin?.world[2],
            );
            expect(turner?.params, id).toBeGreaterThanOrEqual(0);
            expect((emblem?.params ?? 0) >> 8, id).toBe(turner?.params);
        }
    });
});

/* the spawn each of OoT's entrances puts Link at, by the game's own table (Ship of Harkinian 9.1.2, uncommitted) */
const SOH_SOURCE = process.env['SOH_SOURCE'];
const ootSpawns = (): Map<number, number> =>
    new Map(
        [
            ...fs
                .readFileSync(path.join(SOH_SOURCE ?? '', 'soh/include/tables/entrance_table.h'), 'utf8')
                .matchAll(/0x([0-9A-F]+) \*\/ DEFINE_ENTRANCE\(\w+, \w+, (\d+)/g),
        ].map(m => [Number.parseInt(m[1] ?? '', 16), Number(m[2])]),
    );

/* every room that doors lead to from `room`, itself among them */
function roomsJoinedTo(room: number, { transitionActors }: SceneData): Set<number> {
    const joined = new Set([room]);
    for (const at of joined) {
        for (const { front, back } of transitionActors) {
            if (front === at && back !== null) joined.add(back);
            if (back === at && front !== null) joined.add(front);
        }
    }
    return joined;
}

describe.each(['oot', 'mm'] as const)('OOT-162, MM-163: %s names one place by several ways only where they meet inside', game => {
    const skip = !ARCHIVES[game] || (game === 'oot' && !SOH_SOURCE);
    it.skipIf(skip)('the rooms they arrive in are joined by doors', { timeout: 300_000 }, () => {
        const base = openArchive(ARCHIVES[game] ?? '');
        const specs = game === 'oot' ? OOT_SCENES : MM_SCENES;
        const scenes = new Map(specs.map(s => [s.id, readSceneData(base, game, s.scene)]));
        const spawns = game === 'oot' ? ootSpawns() : undefined;
        const roomOf = (entrance: number, to: SceneData): number | undefined =>
            to.spawns[spawns ? (spawns.get(entrance) ?? -1) : (entrance >> 4) & 0x1f]?.room;
        const maps = buildAll(game);
        const apart: string[] = [];
        let compared = 0;
        for (const { id } of specs) {
            const exits = scenes.get(id)?.exits ?? [];
            const arrivals = new Map<string, Array<{ pin: string; room: number | undefined }>>();
            for (const { id: pin, opensPlace, label, hiddenWhen } of pinsOf(maps, id)) {
                const index = /^(?:hole_)?ex_(\d+)/.exec(pin)?.[1];
                /* the falling tower's legs don't join inside: each of its doors says which way it goes, on its own leg only (OOT-203) */
                if (game === 'oot' && ESCAPE_PLACES.has(id) && ESCAPE_PLACES.has(opensPlace ?? '')) {
                    expect(label, `${id} ${pin}`).toMatch(/^Way (down|back up)$/);
                    expect(hiddenWhen, `${id} ${pin}`).toBeDefined();
                    continue;
                }
                const to = opensPlace === undefined || opensPlace === id ? undefined : scenes.get(opensPlace);
                if (opensPlace === undefined || index === undefined || !to) continue;
                const room = roomOf(exits[Number(index) - 1] ?? -1, to);
                arrivals.set(opensPlace, [...(arrivals.get(opensPlace) ?? []), { pin, room }]);
            }
            for (const [place, ways] of arrivals) {
                const to = scenes.get(place);
                const [first, ...others] = ways;
                if (!to || !first || others.length === 0) continue;
                compared++;
                const joined = first.room === undefined ? new Set<number>() : roomsJoinedTo(first.room, to);
                if (ways.some(w => w.room === undefined || !joined.has(w.room)))
                    apart.push(`${id} to ${place}: ${ways.map(w => `${w.pin} in room ${w.room}`).join(', ')}`);
            }
        }
        expect(apart).toEqual([]);
        expect(compared).toBeGreaterThan(5);
    });
});
