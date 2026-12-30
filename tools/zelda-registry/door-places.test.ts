import path from 'node:path';
import { createEvaluationContext, namesMatcher, reachedAreas, unseenNames, type Catalogue, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue as mmCatalogue } from '../../plugin/2ship2harkinian/catalogue.js';
import { newGame, saveBefore as mmSaveBefore, stateOf } from '../../plugin/2ship2harkinian/fixtures/story.js';
import ootPack from '../../plugin/ship-of-harkinian/pack.js';
import { saveBefore as ootSaveBefore } from '../../plugin/ship-of-harkinian/fixtures/story.js';
import { locationsOf } from '../../plugin/zelda/named-ways.js';
import { KEPT_BACK, MM_TOWNS, OOT_TOWNS } from './door-places.js';

/* On a device that has seen no place yet: which doors open the map behind them, and are named (MM-203, OOT-197). */

interface Game {
    catalogue: Catalogue;
    locations: ReturnType<typeof locationsOf>;
}

const registry = (id: string) => locationsOf(path.resolve(__dirname, `../../plugin/registry/games/${id}/manifest.json`));
const MM: Game = { catalogue: mmCatalogue, locations: registry('2ship2harkinian') };
const OOT: Game = { catalogue: ootPack.catalogue, locations: registry('ship-of-harkinian') };

/* named by the core's MAP-572 alone: each holds the name of a person or a thing not met yet */
const IN_THEIR_OWN_NAME = ['impas_house', 'house_of_skulltula', 'bombchu_shop', 'bombchu_bowling', 'happy_mask_shop'];

const placed = (state: GameState, locationId: string): GameState => ({ ...state, locationId });

/**
 * The doors that stay a "?", or named with no map behind them, at "Where to go next". A name inside the place's own
 * ("Impa" in "Impa's House") holds no way out back once the place is reached (the core's MAP-572).
 */
function keptBack({ catalogue, locations }: Game, state: GameState, doors: readonly string[]): string[] {
    const ctx = createEvaluationContext(catalogue, state);
    const reached = new Set(reachedAreas(locations, state, ctx));
    const nameOf = (id: string) => {
        const place = locations[id];
        if (!place) throw new Error(`no place ${id}`);
        return place.name;
    };
    const unvisitedAreas = Object.keys(locations).filter(id => !reached.has(id) && id !== state.locationId).map(nameOf);
    const unseen = namesMatcher(unseenNames({ catalogue, state, ctx, level: 'left', isRevealed: () => false, unvisitedAreas }));
    return doors.filter(id => !reached.has(id) || (!IN_THEIR_OWN_NAME.includes(id) && unseen(`Exit to ${nameOf(id)}`)));
}

const CASES = [
    ...MM_TOWNS.flatMap(t => t.streets.map(street => ['Majora’s Mask', street, MM, stateOf(newGame), t.doors] as const)),
    ...OOT_TOWNS.flatMap(t => t.streets.map(street => ['Ocarina of Time', street, OOT, ootSaveBefore('kokiri_sword'), t.doors] as const)),
];

describe('MM-203, OOT-197: the shops and houses of the street Link is on', () => {
    it.each(CASES)('%s, %s: each door is named and opens its map', (_game, street, game, start, doors) =>
        expect(keptBack(game, placed(start, street), doors)).toEqual([]),
    );

    it('Majora’s Mask: a randomizer’s too', () => {
        const [town] = MM_TOWNS;
        const state = { ...placed(stateOf(newGame), 'east_clock_town'), variant: 'randomizer' };
        expect(keptBack(MM, state, town?.doors ?? [])).toEqual([]);
    });
});

describe('MM-203, OOT-197: once Link has moved on', () => {
    const doorsOn = (towns: typeof MM_TOWNS, street: string) => towns.find(t => t.streets.includes(street))?.doors ?? [];

    it('Clock Town’s stay open, by the save', () => {
        const doors = doorsOn(MM_TOWNS, 'east_clock_town');
        expect(doors).toContain('stock_pot_inn');
        expect(keptBack(MM, placed(stateOf(mmSaveBefore('enter_swamp')), 'termina_field'), doors)).toEqual([]);
    });

    it.each([
        ['kakariko_village', 1, 'impas_house'],
        /* the market has no record of its own: the castle grounds are past it */
        ['market', 15, 'happy_mask_shop'],
    ] as const)('%s’s stay open, by the save', (street, area, door) => {
        const doors = doorsOn(OOT_TOWNS, street);
        expect(doors).toContain(door);
        const away = placed(ootSaveBefore('kokiri_sword'), 'hyrule_field');
        const worldAreas = [0, 0, 0].map((_, i) => (i === area >> 3 ? 1 << (area & 7) : 0));
        expect(keptBack(OOT, away, doors)).toEqual(doors);
        expect(keptBack(OOT, { ...away, flagSets: { ...away.flagSets, worldAreas } }, doors)).toEqual([]);
    });

    it('from inside one, the others stay open', () =>
        expect(keptBack(MM, placed(stateOf(newGame), 'stock_pot_inn'), ['bomb_shop', 'milk_bar'])).toEqual([]));

    it('a town not yet reached keeps its own back', () => {
        const mm = ['goron_shop', 'mountain_smithy', 'fishermans_hut'];
        expect(keptBack(MM, placed(stateOf(newGame), 'east_clock_town'), mm)).toEqual(mm);
        const oot = ['impas_house', 'happy_mask_shop', 'goron_shop', 'bazaar'];
        expect(keptBack(OOT, placed(ootSaveBefore('kokiri_sword'), 'kokiri_forest'), oot)).toEqual(oot);
    });
});

describe('MM-203, OOT-197: what keeps its “?”', () => {
    it.each(Object.keys(KEPT_BACK))('%s is no town’s door, so its street says nothing of it', id =>
        expect([...MM_TOWNS, ...OOT_TOWNS].filter(t => t.doors.includes(id))).toEqual([]),
    );
});
