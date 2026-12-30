import { evaluate, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { mmCollectible } from './mm-collectibles.js';
import { roomPins } from './room-pins.js';
import type { ActorSpawn } from './scene-commands.js';

const at = (id: number, params: number, rotZ = 0, x = 0): ActorSpawn => ({ id, x, y: 0, z: 0, rotX: 0, rotZ, params });

/* Woodfall Temple (0x1B), whose flags are its own */
const SCENE = 0x1b;
const chest = (flag: number) => ({ bit: { set: 'chests', index: SCENE * 4 + (flag >> 3), mask: 1 << (flag & 7) } });
const collect = (flag: number) => ({ bit: { set: 'collect', index: SCENE * 4 + (flag >> 3), mask: 1 << (flag & 7) } });
const saved = (flag: number) => ({ bit: { set: 'switches', index: SCENE * 8 + (flag >> 3), mask: 1 << (flag & 7) } });

const FAIRY = 0x11;
/* a pot's z rotation, a plain number (id bit 0x2000) above the low 7 bits */
const ROT_2 = (2 << 7) | 0x7f;

describe('MM-24: a Stray Fairy, placed or held, with the flag the game sets', () => {
    it.each([
        ['floating free', at(0x01b0, (43 << 9) | 0), 'Stray Fairy', 'fairy_s43', saved(43)],
        ['in an enemy', at(0x01b0, (46 << 9) | 4), 'Stray Fairy (held by an enemy)', 'fairy_s46', saved(46)],
        ['left as a collectible', at(0x01b0, (9 << 9) | 7), 'Stray Fairy', 'fairy_c9', collect(9)],
        ['in a bubble', at(0x01b1, 42 << 9), 'Stray Fairy (in a bubble)', 'fairy_s42', saved(42)],
        ['in a pot', at(0x0082, (28 << 9) | FAIRY), 'Stray Fairy (in a pot)', 'fairy_c28', collect(28)],
        ['in a crate', at(0x00e5, (30 << 8) | FAIRY), 'Stray Fairy (in a crate)', 'fairy_c30', collect(30)],
        ['in a beehive', at(0x00e4, (29 << 8) | FAIRY), 'Stray Fairy (in a beehive)', 'fairy_c29', collect(29)],
        ['in a barrel', at(0x022d, (26 << 8) | FAIRY), 'Stray Fairy (in a barrel)', 'fairy_c26', collect(26)],
    ])('%s', (_, spawn, label, id, collectedBy) => {
        const found = mmCollectible(spawn.id, spawn);
        expect(found?.label).toBe(label);
        expect(found?.tracked?.(SCENE)).toEqual({ id, collectedBy });
    });

    it.each([
        ["a fountain's own fairy", at(0x01b0, 1)],
        ['one being handed in', at(0x01b0, 8)],
        ['a pot of rupees', at(0x0082, (28 << 9) | 0x04)],
        /* a healing fairy: with flag 0 nothing is remembered, so it is none of the fifteen */
        ['a barrel whose fairy has no flag', at(0x022d, FAIRY)],
        ['an empty beehive', at(0x00e4, (29 << 8) | 0x80 | FAIRY)],
        ['a barrel of another kind', at(0x022d, 0x8000 | (26 << 8) | FAIRY)],
        ['an actor that holds nothing', at(0x0002, FAIRY)],
    ])('is not %s', (_, spawn) => {
        expect(mmCollectible(spawn.id, spawn)).toBeUndefined();
    });

    it("leaves Clock Town's fairy to the pack's own rule, and a flag that isn't saved untracked", () => {
        expect(mmCollectible(0x01b0, at(0x01b0, 0xfe03))).toEqual({ label: 'Stray Fairy' });
        expect(mmCollectible(0x01b1, at(0x01b1, 0x40 << 9))).toEqual({ label: 'Stray Fairy (in a bubble)' });
        expect(mmCollectible(0x0082, at(0x0082, (0x20 << 9) | FAIRY))).toEqual({ label: 'Stray Fairy (in a pot)' });
    });
});

describe('MM-25: a Gold Skulltula, placed or held, with its token’s flag', () => {
    it.each([
        /* the flag is taken modulo 32: the bits above it are the path the Skulltula walks */
        ['on a wall', at(0x0050, (0xd3 << 2) | 3), 'Gold Skulltula', 0x13],
        ['in a pot', at(0x2082, 30, ROT_2), 'Gold Skulltula (in a pot)', 30],
        ['in a crate', at(0x00e5, 0x8000 | 27), 'Gold Skulltula (in a crate)', 27],
        ['in a beehive', at(0x00e4, 0x8000 | 18), 'Gold Skulltula (in a beehive)', 18],
        ['in soft soil', at(0x00f9, 9 << 8), 'Gold Skulltula (in soft soil)', 9],
        ['behind a picture', at(0x0210, 20), 'Gold Skulltula (behind a picture)', 20],
    ])('%s', (_, spawn, label, flag) => {
        const found = mmCollectible(spawn.id & 0x1fff, spawn);
        expect(found?.label).toBe(label);
        expect(found?.tracked?.(SCENE)).toEqual({ id: `gs_${flag}`, collectedBy: chest(flag) });
    });

    it.each([
        ['a plain Skullwalltula', at(0x0050, 0xd3 << 2)],
        ['a pot turned some other way', at(0x2082, 30, 3 << 7)],
        /* without the id bit the same number is an angle */
        ['a pot turned two degrees', at(0x0082, 30, ROT_2)],
        ['an empty picture', at(0x0210, 0x20 | 20)],
    ])('is not %s', (_, spawn) => {
        expect(mmCollectible(spawn.id & 0x1fff, spawn)).toBeUndefined();
    });
});

it("MM-26: a beehive's Piece of Heart", () => {
    const found = mmCollectible(0x00e4, at(0x00e4, (2 << 8) | 0x0c));
    expect(found?.label).toBe('Piece of Heart (in a beehive)');
    expect(found?.tracked?.(SCENE)).toEqual({ id: 'heart_c2', collectedBy: collect(2) });
    expect(mmCollectible(0x00e4, at(0x00e4, 0x0c))).toBeUndefined();
    expect(mmCollectible(0x00e4, at(0x00e4, (0x20 << 8) | 0x0c))).toBeUndefined();
});

describe('MM-24: the pins of a temple room', () => {
    const pins = roomPins({
        hidesRooms: false,
        game: 'mm',
        sceneKey: 'Z2_MITURIN',
        sceneNum: SCENE,
        actors: new Map([[0, [at(0x01b1, 42 << 9), at(0x01b1, 44 << 9, 0, 4)]]]),
        otherSetupActors: new Map(),
        rooms: [0],
        inBounds: () => true,
    });

    it('two fairies side by side are two pins', () => {
        expect(pins.map(p => p.id)).toEqual(['fairy_s42', 'fairy_s44']);
    });

    it('ticks the one taken, not the other', () => {
        const switches = new Array<number>(120 * 8).fill(0);
        switches[SCENE * 8 + 5] = 1 << 2; // flag 42
        const state: GameState = {
            phase: 'in_stage',
            provenance: { source: 'ram', asOf: 0 },
            locationId: 'south_clock_town',
            position: null,
            inventory: [],
            objectives: {},
            flags: {},
            flagSets: { switches },
        };
        expect(pins.map(p => p.collectedBy && evaluate(p.collectedBy, state))).toEqual(['met', 'unmet']);
    });
});
