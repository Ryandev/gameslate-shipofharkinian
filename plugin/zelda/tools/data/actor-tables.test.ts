import { describe, expect, it } from 'vitest';
import { MM_ACTOR_OBJECTS } from './actor-tables.js';
import { MM_PICTURED_TOKENS, MM_TOKENS_NOT_THEIR_PROP } from './pictured-tokens.js';
import { MM_PORTRAITS } from './portraits.js';

/*
 * A Majora's Mask person's Map token draws the model their Characters picture draws, which was
 * looked at before it went in (portraits.ts). Why: until 0.8.13 Gorman's token pointed at
 * object_gm, which holds no model, and the Happy Mask Salesman's at object_osn's first skeleton,
 * the Deku Mask (#2). The archive tests (map/archive.test.ts) draw them and compare the pixels.
 */
describe("Majora's Mask actor tokens (MM-22)", () => {
    it("MM-22: draws each pictured person from the picture's object, skeleton, animation and textures", () => {
        expect(Object.keys(MM_PICTURED_TOKENS)).toEqual(expect.arrayContaining(['gorman', 'happy_mask_salesman']));
        for (const [slug, personId] of Object.entries(MM_PICTURED_TOKENS)) {
            const portrait = MM_PORTRAITS[personId];
            expect([slug, portrait]).not.toEqual([slug, undefined]);
            expect([slug, MM_ACTOR_OBJECTS[slug]]).toEqual([slug, [portrait?.objectDir, null, portrait?.pick]]);
        }
    });

    it('MM-22: lists every token whose slug names a pictured person among the pictured', () => {
        const fold = (id: string) => id.replace(/s$/, '');
        const people = new Set(Object.keys(MM_PORTRAITS).map(fold));
        const unlisted = Object.keys(MM_ACTOR_OBJECTS).filter(
            slug => people.has(fold(slug)) && !Object.hasOwn(MM_PICTURED_TOKENS, slug),
        );
        expect(unlisted).toEqual([]);
    });

    it("MM-22: draws Gorman from En_Gm's object, and names the actor's skeleton, not its prop's", () => {
        expect(MM_ACTOR_OBJECTS['gorman']?.[0]).toBe('object_in2');
        expect(MM_ACTOR_OBJECTS['happy_mask_salesman']?.[2]?.skel).toBe('gHappyMaskSalesmanSkel');
        for (const [slug, prop] of Object.entries(MM_TOKENS_NOT_THEIR_PROP)) {
            const skel = MM_ACTOR_OBJECTS[slug]?.[2]?.skel;
            expect([slug, skel]).not.toEqual([slug, undefined]);
            expect([slug, skel]).not.toEqual([slug, prop]);
        }
    });
});
