import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSohSnapshot } from './decode.js';
import { waterTempleSnapshot } from './fixtures/snapshots.js';
import { SOH_BEATEN_KINDS, SOH_BUILDS } from './offsets.js';
import {
    EVENT_CHK_INF_WORDS,
    GANONS_TOWER_SCENE,
    GS_FLAG_WORDS,
    INF_TABLE_WORDS,
    INV_ITEM_SLOTS,
    ITEM_GET_INF_WORDS,
} from './oot-reader.js';
import { readerBuild, shipOfHarkinianPlugin } from './source.js';

/*
 * The offsets against what the compiler said: fixtures/probe-soh-<version>.txt is the output of
 * tools/probes/probe-soh.c on that version's own headers, one "<name> <number>" a line.
 */
function probed(version: string): Map<string, number> {
    const file = new URL(`./fixtures/probe-soh-${version}.txt`, import.meta.url);
    const rows = fs.readFileSync(file, 'utf8').trim().split('\n');
    return new Map(rows.map(r => [r.split(' ')[0] ?? '', Number(r.split(' ')[1])]));
}

const named = (table: string, fields: Record<string, number>) =>
    Object.entries(fields).map(([field, at]): [string, number] => [`${table}_${field}`, at]);

describe('OOT-29: the offsets of each Ship of Harkinian version', () => {
    const builds = [...SOH_BUILDS.values()];

    it.each(builds)('$version: every one is the probe’s for that version', b => {
        const probe = probed(b.version);
        const ours = [
            ...named('save', { ...b.offsets.save, ...b.extras.save }),
            ...named('play', { ...b.offsets.play, ...b.extras.play, ...b.control.play }),
            ...named('actor', b.offsets.actor),
            ...named('player', b.control.player),
            ['enemy_initAt', b.enemyHealth.initAt] as const,
            ['enemy_drawAt', b.enemyHealth.drawAt] as const,
            ['enemy_naviEnemyId', b.enemyHealth.naviEnemyId] as const,
            ['enemy_kingDodongoHealth', b.enemyHealth.kingDodongoHealth] as const,
            ['flags1_blocking', b.control.stateFlags1Blocking] as const,
            ['flags3_hookshot', b.control.stateFlags3Blocking] as const,
            ['trans_trigger_start', b.control.transTriggerStart] as const,
        ];
        expect(ours.length).toBeGreaterThan(60);
        expect(ours.filter(([name, at]) => probe.get(name) !== at)).toEqual([]);
    });

    it.each(builds)('$version: its arrays are as long as the reader takes them, inside what it reads', b => {
        const probe = probed(b.version);
        expect(probe.get('count_invItems')).toBe(INV_ITEM_SLOTS);
        /* OOT-190: s8 ammo[16], which the equipment follows */
        expect((probe.get('save_invEquipment') ?? 0) - (probe.get('save_invAmmo') ?? 0)).toBe(16);
        expect(probe.get('count_gsFlags')).toBe(GS_FLAG_WORDS);
        expect(probe.get('count_eventChkInf')).toBe(EVENT_CHK_INF_WORDS);
        expect(probe.get('count_itemGetInf')).toBe(ITEM_GET_INF_WORDS);
        expect(probe.get('count_infTable')).toBe(INF_TABLE_WORDS);
        expect(probe.get('width_ganonBeatenAt')).toBe(4);
        expect(probe.get('width_shipQuestId')).toBe(1);
        expect(probe.get('width_kingDodongoHealth')).toBe(2);
        expect(probe.get('scene_ganons_tower')).toBe(GANONS_TOWER_SCENE);
        const { saveBytes, playBytes, actor } = readerBuild(b);
        expect(saveBytes).toBeLessThanOrEqual(probe.get('sizeof_SaveContext') ?? 0);
        expect(playBytes).toBeLessThanOrEqual(probe.get('sizeof_PlayState') ?? 0);
        expect(actor.bytes).toBeLessThanOrEqual(probe.get('sizeof_Actor') ?? 0);
    });

    it.each(builds)('OOT-136: $version counts each kind of enemy where our table says, one u32 each', b => {
        const probe = probed(b.version);
        expect(SOH_BEATEN_KINDS.map(kind => probe.get(`beaten_${kind}`))).toEqual(SOH_BEATEN_KINDS.map((_, i) => i));
        expect(probe.get('width_beatenCount')).toBe(4);
        expect(SOH_BEATEN_KINDS.length).toBeLessThanOrEqual(probe.get('count_beatenCounts') ?? 0);
    });

    /* gSaveContext's size in each soh.elf's own symbol table */
    it.each([
        ['9.1.2', 138240],
        ['9.3.3', 138496],
    ])('%s: the probed save is the size of the program’s own', (version, bytes) => {
        expect(probed(version).get('sizeof_SaveContext')).toBe(bytes);
    });

    it('OOT-30: a speedrun file is the quest it is played on, by the ids of 9.3.3’s own headers', () => {
        const probe = probed('9.3.3');
        const variant = (quest: string) =>
            decodeSohSnapshot({ ...waterTempleSnapshot(), questId: probe.get(quest) ?? NaN }).variant;
        expect(['quest_normal', 'quest_speedrun'].map(variant)).toEqual(['vanilla', 'vanilla']);
        expect(['quest_master', 'quest_speedrun_master'].map(variant)).toEqual(['master_quest', 'master_quest']);
        expect(['quest_randomizer', 'quest_bossrush'].map(variant)).toEqual(['randomizer', 'boss_rush']);
    });

    it('names its version in what the plugin gives the core', () => {
        for (const [id, b] of SOH_BUILDS)
            expect(shipOfHarkinianPlugin.supportedBuildIds.get(id)?.region).toBe(`soh-${b.version}-linux-x64`);
    });
});
