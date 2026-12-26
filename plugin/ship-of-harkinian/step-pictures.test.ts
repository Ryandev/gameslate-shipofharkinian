import { describe, expect, it } from 'vitest';
import { OOT_ACTOR_OBJECTS } from '../zelda/tools/data/actor-tables.js';
import { OOT_ICON_SYMBOLS, OOT_TINTED_ICONS } from '../zelda/tools/data/icon-tables.js';
import { walkthrough } from './catalogue/walkthrough.js';
import { catalogue } from './pack.js';
import { STEP_PICTURES, STEPS_WITHOUT_PICTURE } from './catalogue/step-pictures.js';

const steps = walkthrough.chapters.flatMap(c => c.steps);

describe('core #731: who or what each step shows', () => {
    it('has every step once: with its pictures, or with why it has none', () => {
        const ids = steps.map(s => s.id).sort();
        expect([...Object.keys(STEP_PICTURES), ...Object.keys(STEPS_WITHOUT_PICTURE)].sort()).toEqual(ids);
    });

    it('shows one or two, each an actor the maps draw or an item with an icon', () => {
        const icons = new Map(catalogue.items.map(i => [i.id, i.icon]));
        const drawn = Object.keys(OOT_ACTOR_OBJECTS);
        for (const [id, shown] of Object.entries(STEP_PICTURES)) {
            expect([1, 2], id).toContain(shown.length);
            for (const s of shown) {
                if ('actor' in s) expect(drawn, id).toContain(s.actor);
                else expect([...Object.keys(OOT_ICON_SYMBOLS), ...Object.keys(OOT_TINTED_ICONS)], `${id}: ${s.item}`).toContain(icons.get(s.item));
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
