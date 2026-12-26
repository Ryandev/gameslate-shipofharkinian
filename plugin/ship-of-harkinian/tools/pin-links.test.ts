import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { OOT_SCENES } from '../../zelda/tools/data/oot-scenes.js';
import { ARCHIVES, closeArchives, openArchive } from '../../zelda/tools/map/archive-files.js';
import { buildLocationMap } from '../../zelda/tools/map/location.js';
import { readSceneData } from '../../zelda/tools/map/scene-data.js';
import { OOT_SCENE_IDS } from '../ids.js';
import { buildCheckNotes, type CollectibleEntry } from './build.js';
import { CHEST_PLACES, HEART_PLACES } from './data/check-names.js';
import { OOT_LOC_MAP, readSohSource } from './notes.js';
import type { Location } from './parse.js';

/* OOT-160: every row of the Gold Skulltula, Piece of Heart and Chest lists opens the map on its mark. */

/* rows with no mark, and why: this list only gets shorter */
const NO_MARK: ReadonlyMap<string, string> = new Map(
    [0, 1, 2, 3].map(flag => [`40_${flag}`, 'Mido’s house has no map of its own']),
);
const unmarked = (rows: readonly CollectibleEntry[]) =>
    rows.filter(r => r.pinId === undefined).map(r => r.id.split('-').slice(1, 3).join('_'));

describe('OOT-160: the rows our names list', () => {
    const location = (scene: string, l: Pick<Location, 'kind' | 'flag' | 'args'>): Location => ({
        rc: `RC_${scene}_${l.flag}`, quest: 'RCQUEST_VANILLA', scene, name: '', ...l,
    });
    const chests = [...CHEST_PLACES.keys()].map(k => {
        const [scene = '', flag] = k.split('_');
        return location(scene, { kind: 'chest', flag: Number(flag), args: ['0', '0', '"Chest"'] });
    });
    const hearts = [...HEART_PLACES.keys()].map(k => {
        const [track, scene = '', flag] = k.split('_');
        const args = track === 'itemGetInf' ? [`ItemGetInf(${scene})`] : track === 'event' ? [`EventChkInf(${scene})`] : [];
        const at = track === 'collect' || track === 'scene' ? scene : '62';
        return location(at, { kind: track === 'collect' ? 'collect' : 'base', flag: Number(flag ?? 0), args: ['RG_PIECE_OF_HEART', ...args] });
    });
    const scenes = new Map([...chests, ...hearts].map(l => [l.scene, { num: Number(l.scene), key: `scene_${l.scene}` }]));
    const locMap = new Map(Object.entries(OOT_SCENE_IDS).map(([num, id]) => [id, `scene_${num}`]));
    const { collectibleSets, locations } = buildCheckNotes({ scenes, locs: [...chests, ...hearts], logic: new Map() }, locMap);

    it('each name their mark, but those listed', () => {
        expect(collectibleSets.chests).toHaveLength(CHEST_PLACES.size);
        expect(unmarked(collectibleSets.chests).sort()).toEqual([...NO_MARK.keys()].sort());
        expect(collectibleSets.hearts).toHaveLength(HEART_PLACES.size);
        expect(unmarked(collectibleSets.hearts)).toEqual([]);
    });

    it('a chest down a shared hole is where the hole is, on its row and its card', () => {
        const row = collectibleSets.chests.find(c => c.id.startsWith('chests-62-26-'));
        expect(row).toMatchObject({ locationId: 'death_mountain_crater', pinId: 'grotto_chest_26' });
        expect(locations.get('death_mountain_crater')?.get('grotto_chest_26')?.name).toBe(row?.name);
        expect(locations.get('grottos')?.has('chest_26')).toBe(false);
        expect(locations.get('grottos')?.has('chest_10')).toBe(true);
    });

    it('a heart the game keeps no flag of names whoever it is won from', () => {
        const pins = [53, 73, 93].map(n => collectibleSets.hearts.find(h => h.id.startsWith(`hearts-${n}-`))?.pinId);
        expect(pins).toEqual(['act_r0_1', 'fishing', 'archery']);
    });
});

const root = process.env['SOH_SOURCE'];
const RANDO = 'soh/soh/Enhancements/randomizer';
const sourceRows = (from: string): CollectibleEntry[] => {
    const read = (rel: string): [string, Uint8Array] => [rel, readFileSync(path.join(from, rel))];
    const access = ['dungeons', 'overworld'].flatMap(d =>
        readdirSync(path.join(from, RANDO, 'location_access', d))
            .filter(f => f.endsWith('.cpp'))
            .map(f => `${RANDO}/location_access/${d}/${f}`),
    );
    const files = ['soh/include/tables/scene_table.h', `${RANDO}/location_list.cpp`, ...access];
    const { gs, hearts, chests } = buildCheckNotes(readSohSource(new Map(files.map(read))), OOT_LOC_MAP).collectibleSets;
    return [...gs, ...hearts, ...chests];
};

describe.runIf(root !== undefined && existsSync(root))('OOT-160: every row of SoH 9.1.2’s own list (SOH_SOURCE)', () => {
    afterAll(closeArchives);

    it('names its mark, but those listed', () => {
        expect(unmarked(sourceRows(root ?? '')).sort()).toEqual([...NO_MARK.keys()].sort());
    });

    it.runIf(ARCHIVES.oot)('and that mark is on that place’s map, ticked as the row is (ZELDA_OOT_O2R)', { timeout: 300_000 }, () => {
        const files = openArchive(ARCHIVES.oot ?? '');
        const pins = new Map<string, unknown>(
            OOT_SCENES.flatMap(spec => {
                const data = readSceneData(files, 'oot', spec.scene);
                const layers = data ? (buildLocationMap('oot', spec, data)?.location.map?.layers ?? []) : [];
                return layers.flatMap(l => l.landmarks.map(p => [`${spec.id} ${p.id}`, p.collectedBy] as const));
            }),
        );
        const astray = sourceRows(root ?? '').filter(r => {
            if (r.pinId === undefined) return false;
            const at = `${r.locationId} ${r.pinId}`;
            return !pins.has(at) || (r.collectedBy !== undefined && JSON.stringify(pins.get(at)) !== JSON.stringify(r.collectedBy));
        });
        expect(astray.map(r => `${r.id}: ${r.locationId} ${r.pinId}`)).toEqual([]);
    });
});
