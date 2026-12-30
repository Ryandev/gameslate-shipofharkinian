import type { CatalogueMission, StepShow } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import mmPack from '../2ship2harkinian/pack.js';
import { MM_BOMBER_SCHEDULE } from '../2ship2harkinian/data/bombers.js';
import { EVERYONE_MET, momentOf } from '../2ship2harkinian/fixtures/side-quests.js';
import { NOTEBOOK_PICTURES, SIDE_PICTURES as MM_PICTURES } from '../2ship2harkinian/side-pictures.js';
import { SIDE_PICTURES as OOT_PICTURES } from '../ship-of-harkinian/catalogue/side-pictures.js';
import ootPack from '../ship-of-harkinian/pack.js';

/* An item's name is the catalogue's; what a person's or an icon's row calls it is written here. */
const CALLED: Readonly<Record<string, string>> = {
    adults_wallet: "Adult's Wallet",
    stone_of_agony: 'Stone of Agony',
    giants_wallet: "Giant's Wallet",
    bombchu: 'Bombchus',
    heart_piece: 'Piece of Heart',
    gold_skulltula: 'Skulltula',
    person_happy_mask_salesman: 'shopkeeper',
    malon: 'Malon',
    great_fairy: 'Great Fairy',
    stray_fairy_woodfall: 'Stray Fairies of Woodfall',
    stray_fairy_snowhead: 'Stray Fairies of Snowhead',
    stray_fairy_great_bay: 'Stray Fairies of Great Bay',
    stray_fairy_stone_tower: 'Stray Fairies of Stone Tower',
    madame_aroma: 'Madame Aroma',
    room_key: 'Room Key',
    anju: 'Anju',
    romani: 'Romani',
    letter_to_kafei: 'letter to Kafei',
    sakon: 'Sakon',
    kamaro: 'Kamaro',
    guru_guru: 'Guru-Guru',
    grog: 'Grog',
    gorman_bros: 'Gorman Bros.',
    zubora: 'Zubora',
    cremia: 'Cremia',
    toto: 'Toto',
    curiosity_shop_man: 'the man in the back room',
};

const wordsOf = (m: CatalogueMission) => JSON.stringify([m.title, m.section, m.where, m.needsText, m.reward, m.detail, m.steps?.map(s => s.label)]);
const nameOf = (show: StepShow, label: (item: string) => string | undefined) => ('item' in show ? label(show.item) : CALLED['actor' in show ? show.actor : show.icon]);

describe.each([
    ['OOT-186', ootPack.catalogue, OOT_PICTURES],
    ['MM-197', mmPack.catalogue, MM_PICTURES],
] as const)('%s: the picture of each side quest', (id, catalogue, pictures) => {
    const side = catalogue.missions.filter(m => m.group === 'side');
    const label = (item: string) => catalogue.items.find(i => i.id === item)?.label;

    it(`${id}: every one has its own, and no picture is for a quest there isn't`, () => {
        expect(side.length).toBeGreaterThan(0);
        for (const m of side) expect(m.shows, m.id).toEqual([pictures[m.id]]);
        expect(Object.keys(pictures).sort()).toEqual(side.map(m => m.id).sort());
    });

    it(`${id}: none is of what the row's own words don't name`, () => {
        for (const m of side)
            for (const show of m.shows ?? []) expect(wordsOf(m).toLowerCase(), m.id).toContain(nameOf(show, label)?.toLowerCase() ?? 'a name');
    });
});

describe("MM-197: the picture of each of the Bombers' Notebook's entries", () => {
    it('MM-197: every entry drawn has its own', () => {
        const [notebook] = mmPack.ui?.timelines?.(momentOf({ at: [1, 12, 0], week: EVERYONE_MET })) ?? [];
        expect(Object.keys(NOTEBOOK_PICTURES).sort()).toEqual(MM_BOMBER_SCHEDULE.map(e => e.id).sort());
        expect(notebook?.entries.length).toBeGreaterThan(12);
        for (const e of notebook?.entries ?? []) expect(e.shows, e.id).toEqual([NOTEBOOK_PICTURES[e.id]]);
    });

    it('MM-197: none is of what the entry’s own words don’t name, and none is Kafei', () => {
        for (const e of MM_BOMBER_SCHEDULE) {
            const show = NOTEBOOK_PICTURES[e.id];
            const words = [e.title, e.locationLabel, e.needsText, e.rewardLabel, e.summary].join('\n').toLowerCase();
            expect(words, e.id).toContain((show && nameOf(show, () => undefined))?.toLowerCase() ?? 'a name');
            expect(show, e.id).not.toEqual({ actor: 'kafei' });
        }
    });
});
