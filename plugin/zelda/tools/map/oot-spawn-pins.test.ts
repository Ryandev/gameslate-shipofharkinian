import { evaluate, type GameState } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import pack from '../../../ship-of-harkinian/pack.js';
import { ootKeyPins } from './oot-spawn-pins.js';
import type { ActorSpawn } from './scene-commands.js';

const SCENE = 8;
const [ITEM, POT, FIGHTER, CORRIDOR] = [0x15, 0xbb, 0x197, 0x68];
const spawn = (id: number, params: number, x = 0): ActorSpawn => ({ id, x, y: 1, z: 2, rotX: 0, rotZ: 0, params });
const pinsFor = (...spawns: ActorSpawn[]) => ootKeyPins(SCENE, [new Map([[3, spawns]])]);

const state = (flagSets: Record<string, number[]>): GameState => ({
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 0 },
    locationId: 'bottom_of_the_well',
    position: null,
    inventory: [],
    objectives: {},
    flags: {},
    flagSets,
});
const wordOf = (flag: number) => {
    const bytes = new Array<number>(0x65 * 4).fill(0);
    bytes[SCENE * 4 + (flag >> 3)] = 1 << (flag & 7);
    return bytes;
};

describe('OOT-80: keys that no chest in a room holds', () => {
    it.each([
        ['one lying loose', spawn(ITEM, 0x0111, 7), 1],
        ['one in a spinning pot', spawn(POT, 0x0001, 7), 1],
        ['one a Gerudo fighter drops', spawn(FIGHTER, 0x0c00, 7), 12],
    ])('%s goes by its collectible flag, in that scene’s word', (_, actor, flag) => {
        const [pin, ...rest] = pinsFor(actor);
        expect(rest).toEqual([]);
        expect(pin).toMatchObject({ id: `key_c${flag}`, label: 'Small Key', kind: 'objective', world: [7, 1, 2] });
        if (!pin?.collectedBy) throw new Error('untracked');
        const none = new Array<number>(0x65 * 4).fill(0);
        expect(evaluate(pin.collectedBy, state({ collect: none, chests: wordOf(flag) }))).toBe('unmet');
        expect(evaluate(pin.collectedBy, state({ collect: wordOf(flag), chests: none }))).toBe('met');
    });

    it('pins nothing where there is no key: another item, a pot or a fighter without one', () => {
        expect(pinsFor(spawn(ITEM, 0x0106), spawn(POT, 0x3f), spawn(FIGHTER, 0), spawn(0x16, 0x0111))).toEqual([]);
    });

    it('is one pin when both ages see it', () => {
        const room = new Map([[3, [spawn(ITEM, 0x0111)]]]);
        expect(ootKeyPins(SCENE, [room, room])).toHaveLength(1);
    });

    it('pins the chest the twisted corridor makes, and not its twin or the halls beyond', () => {
        const pins = pinsFor(spawn(CORRIDOR, 0x8000), spawn(CORRIDOR, 0x4000), spawn(CORRIDOR, 0x0320, 7));
        expect(pins).toHaveLength(1);
        expect(pins[0]).toMatchObject({ id: 'chest_14', label: 'Boss Key Chest', world: [7, 1, 2] });
        if (!pins[0]?.collectedBy) throw new Error('untracked');
        expect(evaluate(pins[0].collectedBy, state({ chests: wordOf(14) }))).toBe('met');
        expect(evaluate(pins[0].collectedBy, state({ chests: wordOf(13) }))).toBe('unmet');
    });

    it('is drawn as a small key', () => {
        const rule = pack.catalogue.pinRules?.find(r => r.match.label === 'Small Key');
        expect(rule?.icon).toBe('small_key');
    });
});
