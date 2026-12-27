import { afterAll, describe, expect, it } from 'vitest';
import { MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import type { ZeldaGame } from '../icons.js';
import { ARCHIVES, closeArchives, openArchive } from './archive-files.js';
import { waysOutByExit } from './exit-pins.js';
import { GROTTOS_LOCATION } from './layers.js';
import { buildLocationMap } from './location.js';
import type { LocationMap } from './location.js';
import { MM_ENTRANCE_SCENE_NAMES } from './mm-pins.js';
import { OWN_ENTRANCE_SCENE } from './own-exits.js';
import { readSceneData } from './scene-data.js';
import type { SceneData } from './scene-data.js';

/*
 * Every way between two of our floors, held to the doors in the player's own archives (gated on
 * ZELDA_MM_O2R / ZELDA_OOT_O2R): the scene's list of doors is read as it is, not through the door
 * rules, so one they drop fails here. Room numbers are ids (they commit); places stay on the PC.
 */

afterAll(closeArchives);

interface Place {
    id: string;
    data: SceneData;
    map: LocationMap;
}

interface FloorLink {
    from: number;
    to: number;
    kind: string;
    /** the middle of its opening */
    at: [number, number];
    label: string | undefined;
}

function places(game: ZeldaGame): Place[] {
    const file = ARCHIVES[game];
    if (!file) throw new Error(`no archive for ${game}`);
    const archive = openArchive(file);
    return (game === 'mm' ? MM_SCENES : OOT_SCENES).flatMap(spec => {
        const data = spec.id === GROTTOS_LOCATION ? undefined : readSceneData(archive, game, spec.scene);
        const map = data && buildLocationMap(game, spec, data);
        return map && map.layers.length > 1 ? [{ id: spec.id, data, map }] : [];
    });
}

/* the map's links that name another floor */
function floorLinks({ map }: Place): FloorLink[] {
    const rooms = new Map(map.layers.map(l => [l.layer.id, l.nav.rooms]));
    return map.layers.flatMap(l =>
        l.nav.graph.links.flatMap(k => {
            const from = l.nav.rooms[k.from];
            const to = k.toLayer && rooms.get(k.toLayer)?.[k.to];
            if (from === undefined || typeof to !== 'number') return [];
            const at: [number, number] = [(k.a[0] + k.b[0]) / 2, (k.a[1] + k.b[1]) / 2];
            return [{ from, to, kind: k.kind, at, label: k.requiresLabel }];
        }),
    );
}

/* the holes between two rooms of one floor that wait for something */
const coveredWithinFloors = ({ map }: Place): string[] =>
    map.layers.flatMap(l =>
        l.nav.graph.links
            .filter(k => k.kind === 'drop' && k.toLayer === undefined && k.requiresLabel !== undefined)
            .map(k => `${l.nav.rooms[k.from]} to ${l.nav.rooms[k.to]}: ${k.requiresLabel}`),
    );

const NEAR = 1;
const near = (at: readonly [number, number], d: { x: number; z: number }) => Math.hypot(at[0] - d.x, at[1] - d.z) <= NEAR;

/**
 * Each side of each door in the scene that leads to a room on another floor, with no link there:
 * "<from> to <to>". A staircase (MM) stands within one room and leads to another's.
 */
function missingWays({ data, map }: Place, links: readonly FloorLink[]): { oneWay: string[]; noFloor: string[] } {
    const layerOf = new Map(map.layers.flatMap(l => l.plan.rooms.map(r => [r, l.layer.id] as const)));
    const drawn = new Set(map.layers.flatMap(l => l.nav.rooms));
    const out = { oneWay: [] as string[], noFloor: [] as string[] };
    for (const door of data.transitionActors) {
        const { front, back } = door;
        if (front === null || back === null || layerOf.get(front) === layerOf.get(back)) continue;
        for (const [from, to] of [[front, back], [back, front]] as const) {
            if (!drawn.has(from) || !drawn.has(to)) out.noFloor.push(`${from} to ${to}`);
            else if (!links.some(l => l.from === from && l.to === to && near(l.at, door))) out.oneWay.push(`${from} to ${to}`);
        }
    }
    return out;
}

/* a staircase's link starts at one and ends at another: every staircase between floors has one */
const SPIRAL = 0x0100;
const spiralsWithoutLink = ({ data, map }: Place, links: readonly FloorLink[]) => {
    const layerOf = new Map(map.layers.flatMap(l => l.plan.rooms.map(r => [r, l.layer.id] as const)));
    return data.transitionActors.filter(d => {
        const dest = (d.id & 0x1fff) === SPIRAL ? data.transitionActors[d.params >> 10] : undefined;
        if (!dest || d.front === null || dest.front === null) return false;
        if (layerOf.get(d.front) === layerOf.get(dest.front)) return false;
        return !links.some(l => l.from === d.front && l.to === dest.front && l.kind === 'teleport' && near(l.at, d));
    });
};

const TIMEOUT_MS = 120_000;
const labelled = (links: readonly FloorLink[]) =>
    links
        .filter(l => l.label !== undefined || !['door', 'walk'].includes(l.kind))
        .map(l => `${l.from} to ${l.to}: ${l.kind}${l.label === undefined ? '' : `, ${l.label}`}`)
        .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

function audit(game: ZeldaGame) {
    const all = places(game).map(p => ({ p, links: floorLinks(p) }));
    const keep = <T>(of: (a: (typeof all)[number]) => T[]) =>
        Object.fromEntries(all.map(a => [a.p.id, of(a)] as const).filter(([, list]) => list.length > 0));
    return {
        all,
        oneWay: keep(a => missingWays(a.p, a.links).oneWay),
        noFloor: keep(a => missingWays(a.p, a.links).noFloor),
        spirals: keep(a => spiralsWithoutLink(a.p, a.links)),
        needs: keep(a => labelled(a.links)),
    };
}

describe.skipIf(!ARCHIVES.mm)("MM-70: Majora's Mask's ways between floors", () => {
    it('links every door between floors both ways, but those listed', { timeout: TIMEOUT_MS }, () => {
        const { all, oneWay, noFloor, spirals, needs } = audit('mm');
        expect(all.length).toBeGreaterThan(5);
        expect(oneWay).toEqual({
            /* five holes in the main room's ceiling, with nothing to climb: the stairs go back up */
            woodfall_temple: Array.from({ length: 5 }, () => '1 to 10'),
            /* a boss's door never opens from its far side, nor a barred one from its back (Snowhead's
             * second door between 4 and 12) */
            snowhead_temple: ['12 to 4', '13 to 4'],
            stone_tower_temple: ['4 to 2', '10 to 9'],
            stone_tower_temple_inverted: ['10 to 8'],
        });
        expect(noFloor).toEqual({ pirates_fortress_interior: ['14 to 12', '12 to 14'] });
        expect(spirals).toEqual({});
        expect(needs).toEqual({
            woodfall_temple: [
                '1 to 3: door, a small key',
                '1 to 10: teleport',
                '3 to 1: door, a small key',
                '3 to 9: teleport',
                '6 to 5: door, everything in the room beaten',
                '9 to 3: teleport',
                '10 to 1: drop',
                '10 to 1: drop',
                '10 to 1: drop',
                '10 to 1: drop',
                '10 to 1: drop',
                '10 to 1: teleport',
            ],
            snowhead_temple: [
                '4 to 10: door, a small key',
                '4 to 13: door, the boss key',
                '10 to 4: door, a small key',
                '10 to 11: teleport',
                '11 to 10: teleport',
                '12 to 4: door, everything in the room beaten',
            ],
            /* the front hall both ways, and the two holes in the roof, down only */
            ancient_castle_of_ikana: [
                '0 to 1: teleport',
                '0 to 1: teleport, the cracked floor over it broken',
                '0 to 3: teleport, the switch that opens it',
                '1 to 0: teleport',
                '6 to 8: teleport',
                '7 to 9: teleport',
                '8 to 6: teleport',
                '9 to 7: teleport',
            ],
            stone_tower_temple: [
                '2 to 4: drop, the cracked floor over it broken',
                '2 to 4: teleport',
                '4 to 2: teleport',
            ],
            stone_tower_temple_inverted: [
                '1 to 8: door, the switch that opens it',
                '8 to 10: door, the boss key',
                '11 to 3: door, everything in the room beaten',
            ],
            moon_link_trial: ['3 to 7: door, everything in the room beaten'],
        });
    });

    /* a way out into its own scene is told by the entrance scene's number: a place with one that isn't
     * listed would lose its ways */
    it('knows every place of several floors with a way out back into itself', { timeout: TIMEOUT_MS }, () => {
        /* "Stone Tower Temple (Inverted)" and "Inverted Stone Tower Temple" are one place */
        const words = (name = '') => (name.match(/\w+/g) ?? []).sort((a, b) => a.localeCompare(b)).join(' ');
        const specs = new Map(MM_SCENES.map(s => [s.id, s]));
        const own = places('mm').flatMap(({ id, data }) => {
            const spec = specs.get(id);
            const leads = waysOutByExit(data.collision).map(([exit]) => (data.exits[exit - 1] ?? 0) >> 9);
            const back = leads.find(scene => words(MM_ENTRANCE_SCENE_NAMES[scene]) === words(spec?.name));
            return spec && back !== undefined ? [[spec.scene, back]] : [];
        });
        expect(Object.fromEntries(own)).toEqual(OWN_ENTRANCE_SCENE);
    });
});

describe.skipIf(!ARCHIVES.oot)("OOT-59: Ocarina of Time's ways between floors", () => {
    it('links every door between floors both ways, but those listed', { timeout: TIMEOUT_MS }, () => {
        const { all, oneWay, noFloor, needs } = audit('oot');
        expect(all.length).toBeGreaterThan(5);
        expect(oneWay).toEqual({
            /* the twisted corridor's end, and the pillar's shaft: nothing to climb */
            forest_temple: ['21 to 19'],
            fire_temple: ['2 to 10'],
            /* the lift lets itself down once, and stays */
            spirit_temple: ['5 to 25'],
            ganons_tower: ['8 to 5'],
        });
        expect(noFloor).toEqual({});
        expect(needs).toEqual({
            deku_tree: ['0 to 3: drop, the web over it broken', '3 to 0: walk, the web over it broken'],
            dodongos_cavern: [
                '0 to 2: door, the switch that opens it',
                '3 to 10: door, the switch that opens it',
                '3 to 12: door, the switch that opens it',
                '15 to 2: door, everything in the room beaten',
            ],
            jabu_jabu: ['6 to 3: door, the switch that opens it'],
            forest_temple: [
                '2 to 17: lift, the lift working',
                '6 to 12: door, the switch that opens it',
                '6 to 13: door, the switch that opens it',
                '11 to 19: door, a small key',
                '13 to 20: door, a small key',
                '14 to 20: door, a small key',
                '17 to 2: lift, the lift working',
                '19 to 11: door, a small key',
                '19 to 21: drop',
                '20 to 13: door, a small key',
                '20 to 14: door, a small key',
            ],
            fire_temple: [
                '4 to 21: door, a small key',
                '5 to 6: door, a small key',
                '6 to 5: door, a small key',
                '6 to 16: door, a small key',
                '10 to 2: drop, the pillar over it knocked down',
                '16 to 6: door, a small key',
                '21 to 4: door, a small key',
            ],
            water_temple: ['0 to 12: door, a small key', '12 to 0: door, a small key'],
            spirit_temple: [
                '0 to 6: lift, the lift working',
                '0 to 15: door, a small key',
                '1 to 4: door, a small key',
                '4 to 1: door, a small key',
                '6 to 0: lift, the lift working',
                '15 to 0: door, a small key',
                '17 to 23: door, a small key',
                '23 to 17: door, a small key',
                '25 to 5: drop, the lift working',
            ],
            shadow_temple: [
                '5 to 8: door, a small key',
                '6 to 21: drop',
                '7 to 5: door, everything in the room beaten',
                '8 to 5: door, a small key',
            ],
            gerudo_training_ground: ['1 to 2: door, the switch that opens it', '5 to 4: door, the switch that opens it'],
            ganons_tower: ['4 to 5: door, everything in the room beaten', '5 to 8: door, the boss key'],
        });
    });

    it('has a hole within a floor wait for what covers it too', { timeout: TIMEOUT_MS }, () => {
        const covered = places('oot').map(p => [p.id, coveredWithinFloors(p)] as const);
        expect(Object.fromEntries(covered.filter(([, holes]) => holes.length > 0))).toEqual({
            deku_tree: ['3 to 9: the web over it broken'],
            fire_temple: ['5 to 4: the cracked floor over it broken'],
            water_temple: ['7 to 21: the Song of Time played to move the block'],
        });
    });
});
