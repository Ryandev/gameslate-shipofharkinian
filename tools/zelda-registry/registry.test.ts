import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ZELDA_GAMES } from './games.js';
import { gameHints, gameManifest, jsonText } from './manifest.js';

/* The committed registry entries are what `yarn registry:build` writes from the tables. */

const REGISTRY_DIR = path.resolve(__dirname, '../../plugin/registry/games');
const committed = (gameId: string, file: string) =>
    fs.readFileSync(path.join(REGISTRY_DIR, gameId, file), 'utf8');

describe('the committed registry entries', () => {
    for (const game of ZELDA_GAMES) {
        it(`are up to date for ${game.gameId} (run yarn registry:build)`, () => {
            expect(committed(game.gameId, 'manifest.json')).toBe(jsonText(gameManifest(game)));
            expect(committed(game.gameId, 'hints.json')).toBe(jsonText(gameHints(game)));
        });
    }
});
