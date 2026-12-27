import type { AssetOutput, Condition, MapLandmark, MapLayer } from '@gameslate/sdk';
import { WORLD_MAP_READ_FLAG } from '../live.js';
import { cellId, frameOf, WHOLE_MAP } from './world-map-picture.js';
import type { PictureBox, Spot, WorldArea, WorldMapSpec } from './world-map-spec.js';

/*
 * The Whole map as each place of the game carries it: one drawing (world-map-picture.ts), and where this place lies
 * on it, so Link's arrow is where he is. An older launch wrapper doesn't send what the save says of the world map, and
 * the app takes what it can't tell for explored, so the map then isn't offered at all below "Everything".
 */

export const WHOLE_MAP_NAME = 'Whole map';
/* a place too small for the picture lies in this many of its pixels round its spot */
const SPOT_PX = 1;
/* what a place's own map fills of its canvas, about its middle (affine.ts) */
const FILLED = { w: 840, h: 790, u: 500, v: 495 };
/** a room no place has: the live people and enemies near Link are drawn on their own floor, not heaped on this */
export const NO_ROOM = 9999;

type Location = Extract<AssetOutput, { kind: 'location' }>['location'];

export const areaOf = (spec: WorldMapSpec, locationId: string): WorldArea | undefined =>
    spec.areas.find(a => a.places.includes(locationId));

export const exploredWhen = (spec: WorldMapSpec): Record<string, Condition> =>
    Object.fromEntries(spec.fog.flatMap(({ ground }, n) => ground.map((g, part) => [cellId(n, part), g.liftedWhen])));

/* where a place lies on the canvas: over the part of the picture it is walked in, else at its area's spot */
function placeAffine(spec: WorldMapSpec, area: WorldArea, locationId: string, own: MapLayer['affine']): MapLayer['affine'] {
    const [x, y] = area.at;
    const walked = area.places[0] === locationId ? area.walked : undefined;
    const [left, top, w, h]: PictureBox = walked ?? [x - SPOT_PX / 2, y - SPOT_PX / 2, SPOT_PX, SPOT_PX];
    const frame = frameOf(spec.picture.size);
    const [across, down] = [(w * frame.scale) / FILLED.w, (h * frame.scale) / FILLED.h];
    const [scaleX, , tx, , scaleZ, ty] = own;
    return [
        scaleX * across, 0, frame.u(left + w / 2) + (tx - FILLED.u) * across,
        0, scaleZ * down, frame.v(top + h / 2) + (ty - FILLED.v) * down,
    ];
}

/* where a spot of the picture is in the world of the place whose layer this is */
function worldOf(spec: WorldMapSpec, affine: MapLayer['affine']): (spot: Spot) => MapLandmark['world'] {
    const [sx, , tx, , sz, ty] = affine;
    const frame = frameOf(spec.picture.size);
    return ([x, y]) => [Math.round((frame.u(x) - tx) / sx), 0, Math.round((frame.v(y) - ty) / sz)];
}

/** The Whole map as one place carries it, or undefined for a place that is nowhere on it (a grotto, the Moon). */
export function worldLayer(spec: WorldMapSpec, locationId: string, own: MapLayer, nameOf: (id: string) => string): MapLayer | undefined {
    const area = areaOf(spec, locationId);
    if (!area) return undefined;
    const affine = placeAffine(spec, area, locationId, own.affine);
    const at = worldOf(spec, affine);
    /* one for each pin a step names: the app draws the one Next is, and "?" for a place not reached */
    const goals = spec.goals.flatMap((goal, n): MapLandmark[] => {
        const place = areaOf(spec, goal.locationId);
        return place ? [{ id: `goal_${n}`, label: nameOf(goal.locationId), world: at(place.at), kind: 'poi', goal }] : [];
    });
    return {
        id: WHOLE_MAP,
        name: WHOLE_MAP_NAME,
        priority: 0,
        rooms: [NO_ROOM],
        svg: `maps/${WHOLE_MAP}.svg`,
        affine,
        headingOffsetDeg: own.headingOffsetDeg,
        headingSign: own.headingSign,
        landmarks: goals,
        placeNames: spec.names.flatMap(({ label, place }) => {
            const named = areaOf(spec, place);
            return named ? [{ label, world: at(named.at), area: place }] : [];
        }),
        exploredWhen: exploredWhen(spec),
        revealWhen: { flag: WORLD_MAP_READ_FLAG },
    };
}

/** A place with the Whole map beside its own, which is then its Local map, and with the save's word for having been there. */
export function withWorldLayer(spec: WorldMapSpec, locationId: string, location: Location, nameOf: (id: string) => string): Location {
    const [first, ...others] = location.map?.layers ?? [];
    const world = first && worldLayer(spec, locationId, first, nameOf);
    if (!location.map || !first || !world) return location;
    const own = others.length === 0 ? [{ ...first, name: `${location.name} (Local map)` }] : [first, ...others];
    const reachedWhen = areaOf(spec, locationId)?.reached?.[locationId];
    return { ...location, ...(reachedWhen ? { reachedWhen } : {}), map: { ...location.map, layers: [...own, world] } };
}
