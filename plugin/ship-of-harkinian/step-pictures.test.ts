import { describe, expect, it } from 'vitest';
import { OOT_ACTOR_OBJECTS } from '../zelda/tools/data/actor-tables.js';
import { OOT_ICON_SYMBOLS, OOT_TINTED_ICONS } from '../zelda/tools/data/icon-tables.js';
import { OOT_PORTRAITS, portraitIcon } from '../zelda/tools/data/portraits.js';
import { walkthrough } from './catalogue/walkthrough.js';
import { catalogue } from './pack.js';
import { STEP_PICTURES, STEPS_WITHOUT_PICTURE } from './catalogue/step-pictures.js';

const steps = walkthrough.chapters.flatMap(c => c.steps);

describe('core #731: who or what each step shows', () => {
    it("OOT-150: gives the catalogue each step's pictures, and nothing to a step without", () => {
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
        const drawn = Object.keys(OOT_ACTOR_OBJECTS);
        const built = [...Object.keys(OOT_ICON_SYMBOLS), ...Object.keys(OOT_TINTED_ICONS)];
        const people = Object.keys(OOT_PORTRAITS).map(portraitIcon);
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
});
