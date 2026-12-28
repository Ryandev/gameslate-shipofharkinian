import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { PIECES_OF_HEART } from '../../../2ship2harkinian/hearts.js';
import { MM_SCENES } from '../data/mm-scenes.js';
import { O2rArchive } from '../o2r.js';
import { MARK_GAP } from './clear-spot.js';
import { rooftopScene } from './fixture-scene.js';
import { buildLocationMap } from './location.js';
import { GIVEN_HEARTS, mmGivenHearts, NO_ONE_PLACE } from './mm-given-hearts.js';
import type { ActorSpawn } from './scene-commands.js';
import { readSceneData } from './scene-data.js';

/* MM-160: a Piece of Heart somebody gives is marked where they stand. */

const spawn = (id: number, params: number, x = 0): ActorSpawn => ({ id, x, y: 5, z: 7, rotX: 0, rotZ: 0, params });

/* who gives each, by the actor's id and params in the scene's own list: a wrong id or a wrong one of
 * several fails here. `not` is another with that id there who gives nothing. */
const GIVERS: Record<string, { is: readonly [id: number, params: number]; not?: number }> = {
    heart_postbox: { is: [0x1f2, 0] },
    heart_keaton: { is: [0x171, 0x500] },
    heart_bank: { is: [0x177, 0xff] },
    heart_rosa_sisters: { is: [0x27b, 0x7e02] },
    heart_postman: { is: [0x1d5, 0] },
    heart_swordsman: { is: [0x1ef, 0], not: 0xff01 },
    heart_honey_and_darling: { is: [0x0b5, 0] },
    heart_town_shooting_gallery: { is: [0x11d, 0xff01] },
    heart_treasure_chest_shop: { is: [0x1c1, 0] },
    heart_mayor: { is: [0x26f, 0] },
    heart_grandma_short: { is: [0x243, 0] },
    heart_grandma_long: { is: [0x243, 0] },
    heart_toilet_hand: { is: [0x27d, 0] },
    heart_deku_playground: { is: [0x1c9, 0x6ff] },
    heart_scrub_grotto: { is: [0x24c, 0x23] },
    heart_swamp_shooting_gallery: { is: [0x11d, 0xf] },
    heart_pictograph_contest: { is: [0x1c5, 0] },
    heart_boat_archery: { is: [0x168, 0] },
    heart_frog_choir: { is: [0x022, 0xf0], not: 0xf1 },
    heart_fisherman: { is: [0x292, 0] },
    heart_marine_lab: { is: [0x1f1, 0], not: 1 },
    heart_seahorses: { is: [0x205, 0x2001] },
    heart_beavers: { is: [0x18d, 0x0ff], not: 0x6ff },
    heart_evan: { is: [0x241, 0xfe0f] },
    heart_dog_races: { is: [0x117, 0x81ff] },
    heart_ghost_hut: { is: [0x1de, 0] },
};

/* the rows named by what to do, whose marks say only where */
const BY_PLACE: Readonly<Record<string, string>> = {
    heart_keaton: 'Moving grass',
    heart_postman: 'Post Office',
    heart_mayor: "Mayor's office",
    heart_grandma_short: "Grandmother's room",
    heart_grandma_long: "Grandmother's room",
    heart_toilet_hand: 'Inn restroom',
    heart_frog_choir: 'Village pond',
    heart_fisherman: "Fisherman's island",
    heart_marine_lab: 'Laboratory tank',
    heart_seahorses: 'Pinnacle Rock',
    heart_evan: "Evan's room",
};

describe('MM-160: the Pieces of Heart somebody gives', () => {
    it('marks every one of the 52, but the one with no one place: this list only gets shorter', () => {
        expect(PIECES_OF_HEART.filter(e => e.pinId === undefined).map(e => e.id)).toEqual(['heart_gossip_stones']);
        expect([...NO_ONE_PLACE.keys()]).toEqual(['heart_gossip_stones']);
        expect([...GIVEN_HEARTS].sort()).toEqual(Object.keys(GIVERS).sort());
    });

    it.each(Object.entries(GIVERS))('%s stands by its giver, and ticks as its row does', (id, { is: [actor, params], not }) => {
        const row = PIECES_OF_HEART.find(e => e.id === id);
        /* the flags an actor id carries in the file are not part of it */
        const others = not === undefined ? [] : [spawn(actor, not, 1)];
        const rooms = new Map([[3, [spawn(0x001, 0, 2), ...others, spawn(actor | 0x8000, params, 9)]]]);
        const pin = mmGivenHearts(row?.locationId ?? '', [rooms]).find(p => p.id === row?.pinId);
        expect(pin).toEqual({
            id,
            label: `Piece of Heart: ${BY_PLACE[id] ?? row?.name}`,
            world: [9, 5, 7],
            kind: 'poi',
            collectedBy: row?.collectedBy,
            cell: 'room-3',
        });
        expect(mmGivenHearts('termina_field', [rooms])).toEqual([]);
        expect(mmGivenHearts(row?.locationId ?? '', [new Map([[3, others]])]).filter(p => p.id === id)).toEqual([]);
    });

    it('marks one of several who would do', () => {
        const boxes = new Map([[0, [spawn(0x1f2, 0, 1), spawn(0x1f2, 4, 2)]]]);
        expect(mmGivenHearts('south_clock_town', [boxes]).map(p => p.world[0])).toEqual([1]);
    });
});

const fixture = (key: string) => {
    const scene = Object.entries(rooftopScene());
    const files = zipSync(Object.fromEntries(scene.map(([path, bytes]) => [path.replaceAll('Z2_OKUJOU', key), bytes])));
    return O2rArchive.open({ name: 'mm.o2r', size: files.length, read: (o, n) => files.slice(o, o + n) });
};

describe('MM-160: on the map', () => {
    const spec = MM_SCENES.find(s => s.id === 'stock_pot_inn');
    const rooftop = readSceneData(fixture('Z2_OKUJOU'), 'mm', 'Z2_OKUJOU');
    if (!spec || !rooftop) throw new Error('no such place');
    const pinsWith = (id: string, actors: ActorSpawn[], wonActors?: ActorSpawn[]) => {
        const place = MM_SCENES.find(s => s.id === id) ?? spec;
        const data = {
            ...rooftop,
            actors: new Map([[0, actors]]),
            ...(wonActors ? { wonActors: new Map([[0, wonActors]]) } : {}),
        };
        const layer = buildLocationMap('mm', place, data)?.location.map?.layers[0];
        return (layer?.landmarks ?? [])
            .filter(p => p.kind !== 'calibration' && p.kind !== 'exit' && !p.goal)
            .map(p => ({ id: p.id, at: p.world, scale: layer?.affine[0] ?? 0 }));
    };

    it('puts her two stories’ hearts beside Anju’s grandmother and each other, never one mark on another', () => {
        const pins = pinsWith('stock_pot_inn', [spawn(0x243, 0)]);
        expect(pins.map(p => p.id)).toEqual(['act_r0_0', 'heart_grandma_short', 'heart_grandma_long']);
        for (const [i, a] of pins.entries())
            for (const b of pins.slice(i + 1)) {
                const apart = Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) * a.scale;
                expect(apart).toBeGreaterThanOrEqual(MARK_GAP - 1);
                expect(apart).toBeLessThan(3 * MARK_GAP);
            }
    });

    it('marks the frogs’ choir where it gathers in spring, on the village’s one map', () => {
        const frogs = [spawn(0x022, 0xf0)];
        /* the elder is in the village's snow on the third day (MM-206) */
        const elder = { ...spawn(0x1dc, 0), rotY: 1 << 7, rotZ: 0b1100 };
        expect(pinsWith('mountain_village', [elder], frogs).map(p => p.id)).toEqual(['heart_frog_choir']);
        expect(pinsWith('mountain_village', [elder])).toEqual([]);
    });

    it('marks the fisherman, who is on his island only once the temple is won', () => {
        const him = [spawn(0x292, 5)];
        expect(pinsWith('great_bay_coast', [], him).map(p => p.id)).toEqual(['heart_fisherman']);
    });
});
