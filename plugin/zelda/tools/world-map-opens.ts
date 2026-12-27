import type { MapLandmark, MapLayer } from '@gameslate/sdk';
import { WORLD_MAP_READ_FLAG } from '../live.js';
import { frameOf, WHOLE_MAP } from './world-map-picture.js';
import type { WorldMapSpec } from './world-map-spec.js';
import { exploredWhen, NO_HEIGHTS, NO_ROOM, WHOLE_MAP_NAME } from './world-map.js';

/*
 * The Whole map declared once for the game, its places opening their own maps, for a core with `sharedLayers`,
 * `opensPlace`, `standsFor` and `viewBox` (core #794). Nothing builds it yet: the sdk the plugin is on drops the four.
 * When they are out, this takes the place of world-map.ts's layer in each place, the types below go for the sdk's own,
 * and `minSdk` rises.
 */

export interface PlacePin extends MapLandmark {
    /** the place whose map its card opens */
    opensPlace: string;
    /** the places it speaks for beside that one, where there are any: the houses, caves and dungeons one goes into there */
    standsFor?: string[];
}

export interface SharedWorldLayer extends Omit<MapLayer, 'landmarks'> {
    landmarks: PlacePin[];
    viewBox: [number, number];
    /** the places it is offered in: those on the picture */
    places: string[];
}

/** The places on the picture that have no spot of their own, each with the place that stands for it. */
export const standIns = (spec: WorldMapSpec): Record<string, string> =>
    Object.fromEntries(placePins(spec).flatMap(pin => (pin.standsFor ?? []).map(id => [id, pin.opensPlace])));

function placePins(spec: WorldMapSpec): PlacePin[] {
    return spec.names.flatMap(({ label, place }, n) => {
        const area = spec.areas.find(a => a.places.includes(place));
        if (!area) return [];
        const [x, y] = area.at;
        const standsFor = area.places.filter(id => id !== place);
        const pin: PlacePin = { id: `place_${n}`, label, kind: 'poi', world: [Math.round(x), 0, Math.round(y)], area: place, opensPlace: place };
        return [standsFor.length > 0 ? { ...pin, standsFor } : pin];
    });
}

/** The layer: its world is the picture itself, a unit to each of its pixels. */
export function sharedWorldLayer(spec: WorldMapSpec, own: Pick<MapLayer, 'headingOffsetDeg' | 'headingSign'>): SharedWorldLayer {
    const [width, height] = spec.picture.size;
    const { scale } = frameOf(spec.picture.size);
    return {
        id: WHOLE_MAP,
        name: WHOLE_MAP_NAME,
        priority: 0,
        rooms: [NO_ROOM],
        yRange: NO_HEIGHTS,
        svg: `maps/${WHOLE_MAP}.svg`,
        viewBox: [width * scale, height * scale],
        affine: [scale, 0, 0, 0, scale, 0],
        headingOffsetDeg: own.headingOffsetDeg,
        headingSign: own.headingSign,
        landmarks: placePins(spec),
        exploredWhen: exploredWhen(spec),
        revealWhen: { flag: WORLD_MAP_READ_FLAG },
        places: spec.areas.flatMap(a => a.places),
    };
}
