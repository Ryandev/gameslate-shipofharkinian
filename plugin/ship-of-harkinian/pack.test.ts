import fs from 'node:fs';
import path from 'node:path';
import type { GameState } from '@mabelguide/sdk';
import type { SohRawSnapshot } from './decode.js';
import { decodeSohSnapshot } from './decode.js';
import { OOT_ITEM_IDS } from './ids.js';
import {
    collectibleRowStatus,
    createEvaluationContext,
    evaluate,
    getCollectibleStatus,
    getMissionStatus,
    isPinCollected,
    isPinHidden,
    spoilerProblems,
    variantShuffling,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { referenceDrawn } from '../testing/file-kinds.js';
import { alwaysDrawn } from '../testing/always-drawn.js';
import { NAMED_IN_OOT } from '../testing/named-from-the-start.js';
import pack from './pack.js';
import { classifyActor, roomPins } from '../zelda/tools/map/room-pins.js';

function snapshot(overrides: Partial<SohRawSnapshot> = {}): SohRawSnapshot {
    return {
        timestamp: 0,
        frame: 0,
        gameMode: 0,
        hasValidSave: true,
        questId: 0,
        linkAge: 0,
        sceneNum: 0x55,
        roomId: 0,
        pauseState: 0,
        csState: 0,
        sceneSetupIndex: 0,
        health: 48,
        healthCapacity: 48,
        magicLevel: 0,
        magic: 0,
        magicCapacity: 0,
        rupees: 0,
        gsTokens: 0,
        equippedButton0: 0xff,
        invItems: Array<number>(24).fill(0xff),
        invEquipment: 0,
        invUpgrades: 0,
        questItems: 0,
        dungeonItemsByte: 0,
        smallKeys: 0,
        eventChkInf: Array<number>(14).fill(0),
        pos: null,
        yawU16: 0,
        ...overrides,
    };
}

/* The items a decoded state holds; these snapshots are in play, so the list is read. */
function held(s: GameState): string[] {
    if (!s.inventory) throw new Error('an in-play snapshot reads the inventory');
    return s.inventory;
}

/** Everything the decoder can put in `inventory`, across item slots, quest bits and equipment. */
function emittableItemIds(): Set<string> {
    const ids = new Set<string>();
    const itemCodes = Object.keys(OOT_ITEM_IDS).map(Number);
    for (let i = 0; i < itemCodes.length; i += 24) {
        const chunk = itemCodes.slice(i, i + 24);
        const invItems = [...chunk, ...Array<number>(24 - chunk.length).fill(0xff)];
        held(decodeSohSnapshot(snapshot({ invItems, ammo: Array<number>(24).fill(1) }))).forEach(id => ids.add(id));
    }
    const allQuestBits = 0x00ffffff;
    for (const bgsFlag of [0, 1]) {
        const s = decodeSohSnapshot(
            snapshot({ questItems: allQuestBits, invEquipment: 0xffff, bgsFlag }),
        );
        held(s).forEach(id => ids.add(id));
    }
    /* strength upgrade levels 1..3 (bits 6..8) and scale levels 1..2 (bits 9..11) */
    for (const level of [1, 2, 3]) {
        held(decodeSohSnapshot(snapshot({ invUpgrades: level << 6 }))).forEach(id =>
            ids.add(id),
        );
    }
    for (const level of [1, 2]) {
        held(decodeSohSnapshot(snapshot({ invUpgrades: level << 9 }))).forEach(id =>
            ids.add(id),
        );
    }
    /* dungeon items only exist inside a dungeon scene (0x00 = Deku Tree) */
    held(decodeSohSnapshot(snapshot({ sceneNum: 0, dungeonItemsByte: 0x07 }))).forEach(id =>
        ids.add(id),
    );
    /* the locked ways behind him: every switch of every scene set */
    held(decodeSohSnapshot(snapshot({ sceneSwitch: Array<number>(101).fill(0xffffffff) }))).forEach(id => ids.add(id));
    return ids;
}

describe('ship-of-harkinian pack ↔ decoder', () => {
    /* always-drawn text (a chip, a title) names nothing the pack gates with revealWhen (OOT-20) */
    it('OOT-20: gives no gated name away in always-drawn text', () =>
        expect(spoilerProblems(alwaysDrawn(pack.catalogue), { allowedNames: NAMED_IN_OOT })).toEqual([]));

    it('catalogue items and decoder emittable item ids match 1:1 (no drift, no uncatalogued items)', () => {
        const emittable = emittableItemIds();
        const declared = new Set(pack.catalogue.items.map(i => i.id));
        const unemittable = [...declared].filter(id => !emittable.has(id));
        const undeclared = [...emittable].filter(id => !declared.has(id));
        expect(unemittable).toEqual([]);
        expect(undeclared).toEqual([]);
    });

    it('OOT-15: names each bottle by its giver, the how on its Where line and the age on its Needs', () => {
        const plain = decodeSohSnapshot(snapshot());
        const bottles = (pack.catalogue.collectibles?.find(s => s.id === 'bottles')?.entries ?? []).filter(
            b => collectibleRowStatus(b, plain) !== null,
        );
        expect(bottles).toHaveLength(4);
        for (const b of bottles) {
            expect(b.where).toBeTruthy();
            expect(b.name).not.toMatch(/\b(child|adult|win|bring|sell)\b/i);
            expect(b.where).not.toMatch(/\b(child|adult)\b/i);
        }
        const ages = Object.fromEntries(bottles.map(b => [b.id, b.needs?.flat().filter(n => /^(Child|Adult)$/.test(n))]));
        expect(ages).toEqual({
            bottle_talon: ['Child'],
            bottle_anju: ['Child'],
            bottle_ruto: undefined,
            bottle_poes: ['Adult'],
        });
    });

    describe("OOT-03: the Poe collector's bottle, worked out from the count", () => {
        const poe = pack.catalogue.collectibles
            ?.find(s => s.id === 'bottles')
            ?.entries?.find(e => e.id === 'bottle_poes');
        /* itemGetInf byte 0: Talon is bit 2; byte 1: Anju is bit 4 (flag 0x0c) */
        const at = (owned: number, talon: boolean, anju: boolean, ruto: boolean): GameState => ({
            ...decodeSohSnapshot(snapshot({})),
            counters: { bottlesOwned: owned },
            flags: { rutos_letter_obtained: ruto },
            flagSets: { itemGetInf: [talon ? 1 << 2 : 0, anju ? 1 << 4 : 0] },
        });
        it.each([
            ['all four held', at(4, true, true, true), 'collected'],
            ['three held, the three givers', at(3, true, true, true), 'missing'],
            ['three held, Ruto not given', at(3, true, true, false), 'collected'],
            ['one held, no giver', at(1, false, false, false), 'collected'],
            ['one held, Talon', at(1, true, false, false), 'missing'],
            ['none held', at(0, false, false, false), 'missing'],
        ])('%s', (_, state, want) => {
            if (!poe) throw new Error('no bottle_poes entry');
            expect(getCollectibleStatus(poe, state)).toBe(want);
        });
        /* the README said "Not tracked" after the count worked it out (2026-12-16) */
        it('is not listed as not tracked in the README', () => {
            const readme = fs.readFileSync(path.join(import.meta.dirname, 'README.md'), 'utf8');
            const limitations = readme.slice(readme.indexOf('## Limitations'));
            expect(limitations.split('\n').filter(l => /Not tracked/.test(l) && /Poe/.test(l))).toEqual([]);
        });
        it("is untracked while the count isn't read", () => {
            if (!poe) throw new Error('no bottle_poes entry');
            expect(getCollectibleStatus(poe, { ...at(4, true, true, true), counters: {} })).toBe(
                'untracked',
            );
        });
    });

    it('counts owned bottles across bottle contents and tracks side-quest milestones', () => {
        const invItems = Array<number>(24).fill(0xff);
        invItems[18] = 0x14; /* empty bottle */
        invItems[19] = 0x1b; /* Ruto's Letter */
        invItems[20] = 0x1c; /* Blue Fire */
        const eventChkInf = Array<number>(14).fill(0);
        eventChkInf[1] = 1 << 8; /* eventChkInf 0x18 = Epona obtained */
        const state = decodeSohSnapshot(
            snapshot({
                invItems,
                eventChkInf,
                questItems: (1 << 13) | (1 << 22) /* Epona's Song + Gerudo's Card */,
                invUpgrades: 1 << 9 /* Silver Scale */,
            }),
        );
        expect(state.counters?.['bottlesOwned']).toBe(3);
        expect(state.inventory).toContain('bottle');
        const ctx = createEvaluationContext(pack.catalogue, state);
        const byId = (id: string) => {
            const m = pack.catalogue.missions.find(x => x.id === id);
            if (!m) throw new Error(`missing mission ${id}`);
            return m;
        };
        expect(getMissionStatus(byId('epona'), state, ctx)).toBe('done');
        expect(getMissionStatus(byId('gerudo_training'), state, ctx)).toBe('active');
        expect(getMissionStatus(byId('diving_scale'), state, ctx)).toBe('active');

        /* Review regression: re-borrowing Bunny Hood or Goron Mask after paying back all 4 masks
         * (`eventChkInf` `0x8c..0x8f`) keeps `mask_shop` and every mask step completed. */
        const maskEventChkInf = Array<number>(14).fill(0);
        maskEventChkInf[8] = 0xf000; /* 0x8c..0x8f paid back */
        const maskInv = Array<number>(24).fill(0xff);
        maskInv[23] = 0x24; /* Keaton Mask re-borrowed */
        const maskState = decodeSohSnapshot(
            snapshot({ linkAge: 1, invItems: maskInv, eventChkInf: maskEventChkInf }),
        );
        const maskCtx = createEvaluationContext(pack.catalogue, maskState);
        const maskMission = byId('mask_shop');
        expect(getMissionStatus(maskMission, maskState, maskCtx)).toBe('done');
        expect(maskMission.steps?.every(step => evaluate(step.done, maskState) === 'met')).toBe(
            true,
        );
    });

    it('every catalogue counter is emitted by the decoder (once Link has a magic meter)', () => {
        const words = Array<number>(101).fill(0);
        const streamed = { sceneChest: words, sceneCollect: words, dungeonItems: words.slice(0, 19) };
        /* a dungeon's own are read in one, by whether its lists are true there (OOT-82); the rest anywhere */
        const [FIELD, WATER_TEMPLE, MASTER_QUEST, RANDOMIZER] = [0x51, 5, 1, 2];
        const states = [{ sceneNum: FIELD }, { sceneNum: WATER_TEMPLE }, { sceneNum: WATER_TEMPLE, questId: MASTER_QUEST }, { sceneNum: FIELD, questId: RANDOMIZER }].map(
            place => decodeSohSnapshot(snapshot({ magicLevel: 1, magicCapacity: 0x30, ...streamed, ...place })),
        );
        const read = new Set(states.flatMap(s => Object.keys(s.counters ?? {})));
        expect(pack.catalogue.counters.map(c => c.id).filter(id => !read.has(id))).toEqual([]);
    });

    /* Regression guard: an undeclared variant withholds every curated hint. */
    /* No randomizer support (2026-12-12): a randomizer save is shuffled, never plain. Master Quest (OOT-54) and
     * Boss Rush are neither: the walkthrough isn't theirs, but nothing in them is shuffled. */
    it('OOT-54, OOT-90: only the plain game is the one the walkthrough knows, only a randomizer is shuffled', () => {
        const shuffling = (questId: number) =>
            variantShuffling(decodeSohSnapshot(snapshot({ questId })), pack.catalogue);
        expect([0, 1, 2, 3, 9].map(shuffling)).toEqual(['plain', 'unknown', 'shuffled', 'unknown', 'unknown']);
    });

    it.each([
        ['no meter', 0, { magic_acquired: false, double_magic: false }],
        ['a meter', 1, { magic_acquired: true, double_magic: false }],
        ['the longer one', 2, { magic_acquired: true, double_magic: true }],
    ])('OOT-55: reads which Great Fairies of magic were met from %s', (_, magicLevel, flags) => {
        expect(decodeSohSnapshot(snapshot({ magicLevel })).flags).toMatchObject(flags);
    });

    it('OOT-51: streams the event flags the frogs and the House of Skulltula set', () => {
        const eventChkInf = Array<number>(14).fill(0);
        eventChkInf[0xd] = 1 << 6; /* EVENTCHKINF_SONGS_FOR_FROGS_STORMS, 0xd6 */
        const state = decodeSohSnapshot(snapshot({ eventChkInf }));
        const heart = (index: number, mask: number) =>
            getCollectibleStatus(
                { id: 'h', name: 'H', collectedBy: { bit: { set: 'eventChkInf', index, mask } } },
                state,
            );
        expect([heart(26, 64), heart(26, 1), heart(27, 64)]).toEqual(['collected', 'missing', 'missing']);
    });

    describe('OOT-54: Master Quest', () => {
        const at = (sceneNum: number, questId: number) => decodeSohSnapshot(snapshot({ sceneNum, questId }));
        const hidden = (kind: string, label: string, state: GameState) =>
            isPinHidden({ id: 'p', label, kind }, pack.catalogue.pinRules, state);

        it.each([
            ['objective', 'Small Key Chest'],
            ['poi', 'Gold Skulltula'],
            ['enemy', 'Keese'],
            ['npc', 'Goron'],
        ])("leaves a dungeon's ordinary %s off the Map", (kind, label) => {
            expect(hidden(kind, label, at(0x04, 1))).toBe(true);
            expect(hidden(kind, label, at(0x04, 0))).toBe(false);
            /* outside the dungeons nothing moves */
            expect(hidden(kind, label, at(0x55, 1))).toBe(false);
        });

        it('keeps the ways out, as the building is the same', () => {
            expect(hidden('exit', 'Exit to Death Mountain Crater', at(0x04, 1))).toBe(false);
        });
    });

    it('OOT-57: asks for the weight the pond pays for: 13 pounds as an adult', () => {
        const texts = [
            pack.catalogue.missions.flatMap(m => m.steps ?? []).find(s => s.id === 'golden_scale_step')?.label,
            pack.catalogue.itemGuide?.find(e => e.id === 'golden_scale')?.where,
        ];
        for (const text of texts) expect(text).toMatch(/\b13 pounds or more\b/);
    });

    it('reports health and magic as percents, and no magic before the meter is found', () => {
        const meter = { health: 0x30, healthCapacity: 0x60, magic: 0x18, magicCapacity: 0x30 };
        expect(decodeSohSnapshot(snapshot({ ...meter, magicLevel: 1 })).counters).toMatchObject({
            healthPct: 50,
            magicPct: 50,
        });
        expect(
            decodeSohSnapshot(snapshot({ ...meter, magicLevel: 0 })).counters,
        ).not.toHaveProperty('magicPct');
    });

    it('decodes Gold Skulltula flags into the gs flag set the checklist conditions read', () => {
        /* Kokiri Forest "GS Know It All House": area 12, mask 0x02 → word 3 byte 0 */
        const state = decodeSohSnapshot(snapshot({ gsFlags: [0, 0, 0, 0x02, 0, 0] }));
        const entry = {
            id: 'kf',
            name: 'Know It All House',
            collectedBy: { bit: { set: 'gs', index: 12, mask: 0x02 } },
        };
        expect(getCollectibleStatus(entry, state)).toBe('collected');
        expect(
            getCollectibleStatus(
                { ...entry, collectedBy: { bit: { set: 'gs', index: 12, mask: 0x04 } } },
                state,
            ),
        ).toBe('missing');
    });

    it('maps scene chest words into the flat chests set (scene*4 + flag>>3)', () => {
        const sceneChest = Array<number>(101).fill(0);
        sceneChest[93] = 1 << 9; /* scene 93, chest flag 9 → byte 93*4+1, mask 0x02 */
        const state = decodeSohSnapshot(snapshot({ sceneChest }));
        const entry = {
            id: 'c',
            name: 'Chest',
            collectedBy: { bit: { set: 'chests', index: 93 * 4 + 1, mask: 0x02 } },
        };
        expect(getCollectibleStatus(entry, state)).toBe('collected');
    });

    it('gives the Hylian Shield chest pin its chest flag, streams that flag, and ignores a bought shield', () => {
        /* an En_Box holding GI_SHIELD_HYLIAN (0x2a) with chest flag 6, in scene 0x55 */
        const params = (0x2a << 5) | 6;
        const pin = classifyActor('oot', 'S', { id: 0x000a, x: 0, y: 0, z: 0, rotX: 0, rotZ: 0, params });
        expect(pin).toMatchObject({ label: 'Hylian Shield Chest', chestFlag: 6 });
        const [mapPin] = roomPins({
            hidesRooms: false,
            game: 'oot',
            sceneKey: 'S',
            sceneNum: 0x55,
            actors: new Map([[0, [{ id: 0x000a, x: 0, y: 0, z: 0, rotX: 0, rotZ: 0, params }]]]),
            otherSetupActors: new Map(),
            rooms: [0],
            inBounds: () => true,
        });
        if (!mapPin) throw new Error('no chest pin');
        const rules = pack.catalogue.pinRules ?? [];
        /* the shield is sold in shops, so owning one says nothing about the chest */
        const bought = decodeSohSnapshot(snapshot({ invEquipment: 0x0020 }));
        expect(bought.inventory).toContain('hylian_shield');
        expect(isPinCollected(mapPin, rules, bought)).toBe(false);
        /* the app marks the pin opened when that scene's chest flag 6 is set (contract 4) */
        const sceneChest = Array.from({ length: 101 }, (_, n) => (n === 0x55 ? 1 << 6 : 0));
        expect(isPinCollected(mapPin, rules, decodeSohSnapshot(snapshot({ sceneChest })))).toBe(true);
    });

    /*
     * No item row by design (catalogue/chests.ts, 107ced1): the shield is sold and burns, beans are
     * sold and planted, the mushroom is traded on. Each pin's status is its chest flag.
     */
    it.each<[string, number, string, Partial<SohRawSnapshot>]>([
        ['Deku Shield Chest', 0x29, 'deku_shield', { invEquipment: 0x0010 }],
        ['Magic Bean Chest', 0x16, 'magic_beans', { invItems: [0x10, ...Array<number>(23).fill(0xff)] }],
        ['Odd Mushroom Chest', 0x1f, 'odd_mushroom', { invItems: [0x30, ...Array<number>(23).fill(0xff)] }],
    ])('gives the %s pin its chest flag and ignores the item owned', (label, gi, item, owning) => {
        const pin = classifyActor('oot', 'S', { id: 0x000a, x: 0, y: 0, z: 0, rotX: 0, rotZ: 0, params: (gi << 5) | 9 });
        expect(pin).toMatchObject({ label, chestFlag: 9 });
        const owned = decodeSohSnapshot(snapshot(owning));
        expect(owned.inventory).toContain(item);
        expect(isPinCollected({ id: 'c', label }, pack.catalogue.pinRules ?? [], owned)).toBe(false);
    });

    it('leaves collectibles untracked when an old wrapper does not stream the flag sets', () => {
        const state = decodeSohSnapshot(snapshot());
        const entry = {
            id: 'x',
            name: 'X',
            collectedBy: { bit: { set: 'gs', index: 0, mask: 1 } },
        };
        expect(getCollectibleStatus(entry, state)).toBe('untracked');
    });

    it('derives main-quest and trade-step status from the decoded state', () => {
        const state = decodeSohSnapshot(snapshot({ questItems: (1 << 18) | (1 << 0) }));
        const ctx = createEvaluationContext(pack.catalogue, state);
        const byId = (id: string) => {
            const m = pack.catalogue.missions.find(x => x.id === id);
            if (!m) throw new Error(`missing mission ${id}`);
            return m;
        };
        expect(getMissionStatus(byId('stone_kokiri_emerald'), state, ctx)).toBe('done');
        expect(getMissionStatus(byId('medallion_forest'), state, ctx)).toBe('done');
        expect(getMissionStatus(byId('medallion_fire'), state, ctx)).toBe('active');
    });

    it('ships all 12 ocarina songs as reference entries, each revealed by learning that song', () => {
        const songs = referenceDrawn(pack.catalogue, decodeSohSnapshot(snapshot()))
            .flatMap(sec => sec.entries)
            .filter(e => e.id.startsWith('song_'));
        expect(songs).toHaveLength(12);
        const glyphs = new Set(['a', 'up', 'down', 'left', 'right']);
        for (const song of songs) {
            expect(song.sequence?.length ?? 0).toBeGreaterThanOrEqual(5);
            expect(song.sequence?.every(n => glyphs.has(n))).toBe(true);
            expect(song.revealWhen).toEqual({ has: song.id });
        }
    });
});

/* Live, 2026-11-30: a new game's Link's house stays in its opening-cutscene scene setup after the
 * cutscene, so the setup alone called the first minutes of play a cutscene. Builds that read
 * Player_InBlockingCsMode's fields use the game's own answer. */
describe('the phase when a cutscene scene setup outlives its cutscene', () => {
    const OPENING_SETUP = 4;
    it.each([
        ['Link in control', { playerInCutscene: false }, 'in_stage'],
        ['Link without control', { playerInCutscene: true }, 'cutscene'],
        ['a screen transition', { inTransition: true, playerInCutscene: true }, 'loading'],
        ['a build without the fields (the old guess stands)', {}, 'cutscene'],
    ])('%s', (_, flags, phase) => {
        const snap = snapshot({ hasValidSave: true, sceneSetupIndex: OPENING_SETUP, ...flags });
        expect(decodeSohSnapshot(snap).phase).toBe(phase);
    });
});

describe('ship-of-harkinian pin notes', () => {
    /* sdk 0.4.0: the core reads the map's pin notes only from the file the catalogue names */
    it('names the notes file its collectible sets load from', () => {
        const sources = pack.catalogue.collectibles.flatMap(c => c.localSource?.file ?? []);
        expect(new Set(sources)).toEqual(new Set([pack.catalogue.pinNotes?.file]));
    });
});
