import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { OOT_SCENE_IDS } from '../../../ship-of-harkinian/ids.js';
import { MM_SCENE_IDS } from '../../../2ship2harkinian/ids.js';
import { MM_ENTRANCE_PLACES } from './mm-pins.js';
import { ENTRANCES, NAMED_ENTRANCE_PLACES, NAMED_ENTRANCES } from './oot-pins.js';

/*
 * The committed entrance numbers against the game's own tables, in a checkout of Ship of Harkinian
 * 9.1.2 (SOH_SOURCE), and of 2 Ship 2 Harkinian 4.0.2 (TWOSHIP_SOURCE; neither has a licence, so nothing of them is committed but the numbers).
 */
const SOURCE = process.env['SOH_SOURCE'];

const MM_SOURCE = process.env['TWOSHIP_SOURCE'];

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
        const wrong = [ENTRANCES, NAMED_ENTRANCE_PLACES].flatMap(t => Object.entries(t)).flatMap(([id, entrances]) =>
            entrances.filter(e => places.get(e) !== id).map(e => `${id} 0x${e.toString(16)}: ${places.get(e)}`),
        );
        expect(wrong).toEqual([]);
        const named = Object.values(NAMED_ENTRANCE_PLACES).flat();
        expect(named.sort((a, b) => a - b)).toEqual([...NAMED_ENTRANCES.keys()].sort((a, b) => a - b));
    });
});

describe.skipIf(!MM_SOURCE)('MM-163: the entrance table against the source in TWOSHIP_SOURCE', () => {
    const read = (file: string) => fs.readFileSync(path.join(MM_SOURCE ?? '', 'mm', file), 'utf8');

    it('files every entrance scene under the one place all its entrances lead to', () => {
        const source = read('src/code/z_scene_table.c');
        const scenes = new Map(
            [...read('include/tables/scene_table.h').matchAll(/0x([0-9A-F]+) \*\/ DEFINE_SCENE\(\w+, +(\w+)/g)].map(m => [
                m[2],
                MM_SCENE_IDS[Number.parseInt(m[1] ?? '', 16)],
            ]),
        );
        const bodies = (type: string) =>
            new Map([...source.matchAll(new RegExp(`${type} (\\w+)\\[\\] = \\{(.*?)\\n\\};`, 'gs'))].map(m => [m[1], m[2] ?? '']));
        const [entrances, tables] = [bodies('EntranceTableEntry'), bodies('EntranceTableEntry\\*')];
        const placesOf = (table: string | undefined) =>
            [...(tables.get(table) ?? '').matchAll(/(\w+),/g)].flatMap(t =>
                [...(entrances.get(t[1]) ?? '').matchAll(/\{ -?(SCENE_\w+),/g)].map(e => scenes.get(e[1])),
            );
        const rows = [...source.matchAll(/0x([0-9A-F]+) \*\/ SCENE_ENTRANCE(?:_NONE\(\)|\((\w+),)/g)];
        expect(rows).toHaveLength(MM_ENTRANCE_PLACES.length);
        expect(rows.map(([, , table]) => (table ? [...new Set(placesOf(table))] : ['']))).toEqual(
            MM_ENTRANCE_PLACES.map(id => [id]),
        );
    });
});
