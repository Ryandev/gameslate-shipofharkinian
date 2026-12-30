import {
    actorFilterEntryProblems,
    actorLabelToSlug,
    ActorNotesFileSchema,
    CatalogueSchema,
    evaluate,
    type Condition,
    type GameState,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue as mmCatalogue } from '../2ship2harkinian/catalogue.js';
import { decodeTwoShipSnapshot, type TwoShipRawSnapshot } from '../2ship2harkinian/decode.js';
import { MM_FOE_LIST } from '../2ship2harkinian/foe-list.js';
import { MM_FOE_TIPS } from '../2ship2harkinian/foes.js';
import { afterSongOfTime } from '../2ship2harkinian/fixtures/cycle.js';
import { mmSnapshot } from '../2ship2harkinian/fixtures/snapshots.js';
import { STAGES, stateOf } from '../2ship2harkinian/fixtures/story.js';
import { getQuestItemReveal } from '../ship-of-harkinian/catalogue/reveals.js';
import { decodeSohSnapshot, type SohRawSnapshot } from '../ship-of-harkinian/decode.js';
import { OOT_COUNTED_AS, OOT_FOE_LIST, OOT_GROWN_ONLY, OOT_UNCOUNTED } from '../ship-of-harkinian/foe-list.js';
import { OOT_FOE_TIPS } from '../ship-of-harkinian/foes.js';
import { sohSnapshot } from '../ship-of-harkinian/fixtures/snapshots.js';
import { SOH_BEATEN_KINDS } from '../ship-of-harkinian/offsets.js';
import { catalogue as ootCatalogue } from '../ship-of-harkinian/pack.js';
import type { FoeList } from './foe-list.js';
import { MM_ACTOR_OBJECTS, OOT_ACTOR_OBJECTS } from './tools/data/actor-tables.js';
import { foeNotesJson, type FoeCards } from './tools/foe-notes-asset.js';
import { foeScenes } from './tools/foe-places.js';
import { bossNames } from './tools/map/boss-pins.js';

const OOT: FoeCards = { game: 'oot', tips: OOT_FOE_TIPS, list: OOT_FOE_LIST };
const MM: FoeCards = { game: 'mm', tips: MM_FOE_TIPS, list: MM_FOE_LIST };
const GAMES = [
    { ids: 'OOT-137', cards: OOT, catalogue: ootCatalogue, tokens: OOT_ACTOR_OBJECTS },
    { ids: 'MM-137', cards: MM, catalogue: mmCatalogue, tokens: MM_ACTOR_OBJECTS },
];

const listedIn = ({ tips, list }: FoeCards) => Object.keys(tips).filter(n => !Object.hasOwn(list.leftOut, n));
const allPlaces = (list: FoeList) => list.areas.flatMap(a => [...a.places, ...(a.within ?? [])]);
/** Every enemy in all of these places. */
const everywhere = (cards: FoeCards, places: readonly string[]) =>
    new Map(listedIn(cards).map(n => [n, new Set(places)]));
/** The game's places dealt out among the enemies, so every place has one. */
const dealt = (cards: FoeCards) => {
    const names = listedIn(cards).filter(n => !Object.hasOwn(cards.list.bosses, n));
    const places = allPlaces(cards.list);
    if (names.length < places.length) throw new Error('more places than enemies');
    return new Map(names.map((n, i) => [n, new Set(places.slice(i % places.length, (i % places.length) + 1))]));
};
const actorsOf = (cards: FoeCards, places: ReadonlyMap<string, ReadonlySet<string>>) =>
    ActorNotesFileSchema.parse(JSON.parse(foeNotesJson(cards, places))).actors;

function gateOf(cards: FoeCards, name: string, place: string): Condition {
    const when = actorsOf(cards, new Map([[name, new Set([place])]]))[actorLabelToSlug(name)]?.seenWhen;
    if (!when) throw new Error(`${name} has no gate`);
    return when;
}
const namedOn = (cards: FoeCards, state: GameState, places = everywhere(cards, [])) =>
    Object.values(actorsOf(cards, places))
        .filter(a => a.seenWhen && evaluate(a.seenWhen, state) !== 'unmet')
        .map(a => a.name);

/* a Ship of Harkinian file with what its build reads and a cartridge's doesn't */
const SCENES = 101;
const soh = (over: Partial<SohRawSnapshot> = {}): GameState =>
    decodeSohSnapshot({
        ...sohSnapshot(),
        sceneNum: 0x34, // Link's house
        questItems: 0,
        sceneChest: Array<number>(SCENES).fill(0),
        sceneCollect: Array<number>(SCENES).fill(0),
        roomsEntered: Array<number>(SCENES).fill(0),
        dungeonItems: Array<number>(19).fill(0),
        worldAreas: 0,
        beatenCounts: SOH_BEATEN_KINDS.map(() => 0),
        ...over,
    });
const cartridge = (over: Partial<SohRawSnapshot> = {}) =>
    decodeSohSnapshot({ ...sohSnapshot(), sceneChest: Array<number>(SCENES).fill(0), ...over });
const mmSnap = (over: Partial<TwoShipRawSnapshot> = {}): TwoShipRawSnapshot => ({
    ...mmSnapshot(),
    sceneId: 0x15, // somewhere no enemy is
    dungeonItems: [0, 0, 0, 0],
    roomsEntered: Array<number>(120).fill(0),
    ...over,
});
const mm = (over: Partial<TwoShipRawSnapshot> = {}) => decodeTwoShipSnapshot(mmSnap(over));
const week = (...events: Array<readonly [number, number]>): number[] => {
    const reg = Array<number>(100).fill(0);
    for (const [index, mask] of events) reg[index] = (reg[index] ?? 0) | mask;
    return reg;
};

describe.each(GAMES)('$ids: the list of enemies', ({ ids, cards, catalogue, tokens }) => {
    const actors = actorsOf(cards, dealt(cards));

    it(`${ids}: has every enemy with a tip but those left out for a reason, each with its picture and that tip`, () => {
        const entries = Object.values(actors).filter(a => a.name !== undefined);
        expect(entries.map(a => a.name).sort()).toEqual(listedIn(cards).sort());
        for (const [name, tip] of Object.entries(cards.tips)) {
            const facts = actors[actorLabelToSlug(name)];
            expect([name, facts?.tip]).toEqual([name, tip]);
            if (Object.hasOwn(cards.list.leftOut, name)) expect(facts).toEqual({ tip });
            else expect([name, facts?.picture && Object.hasOwn(tokens, facts.picture)]).toEqual([name, true]);
        }
        expect(Object.keys(cards.list.leftOut)).toEqual(
            cards.game === 'oot' ? [] : ['ReDead / Gibdo', 'Pirate Leader', 'Shabom', "Odolwa's Remains", "Gyorg's Remains", "Goht's Remains", "Twinmold's Remains"],
        );
    });

    it(`${ids}: files each under buttons the page has, the bosses under theirs`, () => {
        const reference = CatalogueSchema.parse(catalogue).actorNotes?.reference;
        expect(reference?.filters?.map(f => f.label)).toEqual(['Area', 'Kind']);
        expect(actorFilterEntryProblems(reference?.filters, { actors })).toEqual([]);
        const bosses = Object.values(actors).filter(a => a.filters?.['kind']?.includes('boss')).map(a => a.name);
        expect(bosses.sort()).toEqual([...bossNames(cards.game)].sort());
        expect(Object.values(actors).filter(a => a.hp !== undefined)).toEqual([]);
    });

    it(`${ids}: every place of an area is a place of the game's, in one area`, () => {
        const known = foeScenes(cards.game).map(s => s.id);
        const places = allPlaces(cards.list);
        expect(places.filter(p => !known.includes(p))).toEqual([]);
        expect(new Set(places).size).toBe(places.length);
    });

    it(`${ids}: comes in the story's order, a boss after what is met on the way to it`, () => {
        const [first, second] = cards.list.areas.filter(a => a.within?.length);
        if (!first || !second) throw new Error('no two temples');
        const [a, b] = listedIn(cards).filter(n => !Object.hasOwn(cards.list.bosses, n));
        const boss = Object.entries(cards.list.bosses).find(([, { lair }]) => first.within?.includes(lair))?.[0];
        if (!a || !b || !boss) throw new Error('no enemies');
        const placed = actorsOf(cards, new Map([[a, new Set([second.places[0]])], [b, new Set([first.places[0]])]]));
        const names = Object.values(placed).map(x => x.name).filter(n => n === a || n === b || n === boss);
        expect(names).toEqual([b, boss, a]);
    });
});

const BOSS_DUNGEONS: Record<FoeCards['game'], Record<string, string>> = {
    oot: {
        'Queen Gohma': 'deku_tree',
        'King Dodongo': 'dodongos_cavern',
        Barinade: 'jabu_jabu',
        'Phantom Ganon': 'forest_temple',
        Volvagia: 'fire_temple',
        Morpha: 'water_temple',
        'Bongo Bongo': 'shadow_temple',
        Twinrova: 'spirit_temple',
        Ganondorf: 'ganons_castle',
        Ganon: 'ganons_castle',
    },
    mm: {
        Odolwa: 'woodfall_temple',
        Goht: 'snowhead_temple',
        Gyorg: 'great_bay_temple',
        Twinmold: 'inverted_stone_tower_temple',
        Majora: 'the_moon',
    },
};

describe('OOT-139, MM-139: where each is', () => {
    it.each([OOT, MM])('says a boss’s lair as its temple, on every card ($game)', cards => {
        const lairs = foeScenes(cards.game).filter(s => Object.values(cards.list.bosses).some(b => b.lair === s.id));
        const spoiling = [...lairs.map(l => l.name.replaceAll("'", '’')), ...bossNames(cards.game)].filter(n => n !== 'Ganon');
        const actors = Object.values(actorsOf(cards, dealt(cards)));
        const said = actors.flatMap(a => (a.where ?? []).filter(w => spoiling.some(n => w.includes(n))).map(w => [a.name, w]));
        expect(said).toEqual([]);
        const choices = cards.list.areas.map(a => a.label);
        expect(choices.filter(l => spoiling.some(n => l.includes(n)))).toEqual([]);
        for (const [name, { lair }] of Object.entries(cards.list.bosses)) {
            const area = cards.list.areas.find(a => a.within?.includes(lair));
            const card = actorsOf(cards, new Map())[actorLabelToSlug(name)];
            expect([name, card?.where, card?.filters?.['area']]).toEqual([name, [area?.label], [area?.id]]);
        }
        /* the dungeon whose door leads to each (the game's own exits), not any other */
        const under = Object.fromEntries(
            Object.entries(cards.list.bosses).map(([name, { lair }]) => [name, cards.list.areas.find(a => a.within?.includes(lair))?.id]),
        );
        expect(under).toEqual(BOSS_DUNGEONS[cards.game]);
    });

    const whereOf = (cards: FoeCards, name: string, ...places: string[]) =>
        actorsOf(cards, new Map([[name, new Set(places)]]))[actorLabelToSlug(name)];

    it('names the countries, and a dungeon only where Link has been to it however he met the enemy', () => {
        expect(whereOf(OOT, 'Stalfos', 'ganons_tower', 'forest_temple')?.where).toEqual(['Forest Temple, and other places']);
        expect(whereOf(OOT, 'Stalfos', 'ganons_tower')?.where).toEqual(['Ganon’s Tower']);
        /* either may come first, so neither is said */
        expect(whereOf(OOT, 'Stalfos', 'forest_temple', 'fire_temple')?.where).toEqual(['More than one dungeon']);
        expect(whereOf(OOT, 'Keese', 'graveyard', 'fire_temple')?.where).toEqual(['Kakariko Graveyard, and other places']);
        expect(whereOf(MM, 'Dinolfos', 'moon_link_trial', 'woodfall_temple')?.where).toEqual(['Woodfall Temple, and other places']);
        expect(whereOf(MM, 'Gomess', 'stone_tower_temple_inverted')?.where).toEqual(['Inverted Stone Tower Temple']);
        /* a country not yet come to by its own name, not its castle's */
        expect(whereOf(MM, 'Keese', 'termina_field', 'ancient_castle_of_ikana')?.where).toEqual(['Termina Field, Ikana Canyon']);
        /* their buttons are there all the same, once reached */
        expect(whereOf(MM, 'Dinolfos', 'moon_link_trial', 'woodfall_temple')?.filters?.['area']).toEqual([
            'woodfall_temple',
            'the_moon',
        ]);
    });

    it.each([OOT, MM])('names no dungeon Link has not come to, whichever of its places he met it in ($game)', cards => {
        const areas = cards.list.areas;
        const been = (a: (typeof areas)[number]) => a.dungeonAfter ?? a.after ?? [];
        const enemy = listedIn(cards).find(n => !Object.hasOwn(cards.list.bosses, n)) ?? '';
        const dungeons = areas.filter(a => a.dungeonAfter);
        expect(dungeons.length).toBeGreaterThan(5);
        const nameOf = new Map(foeScenes(cards.game).map(p => [p.id, p.name.replaceAll("'", '’')]));
        const early: string[] = [];
        const one: FoeCards = { ...cards, tips: { [enemy]: 'Hit it.' }, list: { ...cards.list, leftOut: {} } };
        for (const met of areas)
            for (const d of dungeons) {
                if (d === met || been(met).includes(d.id)) continue;
                const said = whereOf(one, enemy, met.places[0], d.places[0])?.where?.join() ?? '';
                if (said.includes(nameOf.get(d.places[0]) ?? '?')) early.push(`${d.id}, met in ${met.id}: ${said}`);
            }
        expect(early).toEqual([]);
    });

    it.each([OOT, MM])('takes Link through the dungeons before a dungeon before it too ($game)', cards => {
        const byId = new Map(cards.list.areas.map(a => [a.id, a]));
        for (const a of cards.list.areas)
            for (const before of a.dungeonAfter ?? a.after ?? []) {
                const missing = (byId.get(before)?.dungeonAfter ?? []).filter(x => !(a.dungeonAfter ?? a.after)?.includes(x));
                expect([a.id, before, byId.has(before), missing]).toEqual([a.id, before, true, []]);
            }
    });

    it('OOT-139: never says the Market has ReDeads in it, which only the grown Link finds', () => {
        const redead = whereOf(OOT, 'ReDead', 'royal_familys_tomb', 'bottom_of_the_well', 'market');
        expect(redead?.where).toEqual(['Kakariko Graveyard, and other places']);
        expect(redead?.filters?.['area']).toContain('market');
    });

    it('stops on a place no area takes, and passes over a shop’s game', () => {
        expect(() => actorsOf(OOT, new Map([['Keese', new Set(['bazaar'])]]))).toThrow('an enemy stands in bazaar');
        expect(actorsOf(OOT, new Map([['Blade Trap', new Set(['bombchu_bowling'])]]))['blade_trap']?.where).toBeUndefined();
    });
});

describe('OOT-138: an enemy is named once Link has been where it lives, or by the game’s own count', () => {
    it('has a count for every enemy but the bosses and the two nothing beats', () => {
        const others = listedIn(OOT).filter(n => !Object.hasOwn(OOT_FOE_LIST.bosses, n) && !OOT_UNCOUNTED.has(n));
        expect(Object.keys(OOT_COUNTED_AS).sort()).toEqual(others.sort());
        const kinds = Object.values(OOT_COUNTED_AS).flat();
        expect(new Set(kinds).size).toBe(kinds.length);
        /* counts of what has no tip: no enemies of the Map's */
        expect(SOH_BEATEN_KINDS.filter(k => !kinds.includes(k))).toEqual([
            'ARWING',
            'BUSINESS_SCRUB',
            'DEKU_SCRUB',
            'DOOR_TRAP',
            'FLOOR_TILE',
            'SKULLTULA_GOLD',
            'SKULL_KID',
        ]);
    });

    it('names the one enemy beaten, and no other', () => {
        expect(namedOn(OOT, soh())).toEqual([]);
        for (const [name, kinds] of Object.entries(OOT_COUNTED_AS))
            for (const kind of kinds)
                expect([kind, namedOn(OOT, soh({ beatenCounts: SOH_BEATEN_KINDS.map(k => (k === kind ? 1 : 0)) }))]).toEqual([
                    kind,
                    [name],
                ]);
    });

    /* the save's record of each, by hand: a world map area's bit, a dungeon's rooms, or something taken */
    const one = (scene: number) => Array.from({ length: SCENES }, (_, s) => (s === scene ? 0x100 : 0));
    const rooms = (scene: number) => ({ roomsEntered: one(scene) });
    const area = (bit: number) => ({ worldAreas: 1 << bit });
    const BEEN: Record<string, Partial<SohRawSnapshot>> = {
        kokiri_forest: area(4),
        deku_tree: rooms(0),
        lost_woods: area(10),
        sacred_forest_meadow: area(5),
        hyrule_field: area(0),
        lon_lon_ranch: area(19),
        graveyard: area(2),
        death_mountain_trail: area(16),
        dodongos_cavern: rooms(1),
        death_mountain_crater: area(17),
        zoras_river: area(3),
        zoras_fountain: area(8),
        jabu_jabu: rooms(2),
        lake_hylia: area(6),
        market: { ...area(14), invEquipment: 0x02 },
        forest_temple: rooms(3),
        fire_temple: rooms(4),
        ice_cavern: rooms(9),
        water_temple: rooms(5),
        bottom_of_the_well: rooms(8),
        shadow_temple: rooms(7),
        gerudo_valley: area(9),
        thieves_hideout: { sceneCollect: one(12) },
        gerudo_training_ground: { sceneChest: one(11) },
        haunted_wasteland: area(13),
        desert_colossus: area(11),
        spirit_temple: rooms(6),
        ganons_castle: { sceneChest: one(13) },
    };
    const page = (state: GameState) => {
        const revealWhen = ootCatalogue.manual?.sections.find(p => p.id === 'enemies')?.revealWhen;
        if (!revealWhen) throw new Error('the page has no gate');
        return evaluate(revealWhen, state);
    };

    it('covers every area the save keeps a record of', () => {
        expect(Object.keys(BEEN).sort()).toEqual(OOT_FOE_LIST.areas.filter(a => !a.unlisted).map(a => a.id).sort());
    });

    it.each(Object.entries(BEEN))('names who lives in %s once Link has been there, nobody else, and the page is there', (id, been) => {
        const place = OOT_FOE_LIST.areas.find(a => a.id === id)?.places[0];
        if (!place) throw new Error(`no area ${id}`);
        const elsewhere = OOT_FOE_LIST.areas.find(a => a.id !== id)?.places[0] ?? '';
        const lives = new Map([['Floormaster', new Set([place])], ['Blade Trap', new Set([place])], ['Stalfos', new Set([elsewhere])]]);
        expect(namedOn(OOT, soh(), lives)).toEqual([]);
        expect(namedOn(OOT, soh(been), lives).sort()).toEqual(['Blade Trap', 'Floormaster']);
        expect(page(soh(been))).toBe('met');
    });

    it('a new file that has reached the Deku Tree has the Deku Baba, and one in Link’s house has nobody and no page', () => {
        const lives = new Map([['Deku Baba', new Set(['deku_tree'])], ['Keese', new Set(['dodongos_cavern'])]]);
        expect(namedOn(OOT, soh(), lives)).toEqual([]);
        expect(page(soh())).toBe('unmet');
        const inside = soh({ sceneNum: 0, roomsEntered: Array.from({ length: SCENES }, (_, s) => (s === 0 ? 1 : 0)) });
        expect(namedOn(OOT, inside, lives)).toEqual(['Deku Baba']);
        expect(page(inside)).toBe('met');
    });

    it('waits to be beaten where the save keeps no record of having been: a grotto, a tomb, a lair', () => {
        for (const place of ['grottos', 'royal_familys_tomb', 'redead_grave', 'spirit_temple_boss']) {
            const gate = gateOf(OOT, 'ReDead', place);
            const everyRecord = soh({ worldAreas: 0xffffffff, invEquipment: 0x02, roomsEntered: Array<number>(SCENES).fill(1), sceneChest: Array<number>(SCENES).fill(1) });
            expect([place, evaluate(gate, everyRecord)]).toEqual([place, 'unmet']);
            /* nor while he stands there, to be nameless again once he leaves */
            expect([place, evaluate(gate, { ...soh(), locationId: place })]).toEqual([place, 'unmet']);
            expect([place, evaluate(gate, soh({ beatenCounts: SOH_BEATEN_KINDS.map(k => (k === 'REDEAD' ? 1 : 0)) }))]).toEqual([place, 'met']);
        }
    });

    it('the Market’s only once Link is grown, for the child finds none there', () => {
        const gate = gateOf(OOT, 'ReDead', 'market');
        expect(evaluate(gate, soh({ worldAreas: 1 << 14 }))).toBe('unmet');
        expect(page(soh({ worldAreas: 1 << 14 }))).toBe('unmet');
        expect(evaluate(gate, soh({ worldAreas: 1 << 14, invEquipment: 0x02 }))).toBe('met');
    });

    it.each(Object.entries(OOT_GROWN_ONLY).flatMap(([name, places]) => places.map(place => [name, place] as const)))(
        '%s in %s only once Link is grown, for a child who has been there met none',
        (name, place) => {
            const gate = gateOf(OOT, name, place);
            expect(evaluate(gate, soh({ worldAreas: 0xffffffff }))).toBe('unmet');
            expect(evaluate(gate, soh({ worldAreas: 0xffffffff, invEquipment: 0x02 }))).toBe('met');
        },
    );

    it('says so over the list, and never on a cartridge, which reads no record', () => {
        expect(ootCatalogue.actorNotes?.reference?.intro).toContain('once you have been to a place it lives in, or have beaten one');
        expect(page(cartridge({ sceneNum: 0 }))).toBe('unmet');
    });

    it('names nobody on a cartridge by the areas reached, which it does read, for it counts none beaten', () => {
        const been = cartridge({ worldAreas: 0xffffffff });
        expect(namedOn(OOT, been)).toEqual(namedOn(OOT, cartridge()));
        expect(page(been)).toBe('unmet');
    });

    it('names what nothing beats once Link has been where it is', () => {
        const gate = gateOf(OOT, 'Muscle Block', 'jabu_jabu');
        const been = (scene: number) => soh({ roomsEntered: Array.from({ length: SCENES }, (_, s) => (s === scene ? 1 << 9 : 0)) });
        expect([soh(), been(1), been(2)].map(s => evaluate(gate, s))).toEqual(['unmet', 'unmet', 'met']);
    });

    it('names a boss when Missions may, or once Link has stood before it', () => {
        const rewards: Record<string, string> = {
            'Queen Gohma': 'kokiri_emerald',
            'King Dodongo': 'goron_ruby',
            Barinade: 'zora_sapphire',
            'Phantom Ganon': 'medallion_forest',
            Volvagia: 'medallion_fire',
            Morpha: 'medallion_water',
            'Bongo Bongo': 'medallion_shadow',
            Twinrova: 'medallion_spirit',
        };
        const holding = (item: string): GameState => ({ ...soh(), inventory: [item] });
        for (const [name, reward] of Object.entries(rewards)) {
            const reveal = getQuestItemReveal(reward);
            if (!('has' in reveal)) throw new Error(`${reward} waits for no item`);
            expect(namedOn(OOT, holding(reveal.has))).toEqual([name]);
            expect(namedOn(OOT, holding(reward))).toEqual([name]);
        }
        for (const [name, { lair }] of Object.entries(OOT_FOE_LIST.bosses))
            expect(namedOn(OOT, { ...soh(), locationId: lair })).toEqual([name]);
        /* Ganondorf's fight begun, 0x78, and left again */
        expect(namedOn(OOT, soh({ eventChkInf: Array.from({ length: 14 }, (_, w) => (w === 7 ? 1 << 8 : 0)) }))).toEqual(['Ganondorf']);
        /* a file that hands things out anywhere: the stone says nothing of who had it */
        expect(namedOn(OOT, { ...soh({ questId: 2 }), inventory: ['kokiri_emerald'] })).toEqual([]);
    });
});

describe('MM-138: an enemy is named once its part of Termina has been reached', () => {
    /* the week events by hand, as zeldaret/mm's z64save.h numbers WEEKEVENTREG_ENTERED_* */
    const REACHED: Record<string, readonly [number, number]> = {
        clock_town: [59, 0x04],
        termina_field: [0, 0x02],
        swamp: [1, 0x01],
        woodfall_temple: [2, 0x40],
        mountain: [0, 0x20],
        snowhead_temple: [2, 0x80],
        great_bay: [1, 0x08],
        pirates_fortress: [1, 0x10],
        ikana_graveyard: [0, 0x04],
        ikana_canyon: [1, 0x80],
        stone_tower: [2, 0x02],
        stone_tower_temple: [3, 0x02],
        inverted_stone_tower_temple: [3, 0x04],
        the_moon: [3, 0x20],
    };

    it.each(MM_FOE_LIST.areas.filter(a => REACHED[a.id]))('$label: not before, by its own record, and after the song', area => {
        const gate = gateOf(MM, 'Keese', area.places[0]);
        const event = REACHED[area.id];
        if (!event) throw new Error('no event');
        const others = Object.entries(REACHED).filter(([id]) => id !== area.id).map(([, e]) => e);
        expect(evaluate(gate, mm({ weekEventReg: week(...others) }))).toBe('unmet');
        const been = mmSnap({ weekEventReg: week(event) });
        expect(evaluate(gate, decodeTwoShipSnapshot(been))).toBe('met');
        expect(evaluate(gate, decodeTwoShipSnapshot(afterSongOfTime(been)))).toBe('met');
        expect(evaluate(gate, { ...mm(), locationId: area.places[0] })).toBe('met');
    });

    it('Great Bay Temple, which sets no event: a room entered, its map or compass, or its remains', () => {
        const gate = gateOf(MM, 'Keese', 'great_bay_temple');
        const rooms = (scene: number) => Array.from({ length: 120 }, (_, s) => (s === scene ? 1 << 12 : 0));
        expect(evaluate(gate, mm())).toBe('unmet');
        expect(evaluate(gate, mm({ roomsEntered: rooms(0x21) }))).toBe('unmet');
        expect(evaluate(gate, mm({ roomsEntered: rooms(0x49) }))).toBe('met');
        expect(evaluate(gate, mm({ dungeonItems: [6, 6, 0, 6] }))).toBe('unmet');
        expect(evaluate(gate, mm({ dungeonItems: [0, 0, 4, 0] }))).toBe('met');
        expect(evaluate(gate, { ...mm(), inventory: ['remains_gyorg'] })).toBe('met');
        /* a cartridge build reads no rooms, and that is not a yes */
        expect(evaluate(gate, mm({ roomsEntered: undefined }))).toBe('unmet');
    });

    it('found in grottos alone, once Termina Field is reached; found nowhere, never', () => {
        const gate = gateOf(MM, 'Peahat', 'grottos');
        expect([mm(), mm({ weekEventReg: week([0, 0x02]) })].map(s => evaluate(gate, s))).toEqual(['unmet', 'met']);
        expect(actorsOf(MM, new Map())['peahat']?.seenWhen).toBeUndefined();
    });

    it('names no boss sooner than the story does, from the first day to the last fight', () => {
        const lairs = new Map(Object.entries(MM_FOE_LIST.bosses).map(([name, { lair }]) => [lair, name]));
        const remains = { remains_odolwa: 'Odolwa', remains_goht: 'Goht', remains_gyorg: 'Gyorg', remains_twinmold: 'Twinmold' };
        for (const [stage, save] of STAGES) {
            const due = Object.entries(remains).flatMap(([id, name]) => (save.quest?.includes(id) ? [name] : []));
            const here = lairs.get(save.scene ?? '');
            expect([stage, namedOn(MM, stateOf(save), new Map()).filter(n => n !== 'Igos du Ikana').sort()]).toEqual([
                stage,
                [...due, ...(here ? [here] : [])].sort(),
            ]);
        }
    });

    it('names a boss as its pin is, and Igos once stood before or his song is learned', () => {
        const places = everywhere(MM, ['the_moon']);
        for (const [name, { lair }] of Object.entries(MM_FOE_LIST.bosses)) {
            const named = namedOn(MM, { ...mm(), locationId: lair }, new Map());
            expect(named).toEqual([name]);
        }
        expect(namedOn(MM, { ...mm(), inventory: ['remains_goht'] }, places)).toEqual(['Goht']);
        expect(namedOn(MM, { ...mm(), inventory: ['song_elegy'] }, places)).toEqual(['Igos du Ikana']);
        expect(namedOn(MM, { ...mm(), locationId: 'igos_du_ikanas_lair' }, places)).toEqual(['Igos du Ikana']);
    });
});

describe('OOT-138, MM-138: nothing is named because nothing is known', () => {
    const unread = (cards: FoeCards, catalogue: typeof ootCatalogue, state: GameState) => {
        const gates = Object.values(actorsOf(cards, dealt(cards))).map(a => a.seenWhen);
        const chips = catalogue.actorNotes?.reference?.filters?.flatMap(f => f.choices.map(c => c.revealWhen)) ?? [];
        return [...gates, ...chips].filter(c => c && evaluate(c, state) === 'unknown');
    };

    it.each<[string, GameState]>([
        ['a file on Ship of Harkinian', soh()],
        ['a file on a cartridge', cartridge()],
        ['a cartridge’s, in a temple', cartridge({ sceneNum: 3 })],
        ['a randomizer', soh({ questId: 2 })],
        ['the title screen', soh({ gameMode: 1 })],
        ['the file select', cartridge({ hasValidSave: false })],
    ])('%s, in Ocarina of Time', (_, state) => {
        expect(unread(OOT, ootCatalogue, state)).toEqual([]);
    });

    it.each<[string, GameState]>([
        ['a file on 2 Ship 2 Harkinian', mm()],
        ['a file on a cartridge', mm({ roomsEntered: undefined })],
        ['a randomizer', mm({ saveType: 1 })],
        ['the title screen', mm({ gameMode: 1 })],
        ['the file select', mm({ hasValidSave: false })],
    ])('%s, in Majora’s Mask', (_, state) => {
        expect(unread(MM, mmCatalogue, state)).toEqual([]);
    });

    it('nobody at all on a title screen, wherever the demo behind it is', () => {
        const title = soh({ gameMode: 1, sceneNum: 0x51, worldAreas: 0xffffffff });
        expect(namedOn(OOT, title)).toEqual([]);
        expect(namedOn(MM, mm({ gameMode: 1 }), everywhere(MM, ['termina_field']))).toEqual([]);
        expect(namedOn(OOT, cartridge(), everywhere(OOT, ['jabu_jabu']))).toEqual([]);
    });
});

describe('OOT-137, MM-137: the buttons for the areas', () => {
    const offered = (catalogue: typeof ootCatalogue, state: GameState) =>
        catalogue.actorNotes?.reference?.filters
            ?.find(f => f.id === 'area')
            ?.choices.filter(c => c.revealWhen && evaluate(c.revealWhen, state) === 'met')
            .map(c => c.id);

    /* each area of the world map by its bit in the save (z_scene_table's own area numbers) */
    it.each<[number, string | undefined]>([
        [0, 'hyrule_field'],
        [1, undefined],
        [2, 'graveyard'],
        [3, 'zoras_river'],
        [4, 'kokiri_forest'],
        [5, 'sacred_forest_meadow'],
        [6, 'lake_hylia'],
        [8, 'zoras_fountain'],
        [9, 'gerudo_valley'],
        [10, 'lost_woods'],
        [11, 'desert_colossus'],
        [13, 'haunted_wasteland'],
        [16, 'death_mountain_trail'],
        [17, 'death_mountain_crater'],
        [19, 'lon_lon_ranch'],
    ])(
        'OOT-137: the save’s area %i is %s',
        (bit, id) => {
            expect(offered(ootCatalogue, soh({ worldAreas: 1 << bit }))).toEqual(id ? [id] : []);
        },
    );

    it('OOT-137: the Market’s waits until Link is grown, for it is empty of enemies before, wherever he stands', () => {
        const market = 1 << 14;
        const grown = { invEquipment: 0x02 };
        expect(offered(ootCatalogue, soh({ worldAreas: market }))).toEqual([]);
        expect(offered(ootCatalogue, { ...soh(), locationId: 'market' })).toEqual([]);
        expect(offered(ootCatalogue, soh({ worldAreas: market, ...grown }))).toEqual(['market']);
        expect(offered(ootCatalogue, soh(grown))).toEqual([]);
    });

    it('OOT-137: a dungeon’s is there once a room of it was entered, and past the Ice Cavern once something was taken', () => {
        const one = (scene: number) => Array.from({ length: SCENES }, (_, s) => (s === scene ? 0x100 : 0));
        expect(offered(ootCatalogue, soh())).toEqual([]);
        expect(offered(ootCatalogue, soh({ roomsEntered: one(6) }))).toEqual(['spirit_temple']);
        expect(offered(ootCatalogue, soh({ sceneChest: one(11) }))).toEqual(['gerudo_training_ground']);
        expect(offered(ootCatalogue, soh({ sceneCollect: one(12) }))).toEqual(['thieves_hideout']);
        expect(offered(ootCatalogue, soh({ sceneChest: one(13) }))).toEqual(['ganons_castle']);
        expect(offered(ootCatalogue, { ...soh(), locationId: 'forest_temple_boss' })).toEqual(['forest_temple']);
    });

    it('MM-137: an area’s is there once it was reached', () => {
        expect(offered(mmCatalogue, mm())).toEqual([]);
        expect(offered(mmCatalogue, mm({ weekEventReg: week([0, 0x02], [2, 0x40]) }))).toEqual(['termina_field', 'woodfall_temple']);
    });
});
