import { MM_EXTRA_LOCATIONS, MM_ITEMS, MM_SCENES } from '../../plugin/zelda/tools/data/mm-scenes.js';
import { OOT_EXTRA_LOCATIONS, OOT_ITEMS, OOT_SCENES } from '../../plugin/zelda/tools/data/oot-scenes.js';
import { MM_HEADER, OOT_HEADER } from './data/headers.js';
import { MM_HINTS } from './data/mm-hints.js';
import { OOT_HINTS } from './data/oot-hints.js';
import type { GameSpec } from './manifest.js';

export const OOT: GameSpec = {
    gameId: 'ship-of-harkinian',
    header: OOT_HEADER,
    scenes: OOT_SCENES,
    extraLocations: OOT_EXTRA_LOCATIONS,
    items: OOT_ITEMS,
    hints: OOT_HINTS,
};

export const MM: GameSpec = {
    gameId: '2ship2harkinian',
    header: MM_HEADER,
    scenes: MM_SCENES,
    extraLocations: MM_EXTRA_LOCATIONS,
    items: MM_ITEMS,
    hints: MM_HINTS,
};

export const ZELDA_GAMES: readonly GameSpec[] = [OOT, MM];
