import { describe, expect, it } from 'vitest';
import { manualSections, reachOf, stageReaches, withPortraits } from './manual.js';
import { summariesEchoingTitles } from './story-saves.js';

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
            { id: 'person_p', title: 'P', summary: 'who', rows: [{ label: 'Where', detail: 'here' }], revealWhen: { flag: 'met_p' } },
            { id: 'person_q', title: 'Q', summary: 'q', rows: [{ label: 'Where', detail: 'there' }, { label: 'About', detail: 'more' }] },
        ]);
    });

    it('gives a how-to-play entry its summary only where the text has one', () =>
        expect(manualSections(input)[3]?.entries).toEqual([
            { id: 'how_controls', title: 'Controls', rows: [{ label: 'A', detail: 'act' }] },
            { id: 'how_moves', title: 'Moves', summary: 'how', rows: [{ label: 'Roll', detail: 'roll' }] },
        ]));

    it('gives a pictured person their picture as the entry’s icon, and no one else one', () => {
        const people = withPortraits(input.people, { p: {} });
        expect(people.map(p => p.icon)).toEqual(['person_p', undefined]);
        const [, , section] = manualSections({ ...input, people });
        expect(section?.entries.map(e => e.icon)).toEqual(['person_p', undefined]);
        expect(section?.entries[1]).not.toHaveProperty('icon');
    });

    it('refuses a picture for someone the manual doesn’t name', () =>
        expect(() => withPortraits(input.people, { p: {}, zz: {} })).toThrow(/pictures for no one in the manual: zz/));

    it('refuses a stage or a person with no text', () => {
        expect(() => manualSections({ ...input, story: { a: text, b: text } })).toThrow(/no story text for c/);
        expect(() => manualSections({ ...input, peopleText: {} })).toThrow(/no person text for p/);
    });
});

describe('summariesEchoingTitles', () => {
    it.each([
        ['three words of the title, in any case', 'Ganondorf, the Gerudo king', 'The Gerudo king, a man.', ['g: "the gerudo king"']],
        ['two words only', 'Darunia of the Gorons', 'Leader of the Goron tribe.', []],
        ['the same words in another order', 'The Four Giants', 'Giants, four of them, the guardians.', []],
        ['no summary', 'The Four Giants', undefined, []],
        ['a two-word title at the summary’s end', 'Skull Kid', 'They call him the Skull Kid', []],
    ])('%s', (_, title, summary, expected) =>
        expect(summariesEchoingTitles([{ id: 'g', title, summary }])).toEqual(expected));
});
