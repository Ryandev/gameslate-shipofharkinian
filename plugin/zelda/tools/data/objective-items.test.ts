import { describe, expect, it } from 'vitest';
import { MM_SCENES } from './mm-scenes.js';
import { MM_OBJECTIVE_ITEMS, OOT_OBJECTIVE_ITEMS, withObjectiveItems } from './objective-items.js';
import { OOT_SCENES } from './oot-scenes.js';
import { MM_ITEMS } from './mm-scenes.js';
import { OOT_ITEMS } from './oot-scenes.js';

describe('objectives completed by an item', () => {
    it.each([
        ['Ocarina of Time', OOT_SCENES, OOT_OBJECTIVE_ITEMS, OOT_ITEMS],
        ["Majora's Mask", MM_SCENES, MM_OBJECTIVE_ITEMS, MM_ITEMS],
    ] as const)('%s: every one is listed somewhere, with its item, a known item', (_, scenes, table, items) => {
        const objectives = scenes.flatMap(s => s.objectives ?? []);
        for (const [id, item] of Object.entries(table)) {
            const listed = objectives.filter(o => o.id === id);
            expect(listed.length, id).toBeGreaterThan(0);
            for (const o of listed) expect(o.completedByItems).toEqual([item]);
            expect(items[item], item).toBeDefined();
        }
    });

    it('leaves other objectives alone, and refuses one that already names its items', () => {
        const scene = {
            id: 'cave',
            name: 'Cave',
            act: 'Hills',
            scene: 'cave_scene',
            objectives: [{ id: 'light', label: 'Light it' }, { id: 'climb', label: 'Climb' }],
        };
        expect(withObjectiveItems([scene], { light: 'lamp' })[0]?.objectives).toEqual([
            { id: 'light', label: 'Light it', completedByItems: ['lamp'] },
            { id: 'climb', label: 'Climb' },
        ]);
        const named = { ...scene, objectives: [{ id: 'light', label: 'L', completedByItems: ['torch'] }] };
        expect(() => withObjectiveItems([named], { light: 'lamp' })).toThrow(/already names its items/);
    });
});
