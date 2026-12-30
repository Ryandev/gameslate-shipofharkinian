import { evaluate, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { HEART_PLACES } from '../../../ship-of-harkinian/tools/data/check-names.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import { findGivenHeartPin, OOT_GIVEN_HEARTS, ootGivenHearts, ootHiddenTokens } from './oot-given-pins.js';
import type { ActorSpawn } from './scene-commands.js';

/* OOT-160: a Gold Skulltula something hides, and a Piece of Heart somebody gives, are marked there. */

const spawn = (id: number, params: number, x = 0, rotZ = 0): ActorSpawn => ({ id, x, y: 5, z: 7, rotX: 0, rotZ, params });
const inRoom = (...spawns: ActorSpawn[]) => [new Map([[2, spawns]])];
const state = (flagSets: Record<string, number[]>): GameState => ({
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 0 },
    locationId: 'graveyard',
    position: null,
    inventory: [],
    objectives: {},
    flags: {},
    flagSets,
});

const SOIL = 0x1cf;
const CRATE = 0x1a0;
const TREE = 0x077;

describe('OOT-160: the Gold Skulltulas something hides', () => {
    it.each([
        ['soft soil', spawn(SOIL, 0x0d01), 'gs_12_1'],
        ['a crate', spawn(CRATE, 0x7308), 'gs_18_8'],
        ['a tree, by its z turn', spawn(TREE, 0x2001, 0, 0x71), 'gs_16_32'],
    ])('%s', (_, a, id) => {
        const [pin, ...rest] = ootHiddenTokens([...inRoom(a), ...inRoom(a)]);
        expect(rest).toEqual([]);
        expect(pin).toMatchObject({ id, label: 'Gold Skulltula', world: [0, 5, 7], kind: 'poi', cell: 'room-2' });
        const [, index = 0, mask = 0] = id.split('_').map(Number);
        const gs = Array.from({ length: 24 }, (_x, i) => (i === index ? mask : 0));
        if (!pin?.collectedBy) throw new Error('untracked');
        expect(evaluate(pin.collectedBy, state({ gs }))).toBe('met');
        expect(evaluate(pin.collectedBy, state({ gs: gs.map(b => 0xff & ~b) }))).toBe('unmet');
    });

    it('none in a crate with nothing in it, a tree that hides none, or anything else', () => {
        expect(ootHiddenTokens(inRoom(spawn(CRATE, 0xffff), spawn(TREE, 0x2001), spawn(0x111, 0x0d01)))).toEqual([]);
    });
});

/* who gives each, by the actor's id and params; `not`, another of that id who gives nothing */
const GIVERS: Record<string, { at: string; is: readonly [number, number]; not?: number; set: string; flag: number }> = {
    collect_72_7: { at: 'windmill_dampes_grave', is: [0x122, 7], set: 'collect', flag: 72 * 32 + 7 },
    collect_83_25: { at: 'graveyard', is: [0x085, 0], set: 'collect', flag: 83 * 32 + 25 },
    collect_98_31: { at: 'goron_city', is: [0x15c, 0xffff], set: 'collect', flag: 98 * 32 + 31 },
    itemGetInf_11: { at: 'grottos', is: [0x195, 2], not: 0, set: 'itemGetInf', flag: 11 },
    itemGetInf_16: { at: 'lakeside_laboratory', is: [0x14a, 0], set: 'itemGetInf', flag: 16 },
    itemGetInf_18: { at: 'bombchu_bowling', is: [0x14b, 0], set: 'itemGetInf', flag: 18 },
    itemGetInf_21: { at: 'kakariko_village', is: [0x167, 0], set: 'itemGetInf', flag: 21 },
    itemGetInf_22: { at: 'lost_woods', is: [0x115, 5 << 10], not: 1 << 10, set: 'itemGetInf', flag: 22 },
    itemGetInf_23: { at: 'lost_woods', is: [0x115, 6 << 10], not: 1 << 10, set: 'itemGetInf', flag: 23 },
    itemGetInf_27: { at: 'treasure_box_shop', is: [0x17c, 0], set: 'itemGetInf', flag: 27 },
    event_208: { at: 'zoras_river', is: [0x0ed, 0], not: 1, set: 'eventChkInf', flag: 208 },
    event_214: { at: 'zoras_river', is: [0x0ed, 0], not: 1, set: 'eventChkInf', flag: 214 },
    event_222: { at: 'house_of_skulltula', is: [0x189, 5], not: 0, set: 'eventChkInf', flag: 222 },
};

/* where, never how: the row says how */
const NAMED: Readonly<Record<string, string>> = {
    collect_72_7: 'Dampé’s grave',
    collect_83_25: 'The graveyard',
    collect_98_31: 'The great spinning urn',
    itemGetInf_11: 'A grotto in Hyrule Field',
    itemGetInf_16: 'Laboratory tank',
    itemGetInf_18: 'Bombchu Bowling',
    itemGetInf_21: 'On a roof',
    itemGetInf_22: 'A stump in the woods',
    itemGetInf_23: 'The Skull Kids’ stumps',
    itemGetInf_27: 'Treasure Chest Shop',
    event_208: 'The frogs’ log',
    event_214: 'The frogs’ log',
    event_222: 'House of Skulltula',
};

describe('OOT-160: the Pieces of Heart somebody gives', () => {
    it('are all those that lie in no place themselves', () => {
        expect([...OOT_GIVEN_HEARTS].sort()).toEqual(Object.keys(GIVERS).sort());
        expect(OOT_GIVEN_HEARTS.filter(track => !HEART_PLACES.has(track))).toEqual([]);
        const places = new Set(OOT_SCENES.map(s => s.id));
        for (const track of OOT_GIVEN_HEARTS) expect(places).toContain(findGivenHeartPin(track)?.locationId);
        const byNumber = [...HEART_PLACES.keys()].filter(k => /^(itemGetInf|event)_/.test(k));
        expect(byNumber.filter(k => findGivenHeartPin(k) === undefined)).toEqual([]);
        expect(findGivenHeartPin('collect_83_4')).toBeUndefined();
    });

    it.each(Object.entries(GIVERS))('%s, ticked by its own flag alone', (track, { at, is: [actor, params], not, set, flag }) => {
        const others = not === undefined ? [] : [spawn(actor, not, 1)];
        const setups = inRoom(...others, spawn(actor, params, 9));
        const pin = ootGivenHearts(at, setups).find(p => p.id === `heart_${track}`);
        expect(pin).toMatchObject({ label: `Piece of Heart: ${NAMED[track]}`, world: [9, 5, 7], kind: 'poi', cell: 'room-2' });
        expect(findGivenHeartPin(track)).toEqual({ pinId: pin?.id, locationId: at });
        expect(ootGivenHearts('hyrule_field', setups)).toEqual([]);
        if (!pin?.collectedBy) throw new Error('untracked');
        const bytes = Array.from({ length: 512 }, (_, i) => (i === flag >> 3 ? 1 << (flag & 7) : 0));
        expect(evaluate(pin.collectedBy, state({ [set]: bytes }))).toBe('met');
        expect(evaluate(pin.collectedBy, state({ [set]: bytes.map(b => 0xff & ~b) }))).toBe('unmet');
    });
});
