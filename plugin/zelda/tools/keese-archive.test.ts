import { afterAll, describe, expect, it } from 'vitest';
import { MM_ACTOR_OBJECTS, OOT_ACTOR_OBJECTS } from './data/actor-tables.js';
import { modelTriangles } from './display-list.js';
import { ARCHIVES, archiveInput, closeArchives } from './map/archive-files.js';
import { actorModel } from './model.js';
import { ZeldaResources } from './resources.js';

afterAll(closeArchives);

describe.each(['oot', 'mm'] as const)("OOT-176: the Keese of %s, from the player's own archive", game => {
    /** every texture a kind of Keese is drawn with, by name */
    const drawnWith = (kind: string): string[] => {
        const input = archiveInput(ARCHIVES[game] ?? '');
        const res = ZeldaResources.open([input], game, input);
        const entry = (game === 'oot' ? OOT_ACTOR_OBJECTS : MM_ACTOR_OBJECTS)[kind];
        const model = entry && actorModel(res.base, entry, game);
        if (!model) throw new Error(`no ${kind}`);
        return [...new Set(modelTriangles(res, model).map(t => t.tex?.split('/').at(-1) ?? 'none'))].sort();
    };
    const burning = (names: readonly string[]) => names.filter(n => n.startsWith('gFireKeese'));

    it.skipIf(!ARCHIVES[game])('only the Fire Keese burns', () => {
        const [plain, fire, ice] = ['keese', 'fire_keese', 'ice_keese'].map(drawnWith);
        expect(fire?.length).toBeGreaterThanOrEqual(4);
        expect(burning(fire ?? [])).toEqual(fire);
        expect(burning([...(plain ?? []), ...(ice ?? [])])).toEqual([]);
        expect(plain).toContain('gKeeseWingTex');
        expect(ice).toContain('gKeeseWingTex');
    });
});
