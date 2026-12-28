import { isPinHidden, placePinMarked, type MapLandmark } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import mmPack from '../../../2ship2harkinian/pack.js';
import { stateOf } from '../../../2ship2harkinian/fixtures/story.js';
import { meantByStep, MM_ALSO_MEANT, MM_SENT_INTO, mmStepPins, wayBackUnmarked } from './mm-step-pins.js';
import type { ActorSpawn } from './scene-commands.js';

const SNOWBALL = 0x81dc;
const ELDER = 1 << 7;
const WOLFOS = 2 << 7;
/* the low bits of two turns: day 1, day 2, day 3 */
const DAY = { 1: { rotX: 7, rotZ: 0x40 }, 2: { rotX: 0, rotZ: 0x30 }, 3: { rotX: 0, rotZ: 0x0f } } as const;
const snowball = (x: number, rotY: number, day: 1 | 2 | 3): ActorSpawn => ({ id: SNOWBALL, x, y: 0, z: 0, ...DAY[day], rotY, params: 0x40e });
const start = { id: 0, x: 1, y: 2, z: 3, rotX: 0, rotZ: 0, params: 0 };
const from = (place: string, ...list: ActorSpawn[]) => mmStepPins(place, { actors: new Map([[0, list]]), starts: [start] });

describe('MM-206: a mark for a step whose place has no pin', () => {
    it('is on the snowball with the elder in it, on its own day alone', () => {
        const path = from('path_to_goron_village', snowball(1, WOLFOS | 0x7f, 1), snowball(2, ELDER | 14, 2), snowball(3, ELDER | 13, 1));
        const village = from('mountain_village', snowball(4, ELDER | 14, 3), snowball(5, 0x7f, 3));
        const shown = (day: number) =>
            [...path, ...village].filter(p => !isPinHidden(p, [], stateOf({ day }))).map(p => [p.id, p.world[0]]);
        expect([1, 2, 3].map(shown)).toEqual([
            [['step_frozen_elder', 3]],
            [['step_frozen_elder_day2', 2]],
            [['step_frozen_elder_day3', 4]],
        ]);
        /* wherever he is, he is what the one step names */
        for (const p of [...path, ...village])
            expect(p.goal).toEqual({ locationId: 'path_to_goron_village', pinId: 'step_frozen_elder' });
    });

    it('is where Link gets the ocarina back, for the song he first plays there', () => {
        const [pin, ...more] = from('clock_tower_rooftop');
        expect([pin?.world, pin?.goal, more]).toEqual([[1, 2, 3], { locationId: 'clock_tower_rooftop', pinId: 'step_first_song_of_time' }, []]);
    });

    it('fails the build where the elder is in no snowball, and makes none for any other place', () => {
        expect(() => from('mountain_village', snowball(1, WOLFOS, 1))).toThrow('no snowball');
        expect(from('goron_village')).toEqual([]);
    });

    it('marks a pin the step means as well, still drawn as ever, and no other', () => {
        const pin = (id: string) => ({ id, label: id, world: [0, 0, 0] as [number, number, number] });
        expect(meantByStep('pirates_fortress_interior', ['egg_s14', 'egg_s16', 'chest_2'].map(pin)).map(p => p.goal)).toEqual([
            { locationId: 'pirates_fortress_interior', pinId: 'egg_s16', always: true },
            undefined,
            undefined,
        ]);
    });

    it('stands only for pins that steps name', () => {
        const named = (mmPack.catalogue.walkthrough?.chapters ?? []).flatMap(c =>
            c.steps.map(s => `${s.locationId ?? c.locationId} ${s.pinId}`),
        );
        const goals = Object.values(MM_ALSO_MEANT).flatMap(pins => Object.values(pins).map(g => `${g.locationId} ${g.pinId}`));
        expect([...goals, 'path_to_goron_village step_frozen_elder', 'clock_tower_rooftop step_first_song_of_time'].filter(g => !named.includes(g))).toEqual([]);
    });
});

describe('MM-210: Next is never the door Link just came in by', () => {
    const exit = (id: string, opensPlace: string): MapLandmark => ({ id, label: id, kind: 'exit', world: [0, 0, 0], opensPlace });

    it.each(Object.entries(MM_SENT_INTO))('%s: the way back to %s opens by a tap and is not marked', (inside, outside) => {
        const goal = { locationId: outside };
        const [back, on] = wayBackUnmarked(inside, [exit('back', outside), exit('on', 'south_clock_town')]);
        if (!back || !on) throw new Error('a pin is gone');
        /* marked as it was */
        expect(placePinMarked(exit('back', outside), goal, () => true)).toBe(true);
        expect(placePinMarked(back, goal, () => true)).toBe(false);
        expect([back.area, back.opensPlace, on.opensPlace]).toEqual([outside, undefined, 'south_clock_town']);
    });

    it('leaves every other place’s ways as they are', () => {
        const pins = [exit('ex_1', 'the_moon')];
        expect(wayBackUnmarked('termina_field', pins)).toEqual(pins);
    });

    it('marks the child at the far end of each trial', () => {
        const trials = Object.keys(MM_SENT_INTO).filter(id => id.endsWith('_trial'));
        expect(trials).toHaveLength(4);
        for (const id of trials)
            expect(Object.values(MM_ALSO_MEANT[id] ?? {})).toEqual([{ locationId: 'the_moon', pinId: 'act_r0_0' }]);
    });
});
