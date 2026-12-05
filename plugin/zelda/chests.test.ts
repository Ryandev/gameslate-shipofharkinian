import { describe, expect, it } from 'vitest';
import { CHEST_ITEMS as MM_CHEST_ITEMS } from '../2ship2harkinian/pins.js';
import { CHEST_ITEMS as OOT_CHEST_ITEMS } from '../ship-of-harkinian/catalogue/chests.js';
import type { ChestItem } from './chests.js';
import { DUNGEON_ITEM_RULES } from './chests.js';
import { MM_CHEST_GI_LABELS, OOT_CHEST_GI_LABELS } from './tools/data/actor-labels.js';
import type { ChestLabel } from './tools/data/specs.js';

/*
 * A chest rule matches pins by label, so a label no chest pin carries is a rule that never
 * applies. Until 2026-12-05 OoT had Fire and Light Arrow rows (no chest gives either) and MM a
 * Kokiri Sword row (Link starts with it).
 */
const GAMES: [string, readonly ChestItem[], ReadonlyMap<number, ChestLabel>][] = [
    ['oot', OOT_CHEST_ITEMS, OOT_CHEST_GI_LABELS],
    ['mm', MM_CHEST_ITEMS, MM_CHEST_GI_LABELS],
];

describe.each(GAMES)('%s chest rules', (_game, rows, labels) => {
    const produced = new Set([...labels.values()].map(l => l.label));

    it.each(rows.map(r => r.chest))('%s is a label the chest table gives a pin', chest => {
        expect(produced).toContain(chest);
    });

    it.each(DUNGEON_ITEM_RULES.map(r => r.match.label ?? ''))('%s is one too', chest => {
        expect(produced).toContain(chest);
    });
});
