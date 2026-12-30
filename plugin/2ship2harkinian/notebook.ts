import { evaluate, type GameState } from '@mabelguide/sdk';
import { MM_MASK_GUIDE } from './data/masks.js';
import { MM_OCARINA_SONGS } from './data/songs.js';
import type { EvaluatedMmScheduleEntry } from './schedule.js';

/*
 * What the Bombers' Notebook may tell (MM-54). The core draws a timeline as the pack gives it, at
 * every spoiler level, so the pack holds back what isn't found: an entry until its person is in the
 * save's own notebook, and in an entry's text each mask, song or prize Link hasn't got.
 */

const UNFOUND_MASK = 'a mask you haven’t found';
const UNLEARNED_SONG = 'a song you haven’t learned';
const UNFOUND_ITEM = 'something you haven’t found';

interface Veiled {
    name: string;
    /** the item that shows it is found */
    item: string;
    instead: string;
}

/* longest first: "Inverted Song of Time" before the "Song of Time" inside it */
const VEILED: readonly Veiled[] = [
    ...Object.values(MM_MASK_GUIDE).map(m => ({ name: m.name, item: m.id, instead: UNFOUND_MASK })),
    ...MM_OCARINA_SONGS.map(s => ({ name: s.name, item: s.unlockedBy ?? s.id, instead: UNLEARNED_SONG })),
    { name: 'Gilded Sword', item: 'gilded_sword', instead: UNFOUND_ITEM },
    { name: 'Pendant of Memories', item: 'pendant_of_memories', instead: UNFOUND_ITEM },
].sort((a, b) => b.name.length - a.name.length);

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** `text` with every mask, song and prize Link hasn't got left unnamed. */
export function veil(text: string, held: ReadonlySet<string>): string {
    const out = VEILED.filter(v => !held.has(v.item)).reduce(
        (t, v) => t.replace(new RegExp(`(?:\\b(?:the|an?) )?${v.name}`, 'gi'), v.instead),
        text,
    );
    /* two in one line read as one kind of thing twice */
    const once = out.replace(`${UNFOUND_MASK} & ${UNFOUND_MASK}`, 'two masks you haven’t found');
    return capital(once);
}

/** The entry's person is known to Link, or what it earns is already his. */
export const isEntryKnown = (e: EvaluatedMmScheduleEntry, state: GameState): boolean =>
    e.reward === 'obtained' || evaluate(e.knownWhen, state) === 'met';
