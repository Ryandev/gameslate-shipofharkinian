import { describe, expect, it } from 'vitest';
import { actorLabelToSlug } from '@mabelguide/sdk';
import { getOotEnemyLabel, getOotNpcLabel } from '../../../ship-of-harkinian/actors.js';
import { getMmEnemyLabel, getMmNpcLabel } from '../../../2ship2harkinian/actors.js';
import {
    MM_ENEMY_ACTOR_LABELS,
    MM_NPC_ACTOR_LABELS,
    OOT_ENEMY_ACTOR_LABELS,
    OOT_NPC_ACTOR_LABELS,
} from './actor-labels.js';
import { MM_ACTOR_OBJECTS, OOT_ACTOR_OBJECTS } from './actor-tables.js';
import {
    MM_PICTURED_FACES,
    MM_PICTURED_TOKENS,
    MM_TOKENS_DRAWN_WITH,
    MM_TOKENS_NOT_THEIR_PROP,
    OOT_PICTURED_FACES,
    OOT_PICTURED_TOKENS,
    OOT_TOKENS_DRAWN_WITH,
    OOT_TOKENS_NOT_THEIR_PROP,
} from './pictured-tokens.js';
import { MM_PORTRAITS, OOT_PORTRAITS, type Portrait } from './portraits.js';

/* the face textures and hidden limbs each picture picks, for those that pick any */
const pickedFaces = (portraits: Readonly<Record<string, Portrait>>) =>
    Object.fromEntries(
        Object.entries(portraits).flatMap(([id, { pick }]) => {
            const posing = ['skel', 'anim', 'animObject'];
            const face = Object.entries(pick).filter(([field]) => !posing.includes(field));
            return face.length ? [[id, Object.fromEntries(face)]] : [];
        }),
    );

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

    it('MM-22: lists every token drawing a pictured object, or naming a pictured person, among the pictured', () => {
        const fold = (id: string) => id.replace(/s$/, '');
        const people = new Set(Object.keys(MM_PORTRAITS).map(fold));
        const objects = new Set(Object.values(MM_PORTRAITS).map(p => p.objectDir));
        /* the soldiers have Shiro's model but not his name: tokens of their own, drawn alike. The
         * Bombers' guard and Jim are drawn by actors of their own, each hiding other limbs */
        const ofTheirOwn = ['bomber_guard', 'clock_town_guard', 'guard', 'jim'];
        const unlisted = Object.entries(MM_ACTOR_OBJECTS)
            .filter(([slug, [objectDir]]) => objects.has(objectDir) || people.has(fold(slug)))
            .map(([slug]) => slug)
            .filter(slug => !Object.hasOwn(MM_PICTURED_TOKENS, slug));
        expect(unlisted).toEqual(ofTheirOwn);
    });

    /* each was another person until 0.8.16: Anju's mother, a guard, a purple Gerudo (#5) */
    it.each([
        ['swordsman', 'object_js'], // En_Kendo_Js, OBJECT_JS
        ['viscen', 'object_bai'], // En_Baisen, OBJECT_BAI
        ['aviel', 'object_geldb'], // En_Ge3, OBJECT_GELDB
        ['pirate_leader', 'object_geldb'],
    ])("MM-22: draws %s from the object the actor's profile names", (slug, objectDir) => {
        expect(MM_ACTOR_OBJECTS[slug]?.[0]).toBe(objectDir);
    });

    it("MM-22: draws Gorman from En_Gm's object, and names the actor's skeleton, not its prop's", () => {
        expect(MM_ACTOR_OBJECTS['gorman']?.[0]).toBe('object_in2');
        /* the one animation in Kamaro's object is a T-pose his code replaces at once */
        expect(MM_ACTOR_OBJECTS['kamaro']?.[2]?.anim).toBe('gPlayerAnim_alink_dance_loop');
        expect(MM_ACTOR_OBJECTS['happy_mask_salesman']?.[2]?.skel).toBe('gHappyMaskSalesmanSkel');
        for (const [slug, prop] of Object.entries(MM_TOKENS_NOT_THEIR_PROP)) {
            const skel = MM_ACTOR_OBJECTS[slug]?.[2]?.skel;
            expect([slug, skel]).not.toEqual([slug, undefined]);
            expect([slug, skel]).not.toEqual([slug, prop]);
        }
    });

    it("MM-22: draws each token with the object, animation, lists, face and colours it was looked at with (#4)", () => {
        for (const [slug, [objectDir, pick]] of Object.entries(MM_TOKENS_DRAWN_WITH)) {
            expect([slug, MM_ACTOR_OBJECTS[slug]]).toEqual([slug, [objectDir, null, pick]]);
        }
    });

    it('MM-21: draws each picture with the face it was looked at with (#4)', () => {
        expect(pickedFaces(MM_PORTRAITS)).toEqual(MM_PICTURED_FACES);
    });
});

/* The same for Ocarina of Time, whose table had the same faults until 0.8.14 (#3). */
describe('Ocarina of Time actor tokens (OOT-24)', () => {
    it("OOT-24: draws each pictured person from the picture's object, skeleton, animation and textures", () => {
        for (const [slug, personId] of Object.entries(OOT_PICTURED_TOKENS)) {
            const portrait = OOT_PORTRAITS[personId];
            expect([slug, portrait]).not.toEqual([slug, undefined]);
            expect([slug, OOT_ACTOR_OBJECTS[slug]]).toEqual([slug, [portrait?.objectDir, null, portrait?.pick]]);
        }
    });

    it('OOT-24: lists every token drawing a pictured object, or naming a pictured person, among the pictured', () => {
        const objects = new Set(Object.values(OOT_PORTRAITS).map(p => p.objectDir));
        /* Dampé's ghost has his model but not his name: a token of its own, drawn alike. Ganondorf's
         * token is the king of the last battle, his picture the young man of the castle */
        const ofTheirOwn = ['dampes_ghost', 'ganondorf'];
        const unlisted = Object.entries(OOT_ACTOR_OBJECTS)
            .filter(([slug, [objectDir]]) => objects.has(objectDir) || Object.hasOwn(OOT_PORTRAITS, slug))
            .map(([slug]) => slug)
            .filter(slug => !Object.hasOwn(OOT_PICTURED_TOKENS, slug));
        expect(unlisted).toEqual(ofTheirOwn);
    });

    it("OOT-24: names the actor's skeleton, not its prop's or another actor's", () => {
        for (const [slug, prop] of Object.entries(OOT_TOKENS_NOT_THEIR_PROP)) {
            const skel = OOT_ACTOR_OBJECTS[slug]?.[2]?.skel;
            expect([slug, skel]).not.toEqual([slug, undefined]);
            expect([slug, skel]).not.toEqual([slug, prop]);
        }
        /* En_Gm draws the Gorons' model, En_Fd the Flare Dancer's: neither the object first named */
        expect(OOT_ACTOR_OBJECTS['medigoron']?.[0]).toBe('object_oF1d_map');
        expect(OOT_ACTOR_OBJECTS['flare_dancer']?.[0]).toBe('object_fw');
    });

    it('OOT-24: draws each token with the object, animation, lists, face and colours it was looked at with', () => {
        for (const [slug, [objectDir, pick]] of Object.entries(OOT_TOKENS_DRAWN_WITH))
            expect([slug, OOT_ACTOR_OBJECTS[slug]]).toEqual([slug, [objectDir, null, pick]]);
    });

    it('OOT-23: draws each picture with the face it was looked at with (#4)', () => {
        expect(pickedFaces(OOT_PORTRAITS)).toEqual(OOT_PICTURED_FACES);
    });
});

describe('every pick is on record as looked at', () => {
    /* a pick naming a skeleton alone is held by the prop table and the gated archive tests */
    it.each([
        ['MM-22', MM_ACTOR_OBJECTS, MM_TOKENS_DRAWN_WITH, MM_PICTURED_TOKENS],
        ['OOT-24', OOT_ACTOR_OBJECTS, OOT_TOKENS_DRAWN_WITH, OOT_PICTURED_TOKENS],
    ] as const)('%s: in the drawn or the pictured tokens', (_, table, drawn, pictured) => {
        const unrecorded = Object.entries(table)
            .filter(([, [, , pick = {}]]) => Object.keys(pick).some(field => field !== 'skel'))
            .map(([slug]) => slug)
            .filter(slug => !Object.hasOwn(drawn, slug) && !Object.hasOwn(pictured, slug));
        expect(unrecorded).toEqual([]);
    });
});

/* a token is asked for by its label's slug, so one filed under another name never shows: the
 * Gerudo Thief's, the Carpenter's Son's, 2 Ship's Pierre's and its Pirate Leader's were filed
 * under names no label has */
describe('actor tokens are filed under a name some actor is labelled with (OOT-24, MM-22)', () => {
    type LabelOf = (id: number, params: number) => string | null;
    const LAST_ACTOR = 0x2b1;
    /* 200 to 203: Majora's four remains */
    const PARAMS = [0, 1, 2, 4, 0x0f, 200, 201, 202, 203, 0xfe, 0xff, 0xfffe];
    const askedFor = (labelsOf: readonly LabelOf[], pinLabels: readonly ReadonlyMap<number, string>[]) => {
        const labels = pinLabels.flatMap(m => [...m.values()]);
        for (let id = 0; id <= LAST_ACTOR; id++) {
            for (const p of PARAMS) labels.push(...labelsOf.flatMap(f => f(id, p) ?? []));
        }
        return new Set(['chest', 'boss_chest', ...labels.map(actorLabelToSlug)]);
    };
    const ootAsked = askedFor([getOotEnemyLabel, getOotNpcLabel], [OOT_ENEMY_ACTOR_LABELS, OOT_NPC_ACTOR_LABELS]);
    const mmAsked = askedFor([getMmEnemyLabel, getMmNpcLabel], [MM_ENEMY_ACTOR_LABELS, MM_NPC_ACTOR_LABELS]);

    /* the exceptions: the sdk files a label ending in "chest" under the chest's own token (one that
     * only holds the word, the Treasure Chest Man, keeps its own since sdk 0.27) */
    it.each([
        ['OOT-24', OOT_ACTOR_OBJECTS, ootAsked, []],
        ['MM-22', MM_ACTOR_OBJECTS, mmAsked, ['gilded_chest']],
    ] as const)('%s: every token but the ones the chest takes', (_, table, asked, taken) => {
        expect(Object.keys(table).filter(slug => !asked.has(slug))).toEqual(taken);
    });

    it('OOT-24: every label has a token (27 had none until 0.8.15, #4)', () => {
        expect([...ootAsked].filter(slug => !Object.hasOwn(OOT_ACTOR_OBJECTS, slug))).toEqual([]);
    });

    /* the Trading Post's man by day is another character in a wig, which his picture would tell;
     * the sdk makes no slug at all of '??? (Hand)' */
    it('MM-22: every label has a token but two (26 had none until 0.8.16, #5)', () => {
        const without = [...mmAsked].filter(slug => !Object.hasOwn(MM_ACTOR_OBJECTS, slug));
        expect(without.sort()).toEqual(['', 'trading_post_shopkeeper']);
        expect(actorLabelToSlug('??? (Hand)')).toBe('');
    });
});
