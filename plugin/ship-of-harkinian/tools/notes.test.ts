/*
 * End to end over hand-written fixtures in SoH's shape (fixtures/soh-tiny), read out of a source
 * tarball as the core hands it in. The golden file was written by tools/oot_check_notes.py from
 * the same fixtures; since contract 4 (sdk 0.4.0) its location notes are keyed by pin id
 * (`chest_<flag>`, `gs_<byte>_<mask>`, hearts left out), regenerated once and checked by hand.
 * The names are ours since OOT-50 (TINY_PLACES), the rest of the collectible sets still the
 * Python's.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { inputOf, SOH_TINY, sourceTarGz, TINY_PLACES } from '../fixtures/tarball.js';
import { SOH_SHA } from './build.js';
import { checkNotesJson, OOT_LOC_MAP, readSohSource, toLocMap } from './notes.js';
import { readSohTarball } from './soh-source.js';

const LocMapJsonSchema = z.record(z.string(), z.string());
const tarball = () => inputOf('downloads/soh-source', sourceTarGz(SOH_TINY, `Shipwright-${SOH_SHA}`));
const tinyLocMap = () =>
    toLocMap(LocMapJsonSchema.parse(JSON.parse(readFileSync(path.join(SOH_TINY, 'locmap.json'), 'utf8'))));

describe('check notes from the source tarball', () => {
    it("match the golden file byte for byte (OOT-27: a grotto's heart by its collect flag)", () => {
        expect(checkNotesJson(readSohSource(readSohTarball(tarball())), tinyLocMap(), TINY_PLACES)).toBe(
            readFileSync(path.join(SOH_TINY, 'check-notes.golden.txt'), 'utf8'),
        );
    });

    it('OOT-50: stop on a check that has no name of ours, never showing the list’s own', () => {
        const nameless = { ...TINY_PLACES, tokens: new Map([['1_4', 'On the wall']]) };
        expect(() =>
            checkNotesJson(readSohSource(readSohTarball(tarball())), tinyLocMap(), nameless),
        ).toThrow('no name for 19_1 (RC_G2)');
    });

    it('keep only the files they are built from', () => {
        expect([...readSohTarball(tarball()).keys()].sort()).toEqual([
            'soh/include/tables/scene_table.h',
            'soh/soh/Enhancements/randomizer/location_access/d/a.cpp',
            'soh/soh/Enhancements/randomizer/location_list.cpp',
        ]);
    });

    it('refuse a tarball that is not SoH source', () => {
        const other = inputOf('downloads/soh-source', sourceTarGz(path.join(SOH_TINY, 'soh/include'), 'x'));
        expect(() => readSohTarball(other)).toThrow(/is not SoH's source: only 0 of its files/);
        expect(() => readSohTarball(inputOf('downloads/soh-source', new Uint8Array(0)))).toThrow(
            /only 0/,
        );
    });

    it('fail loud on a source file that is not UTF-8, or one that is missing', () => {
        const files = readSohTarball(tarball());
        const broken = new Map(files).set('soh/include/tables/scene_table.h', Uint8Array.of(0xff));
        expect(() => readSohSource(broken)).toThrow(/invalid UTF-8/);
        const missing = new Map(files);
        missing.delete('soh/soh/Enhancements/randomizer/location_list.cpp');
        expect(() => readSohSource(missing)).toThrow(/has no .*location_list\.cpp/);
    });
});

describe('loc maps', () => {
    it('rejects keys whose order JavaScript would change', () => {
        expect(() => toLocMap(LocMapJsonSchema.parse(JSON.parse('{"b": "x", "7": "y"}')))).toThrow(/integer-like/);
    });

    it('maps every registry location the renderer draws, in its order', () => {
        expect(OOT_LOC_MAP.get('deku_tree')).toBe('ydan_scene');
        expect([...OOT_LOC_MAP.keys()][0]).toBe('deku_tree');
    });
});
