/*
 * Writes the Zelda ports' committed registry entries, plugin/registry/games/<gameId>/
 * {manifest.json,hints.json}, from this repo's own tables:
 *
 *   yarn registry:build
 *
 * registry.test.ts fails when the committed files and the tables disagree.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gameHints, gameManifest, jsonText } from './manifest.js';
import { ZELDA_GAMES } from './games.js';

const REGISTRY_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../plugin/registry');

for (const game of ZELDA_GAMES) {
    const dir = join(REGISTRY_DIR, 'games', game.gameId);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'manifest.json'), jsonText(gameManifest(game)));
    writeFileSync(join(dir, 'hints.json'), jsonText(gameHints(game)));
    console.log(`Wrote ${game.gameId}: ${game.scenes.length} mapped locations, ${game.hints.length} hints`);
}
