import type { AssetOutput } from '@mabelguide/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import mmPack from '../2ship2harkinian/pack.js';
import { NOTEBOOK_PICTURES } from '../2ship2harkinian/side-pictures.js';
import assets from '../assets.js';
import ootPack from '../ship-of-harkinian/pack.js';
import { ARCHIVES, archiveInput, closeArchives } from './tools/map/archive-files.js';

afterAll(closeArchives);

/* a speck or a sliver of the square is no picture: a boss's 128 px one, an item's 32 */
const LEAST_DRAWN = 0.08;
function isDrawn(out: AssetOutput | undefined): boolean {
    if (out?.kind !== 'image' || !(out.pixels instanceof Uint8Array)) return false;
    const alphas = out.pixels.filter((_, i) => i % 4 === 3);
    return alphas.filter(a => a > 0).length / alphas.length >= LEAST_DRAWN;
}

describe.each([
    ['OOT-150, OOT-186', 'oot', 'ship-of-harkinian', ootPack.catalogue, {}],
    ['MM-153, MM-197', 'mm', '2ship2harkinian', mmPack.catalogue, NOTEBOOK_PICTURES],
] as const)('%s: the pictures the steps and the side quests name', (criterion, game, id, catalogue, notebook) => {
    it.skipIf(!ARCHIVES[game])(
        `${criterion}: a build from the player's archive makes every one`,
        () => {
            const extractor = assets.extractors.get(id)?.();
            if (!extractor) throw new Error(`no extractor for ${id}`);
            const inputs = [archiveInput(ARCHIVES[game] ?? '')];
            const listed = new Set(extractor.listAssets(inputs, 'folder').assets.map(a => a.id));
            const build = (asset: string) => (listed.has(asset) ? extractor.buildAsset(asset, inputs) : []);
            const icons = [...build('icons'), ...[...listed].filter(a => a.startsWith('portrait.')).flatMap(build)];
            const iconNames = new Map(catalogue.items.map(i => [i.id, i.icon]));
            const shown = (catalogue.walkthrough?.chapters ?? []).flatMap(c => c.steps.flatMap(s => (s.shows ?? []).map(show => ({ step: s.id, show }))));
            const quests = catalogue.missions.flatMap(m => (m.shows ?? []).map(show => ({ step: m.id, show })));
            const entries = Object.entries(notebook).map(([step, show]) => ({ step, show }));
            expect(quests.length).toBeGreaterThan(6);
            shown.push(...quests, ...entries);
            expect(shown.length).toBeGreaterThan(40);
            const missing = shown.filter(({ show }) => {
                if ('actor' in show) return !isDrawn(build(`actor.${show.actor}`)[0]);
                const icon = 'item' in show ? iconNames.get(show.item) : show.icon;
                return !isDrawn(icons.find(o => 'id' in o && o.id === icon));
            });
            expect(missing).toEqual([]);
        },
        300_000, // room for a loaded machine, not a budget
    );
});
