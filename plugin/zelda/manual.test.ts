import { describe, expect, it } from 'vitest';
import { manualSections, reachOf, stageReaches } from './manual.js';

const stages = [
    { id: 'a', closedBy: { flag: 'a_done' } },
    { id: 'b', closedBy: { has: 'b_item' } },
    { id: 'c', closedBy: undefined },
];

describe('stageReaches', () => {
    it('reaches the first stage from the start and each other once every one before it is closed', () => {
        const r = stageReaches(stages);
        expect([...r.entries()]).toEqual([
            ['a', undefined],
            ['b', { flag: 'a_done' }],
            ['c', { all: [{ flag: 'a_done' }, { has: 'b_item' }] }],
        ]);
    });

    it('refuses a stage after one nothing closes', () =>
        expect(() => stageReaches([...stages, { id: 'd', closedBy: undefined }])).toThrow(/never closed \(c\)/));

    it('refuses a person met in a stage that isn’t there', () =>
        expect(() => reachOf(stageReaches(stages), 'zz')).toThrow(/no story stage zz/));
});

describe('manualSections', () => {
    const text = { title: 'T', summary: 'S', notes: ['N'] };
    const input = {
        backstory: [{ id: 'legend', ...text }],
        stages,
        story: { a: text, b: text, c: text },
        people: [
            { id: 'p', title: 'P', revealWhen: { flag: 'met_p' } },
            { id: 'q', title: 'Q', revealWhen: undefined },
        ],
        peopleText: { p: { summary: 'who', where: 'here' }, q: { summary: 'q', where: 'there', notes: ['more'] } },
        howToPlay: [
            { id: 'controls', title: 'Controls', rows: [{ label: 'A', detail: 'act' }] },
            { id: 'moves', title: 'Moves', summary: 'how', rows: [{ label: 'Roll', detail: 'roll' }] },
        ],
    };

    it('reads in a manual’s order: backstory, story, characters, how to play', () =>
        expect(manualSections(input).map(s => s.id)).toEqual(['backstory', 'story_so_far', 'people', 'how_to_play']));

    it('gives each story entry its stage’s reach, and a person their reveal and Where line', () => {
        const [, story, people] = manualSections(input);
        expect(story?.entries.map(e => [e.id, e.revealWhen])).toEqual([
            ['story_a', undefined],
            ['story_b', { flag: 'a_done' }],
            ['story_c', { all: [{ flag: 'a_done' }, { has: 'b_item' }] }],
        ]);
        expect(people?.entries).toEqual([
            { id: 'person_p', title: 'P', summary: 'who', where: 'here', revealWhen: { flag: 'met_p' } },
            { id: 'person_q', title: 'Q', summary: 'q', where: 'there', notes: ['more'] },
        ]);
    });

    it('gives a how-to-play entry its summary only where the text has one', () =>
        expect(manualSections(input)[3]?.entries).toEqual([
            { id: 'how_controls', title: 'Controls', rows: [{ label: 'A', detail: 'act' }] },
            { id: 'how_moves', title: 'Moves', summary: 'how', rows: [{ label: 'Roll', detail: 'roll' }] },
        ]));

    it('refuses a stage or a person with no text', () => {
        expect(() => manualSections({ ...input, story: { a: text, b: text } })).toThrow(/no story text for c/);
        expect(() => manualSections({ ...input, peopleText: {} })).toThrow(/no person text for p/);
    });
});
