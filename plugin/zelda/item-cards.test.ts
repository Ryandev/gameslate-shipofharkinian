import { slotItemIds, type Catalogue } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import mm from '../2ship2harkinian/pack.js';
import oot from '../ship-of-harkinian/pack.js';
import { LOCKS_GRID } from '../ship-of-harkinian/catalogue/dungeon-steps/locks-ahead.js';
import { IN_HAND_GRID } from './in-hand.js';

/* MM-97, OOT-103: what a tapped slot on Items opens, over every slot of both games that is ever drawn. */

const slotted = (cat: Catalogue): string[] => [
    ...new Set(cat.inventoryLayouts.flatMap(l => (l.kind === 'slotGrid' && ![IN_HAND_GRID, LOCKS_GRID.id].includes(l.id) ? l.slots.flatMap(slotItemIds) : []))),
];
/* as the core finds a slot's card: the item guide's, else a Ref entry's */
const cardOf = (cat: Catalogue, item: string) =>
    [...(cat.itemGuide ?? []), ...cat.reference.flatMap(s => s.entries)].find(e => e.item === item);

/* Got in no one place the maps mark. A card in neither list and with no pin is a fault, and so is one here with a pin. */
const NO_LINK: Record<string, Record<string, string>> = {
    mm: {
        kokiri_sword: 'held from the start',
        zora_egg: 'seven, in two places: each has a mark',
    },
    oot: {
        deku_stick: 'many drop it',
        deku_nut: 'many drop it',
        ocarina_fairy: 'given on the way out',
        bombchu: 'two places',
        bottle: 'four places',
        hylian_shield: 'two places',
        goron_tunic: 'two places',
        cucco_child: 'hatches',
        pocket_cucco: 'hatches',
        bottle_fish: 'anywhere in the water',
        blue_fire: 'several flames',
        odd_mushroom: 'he has no pin',
        poachers_saw: 'she has no pin',
        prescription: 'Biggoron has no pin',
        claim_check: 'Biggoron has no pin',
    },
};

describe.each([
    ['mm', 'MM-97', mm.catalogue],
    ['oot', 'OOT-103', oot.catalogue],
] as const)('%s: a card on Items', (game, id, cat) => {
    it(`${id}: says what the thing does`, () => {
        expect(slotted(cat).length).toBeGreaterThan(50);
        const silent = slotted(cat).filter(item => {
            const card = cardOf(cat, item);
            return !card?.summary && !card?.uses?.length;
        });
        expect(silent).toEqual([]);
    });

    it(`${id}: has Show on map wherever the thing is got in one place the maps mark`, () => {
        const unlinked = slotted(cat).filter(item => {
            const card = cardOf(cat, item);
            return !card?.pinId || !card.locationId;
        });
        expect(unlinked.sort()).toEqual(Object.keys(NO_LINK[game] ?? {}).sort());
    });
});
