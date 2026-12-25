import { evaluate, isPinCollected, type PinRule } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { catalogueOf, holdingEverything, inPlay, MOVED_FILES, PLAIN_FILES, type FileKind } from '../testing/file-kinds.js';
import { MOVED, NOT_MOVED } from './moved.js';

/* A file whose things aren't where the game put them, in both games (moved.ts). */

/* a scene no rule is about */
const SOMEWHERE = 0x55;

describe('OOT-90, MM-90: which files are laid out as the game made them', () => {
    const MASTER_QUEST: FileKind = { game: 'oot', kind: 'Master Quest', id: 1 };
    it.each([...PLAIN_FILES, MASTER_QUEST])('$game, $kind is', file => {
        expect([MOVED, NOT_MOVED].map(c => evaluate(c, inPlay(file, SOMEWHERE)))).toEqual(['unmet', 'met']);
    });
    /* a Boss Rush too, which starts with every boss's flag set: what goes by one asks NOT_MOVED first */
    it.each(MOVED_FILES)('$game, $kind is not', file => {
        expect([MOVED, NOT_MOVED].map(c => evaluate(c, inPlay(file, SOMEWHERE)))).toEqual(['met', 'unmet']);
    });
});

const ticking = (game: FileKind['game']): PinRule[] => catalogueOf(game).pinRules.filter(r => r.collectedBy);

/* a pin the rule is about, with a flag of its own (`taken` or not), on the rule's own map */
function ticked(rule: PinRule, file: FileKind, taken: boolean): boolean {
    const state = holdingEverything(file, SOMEWHERE);
    const { at, ids, label, labelContains, kind } = rule.match;
    const pin = {
        id: ids?.[0] ?? 'pin',
        label: label ?? labelContains ?? 'Pin',
        kind: kind ?? 'poi',
        collectedBy: { bit: { set: 'own', index: 0, mask: 1 } },
    };
    return isPinCollected(pin, [rule], {
        ...state,
        locationId: at ?? state.locationId,
        flagSets: { ...state.flagSets, own: [taken ? 1 : 0] },
    });
}

describe('OOT-91, MM-91: what ticks a pin where things are moved', () => {
    it.each(MOVED_FILES)('$game, $kind: with everything held and every count full, its own flag alone', file => {
        const rules = ticking(file.game);
        expect(rules.length).toBeGreaterThan(5);
        expect(rules.filter(r => ticked(r, file, false)).map(r => r.id)).toEqual([]);
        expect(rules.filter(r => !ticked(r, file, true)).map(r => r.id)).toEqual([]);
    });

    it.each(PLAIN_FILES)('$game, $kind: what is held still says so', file => {
        expect(ticking(file.game).filter(r => !ticked(r, file, false)).map(r => r.id)).toEqual([]);
    });
});

describe('MM-91: a full count says nothing of the place it is counted in', () => {
    const { counters, collectibles, inventoryLayouts } = catalogueOf('mm');
    const [PLAIN, RANDOMIZER] = [0, 1];
    const cardsAt = (scene: number, id: number, more: object) => {
        const read = inPlay({ game: 'mm', id }, scene, more).counters ?? {};
        return inventoryLayouts
            .flatMap(l => (l.kind === 'counters' ? l.counters : []))
            .flatMap(c => counters.filter(x => x.id === c && c in read && /Fairies|Skulltula/.test(x.label)))
            .map(c => [c.label, read[c.id], c.opens?.checklist ?? collectibles.find(s => s.counter === c.id)?.id]);
    };
    it.each([
        ['Stray Fairies', 0x1b, { strayFairies: 15 }, 15, 'stray_fairies_woodfall'],
        ['Gold Skulltula', 0x27, { skullTokenCount: 30 << 16 }, 30, 'gold_skulltulas'],
    ])('%s: the card says how many, and opens no list', (label, scene, more, count, list) => {
        expect(cardsAt(scene, RANDOMIZER, more)).toEqual([[expect.stringContaining(label), count, undefined]]);
        expect(cardsAt(scene, PLAIN, more)).toEqual([[expect.stringContaining(label), count, list]]);
    });
});
