import type { CatalogueItem, Condition, ReferenceEntry, ReferenceRow, ReferenceSection } from '@mabelguide/sdk';

/*
 * Ref's "The way on" (OOT-144, MM-144): a card for each kind of obstacle, for both games. The core calls a card open when
 * its `done` holds, and also when every item in `needs` is held. So an item that opens it at one age only, or not without
 * magic, is never in `needs`: it is a way, whose line shows once it is held, and `done` has all it takes.
 */

/** One thing that gets Link past, and what else it takes: magic, the bow. */
export interface Opener {
    item: string;
    also?: readonly Condition[];
}
export interface Way extends Opener {
    /** how it is used here, on a line drawn only once the thing is held */
    says: string;
    /** the only age that can use it */
    by?: 'child' | 'adult';
    /** it works on some and not on others, so holding it never opens the card */
    onlySome?: true;
}

type Opens =
    /** words alone: nothing Link owns decides it */
    | { opens: 'words'; needsText: string }
    /** all of these, at any age; or while this holds, which does without them */
    | { opens: 'all'; needs: readonly [string, ...string[]]; orWhile?: Condition }
    /** any one of these; holding them all has to be enough at either age, as the core reads the list so */
    | { opens: 'anyOf'; these: readonly Opener[] }
    | { opens: 'ways'; needsText: string; ways: readonly Way[] };

export type WayOnCard = Opens & {
    id: string;
    title: string;
    summary: string;
    notes?: string[];
    needsText?: string;
    revealWhen?: Condition;
};

export interface WayOnGame {
    items: readonly CatalogueItem[];
    /** when a line may say that Link comes in two ages */
    agesKnown?: Condition;
    cards: readonly WayOnCard[];
}

export const WAY_ON_SECTION_ID = 'way_on';

const AGE_FLAG = { child: 'is_child', adult: 'is_adult' } as const;
const AGE_WORDS = { child: 'Only as a child.', adult: 'Only as an adult.' } as const;

const held = (item: string): Condition => ({ has: item });

const itOpens = ({ item, also = [] }: Opener): Condition => ({ all: [held(item), ...also] });
const wayOpens = (w: Way): Condition => itOpens(w.by ? { item: w.item, also: [{ flag: AGE_FLAG[w.by] }, ...(w.also ?? [])] } : w);

function doneOf(card: WayOnCard): Condition | undefined {
    switch (card.opens) {
        case 'words':
            return undefined;
        case 'all':
            return card.orWhile ? { any: [{ all: card.needs.map(held) }, card.orWhile] } : { all: card.needs.map(held) };
        case 'anyOf':
            return { any: card.these.map(itOpens) };
        case 'ways':
            return { any: card.ways.filter(w => !w.onlySome).map(wayOpens) };
    }
}

export function wayOnSection({ items, agesKnown, cards }: WayOnGame): ReferenceSection {
    const labelOf = (id: string): string => {
        const label = items.find(i => i.id === id)?.label;
        if (label === undefined) throw new Error(`no item ${id}`);
        return label;
    };
    const linesOf = ({ item, says, by }: Way): ReferenceRow[] => {
        const label = labelOf(item);
        if (!by || !agesKnown) return [{ label, detail: says, revealWhen: held(item) }];
        return [
            { label, detail: says, revealWhen: { all: [held(item), { not: agesKnown }] } },
            { label, detail: `${says} ${AGE_WORDS[by]}`, revealWhen: { all: [held(item), agesKnown] } },
        ];
    };
    const entryOf = (card: WayOnCard): ReferenceEntry => {
        const { id, title, summary, notes, needsText, revealWhen } = card;
        const done = doneOf(card);
        const listed = card.opens === 'all' ? [...card.needs] : card.opens === 'anyOf' ? card.these.map(t => t.item) : [];
        return {
            id,
            title,
            summary,
            ...(notes ? { notes } : {}),
            ...(needsText ? { needsText } : {}),
            ...(listed.length > 0 ? { needs: listed } : {}),
            ...(card.opens === 'ways' ? { rows: card.ways.flatMap(linesOf) } : {}),
            ...(done ? { done } : {}),
            ...(revealWhen ? { revealWhen } : {}),
        };
    };
    return {
        id: WAY_ON_SECTION_ID,
        title: 'The way on',
        intro: 'What stands in your way, and what gets you past it.',
        /* a count of the cards open would say how many are still to find */
        badge: '',
        entries: cards.map(entryOf),
    };
}
