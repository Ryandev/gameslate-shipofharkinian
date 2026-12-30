import type { Catalogue, Condition, ConditionResult, GameState, ManualSection, ReferenceEntry, SpoilerLevel } from '@mabelguide/sdk';
import {
    createEvaluationContext,
    evaluate,
    getActiveChips,
    getMissionReach,
    isMissionSectionWithheld,
    manualSectionRevealed,
    namesMatcher,
    referenceFound,
    referenceNow,
    spoilerView,
    unseenNames,
    walkthroughReach,
} from '@mabelguide/sdk';

/*
 * For tests: every line of text a pack's pages draw by name on a save at a spoiler level, as the
 * core decides it (docs/specs/spoilers.md in the core: SPOILERS-05 to 11, 23). Each line is
 * `<what>: <text>`. Every area counts as visited (none is passed as unvisited), so more is drawn
 * here than the app would: a test that finds no twist in it holds for the app too.
 */

const reachOf = (r: string): ConditionResult => (r === 'reached' ? 'met' : r === 'ahead' ? 'unmet' : 'unknown');

function entryText(e: ReferenceEntry, holds: (c: Condition) => boolean): string[] {
    const reward = typeof e.reward === 'string' ? [e.reward] : (e.reward ?? []).map(t => t.text);
    return [
        e.title,
        e.badge,
        e.summary,
        e.where,
        e.needsText,
        ...reward,
        ...(e.notes ?? []),
        ...(e.uses ?? []),
        /* a line with a reveal is out until it is met, whatever the level (the core's PADREF-34) */
        ...(e.rows ?? []).filter(r => !r.revealWhen || holds(r.revealWhen)).flatMap(r => [r.label, r.detail]),
    ].filter((s): s is string => s !== undefined);
}

/** Ref's pages as the core offers them: one with a reveal not met, or not read, isn't there below "Everything". */
export function offeredPages(cat: Catalogue, state: GameState | null, level: SpoilerLevel): ManualSection[] {
    const ctx = state ? createEvaluationContext(cat, state) : {};
    return (cat.manual?.sections ?? []).filter(p =>
        manualSectionRevealed(p, { result: p.revealWhen && state ? evaluate(p.revealWhen, state, ctx) : 'unknown', showsAll: level === 'all' }));
}

/** The Reference sections those pages draw. */
export const sectionsOn = (pages: readonly ManualSection[]): Set<string> =>
    new Set(pages.flatMap(p => (p.kind === 'onScreen' ? [] : p.kind === 'story' && p.soFar ? [p.ref, p.soFar] : [p.ref])));

export function drawnText(cat: Catalogue, state: GameState, level: SpoilerLevel): string[] {
    const ctx = createEvaluationContext(cat, state);
    const names = namesMatcher(
        unseenNames({ catalogue: cat, state, ctx, level, isRevealed: () => false, unvisitedAreas: [] }),
    );
    const holds = (c: Condition) => evaluate(c, state, ctx) === 'met';
    const safe = (c: Condition | undefined) => (c ? evaluate(c, state, ctx) : undefined);
    const shown = (found: ConditionResult | 'none', gate: Condition | undefined, title: string) =>
        spoilerView(level, { found, safe: safe(gate), kind: 'title', namesUnseen: names(title) }) === 'shown';
    const out: string[] = [];
    const add = (what: string, texts: Array<string | undefined>) => {
        for (const t of texts) if (t !== undefined) out.push(`${what}: ${t}`);
    };

    for (const m of cat.missions) {
        if (isMissionSectionWithheld(level, { section: m.section, sections: cat.missionSections }, state, ctx)) continue;
        add('section', [m.section]);
        if (m.availableWhen && level !== 'found' && evaluate(m.availableWhen, state, ctx) !== 'met') continue;
        if (!shown(reachOf(getMissionReach(m, state, ctx)), m.revealWhen, m.title)) continue;
        const reward = typeof m.reward === 'string' ? [m.reward] : (m.reward ?? []).map(t => t.text);
        add(`mission ${m.id}`, [m.title, m.where, m.location, m.needsText, ...reward, m.detail, m.ask]);
        add(`mission ${m.id}`, (m.steps ?? []).map(s => s.label));
    }

    const walkthrough = cat.walkthrough;
    if (walkthrough) {
        const reach = walkthroughReach(walkthrough, state, ctx);
        for (const c of walkthrough.chapters) {
            if (!shown(reach.chapter(c.id), c.revealWhen, c.title)) continue;
            add(`chapter ${c.id}`, [c.title]);
            for (const s of c.steps)
                if (shown(reach.step(s.id), s.revealWhen, s.title)) add(`step ${s.id}`, [s.title, s.text]);
        }
    }

    /* a page held back takes its name and its section with it; an entry is there while its `when` allows */
    const pages = offeredPages(cat, state, level);
    const onPages = sectionsOn(pages);
    for (const page of pages)
        if (page.kind === 'onScreen') add(`page ${page.id}`, [page.title, ...page.callouts.flatMap(c => [c.label, c.text])]);
    for (const sec of referenceNow(cat.reference, state, ctx).filter(r => onPages.has(r.id))) {
        add('page', pages.filter(p => p.kind !== 'onScreen' && p.ref === sec.id).map(p => p.title));
        add(`reference section ${sec.id}`, [sec.title, sec.badge, sec.intro]);
        for (const e of sec.entries)
            if (shown(referenceFound(e, state, ctx), e.revealWhen, e.title)) add(`reference ${e.id}`, entryText(e, holds));
    }
    /* an item's details open from its slot, drawn once it's held (or at level 3) */
    for (const e of cat.itemGuide ?? [])
        if (level === 'all' || (e.item && evaluate({ has: e.item }, state, ctx) === 'met'))
            add(`item guide ${e.id}`, entryText(e, holds));

    for (const chip of getActiveChips(cat, state, { location: 'here' }, ctx))
        add(`chip ${chip.id}`, [chip.label, chip.prompt]);
    add('layout', cat.inventoryLayouts.map(l => l.title));
    add('counter', cat.counters.map(c => c.label));
    add('collectibles', cat.collectibles.map(c => c.title));
    return out;
}

/** The drawn lines that match `word`. */
export const linesNaming = (lines: readonly string[], word: RegExp): string[] => lines.filter(l => word.test(l));
