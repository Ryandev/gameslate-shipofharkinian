import { createEvaluationContext, evaluate } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { ootSwitchSetBy } from '../../../zelda/live.js';
import { decodeSohSnapshot, type SohRawSnapshot } from '../../decode.js';
import { sohSnapshot } from '../../fixtures/snapshots.js';
import { catalogue } from '../../pack.js';
import { FIRE_LOCKS, FIRE_TEMPLE, FIRE_TEMPLE_STEPS } from './fire-temple.js';
import { FOREST_LOCKS, FOREST_TEMPLE, FOREST_TEMPLE_STEPS } from './forest-temple.js';
import { keysForStep, LOCKS_AHEAD, LOCKS_ON_THE_WAY } from './locks-ahead.js';
import { SHADOW_LOCKS, SHADOW_TEMPLE, SHADOW_TEMPLE_STEPS } from './shadow-temple.js';
import { SPIRIT_ADULT_STEPS, SPIRIT_CHILD_STEPS, SPIRIT_LOCKS, SPIRIT_TEMPLE } from './spirit-temple.js';
import { WATER_LOCKS, WATER_TEMPLE, WATER_TEMPLE_STEPS } from './water-temple.js';

const SCENES = 101;
const steps = catalogue.walkthrough?.chapters.flatMap(c => c.steps) ?? [];
const needsOf = (id: string) => steps.find(s => s.id === id)?.needs ?? [];
const labelsOf = (id: string) => needsOf(id).map(need => catalogue.items.find(i => i.id === need)?.label);

const switchesOf = (scene: number, open: readonly number[]) =>
    Array.from({ length: SCENES }, (_, s) => (s === scene ? open.reduce((word, lock) => word | (1 << lock), 0) >>> 0 : 0));
const keyFor = (step: string, over: Partial<SohRawSnapshot>) => {
    const state = decodeSohSnapshot({ ...sohSnapshot(), ...over });
    return evaluate({ has: keysForStep(step) }, state, createEvaluationContext(catalogue, state));
};

describe('OOT-209: a step by a locked door names the Small Key it takes', () => {
    it.each([
        ['Forest', FOREST_TEMPLE, FOREST_LOCKS, FOREST_TEMPLE_STEPS],
        ['Fire', FIRE_TEMPLE, FIRE_LOCKS, FIRE_TEMPLE_STEPS],
        ['Water', WATER_TEMPLE, WATER_LOCKS, WATER_TEMPLE_STEPS],
        ['Shadow', SHADOW_TEMPLE, SHADOW_LOCKS, SHADOW_TEMPLE_STEPS],
        ['Spirit', SPIRIT_TEMPLE, SPIRIT_LOCKS, [...SPIRIT_CHILD_STEPS, ...SPIRIT_ADULT_STEPS]],
    ])('%s Temple: every lock is one step’s, and every step whose words spend a key has one', (_, scene, locks, own) => {
        const told = [...Object.entries(LOCKS_AHEAD).map(([step, ahead]) => ({ step, ...ahead })), ...LOCKS_ON_THE_WAY].filter(a => a.scene === scene);
        const sorted = (ns: readonly number[]) => [...ns].sort((a, b) => a - b);
        expect(sorted(told.flatMap(a => a.locks))).toEqual(sorted(Object.values(locks)));
        const spending = own.filter(s => /\bspend\b|with your other key|for your last key/i.test(s.text ?? '')).map(s => s.id);
        expect([...new Set(told.map(a => a.step))].sort()).toEqual(spending.sort());
    });

    it('says how many where it takes two, and nothing where the step finds the key itself', () => {
        expect(labelsOf('fairy_bow')).toEqual(['Small Key for the locked door']);
        expect(labelsOf('longshot')).toContain('2 Small Keys for the locked doors');
        expect(needsOf('fire_ground_keys').some(id => id.startsWith('small_keys_for_'))).toBe(false);
    });

    const [first, second] = LOCKS_AHEAD['longshot']?.locks ?? [];
    it.each<[string, Partial<SohRawSnapshot>, string]>([
        ['both doors shut and one key', { sceneNum: WATER_TEMPLE, smallKeys: 1, sceneSwitch: switchesOf(WATER_TEMPLE, []) }, 'unmet'],
        ['both doors shut and two keys', { sceneNum: WATER_TEMPLE, smallKeys: 2, sceneSwitch: switchesOf(WATER_TEMPLE, []) }, 'met'],
        ['one door open and one key left', { sceneNum: WATER_TEMPLE, smallKeys: 1, sceneSwitch: switchesOf(WATER_TEMPLE, [first ?? 0]) }, 'met'],
        ['one door open and no key', { sceneNum: WATER_TEMPLE, smallKeys: 0, sceneSwitch: switchesOf(WATER_TEMPLE, [first ?? 0]) }, 'unmet'],
        ['both open, the keys spent', { sceneNum: WATER_TEMPLE, smallKeys: 0, sceneSwitch: switchesOf(WATER_TEMPLE, [first ?? 0, second ?? 0]) }, 'met'],
        ['both open, from outside', { sceneNum: 0x51, sceneSwitch: switchesOf(WATER_TEMPLE, [first ?? 0, second ?? 0]) }, 'met'],
        ['shut, from outside', { sceneNum: 0x51, sceneSwitch: switchesOf(WATER_TEMPLE, []) }, 'unknown'],
        ['another dungeon’s keys', { sceneNum: FIRE_TEMPLE, smallKeys: 5, sceneSwitch: switchesOf(WATER_TEMPLE, []) }, 'unknown'],
        ['Master Quest, whose doors are others', { sceneNum: WATER_TEMPLE, questId: 1, smallKeys: 2, sceneSwitch: switchesOf(WATER_TEMPLE, []) }, 'unknown'],
        ['a save whose switches aren’t read', { sceneNum: WATER_TEMPLE, smallKeys: 2 }, 'unknown'],
    ])('the Longshot’s two doors: %s', (_, over, status) => {
        expect([first, second].every(lock => lock !== undefined && ootSwitchSetBy(WATER_TEMPLE, lock).bit.mask > 0)).toBe(true);
        expect(keyFor('longshot', over)).toBe(status);
    });
});
