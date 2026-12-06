import type { CounterRowCell } from '@gameslate/sdk';

/*
 * The Inventory panel's key and token row for the two Zelda ports: the dungeon's small keys, its
 * boss key, and the Gold Skulltula tokens (and in Majora's Mask the area's Stray Fairies). A cell
 * whose counter or flag isn't read (the title, the file select) is left out.
 */
const SMALL_KEY: CounterRowCell = { kind: 'count', counter: 'smallKeys', label: 'Small Key' };
const BOSS_KEY: CounterRowCell = {
    kind: 'held',
    id: 'boss_key',
    label: 'Boss Key',
    icon: 'boss_key',
    held: { flag: 'has_boss_key' },
};
const SKULLTULAS: CounterRowCell = { kind: 'count', counter: 'skulltulas', label: 'Skulltulas' };

export const OOT_COUNTER_ROW: CounterRowCell[] = [SMALL_KEY, BOSS_KEY, SKULLTULAS];

/* `skulltulas` is read only inside a Spider House, so the cell shows there alone */
export const MM_COUNTER_ROW: CounterRowCell[] = [
    SMALL_KEY,
    BOSS_KEY,
    SKULLTULAS,
    { kind: 'count', counter: 'strayFairies' },
];
