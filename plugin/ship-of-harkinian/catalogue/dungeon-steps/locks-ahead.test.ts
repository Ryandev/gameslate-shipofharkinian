import { createEvaluationContext, evaluate } from '@mabelguide/sdk';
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
        expect(labelsOf('fairy_bow')).toEqual(['Locked door open, or a Small Key for it']);
        expect(labelsOf('longshot')).toContain('2 locked doors open, or a Small Key for each');
        expect(needsOf('fire_ground_keys').some(id => id.startsWith('small_keys_for_'))).toBe(false);
    });

    const [first, second] = LOCKS_AHEAD['longshot']?.locks ?? [];
    /* the two doors a player opens before them */
    const before = [WATER_LOCKS.towerFoot, WATER_LOCKS.hallWestMiddle];
    it.each<[string, Partial<SohRawSnapshot>, string]>([
        ['both doors shut and one key', { sceneNum: WATER_TEMPLE, smallKeys: 1, sceneSwitch: switchesOf(WATER_TEMPLE, before) }, 'unmet'],
        ['both doors shut and two keys', { sceneNum: WATER_TEMPLE, smallKeys: 2, sceneSwitch: switchesOf(WATER_TEMPLE, before) }, 'met'],
        ['two keys, and the doors before them shut too', { sceneNum: WATER_TEMPLE, smallKeys: 2, sceneSwitch: switchesOf(WATER_TEMPLE, []) }, 'unknown'],
        ['a key for every door up to them', { sceneNum: WATER_TEMPLE, smallKeys: 4, sceneSwitch: switchesOf(WATER_TEMPLE, []) }, 'met'],
        ['one door open and one key left', { sceneNum: WATER_TEMPLE, smallKeys: 1, sceneSwitch: switchesOf(WATER_TEMPLE, [...before, first ?? 0]) }, 'met'],
        ['one door open and no key', { sceneNum: WATER_TEMPLE, smallKeys: 0, sceneSwitch: switchesOf(WATER_TEMPLE, [...before, first ?? 0]) }, 'unmet'],
        ['both open, the keys spent', { sceneNum: WATER_TEMPLE, smallKeys: 0, sceneSwitch: switchesOf(WATER_TEMPLE, [...before, first ?? 0, second ?? 0]) }, 'met'],
        ['both open, from outside', { sceneNum: 0x51, sceneSwitch: switchesOf(WATER_TEMPLE, [...before, first ?? 0, second ?? 0]) }, 'met'],
        ['shut, from outside', { sceneNum: 0x51, sceneSwitch: switchesOf(WATER_TEMPLE, before) }, 'unknown'],
        ['another dungeon’s keys', { sceneNum: FIRE_TEMPLE, smallKeys: 5, sceneSwitch: switchesOf(WATER_TEMPLE, before) }, 'unknown'],
        ['Master Quest, whose doors are others', { sceneNum: WATER_TEMPLE, questId: 1, smallKeys: 2, sceneSwitch: switchesOf(WATER_TEMPLE, before) }, 'unknown'],
        ['a save whose switches aren’t read', { sceneNum: WATER_TEMPLE, smallKeys: 2 }, 'unknown'],
    ])('the Longshot’s two doors: %s', (_, over, status) => {
        expect([first, second].every(lock => lock !== undefined && ootSwitchSetBy(WATER_TEMPLE, lock).bit.mask > 0)).toBe(true);
        expect(keyFor('longshot', over)).toBe(status);
    });

    /* as the chat's prompt names them: what is held, and what a state holds that the one before didn't (`item_gained`) */
    const held = (over: Partial<SohRawSnapshot>) => decodeSohSnapshot({ ...sohSnapshot(), ...over }).inventory ?? [];
    const named = (ids: readonly string[]) => ids.flatMap(id => catalogue.items.find(i => i.id === id)?.label ?? []);
    const told = [...Object.values(LOCKS_AHEAD), ...LOCKS_ON_THE_WAY];
    const temples = [FOREST_TEMPLE, FIRE_TEMPLE, WATER_TEMPLE, SHADOW_TEMPLE, SPIRIT_TEMPLE];
    const doorsOf = (scene: number) => told.filter(l => l.scene === scene).flatMap(l => l.locks);

    it('never tells the chat Link holds a key, with every door open and none in hand', () => {
        const allOpen = Array.from({ length: SCENES }, (_, s) => doorsOf(s).reduce((word, lock) => word | (1 << lock), 0) >>> 0);
        const names = named(held({ sceneNum: WATER_TEMPLE, smallKeys: 0, sceneSwitch: allOpen })).filter(n => n.includes('Small Key'));
        expect(names).toHaveLength(Object.keys(LOCKS_AHEAD).length);
        for (const name of names) expect(name).toMatch(/^(\d )?[Ll]ocked doors? open, or a Small Key for (it|each)$/);
    });

    it.each(temples)('tells the chat of one thing gained at most for one key found, whatever doors are open (scene %i)', scene => {
        const doors = doorsOf(scene);
        const counts = new Set<number>();
        for (let open = 0; open < 2 ** doors.length; open++) {
            const sceneSwitch = switchesOf(scene, doors.filter((_, at) => open & (1 << at)));
            const found = Array.from({ length: doors.length + 1 }, (_, smallKeys) => held({ sceneNum: scene, smallKeys, sceneSwitch }));
            found.slice(1).forEach((now, at) => counts.add(now.filter(id => !found[at]?.includes(id)).length));
        }
        expect([...counts].sort()).toEqual([0, 1]);
    });
});
