import { describe, expect, it } from 'vitest';
import sohPack from '../../../ship-of-harkinian/pack.js';
import { BIG_WEB_SWITCH } from '../../../ship-of-harkinian/catalogue/dungeon-steps/child-dungeons.js';
import { OOT_STEP_SPOTS, ootStepPins } from './oot-step-pins.js';

const doorAt = (x: number, front: number, back: number) => ({ front, back, id: 0x2e, x, y: 0, z: 0, rotY: 0, params: 0x3f });
const actor = (x: number, id: number, params: number) => ({ id, x, y: 0, z: 0, rotX: 0, rotY: 0, rotZ: 0, params });

describe('OOT-198: a mark for a step that ends at a door, a switch or a picture', () => {
    it('is on the door between its two rooms, whichever way that is listed, by the side the player comes from', () => {
        const pins = ootStepPins('forest_temple', {
            transitionActors: [doorAt(1, 12, 19), doorAt(2, 19, 11), doorAt(3, 14, 20)],
            /* two of the blocks that fall, and the painting itself */
            actors: new Map([[16, [actor(4, 0x93, 0x011f), actor(5, 0x93, 0x041f), actor(6, 0x93, 0x001f)]]]),
        });
        expect(pins.map(p => [p.id, p.world[0], p.cell])).toEqual([
            ['step_forest_blocks', 2, 'room-11'],
            ['step_forest_twist', 3, 'room-20'],
            ['step_forest_amy', 5, 'room-16'],
        ]);
    });

    it('is drawn only while Next is its own step', () => {
        const web = actor(2, 0x0f, 0x1000 | BIG_WEB_SWITCH);
        const pins = ootStepPins('deku_tree', { transitionActors: [doorAt(1, 7, 6)], actors: new Map([[0, [web]]]) });
        expect(pins.map(p => p.goal)).toEqual([
            { locationId: 'deku_tree', pinId: 'step_web_drop' },
            { locationId: 'deku_tree', pinId: 'step_basement' },
        ]);
    });

    it('fails the build where the scene has no such thing, and makes none for any other place', () => {
        const empty = { transitionActors: [], actors: new Map() };
        expect(() => ootStepPins('deku_tree', empty)).toThrow('step web_drop');
        expect(ootStepPins('kakariko', empty)).toEqual([]);
    });

    it('is named by its step, and every step’s mark is made', () => {
        const named = (sohPack.catalogue.walkthrough?.chapters ?? []).flatMap(c =>
            c.steps.flatMap(s =>
                s.pinId?.startsWith('step_') ? [`${s.locationId ?? c.locationId} ${s.id} ${s.pinId}`] : [],
            ),
        );
        const made = Object.entries(OOT_STEP_SPOTS).flatMap(([place, spots]) =>
            spots.map(s => `${place} ${s.step} step_${s.step}`),
        );
        expect(named.sort()).toEqual(made.sort());
    });

    it('OOT-199: a boss’s step is in his own room, at him', () => {
        const steps = (sohPack.catalogue.walkthrough?.chapters ?? []).flatMap(c =>
            c.steps.map(s => ({ id: s.id, title: s.title, at: s.locationId ?? c.locationId ?? '', pinId: s.pinId })),
        );
        const fights = steps.filter(s => s.title.startsWith('Defeat ') && s.id !== 'ganon');
        expect(fights.length).toBeGreaterThanOrEqual(9);
        expect(fights.filter(s => !s.at.endsWith('_boss') || s.pinId !== 'boss')).toEqual([]);
    });
});
