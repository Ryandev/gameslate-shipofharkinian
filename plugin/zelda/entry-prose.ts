import type { ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';

/*
 * For tests: the prose of a guide entry that lists rewards by count ("Rewards: a wallet at 10",
 * "200 Rupees -> a wallet"), which design rule 10 puts in the entry's `reward` tiers instead.
 */
const COUNTED_REWARD = [/\brewards?\s*:/i, /\bat \d[\d,]*(?![\d,:])/i, /\d[\d,]*\s+\w+\s*(->|→)/];

function proseOf(e: ReferenceEntry): string[] {
    return [
        e.where,
        e.needsText,
        e.summary,
        ...(e.notes ?? []),
        ...(e.uses ?? []),
        ...(e.rows ?? []).map(r => r.detail),
    ].filter((s): s is string => s !== undefined);
}

/** `<entry id>: <text>` for every line of prose that lists rewards by count */
export function countedRewardsInProse(entries: readonly ReferenceEntry[]): string[] {
    return entries.flatMap(e =>
        proseOf(e)
            .filter(text => COUNTED_REWARD.some(re => re.test(text)))
            .map(text => `${e.id}: ${text}`),
    );
}

export const entriesOf = (sections: readonly ReferenceSection[]): ReferenceEntry[] =>
    sections.flatMap(s => s.entries);
