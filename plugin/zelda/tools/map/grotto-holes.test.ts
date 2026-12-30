import { evaluate, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { CHEST_PLACES } from '../../../ship-of-harkinian/tools/data/check-names.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import type { ZeldaGame } from '../icons.js';
import { grottoChestPin, holePins, OOT_GROTTO_CHEST_PLACES } from './grotto-holes.js';
import type { ActorSpawn } from './scene-commands.js';

/* OOT-161, MM-162: the holes in the ground that lead to a grotto. */

const HOLE: Record<ZeldaGame, number> = { oot: 0x09b, mm: 0x055 };
/* a z turn as each game's files hold it: Majora's Mask keeps seven other bits below it */
const turned = (game: ZeldaGame, turn: number) => (game === 'mm' ? (turn << 7) | 0x7f : turn);
const SHARED: Record<ZeldaGame, number> = { oot: turned('oot', 0), mm: turned('mm', 4) };
const OTHER_GROTTO = 9;
const DEKU_PALACE_GROTTO = 0x0a << 9;
const holes = (game: ZeldaGame, params: number, rotZ = SHARED[game], exits: number[] = []) => {
    const a: ActorSpawn = { id: HOLE[game], x: 10, y: -5, z: 7, rotX: 0, rotZ, params };
    return holePins({ game, exits, setups: [new Map([[1, [a, { ...a, id: 0x001 }]]]), new Map([[1, [a]]])] });
};
const chestState = (scene: number, flag: number): GameState => ({
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 0 },
    locationId: 'hyrule_field',
    position: null,
    inventory: [],
    objectives: {},
    flags: {},
    flagSets: { chests: Array.from({ length: 512 }, (_, i) => (i === scene * 4 + (flag >> 3) ? 1 << (flag & 7) : 0)) },
});

describe('OOT-161, MM-162: a hole whose grotto has a chest of its own', () => {
    it.each([
        ['oot', 0x03, 'Blue Rupee Chest (5), down a hole', 3, undefined],
        ['oot', 0x7a, 'Bomb Chest (20), down a hole', 26, undefined],
        ['oot', 0x12c, 'Red Rupee Chest (20), down a hole', 12, 'Play the Song of Storms here to open it.'],
        ['mm', 0x5c, 'Purple Rupee Chest (50), down a hole', 28, undefined],
        ['mm', 0x2b8, 'Bombchu Chest (5), down a hole', 24, 'Blow the ground open with a bomb.'],
        ['mm', 0x299, 'Bombchu Chest (1), down a hole', 25, 'Blow the ground open with a bomb.'],
    ] as const)('%s %i is marked for the chest, ticked by its flag alone', (game, params, label, flag, context) => {
        const [pin, ...rest] = holes(game, params);
        expect(rest).toEqual([]);
        expect(pin).toMatchObject({ id: grottoChestPin(flag), label, world: [10, -5, 7], kind: 'poi', cell: 'room-1' });
        expect(pin?.context).toBe(context);
        const scene = game === 'oot' ? 0x3e : 0x07;
        if (!pin?.collectedBy) throw new Error('untracked');
        expect(evaluate(pin.collectedBy, chestState(scene, flag))).toBe('met');
        expect(evaluate(pin.collectedBy, chestState(scene, flag ^ 1))).toBe('unmet');
    });

    it('names the place of every chest of the shared grotto the checklist has', () => {
        const inGrottos = [...CHEST_PLACES.keys()].filter(k => k.startsWith('62_')).map(k => Number(k.slice(3)));
        /* these two lie in grottos of their own, and are marked there */
        expect(inGrottos.filter(f => !OOT_GROTTO_CHEST_PLACES.has(f)).sort()).toEqual([10, 17]);
        const places = new Set(OOT_SCENES.map(s => s.id));
        for (const [flag, place] of OOT_GROTTO_CHEST_PLACES) {
            expect(inGrottos).toContain(flag);
            expect(places).toContain(place);
        }
    });
});

describe('OOT-161, MM-162: a hole with no chest of its own', () => {
    it.each(['oot', 'mm'] as const)('%s: an open one is a way out, seen from the start', game => {
        expect(holes(game, 0xe0, turned(game, OTHER_GROTTO))).toEqual([
            { id: 'hole_at_10_-5_7', label: 'Hole to a grotto', world: [10, -5, 7], kind: 'exit', spoilerFree: true, cell: 'room-1' },
        ]);
    });

    it.each(['oot', 'mm'] as const)('%s: one to bomb open is a secret, whatever the save: the game never keeps that it was found', game => {
        const [pin] = holes(game, 0x2e0, turned(game, OTHER_GROTTO));
        expect(pin).toMatchObject({ label: 'Hidden hole to a grotto', kind: 'poi', spoilerFree: false });
        expect(pin?.collectedBy).toBeUndefined();
        if (!pin?.revealWhen) throw new Error('no reveal');
        expect(evaluate(pin.revealWhen, chestState(0, 0))).toBe('unmet');
    });

    it('OOT: the way to a fairy fountain says so, whatever its turn', () => {
        expect(holes('oot', 0x10ff)[0]?.label).toBe('Hole to a fairy fountain');
        expect(holes('oot', 0x11ff)[0]?.label).toBe('Hidden hole to a fairy fountain');
    });

    it('OOT-187: an open one to a fairy fountain opens its map; one to a grotto doesn’t, nor a hidden one', () => {
        expect(holes('oot', 0x10ff)[0]).toMatchObject({ kind: 'exit', opensPlace: 'fairys_fountain' });
        expect(holes('oot', 0x11ff)[0]).not.toHaveProperty('opensPlace');
        for (const game of ['oot', 'mm'] as const) {
            const [grotto] = holes(game, 0xe0, turned(game, OTHER_GROTTO));
            expect(grotto).toMatchObject({ kind: 'exit' });
            expect(grotto).not.toHaveProperty('opensPlace');
        }
        /* bits 12 to 14 mean a grotto there: that game has no such fountain */
        expect(holes('mm', 0x10e0)[0]).not.toHaveProperty('opensPlace');
    });

    it('MM: one that is an exit of the place is named by where it leads', () => {
        expect(holes('mm', 0x301, 0, [0, DEKU_PALACE_GROTTO])[0]).toMatchObject({
            id: 'hole_ex_2',
            label: 'Exit to Hidden Grotto',
            kind: 'exit',
        });
        expect(() => holes('mm', 0x305, 0, [0])).toThrow('a hole names exit 5');
    });

    it('MM-163: such a one says the place too, unless that is one of many', () => {
        const [playground, grotto] = [0x1b, 0x0a].map(scene => holes('mm', 0x300, 0, [scene << 9])[0]);
        expect(playground).toMatchObject({ id: 'hole_ex_1', opensPlace: 'deku_scrub_playground' });
        expect(grotto).toMatchObject({ id: 'hole_ex_1' });
        expect(grotto).not.toHaveProperty('opensPlace');
    });
});
