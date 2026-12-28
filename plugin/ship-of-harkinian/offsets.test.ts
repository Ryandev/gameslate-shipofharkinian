import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSohSnapshot } from './decode.js';
import { waterTempleSnapshot } from './fixtures/snapshots.js';
import { SOH_BEATEN_KINDS, SOH_BUILDS, SOH_GLOBALS_9_3_3_WINDOWS, type SohBuild } from './offsets.js';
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
 * The offsets against what the compiler said: fixtures/probe-soh-<version>.txt (and -windows.txt) is
 * the output of tools/probes/probe-soh.c on that version's own headers, one "<name> <number>" a line.
 */
function probed(version: string, os: SohBuild['os'] = 'linux'): Map<string, number> {
    const suffix = os === 'windows' ? '-windows' : '';
    const file = new URL(`./fixtures/probe-soh-${version}${suffix}.txt`, import.meta.url);
    const rows = fs.readFileSync(file, 'utf8').trim().split('\n');
    return new Map(rows.map(r => [r.split(' ')[0] ?? '', Number(r.split(' ')[1])]));
}

const named = (table: string, fields: Record<string, number>) =>
    Object.entries(fields).map(([field, at]): [string, number] => [`${table}_${field}`, at]);

describe('OOT-29: the offsets of each Ship of Harkinian version', () => {
    const builds = [...SOH_BUILDS.values()];

    it.each(builds)('$region: every one is the probe’s for that version', b => {
        const probe = probed(b.version, b.os);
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

    it.each(builds)('$region: its arrays are as long as the reader takes them, inside what it reads', b => {
        const probe = probed(b.version, b.os);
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

    it.each(builds)('OOT-136: $region counts each kind of enemy where our table says, one u32 each', b => {
        const probe = probed(b.version, b.os);
        expect(SOH_BEATEN_KINDS.map(kind => probe.get(`beaten_${kind}`))).toEqual(SOH_BEATEN_KINDS.map((_, i) => i));
        expect(probe.get('width_beatenCount')).toBe(4);
        expect(SOH_BEATEN_KINDS.length).toBeLessThanOrEqual(probe.get('count_beatenCounts') ?? 0);
    });

    /* gSaveContext's size in each soh.elf's own symbol table, and in soh.exe's soh.pdb */
    it.each([
        ['9.1.2', 'linux', 138240],
        ['9.3.3', 'linux', 138496],
        ['9.3.3', 'windows', 138496],
    ] as const)('%s on %s: the probed save is the size of the program’s own', (version, os, bytes) => {
        expect(probed(version, os).get('sizeof_SaveContext')).toBe(bytes);
    });

    /* `llvm-pdbutil dump --publics` on the release's soh.pdb: both in section 3, which
     * `llvm-readobj --sections soh.exe` puts at 0x17b4000 */
    it('OOT-34: the Windows build’s two addresses are its own debug file’s', () => {
        expect(SOH_GLOBALS_9_3_3_WINDOWS).toEqual({
            gSaveContext: 0x17b4000 + 5431296,
            gPlayState: 0x17b4000 + 5413328,
        });
        const windows = [...SOH_BUILDS.values()].filter(b => b.os === 'windows');
        expect(windows.map(b => b.globals)).toEqual([SOH_GLOBALS_9_3_3_WINDOWS]);
        /* the id the same way; the instance only in GetInstance's code */
        expect(windows.map(b => b.enemyHealth.notes)).toEqual([
            { instance: 0x1cba6b0, maximumHealthId: 0x17b4000 + 773428, library: 'msvc' },
        ]);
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
            expect(shipOfHarkinianPlugin.supportedBuildIds.get(id)?.region).toBe(`soh-${b.version}-${b.os}-x64`);
    });
});
