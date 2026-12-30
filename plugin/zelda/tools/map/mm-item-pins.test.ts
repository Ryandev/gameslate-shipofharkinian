import { evaluate } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { decodeTwoShipSnapshot } from '../../../2ship2harkinian/decode.js';
import { mmSnapshot } from '../../../2ship2harkinian/fixtures/snapshots.js';
import { mmItemPins } from './mm-item-pins.js';
import type { ActorSpawn } from './scene-commands.js';

/* MM-161: what no chest, collectible or person stands for is marked where the game puts it. */

const spawn = (id: number, params: number): ActorSpawn => ({ id, x: 1, y: 2, z: 3, rotX: 0, rotZ: 0, params });
const PINNACLE_ROCK = 0x25;
const pinsOf = (...actors: ActorSpawn[]) => mmItemPins(PINNACLE_ROCK, new Map([[4, actors]]));

describe('MM-161: the things only the map shows', () => {
    it.each([
        ['ocarina', spawn(0x194, 0), 'ocarina_of_time'],
        ['mikaus_grave', spawn(0x415c, 4), 'zora_mask'],
    ])('%s: marked, and ticked while Link holds what it gives', (id, actor, item) => {
        const [pin, ...more] = pinsOf(actor);
        expect([pin?.id, pin?.world, pin?.cell, more]).toEqual([id, [1, 2, 3], 'room-4', []]);
        const state = decodeTwoShipSnapshot(mmSnapshot());
        if (!pin?.collectedBy) throw new Error('nothing ticks it');
        expect(evaluate(pin.collectedBy, { ...state, inventory: [item] })).toBe('met');
        expect(evaluate(pin.collectedBy, { ...state, inventory: [] })).toBe('unmet');
        /* MM-91: a randomizer may have given it anywhere */
        const shuffled = decodeTwoShipSnapshot({ ...mmSnapshot(), saveType: 1 });
        expect(evaluate(pin.collectedBy, { ...shuffled, inventory: [item] })).toBe('unmet');
    });

    it('marks an egg to take, ticked by its own flag, and none of those in the laboratory’s tank', () => {
        const [egg, ...more] = pinsOf(spawn(0x1f5, 11 << 9), spawn(0x1f5, 0xfe03));
        expect([egg?.id, egg?.label, more]).toEqual(['egg_s11', 'Zora Egg', []]);
        if (!egg?.collectedBy) throw new Error('nothing ticks it');
        const ticked = (bits: number) => {
            const sceneFlags = {
                chests: new Array<number>(120).fill(0),
                collect: new Array<number>(120).fill(0),
                switches: new Array<number>(240).fill(0),
                clears: new Array<number>(120).fill(0),
            };
            sceneFlags.switches[PINNACLE_ROCK * 2] = bits;
            return egg.collectedBy && evaluate(egg.collectedBy, decodeTwoShipSnapshot({ ...mmSnapshot(), sceneFlags }));
        };
        expect([ticked(0), ticked(1 << 10), ticked(1 << 11)]).toEqual(['unmet', 'unmet', 'met']);
    });

    it('marks a mushroom, never the other smells, nor another stone', () => {
        const pins = pinsOf(spawn(0x23b, 0x7f), spawn(0x23b, 0x1f), spawn(0x15c, 3));
        expect(pins.map(p => [p.id, p.label, p.collectedBy])).toEqual([['mushroom_r4', 'Magical Mushroom', undefined]]);
    });
});
