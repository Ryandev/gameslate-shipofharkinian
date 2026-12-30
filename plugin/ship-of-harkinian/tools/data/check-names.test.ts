import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { evaluate } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { MASTER_QUEST, MASTER_QUEST_DUNGEONS } from '../../catalogue/master-quest.js';
import { decodeSohSnapshot } from '../../decode.js';
import { sohSnapshot } from '../../fixtures/snapshots.js';
import { buildCheckNotes } from '../build.js';
import { OOT_LOC_MAP, readSohSource } from '../notes.js';
import { parseLocations } from '../parse.js';
import { CHEST_PLACES, HEART_PLACES, TOKEN_PLACES } from './check-names.js';
import { ENEMY_NAMES, EVENT_NAMES, FN_NAMES, ITEM_NAMES } from './names.js';

/*
 * What a randomizer's players call things: initials for places and checks, "PoH", "freestanding",
 * a place's name without its apostrophe, or a row that is only "Chest" or "GS".
 */
const SHORTHAND =
    /\b(PoH|GS|HBA|OGC|HF|KF|LW|SFM|LH|LLR|ZR|ZD|ZF|DMT|DMC|GC|GV|GF|GTG|BotW|MQ|Kak|freestanding|vanilla|access)\b|\b(Gerudos|Zoras|Impas|Midos|Dodongos|Ganons|Dampes|Fairys|Familys)\b|_|^(Chest|GS|Tree|Wall|Reward)$/i;

const shown = (names: Iterable<string | boolean>): string[] =>
    [...names].filter(n => typeof n === 'string');

describe('OOT-50: the names of chests, tokens, Pieces of Heart and what they need', () => {
    const names = [
        ...CHEST_PLACES.values(),
        ...TOKEN_PLACES.values(),
        ...HEART_PLACES.values(),
        ...shown([...ITEM_NAMES, ...FN_NAMES, ...EVENT_NAMES, ...ENEMY_NAMES].map(([, n]) => n)),
    ];

    it('catches the shorthand they had', () => {
        for (const was of [
            'Tektite Grotto Freestanding PoH',
            'HBA 1000 Points',
            'Impas House',
            'Chest',
            'GS',
            'OGC GS',
            'Near Kak',
            'Dampes Windmill Access',
        ])
            expect(was).toMatch(SHORTHAND);
    });

    it('hold no shorthand', () => {
        expect(names.filter(n => SHORTHAND.test(n))).toEqual([]);
    });

    it('name the 168 chests, 100 tokens and the 33 Pieces of Heart in no chest', () => {
        expect([CHEST_PLACES.size, TOKEN_PLACES.size, HEART_PLACES.size]).toEqual([168, 100, 33]);
    });

    it('name no two alike in one place', () => {
        const alike = (places: ReadonlyMap<string, string>) => {
            const seen = [...places].map(([key, name]) => `${key.split('_')[0]}: ${name}`);
            return seen.filter((s, i) => seen.indexOf(s) !== i);
        };
        expect([...alike(CHEST_PLACES), ...alike(TOKEN_PLACES)]).toEqual([]);
        expect(new Set(HEART_PLACES.values()).size).toBe(HEART_PLACES.size);
    });
});

/* made-up rows in the shape of SoH's list, but for the names the code looks for: a scrub's numbers
 * aren't one flag */
const SCRUB =
    'Location::Base(RC_S, RCQUEST_BOTH, RCTYPE_SCRUB, RCAREA_X, ACTOR_EN_DNS, SCENE_GROTTOS, TWO_ACTOR_PARAMS(0x01, 0x02), "Scrub", RHT_S, RG_PIECE_OF_HEART, X(Y));';
const GAME =
    'Location::Chest(RC_T, RCQUEST_BOTH, RCTYPE_X, ACTOR_EN_BOX, SCENE_TREASURE_BOX_SHOP, 0x00, "Reward", RHT_T, RG_TREASURE_GAME_HEART, X::ItemGetInf(27), true);';
const FROGS =
    'Location::Base(RC_F, RCQUEST_BOTH, RCTYPE_X, ACTOR_SINGER, SCENE_POND, 0x00, "Frogs", RHT_F, RG_PIECE_OF_HEART, X::EventChkInf(EVENTCHKINF_SONGS_FOR_FROGS_STORMS), true);';
const TOKENS =
    'Location::Base(RC_H, RCQUEST_BOTH, RCTYPE_X, ACTOR_HOST, SCENE_HALL, 0x00, "50", RHT_H, RG_PIECE_OF_HEART, X::EventChkInf(0xDE), true);';

describe('OOT-51: Pieces of Heart the location list hides', () => {
    const scenes = new Map(
        ['GROTTOS', 'TREASURE_BOX_SHOP', 'POND', 'HALL'].map((s, num) => [
            `SCENE_${s}`,
            { key: s.toLowerCase(), num },
        ]),
    );
    const notes = buildCheckNotes(
        { scenes, locs: parseLocations([SCRUB, GAME, FROGS, TOKENS].join('\n')), logic: new Map() },
        new Map([['shop', 'treasure_box_shop']]),
    );

    it("lists the scrub's and the chest game's, last, each by the flag the game sets", () => {
        expect(notes.collectibleSets.hearts.map(h => [h.name, h.collectedBy])).toEqual([
            ['Play the Song of Storms to the frogs', { bit: { set: 'eventChkInf', index: 26, mask: 64 } }],
            ['Bring 50 Gold Skulltula tokens', { bit: { set: 'eventChkInf', index: 27, mask: 64 } }],
            ['Win the treasure chest game', { bit: { set: 'itemGetInf', index: 3, mask: 8 } }],
            ['Bought from the scrub in a grotto in Hyrule Field', { bit: { set: 'itemGetInf', index: 1, mask: 8 } }],
        ]);
    });

    it("counts none of the chest game's chests, which shut again at every visit", () => {
        expect(notes.collectibleSets.chests).toEqual([]);
        expect(notes.locations.size).toBe(0);
    });
});

const sohSource = process.env['SOH_SOURCE'];
const RANDO = 'soh/soh/Enhancements/randomizer';

function sourceFiles(root: string): Map<string, Uint8Array> {
    const access = ['dungeons', 'overworld'].flatMap(d =>
        readdirSync(path.join(root, RANDO, 'location_access', d))
            .filter(f => f.endsWith('.cpp'))
            .map(f => `${RANDO}/location_access/${d}/${f}`),
    );
    const files = ['soh/include/tables/scene_table.h', `${RANDO}/location_list.cpp`, ...access];
    return new Map(files.map(f => [f, readFileSync(path.join(root, f))]));
}

/* a skipped block's body still runs, so the source is read only where there is one */
const sohRoot = sohSource !== undefined && existsSync(sohSource) ? sohSource : undefined;
describe.runIf(sohRoot !== undefined)("on SoH 9.1.2's own source", () => {
    if (sohRoot === undefined) return;
    const { collectibleSets, locations } = buildCheckNotes(readSohSource(sourceFiles(sohRoot)), OOT_LOC_MAP);
    const lists = Object.values(collectibleSets).flat();

    it('OOT-50, OOT-51: 100 tokens, 36 Pieces of Heart and 168 chests, all named, no shorthand', () => {
        const { gs, hearts, chests } = collectibleSets;
        expect([gs.length, hearts.length, chests.length]).toEqual([100, 36, 168]);
        const text = lists.flatMap(e => [e.name, e.locationName, ...(e.needs ?? []).flat()]);
        expect(text.filter(t => SHORTHAND.test(t))).toEqual([]);
    });

    it("OOT-54: Master Quest's lists leave out exactly the dungeons it lays out anew", () => {
        const moved = [...collectibleSets.gs, ...collectibleSets.chests].filter(e => e.when);
        expect(new Set(moved.map(e => e.locationId))).toEqual(new Set(MASTER_QUEST_DUNGEONS));
        const stay = [...collectibleSets.gs, ...collectibleSets.chests].filter(e => !e.when);
        expect(stay.filter(e => MASTER_QUEST_DUNGEONS.some(d => d === e.locationId))).toEqual([]);
        expect(moved.every(e => JSON.stringify(e.when) === JSON.stringify({ not: MASTER_QUEST }))).toBe(true);
    });

    it('OOT-53, OOT-54: a randomizer ticks every row from the save; Master Quest leaves out those it moves', () => {
        const statuses = (questId: number) => {
            const state = decodeSohSnapshot({ ...sohSnapshot(), questId });
            const told = [...collectibleSets.gs, ...collectibleSets.chests].map(r =>
                r.when ? evaluate(r.when, state) : 'met',
            );
            return {
                shown: told.filter(t => t === 'met').length,
                unsure: told.filter(t => t === 'unknown').length,
            };
        };
        expect(statuses(0)).toEqual({ shown: 268, unsure: 0 });
        expect(statuses(2)).toEqual({ shown: 268, unsure: 0 });
        expect(statuses(1)).toEqual({ shown: 88, unsure: 0 });
    });

    it('OOT-52: a chest is one name on its pin, its card and its row', () => {
        const card = locations.get('fire_temple')?.get('chest_1')?.name;
        expect(card).toMatch(/^Small Key Chest · /);
        expect(collectibleSets.chests.map(c => c.name)).toContain(card);
    });
});
