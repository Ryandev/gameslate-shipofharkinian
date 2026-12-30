import type { FloorplanDrawingOutput, LocationMetaSchema, MapLandmark, MapLayer } from '@mabelguide/sdk';
import type { z } from 'zod';
import { cellId } from '../../live.js';
import type { ZeldaGame } from '../icons.js';
import type { SceneSpec } from '../data/specs.js';
import { affineMatrix, computeAffine, inBounds, VIEW_H, VIEW_W } from './affine.js';
import type { Affine } from './affine.js';
import { bossPins } from './boss-pins.js';
import { calibrationLandmarks, pickCalibrationTriple } from './calibration.js';
import { foggedDrawing, layerDrawing, shadedDrawing } from './floorplan.js';
import { onClearSpot } from './clear-spot.js';
import { cellRooms, layerFog, pinOnLayer } from './fog.js';
import type { LayerFog } from './fog.js';
import { sceneGeometry } from './geometry.js';
import type { SceneGeom } from './geometry.js';
import type { WayOutPlace } from './exit-pins.js';
import { floorEnds, heightAt, heightsOf } from './heights.js';
import { nameFloors, roomFloors } from './floor-names.js';
import { planLayers, roomsByHeight } from './layers.js';
import type { LayerPlan } from './layers.js';
import { mmEventPins } from './mm-event-pins.js';
import { MM_ALSO_MEANT, MM_STEPS_INSIDE, mmStepPins, onTheGravestone, wayBackUnmarked } from './mm-step-pins.js';
import { meantByStep, wayThrough } from './next-marks.js';
import { mmItemPins } from './mm-item-pins.js';
import { isWalkedExit, mmExitPins, mmGibdoPins, mmHeartPieces, mmPortalPins, mmActorWayPins } from './mm-pins.js';
import { mmGivenHearts } from './mm-given-hearts.js';
import { roomOf } from './floors.js';
import type { Triangle } from './floors.js';
import { holePins } from './grotto-holes.js';
import { ootGivenHearts, ootHiddenTokens } from './oot-given-pins.js';
import { ootExitPins, ootHeartPieces } from './oot-pins.js';
import { navInCells, sceneCrossings, sceneNavs } from './nav.js';
import { OOT_ALSO_MEANT, OOT_STEPS_INSIDE, ootStepPins, rollingGoron } from './oot-step-pins.js';
import { ootGoalPins, ootKeyPins, ootPrizePins, ootSideQuestPins } from './oot-spawn-pins.js';
import type { LayerNav, PlacedCrossing } from './nav.js';
import { ownExitLabel, ownExitWays } from './own-exits.js';
import { PIN_MARGIN, roomPins } from './room-pins.js';
import { MASTER_QUEST, MASTER_QUEST_DUNGEONS } from '../../../ship-of-harkinian/catalogue/master-quest.js';
import { roomThings } from './room-things.js';
import { getSceneNumber } from './scene-numbers.js';
import { standInRooms } from './scene-data.js';
import type { SceneData } from './scene-data.js';

/* One location's map: each layer's floorplan, and the location entry that places them. */

type LocationMeta = z.infer<typeof LocationMetaSchema>;

const HYSTERESIS_MS = 500;
/* Zelda's yaw 0 faces +z, which the map draws downward */
const HEADING_OFFSET_DEG = 180;
const HEADING_SIGN = -1;

/** One layer: its plan, how it frames the world, its manifest entry and its floorplan. */
export interface BuiltLayer {
    plan: LayerPlan;
    affine: Affine;
    layer: MapLayer;
    drawing: FloorplanDrawingOutput;
    /** where the player can walk on it, room to room */
    nav: LayerNav;
    /** the rooms it hides until they are entered; undefined where the game keeps none */
    fog: LayerFog | undefined;
}

export interface LocationMap {
    location: LocationMeta;
    layers: BuiltLayer[];
}

/**
 * The layer a pin goes on: of the layers whose canvas shows it, the first (in priority order)
 * whose height band holds it, else the first; none when no layer's canvas shows it (a grotto's
 * exit lies in another grotto's frame).
 */
export function layerForPin(
    layers: readonly BuiltLayer[],
    [x, y, z]: MapLandmark['world'],
): BuiltLayer | undefined {
    const showing = layers.filter(l => inBounds(l.affine, x, z, PIN_MARGIN));
    const holds = (r: [number, number]) => r[0] <= y && y <= r[1];
    return showing.find(l => holds(l.plan.yRange)) ?? showing[0];
}

interface Ctx {
    game: ZeldaGame;
    spec: SceneSpec;
    data: SceneData;
    scene: SceneGeom;
    sceneAffine: Affine;
    refY: number;
    sceneNum: number;
    /** rooms the scene lists that no one can be in */
    standIns: ReadonlySet<number>;
    crossings: PlacedCrossing[];
}

/* a floor's end is followed in steps of this share of the grid's square */
const STRETCH_OF_GRID = 0.25;

/* a layer's drawing with its floors' heights: each room by itself, naming its cell, where the map
 * hides rooms; otherwise as one, so no line crosses a doorway. As it is for a layer all under water. */
function withHeights(
    { scene }: Ctx,
    plan: LayerPlan,
    { affine, flat, hidesRooms }: { affine: Affine; flat: FloorplanDrawingOutput; hidesRooms: boolean },
): FloorplanDrawingOutput {
    const stretch = scene.grid * STRETCH_OF_GRID;
    const of = (tris: ReadonlyMap<number, readonly Triangle[]>, rooms: readonly number[]) => [
        ...new Set(rooms.flatMap(r => tris.get(r) ?? [])),
    ];
    const groups = (hidesRooms ? plan.rooms.map(r => [r]) : [plan.rooms]).map(rooms => ({
        ...(hidesRooms ? { cell: cellId(rooms) } : {}),
        floors: of(scene.floors.byRoom, rooms),
        beds: of(scene.floors.submerged, rooms),
    }));
    if (groups.every(g => g.floors.length === 0)) return flat;
    return shadedDrawing(affine, flat, {
        heights: heightsOf(affine, groups, stretch),
        edges: groups.map(({ floors, beds, ...cell }) => ({ ...cell, ends: floorEnds([...floors, ...beds], stretch) })),
    });
}

/* the room files are the plain game's: what stands in a dungeon Master Quest lays out anew isn't there then */
const isLaidOutAnew = ({ game, spec }: Ctx) => game === 'oot' && MASTER_QUEST_DUNGEONS.some(id => id === spec.id);

function buildLayer(ctx: Ctx, plan: LayerPlan, priority: number, nav: LayerNav): BuiltLayer {
    const affine = plan.ownAffine ?? ctx.sceneAffine;
    const loopsOf = (r: number) => ctx.scene.rooms.get(r)?.loops ?? [];
    const inLayer = new Set(plan.rooms);
    const ghosts = plan.ownAffine ? [] : [...ctx.scene.rooms.keys()].filter(r => !inLayer.has(r) && !ctx.standIns.has(r));
    const fog = layerFog(ctx, ctx.scene, plan.rooms);
    const flat = fog
        ? foggedDrawing(affine, fog.shapes)
        : layerDrawing({
              affine,
              waterLoops: plan.ownAffine
                  ? plan.rooms.flatMap(r => ctx.scene.roomWater.get(r)?.loops ?? [])
                  : ctx.scene.waterLoops,
              ghostRooms: ghosts.map(loopsOf),
              rooms: plan.rooms.map(loopsOf),
          });
    const drawing = withHeights(ctx, plan, { affine, flat, hidesRooms: fog !== undefined });
    const triple = pickCalibrationTriple({
        affine,
        layerRooms: plan.rooms,
        rooms: [...ctx.scene.rooms],
        refY: ctx.refY,
    });
    const pins = roomPins({
        game: ctx.game,
        sceneKey: ctx.spec.scene,
        sceneNum: ctx.sceneNum,
        actors: ctx.data.actors,
        otherSetupActors: ctx.data.otherSetupActors,
        rooms: plan.rooms,
        hidesRooms: fog !== undefined,
        inBounds: (wx, wz, margin) => inBounds(affine, wx, wz, margin),
    });
    const things = roomThings(
        { game: ctx.game, sceneNum: ctx.sceneNum, sceneKey: ctx.spec.scene, doors: ctx.data.transitionActors },
        ctx.data.actors,
        { rooms: plan.rooms, ...(isLaidOutAnew(ctx) ? { when: { not: MASTER_QUEST } } : {}) },
    );
    const layer: MapLayer = {
        id: plan.id,
        name: plan.name,
        priority,
        rooms: plan.rooms,
        yRange: plan.yRange,
        svg: `maps/${plan.id}.svg`,
        affine: affineMatrix(affine),
        headingOffsetDeg: HEADING_OFFSET_DEG,
        headingSign: HEADING_SIGN,
        landmarks: [...calibrationLandmarks(triple), ...pins.map(p => pinOnLayer(p, fog))],
        ...(fog ? { exploredWhen: fog.exploredWhen } : {}),
        ...(things.length > 0 ? { things } : {}),
    };
    return { plan, layer, drawing, affine, nav: fog ? navInCells(nav) : nav, fog };
}

/* the scene's boss, exits and Pieces of Heart lying in the open */
function sceneWidePins(ctx: Ctx, layers: readonly BuiltLayer[]): MapLandmark[] {
    const { game, spec, sceneNum, data } = ctx;
    const plans = layers.map(l => l.plan);
    const ownLabel = ownExitLabel({ game, sceneKey: spec.scene }, data, plans);
    const rooms = { vertices: data.roomVertices, doors: data.transitionActors };
    const boss = bossPins({ game, locationId: spec.id, sceneNum, actors: data.actors });
    return game === 'mm'
        ? [
              ...boss,
              ...mmExitPins(data.collision, data.exits, {
                  rooms,
                  walked: exit => isWalkedExit(spec.scene, exit),
                  ownLabel: (entrance, at) => ownLabel(entrance, layerOf(ctx, layers, at)?.plan),
              }),
              ...mmPortalPins(data.exits, data.actors),
              ...mmActorWayPins(spec.id, data.actors),
              ...mmGibdoPins(sceneNum, data.actors),
              ...mmHeartPieces(sceneNum, data.actors),
          ]
        : [
              ...boss,
              ...ootExitPins(data.collision, data.exits, { placeId: spec.id, rooms }),
              ...ootHeartPieces(sceneNum, [data.actors, data.otherSetupActors]),
          ];
}

/* every setup of the place Link plays in, the one a temple's win brings with them */
const setupsOf = ({ game, data }: Ctx) =>
    game === 'mm'
        ? [data.actors, ...(data.wonActors ? [data.wonActors] : [])]
        : [data.actors, data.otherSetupActors];

/* holes in the ground, keys no chest in a room's list holds, who gives a prize and where a step ends: each is in the
 * room that lists it */
function roomBoundPins(ctx: Ctx): MapLandmark[] {
    const { game, spec, sceneNum, data } = ctx;
    const setups = setupsOf(ctx);
    const holes = holePins({ game, exits: data.exits, setups });
    return game === 'mm'
        ? [...holes, ...mmEventPins(spec.id, { actors: data.actors, walks: data.walks }), ...mmStepPins(spec.id, data)]
        : [
              ...holes,
              ...ootKeyPins(sceneNum, setups),
              ...ootPrizePins(setups),
              ...ootGoalPins(setups),
              ...ootStepPins(spec.id, data),
              ...rollingGoron(spec.id, data),
              ...ootSideQuestPins(sceneNum, setups),
          ];
}

/* the layers a scene-wide pin may go on: its room's where every room has a map of its own; else those
 * that draw the rooms it is in, whatever its height (a way out can hang over the floor below, a target
 * as high as the floor above); else all */
function layersFor({ data }: Ctx, layers: readonly BuiltLayer[], { cell, world }: WayOutPlace): readonly BuiltLayer[] {
    if (layers.every(l => l.plan.ownAffine !== undefined)) {
        const [x, y, z] = world;
        const at = { x, y, z };
        const room = roomOf([at, at, at], data.roomBoxes);
        return room === undefined ? layers : layers.filter(l => l.plan.rooms.includes(room));
    }
    if (cell === undefined) return layers;
    const rooms = cellRooms(cell);
    const drawing = layers.filter(l => rooms.some(r => l.plan.rooms.includes(r)));
    return drawing.length > 0 ? drawing : layers;
}

/* the one of those its height falls in */
const layerOf = (ctx: Ctx, layers: readonly BuiltLayer[], at: WayOutPlace): BuiltLayer | undefined =>
    layerForPin(layersFor(ctx, layers, at), at.world);

/* what somebody gives, whose own pin is already where they stand, and what lies where something else may be marked */
function besidePins(ctx: Ctx): MapLandmark[] {
    const { game, spec, sceneNum, data } = ctx;
    const setups = setupsOf(ctx);
    return game === 'mm'
        ? [...mmItemPins(sceneNum, data.actors), ...mmGivenHearts(spec.id, setups)]
        : [...ootHiddenTokens(setups), ...ootGivenHearts(spec.id, setups)];
}

/* a step up or down is still the same floor */
const SAME_FLOOR = 40;

/* whether a layer has ground at a height, the bed of its water too */
function floorOn({ scene }: Ctx, { plan }: BuiltLayer): (world: MapLandmark['world']) => boolean {
    const ground = plan.rooms.flatMap(r => [...(scene.floors.byRoom.get(r) ?? []), ...(scene.floors.submerged.get(r) ?? [])]);
    return ([x, y, z]) =>
        ground.some(t => {
            const height = heightAt(t, x, z);
            return height !== undefined && Math.abs(height - y) <= SAME_FLOOR;
        });
}

function placeSceneWidePins(ctx: Ctx, layers: readonly BuiltLayer[]): void {
    for (const pin of [...sceneWidePins(ctx, layers), ...roomBoundPins(ctx)]) {
        const on = layerOf(ctx, layers, pin);
        on?.layer.landmarks.push(pinOnLayer(pin, on.fog));
    }
    for (const pin of besidePins(ctx)) {
        const on = layerOf(ctx, layers, pin);
        if (!on) continue;
        const beside = onClearSpot(pin, { affine: on.affine, marks: on.layer.landmarks, margin: PIN_MARGIN, hasFloor: floorOn(ctx, on) });
        on.layer.landmarks.push(pinOnLayer(beside, on.fog));
    }
}

/* every way between two of the scene's rooms: its doors', and its exits' that lead back into it */
function waysBetweenRooms(ctx: Omit<Ctx, 'crossings'>): PlacedCrossing[] {
    const { game, sceneNum, spec, data, scene } = ctx;
    const doors = { game, sceneNum, sceneKey: spec.scene, doors: data.transitionActors };
    const floorHeights = (r: number) => (scene.floors.byRoom.get(r) ?? []).flatMap(t => t.map(p => p.y));
    const inside = { ...data, floorHeights };
    return [...sceneCrossings(doors, inside), ...ownExitWays(doors, data)];
}

/* the scene's layers, named by the game's own floors where its map numbers them */
function namedLayers({ game, spec, data, scene }: Omit<Ctx, 'crossings'>, byExtent: SceneGeom): LayerPlan[] {
    const plans = planLayers(spec.id, byExtent, r => scene.rooms.get(r)?.ownMedY);
    if (plans.length < 2) return plans;
    const place = { game, locId: spec.id, sceneKey: spec.scene };
    const floors = roomFloors(place, data.mapRooms, r => scene.rooms.get(r)?.medY);
    return floors ? nameFloors(plans, floors) : plans;
}

/* a floor's pins, those that stand for what a step names marked with it */
function markedForSteps({ game, spec, data }: Ctx, pins: readonly MapLandmark[]): MapLandmark[] {
    if (game === 'oot') return wayThrough(OOT_STEPS_INSIDE, spec.id, meantByStep(OOT_ALSO_MEANT, spec.id, pins));
    const meant = meantByStep(MM_ALSO_MEANT, spec.id, onTheGravestone(spec.id, pins, data.actors));
    return wayThrough(MM_STEPS_INSIDE, spec.id, wayBackUnmarked(spec.id, meant));
}

/** Undefined when the scene has no floor to draw. */
export function buildLocationMap(
    game: ZeldaGame,
    spec: SceneSpec,
    data: SceneData,
): LocationMap | undefined {
    const allRooms = [...data.actors.keys()];
    const scene = sceneGeometry(
        data.collision,
        { boxes: data.roomBoxes, vertices: data.roomVertices },
        allRooms,
    );
    if (!scene) return undefined;
    const byExtent = sceneGeometry(data.collision, { boxes: data.roomBoxes, vertices: new Map() }, allRooms) ?? scene;
    const lowest = roomsByHeight(scene)[0];
    const sceneNum = getSceneNumber(game, spec);
    const standIns = standInRooms(spec.scene);
    const base = {
        game,
        spec,
        data,
        scene,
        sceneAffine: computeAffine(scene.bounds),
        refY: lowest ? lowest[1].medY : 0,
        sceneNum,
        standIns,
    };
    const ctx: Ctx = { ...base, crossings: waysBetweenRooms(base) };
    /* off their floor only once the floors are planned, so no other room moves to another */
    const plans = namedLayers(base, byExtent).map(p => ({ ...p, rooms: p.rooms.filter(r => !standIns.has(r)) }));
    const navs = sceneNavs(scene.rooms, plans, ctx.crossings);
    const layers = plans.map((plan, i) => {
        const nav = navs[i];
        if (!nav) throw new Error(`no walk graph for ${plan.id}`);
        return buildLayer(ctx, plan, i + 1, nav);
    });
    placeSceneWidePins(ctx, layers);
    for (const { layer } of layers) layer.landmarks = markedForSteps(ctx, layer.landmarks);
    const location: LocationMeta = {
        name: spec.name,
        act: spec.act,
        map: {
            viewBox: [VIEW_W, VIEW_H],
            hysteresisMs: HYSTERESIS_MS,
            layers: layers.map(l => l.layer),
        },
    };
    if (spec.objectives?.length) location.objectives = spec.objectives;
    return { location, layers };
}
