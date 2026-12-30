import type { MapLandmark } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import sohPack from '../../../ship-of-harkinian/pack.js';
import { wayThrough, type StepInside } from './next-marks.js';
import { OOT_STEPS_INSIDE } from './oot-step-pins.js';

const ALTAR = { locationId: 'temple_of_time', pinId: 'step_door_of_time' };
const TABLE: StepInside[] = [{ goal: ALTAR, through: 'temple_of_time_exterior' }];
const way = (opensPlace: string, more: Partial<MapLandmark> = {}): MapLandmark => ({
    id: 'ex_1',
    label: 'Exit',
    kind: 'exit',
    world: [0, 0, 0],
    opensPlace,
    ...more,
});

describe('OOT-206: a step inside a building is marked from one map further out too', () => {
    it('on the ways to the place Link goes through, and on no other', () => {
        const pins = [way('temple_of_time_exterior'), way('hyrule_castle')];
        expect(wayThrough(TABLE, 'market', pins).map(p => p.goal)).toEqual([{ ...ALTAR, always: true }, undefined]);
    });

    it('never on the way back out of the step’s own place', () => {
        expect(wayThrough(TABLE, 'temple_of_time', [way('temple_of_time_exterior')]).map(p => p.goal)).toEqual([undefined]);
    });

    it('leaves a pin that already stands for a step as it is', () => {
        const goal = { locationId: 'market', pinId: 'act_r0_0' };
        expect(wayThrough(TABLE, 'market', [way('temple_of_time_exterior', { goal })])[0]?.goal).toEqual(goal);
    });

    it('is for steps the walkthrough has', () => {
        const named = (sohPack.catalogue.walkthrough?.chapters ?? []).flatMap(c =>
            c.steps.map(s => `${s.locationId ?? c.locationId} ${s.pinId}`),
        );
        expect(OOT_STEPS_INSIDE.map(s => `${s.goal.locationId} ${s.goal.pinId}`).filter(g => !named.includes(g))).toEqual([]);
    });
});
