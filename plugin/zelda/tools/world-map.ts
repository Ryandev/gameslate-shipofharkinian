import type { AssetOutput, Condition, MapLandmark, SharedLayer } from '@mabelguide/sdk';
import { WORLD_MAP_READ_FLAG } from '../live.js';
import { canvasOf, cellId, WHOLE_MAP } from './world-map-picture.js';
import type { WorldArea, WorldMapSpec } from './world-map-spec.js';

/*
 * The Whole map: one floor the game's places share, with a pin for each place the game's own map marks, which opens
 * that place's map. An older launch wrapper doesn't send what the save says of the world map, and the app takes what it
 * can't tell for explored, so the map then isn't offered at all below "Everything".
 */

export const WHOLE_MAP_NAME = 'Whole map';

type Location = Extract<AssetOutput, { kind: 'location' }>['location'];

const areaOf = (spec: WorldMapSpec, locationId: string): WorldArea | undefined => spec.areas.find(a => a.places.includes(locationId));

export const exploredWhen = (spec: WorldMapSpec): Record<string, Condition> =>
    Object.fromEntries(spec.fog.flatMap(({ ground }, n) => ground.map((g, part) => [cellId(n, part), g.liftedWhen])));

/* one for each spot: it opens the place it is named for, and speaks for the houses, caves and dungeons one goes into
 * there, so Link's mark and Next's are on it. The app holds a pin back by the place it opens, or by its `area` */
function placePins(spec: WorldMapSpec): MapLandmark[] {
    return spec.names.flatMap(({ label, place, opens = place, hiddenWhen }, n) => {
        const area = areaOf(spec, place);
        if (!area) return [];
        const [x, y] = area.at;
        const standsFor = area.places.filter(id => id !== opens);
        return [
            {
                id: `place_${n}`,
                label,
                kind: 'poi',
                world: [Math.round(x), 0, Math.round(y)],
                area: place,
                opensPlace: opens,
                ...(standsFor.length > 0 ? { standsFor } : {}),
                ...(hiddenWhen ? { hiddenWhen } : {}),
            },
        ];
    });
}

/** The Whole map's floor: its world is the picture itself, a unit to each of its pixels. */
export function sharedWorldLayer(spec: WorldMapSpec): SharedLayer {
    const { scale, canvas } = canvasOf(spec.picture.size);
    return {
        id: WHOLE_MAP,
        name: WHOLE_MAP_NAME,
        priority: 0,
        rooms: [],
        svg: `maps/${WHOLE_MAP}.svg`,
        viewBox: canvas,
        affine: [scale, 0, 0, 0, scale, 0],
        /* nobody is drawn on it, so which way they'd face is never asked */
        headingOffsetDeg: 0,
        headingSign: 1,
        landmarks: placePins(spec),
        exploredWhen: exploredWhen(spec),
        revealWhen: { flag: WORLD_MAP_READ_FLAG },
        places: spec.areas.flatMap(a => a.places),
    };
}

/** A place as it is beside the Whole map: its one floor is its Local map, and the save's word says whether it is reached. */
export function besideWorldMap(spec: WorldMapSpec, locationId: string, location: Location): Location {
    const [first, ...others] = location.map?.layers ?? [];
    const area = areaOf(spec, locationId);
    if (!location.map || !first || !area) return location;
    const layers = others.length === 0 ? [{ ...first, name: `${location.name} (Local map)` }] : location.map.layers;
    const reachedWhen = area.reached?.[locationId];
    return { ...location, ...(reachedWhen ? { reachedWhen } : {}), map: { ...location.map, layers } };
}
