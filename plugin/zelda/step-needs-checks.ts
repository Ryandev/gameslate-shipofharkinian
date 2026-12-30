import type { CatalogueItem, Condition, Walkthrough } from '@mabelguide/sdk';

/*
 * For tests (OOT-189, MM-200): what a walkthrough's steps ask for, read from their words and their `needs`, so an
 * errand told only in a sentence is found.
 */

type Step = Walkthrough['chapters'][number]['steps'][number];

/** What doing a step puts in Link's hands: the first way its condition gives is the usual one. */
export function itemsGiven(done: Condition | undefined): string[] {
    if (!done) return [];
    if ('has' in done) return [done.has];
    if ('all' in done) return done.all.flatMap(itemsGiven);
    return 'any' in done ? itemsGiven(done.any[0]) : [];
}

/** Everyday words for a thing ("a keg"), beside its name in the catalogue. */
export type Words = ReadonlyArray<readonly [RegExp, string]>;

/* names count in small letters too: "hot spring water" told in passing hid an errand no step sent anybody on (MM-209) */
const plain = (text: string) => text.replaceAll('’', "'").toLowerCase();

export function itemsNamed(text: string, items: readonly CatalogueItem[], words: Words): string[] {
    const line = plain(text);
    const labels = items.map(i => ({ id: i.id, label: plain(i.label) })).filter(i => line.includes(i.label));
    /* "Hot Spring Water" says nothing of "Spring Water" */
    const byLabel = labels.filter(i => !labels.some(o => o.id !== i.id && o.label.includes(i.label) && !line.replaceAll(o.label, '').includes(i.label))).map(i => i.id);
    return [...new Set([...byLabel, ...words.filter(([word]) => word.test(text.replaceAll('’', "'"))).map(([, id]) => id)])];
}

export interface Reasons {
    /** what Link starts with */
    start: readonly string[];
    /** used up, so held once is not held now: a step that names one lists it, whoever gave it first */
    usedUp: readonly string[];
    /** needed, and got on the way with no step of its own: where */
    onTheWay: Readonly<Record<string, string>>;
    /** `step: item` a step names and neither lists nor gives: why */
    named: Readonly<Record<string, string>>;
}

export const stepsIn = (walkthrough: Walkthrough): Step[] => walkthrough.chapters.flatMap(c => c.steps);

/** Each step with what the steps before it have given, on a walk from a new game. */
const walked = (steps: readonly Step[], start: readonly string[]) =>
    steps.map((step, i) => ({ step, held: new Set([...start, ...steps.slice(0, i).flatMap(s => itemsGiven(s.done))]) }));

/** `step: item` for each thing a step's words name that it doesn't list, doesn't give, and Link needn't have by then. */
export const namedOnly = (steps: readonly Step[], items: readonly CatalogueItem[], words: Words, reasons: Reasons): string[] =>
    walked(steps, reasons.start).flatMap(({ step, held }) => {
        const said = new Set([...(step.needs ?? []), ...itemsGiven(step.done), ...[...held].filter(id => !reasons.usedUp.includes(id))]);
        return itemsNamed(`${step.title} ${step.text}`, items, words)
            .filter(id => !said.has(id))
            .map(id => `${step.id}: ${id}`);
    });

/** `step: item` for each thing a step lists that no step before it gives. */
export const neverGiven = (steps: readonly Step[], reasons: Reasons): string[] =>
    walked(steps, reasons.start).flatMap(({ step, held }) =>
        (step.needs ?? []).filter(id => !held.has(id) && !(id in reasons.onTheWay)).map(id => `${step.id}: ${id}`),
    );

/** `step: item` for each thing the game's code asks for there (`really`) that the step doesn't list and no step before it always gives. */
export const leftUnsaid = (steps: readonly Step[], reasons: Reasons, really: Readonly<Record<string, readonly string[]>>): string[] =>
    walked(steps, reasons.start).flatMap(({ step, held }) =>
        (really[step.id] ?? [])
            .filter(id => !(step.needs ?? []).includes(id) && (reasons.usedUp.includes(id) || !held.has(id)))
            .map(id => `${step.id}: ${id}`),
    );
