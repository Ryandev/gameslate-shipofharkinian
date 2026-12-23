import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { OOT_SCENE_IDS } from '../../../ship-of-harkinian/ids.js';
import { ENTRANCES, NAMED_ENTRANCES } from './oot-pins.js';

/*
 * The committed entrance numbers against the game's own tables, in a checkout of Ship of Harkinian
 * 9.1.2 (SOH_SOURCE; it has no licence, so nothing of it is committed but the numbers).
 */
const SOURCE = process.env['SOH_SOURCE'];

/* the places NAMED_ENTRANCES' own words stand for */
const NAMED_PLACES: Readonly<Record<string, readonly string[]>> = {
    "the Twins' House": ['kokiri_houses'],
    "the Know-It-All Brothers' House": ['kokiri_houses'],
    "Mido's House": ['kokiri_houses'],
    "Saria's House": ['kokiri_houses'],
    'the grave under the Graveyard': ['windmill_dampes_grave'],
    'the Windmill': ['windmill_dampes_grave'],
    'the guard house': ['market_guard_house'],
    "Talon's House": ['lon_lon_buildings'],
    'the stable': ['lon_lon_buildings'],
    'the ranch tower': ['lon_lon_buildings'],
    'the castle grounds': ['hyrule_castle'],
    'the boss': [
        'deku_tree_boss',
        'dodongos_cavern_boss',
        'jabu_jabu_boss',
        'forest_temple_boss',
        'fire_temple_boss',
        'water_temple_boss',
        'spirit_temple_boss',
        'shadow_temple_boss',
        'ganondorf_boss',
    ],
    'the next part': [
        'ganons_tower_exterior',
        'ganons_castle_collapse',
        'ganons_tower_collapse',
        'ganon_boss',
    ],
};

describe.skipIf(!SOURCE)('OOT-26: the entrance table against the source in SOH_SOURCE', () => {
    const table = (name: string) =>
        fs.readFileSync(path.join(SOURCE ?? '', 'soh/include/tables', name), 'utf8');
    const hex = (s: string | undefined) => Number.parseInt(s ?? '', 16);
    const placeOf = () => {
        const scenes = new Map(
            [...table('scene_table.h').matchAll(/0x([0-9A-F]+) \*\/ DEFINE_SCENE\(\w+, \w+, (\w+)/g)].map(m => [
                m[2],
                OOT_SCENE_IDS[hex(m[1])],
            ]),
        );
        return new Map(
            [...table('entrance_table.h').matchAll(/0x([0-9A-F]+) \*\/ DEFINE_ENTRANCE\(\w+, (\w+)/g)].map(m => [
                hex(m[1]),
                scenes.get(m[2]),
            ]),
        );
    };

    it('files every entrance under the place it leads to', () => {
        const places = placeOf();
        const wrong = Object.entries(ENTRANCES).flatMap(([id, entrances]) =>
            entrances.filter(e => places.get(e) !== id).map(e => `${id} 0x${e.toString(16)}: ${places.get(e)}`),
        );
        expect(wrong).toEqual([]);
        const named = [...NAMED_ENTRANCES].filter(([e, name]) => !NAMED_PLACES[name]?.includes(places.get(e) ?? ''));
        expect(named).toEqual([]);
    });
});
