import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { HEARTS_SET } from '../catalogue/hearts.js';
import { KEY_SETS } from '../catalogue/keys.js';
import { OOT_SCENE_IDS } from '../ids.js';
import { catalogue } from '../pack.js';
import { buildCheckNotes, type CheckNotes } from './build.js';
import { OOT_LOC_MAP, readSohSource } from './notes.js';
import type { Location } from './parse.js';

/* OOT-98: a chest's card on the Map and its row on Items say the same of what it takes. */

const rows = KEY_SETS.flatMap(set => set.entries ?? []).filter(e => e.pinId?.startsWith('chest_'));
const labels = new Map(catalogue.items.map(i => [i.id, i.label]));

/** What a row shows: the items by the names its pictures carry, with each of its alternatives. */
const rowSays = ({ needItems = [], needs = [[]] }: (typeof rows)[number]): string[][] => {
    const items = needItems.map(id => labels.get(id) ?? `no item ${id}`);
    const all = needs.map(any => [...any, ...items].sort());
    return all.some(any => any.length === 0) ? [] : all;
};

const differ = (notes: CheckNotes): string[] =>
    rows.flatMap(row => {
        const { locationId = '', pinId = '' } = row;
        const pin = notes.locations.get(locationId)?.get(pinId)?.needs;
        const listed = notes.collectibleSets.chests.find(
            c => c.locationId === locationId && c.id.split('-')[2] === pinId.replace('chest_', ''),
        )?.needs;
        const says = JSON.stringify(rowSays(row));
        return [['card', pin] as const, ['Chests list', listed] as const].flatMap(([where, needs]) =>
            JSON.stringify(needs?.map(any => [...any].sort())) === says
                ? []
                : [`${locationId} ${pinId}: the ${where} says ${JSON.stringify(needs)}, the row ${says}`],
        );
    });

describe('OOT-98: over a location list whose own rules say other things', () => {
    const sceneOf = new Map(Object.entries(OOT_SCENE_IDS).map(([num, id]) => [id, Number(num)]));
    const chest = (locationId: string, flag: number): Location => ({
        rc: `RC_${locationId}_${flag}`,
        kind: 'chest',
        quest: 'RCQUEST_VANILLA',
        scene: locationId,
        flag,
        name: 'Chest',
        args: ['0', String(flag), '"Chest"'],
    });
    /* the Forest Temple's bow is no key's, and has no row: its card keeps SoH's words */
    const [BOW_AT, BOW] = ['forest_temple', 12];
    const locs = [
        ...rows.map(r => chest(r.locationId ?? '', Number(r.pinId?.replace('chest_', '')))),
        chest(BOW_AT, BOW),
    ];
    const places = [...new Set(locs.map(l => l.scene))];
    const build = (rule: string) =>
        buildCheckNotes(
            {
                scenes: new Map(places.map(id => [id, { key: id, num: sceneOf.get(id) ?? -1 }])),
                locs,
                logic: new Map(locs.map(l => [l.rc, [rule]])),
            },
            new Map(places.map(id => [id, id])),
        );

    it.each(['true', 'logic->CanUse(RG_EPONA)', 'false'])('all 66 chests’ cards are the rows’, not “%s”', rule => {
        expect(rows).toHaveLength(66);
        expect(differ(build(rule))).toEqual([]);
    });

    it('every one of several things is spelt as the item is named', () => {
        /* the scarecrow's tune is no item of the pack's: spelt as the other chests' cards spell it */
        const known = new Set([...labels.values(), 'Child', 'Adult', "Scarecrow's Song"]);
        const told = [...KEY_SETS, HEARTS_SET].flatMap(set => set.entries ?? []).flatMap(e => (e.needs ?? []).flat());
        expect(told.length).toBeGreaterThan(0);
        expect(told.filter(n => !known.has(n))).toEqual([]);
    });

    it('and a chest with no row keeps what the game’s logic says', () =>
        expect(build('logic->CanUse(RG_EPONA)').locations.get(BOW_AT)?.get(`chest_${BOW}`)?.needs).toEqual([['Epona']]));

    it('a card names the age first, then what is carried, then what one of several does', () => {
        const card = (at: string, pin: string) => build('true').locations.get(at)?.get(pin)?.needs;
        expect(card('fire_temple', 'chest_12')).toEqual([['Megaton Hammer']]);
        expect(card('spirit_temple', 'chest_0')).toEqual([
            ['Child', 'Deku Stick', 'Boomerang'],
            ['Child', 'Deku Stick', 'Fairy Slingshot'],
        ]);
        expect(card('deku_tree', 'chest_3')).toEqual([]);
    });
});

const root = process.env['SOH_SOURCE'];
const RANDO = 'soh/soh/Enhancements/randomizer';

describe.runIf(root !== undefined && existsSync(root))('OOT-98: on SoH 9.1.2’s own source (SOH_SOURCE)', () => {
    it('all 66 chests’ cards say what their rows do', () => {
        const read = (rel: string): [string, Uint8Array] => [rel, readFileSync(path.join(root ?? '', rel))];
        const access = ['dungeons', 'overworld'].flatMap(d =>
            readdirSync(path.join(root ?? '', RANDO, 'location_access', d))
                .filter(f => f.endsWith('.cpp'))
                .map(f => `${RANDO}/location_access/${d}/${f}`),
        );
        const files = ['soh/include/tables/scene_table.h', `${RANDO}/location_list.cpp`, ...access];
        expect(differ(buildCheckNotes(readSohSource(new Map(files.map(read))), OOT_LOC_MAP))).toEqual([]);
    });
});
