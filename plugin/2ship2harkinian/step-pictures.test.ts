import { describe, expect, it } from 'vitest';
import { MM_ACTOR_OBJECTS } from '../zelda/tools/data/actor-tables.js';
import { MM_ICON_RESOURCES, MM_TINTED_ICONS } from '../zelda/tools/data/icon-tables.js';
import { MM_PORTRAITS, portraitIcon } from '../zelda/tools/data/portraits.js';
import { catalogue } from './catalogue.js';
import { STEP_PICTURES, STEPS_WITHOUT_PICTURE } from './step-pictures.js';
import { walkthrough } from './walkthrough.js';

const steps = walkthrough.chapters.flatMap(c => c.steps);

describe('core #731: who or what each step shows', () => {
    it("MM-153: gives the catalogue each step's pictures, and nothing to a step without", () => {
        const given = catalogue.walkthrough?.chapters.flatMap(c => c.steps) ?? [];
        expect(given.length).toBe(steps.length);
        for (const s of given) expect(s.shows, s.id).toEqual(STEP_PICTURES[s.id]);
        expect(given.filter(s => s.shows).length).toBe(Object.keys(STEP_PICTURES).length);
    });

    it('has every step once: with its pictures, or with why it has none', () => {
        const ids = steps.map(s => s.id).sort();
        expect([...Object.keys(STEP_PICTURES), ...Object.keys(STEPS_WITHOUT_PICTURE)].sort()).toEqual(ids);
    });

    it('shows one or two, each an actor the maps draw, an item with an icon, or an icon the pack builds', () => {
        const icons = new Map(catalogue.items.map(i => [i.id, i.icon]));
        const drawn = Object.keys(MM_ACTOR_OBJECTS);
        const built = [...Object.keys(MM_ICON_RESOURCES), ...Object.keys(MM_TINTED_ICONS)];
        const people = Object.keys(MM_PORTRAITS).map(portraitIcon);
        for (const [id, shown] of Object.entries(STEP_PICTURES)) {
            expect([1, 2], id).toContain(shown.length);
            for (const s of shown) {
                if ('actor' in s) expect(drawn, id).toContain(s.actor);
                else if ('item' in s) expect(built, `${id}: ${s.item}`).toContain(icons.get(s.item));
                else expect([...built, ...people], id).toContain(s.icon);
            }
        }
    });

    it('never shows neighbours the same picture', () => {
        const same = steps.filter((s, i) => {
            const [shown, before] = [STEP_PICTURES[s.id] ?? [], STEP_PICTURES[steps[i - 1]?.id ?? ''] ?? []];
            return shown.some(a => before.some(b => JSON.stringify(a) === JSON.stringify(b)));
        });
        expect(same.map(s => s.id)).toEqual([]);
    });

    it('shows nobody for a boss its step does not name', () => {
        const bosses = steps.filter(s => s.title.startsWith('Beat the temple’s boss') || s.id === 'great_bay_boss').map(s => s.id);
        expect(bosses).toEqual(['woodfall_boss', 'snowhead_boss', 'great_bay_boss', 'stone_tower_boss']);
        for (const id of bosses)
            for (const s of STEP_PICTURES[id] ?? []) expect(Object.keys(s), id).toEqual(['item']);
    });
});
