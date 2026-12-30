import type { Catalogue, Condition, Manual, ManualSection, ReferenceEntry } from '@mabelguide/sdk';

/*
 * Ref page by page, as the core draws a game's manual (its docs/specs/ref-manual.md). Shared by both games; each
 * names its own pages, and every section of its Reference is on one of them.
 */

/** Enemies is the core's list of what the maps' notes tell (`actorNotes.reference`), so its page names no section. */
type EnemiesPage = Omit<Extract<ManualSection, { kind: 'bestiary' }>, 'ref'>;
export type ManualPage = Exclude<ManualSection, { kind: 'bestiary' }> | EnemiesPage;

/** The pack with its pages. Enemies has a page once the pack has the list it draws. */
export function withManual(cat: Catalogue, pages: { logo: string; sections: readonly ManualPage[] }): Catalogue {
    const enemies = cat.actorNotes?.reference?.id;
    const sections = pages.sections.flatMap((p): ManualSection[] => {
        if (p.kind !== 'bestiary') return [p];
        return enemies === undefined ? [] : [{ ...p, ref: enemies }];
    });
    const manual: Manual = { logo: pages.logo, sections };
    return { ...cat, manual };
}

/**
 * When any of them is found, for the page that shows them: a page's reveal that can't be read keeps it back, where
 * an entry's `when` that can't would draw them all, the title screen's every item by name.
 */
export const anyFound = (found: readonly ReferenceEntry[]): Condition => ({ any: found.flatMap(e => e.done ?? []) });

/** When any of them has its name, for a page of nothing but names: the core draws a list with none as a column of
 * empty cards, a Reveal on each. */
export const anyNamed = (entries: readonly ReferenceEntry[]): Condition => ({ any: entries.flatMap(e => e.revealWhen ?? []) });

const bothOf = (a: Condition | undefined, b: Condition): Condition => (a ? { all: [a, b] } : b);

/** A page's card draws an entry's summary and its uses, where a slot's sheet draws the uses alone. */
export function onceSaid({ uses, ...e }: ReferenceEntry): ReferenceEntry {
    return e.summary === undefined && uses ? { ...e, uses } : e;
}

/**
 * What the player has found of the things their inventory slots describe, in the slots' own words. An entry is there
 * once its thing is held (or was, before what it was traded up to: its `done`), and its title is never drawn before.
 */
export function foundOnes(guide: readonly ReferenceEntry[]): ReferenceEntry[] {
    return guide.map(e => {
        const held = e.done ?? (e.item === undefined ? undefined : { has: e.item });
        if (!held) throw new Error(`nothing says when ${e.id} is found`);
        return { ...onceSaid(e), id: `found_${e.id}`, when: bothOf(e.when, held), done: held };
    });
}
