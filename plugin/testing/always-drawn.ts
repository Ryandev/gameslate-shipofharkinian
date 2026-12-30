import type { Catalogue, ReferenceEntry } from '@mabelguide/sdk';

/* what the thing's own slot opens, there only while its `when` asks that it is found (`foundOnes`) */
function onlyOnceFound({ when, done }: ReferenceEntry): boolean {
    if (!when || !done) return false;
    const asked = 'all' in when ? when.all : [when];
    return asked.some(c => JSON.stringify(c) === JSON.stringify(done));
}

/**
 * The pack as `spoilerProblems` should read it. That check takes every Ref entry for always drawn and doesn't read
 * its `when`, so it would report "Kafei's Mask" on a page that has it only once the player holds the mask.
 */
export const alwaysDrawn = (cat: Catalogue): Catalogue => ({
    ...cat,
    reference: cat.reference.map(s => ({ ...s, entries: s.entries.filter(e => !onlyOnceFound(e)) })),
});
