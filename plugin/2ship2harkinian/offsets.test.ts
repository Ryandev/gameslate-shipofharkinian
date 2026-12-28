import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    TWOSHIP_CONTROL_4_0_2 as C,
    TWOSHIP_ENEMY_HEALTH_4_0_2,
    TWOSHIP_ENEMY_HEALTH_5_0_1,
    TWOSHIP_GLOBALS_4_0_2_WINDOWS,
    TWOSHIP_GLOBALS_5_0_1_WINDOWS,
    TWOSHIP_PERM_SCENE_OWN_4_0_2,
    TWOSHIP_PERM_SCENE_ROOMS_4_0_2,
    TWOSHIP_PLAY_BYTES_4_0_2,
    TWOSHIP_SUPPORTED_BUILDS,
    type TwoShipBuild,
} from './offsets.js';
import { readerBuild } from './source.js';

/*
 * The offsets against what the compiler said: fixtures/probe-2ship-<version>.txt (and -windows.txt)
 * is the output of tools/probes/probe-2ship.c on that version's own headers, one "<name> <number>" a
 * line.
 */
function probed({ version, os }: TwoShipBuild): Map<string, number> {
    const suffix = os === 'windows' ? '-windows' : '';
    const file = new URL(`./fixtures/probe-2ship-${version}${suffix}.txt`, import.meta.url);
    const rows = fs.readFileSync(file, 'utf8').trim().split('\n');
    return new Map(rows.map(r => [r.split(' ')[0] ?? '', Number(r.split(' ')[1])]));
}

const named = (table: string, fields: Record<string, number>) =>
    Object.entries(fields).map(([field, at]) => [`${table}_${field}`, at] as const);

describe('MM-146, MM-147: the offsets of each 2 Ship 2 Harkinian build', () => {
    const builds = [...TWOSHIP_SUPPORTED_BUILDS.values()];

    it.each(builds)('$region: every one is the probe’s for that build', b => {
        const probe = probed(b);
        const O = b.offsets;
        const H = b.enemyHealth;
        const ours = [
            ...named('save', O.save),
            ...named('play', { ...O.play, ...C.play }),
            ...named('actor', O.actor),
            ...named('player', C.player),
            ...named('enemy', { initAt: H.initAt, drawAt: H.drawAt, hintId: H.hintId }),
            ['flags1_blocking', C.stateFlags1Blocking] as const,
            ['flags3_hookshot', C.stateFlags3Blocking] as const,
            ['trans_trigger_start', C.transTriggerStart] as const,
            ['trans_mode_off', C.transModeOff] as const,
            ['perm_own', TWOSHIP_PERM_SCENE_OWN_4_0_2] as const,
            ['perm_rooms', TWOSHIP_PERM_SCENE_ROOMS_4_0_2] as const,
            ['sizeof_PlayState', TWOSHIP_PLAY_BYTES_4_0_2] as const,
        ];
        expect(ours.length).toBeGreaterThan(70);
        expect(ours.filter(([name, at]) => probe.get(name) !== at)).toEqual([]);
    });

    /* what mm-reader.ts takes for granted: a scene's words, the arrays' lengths, the save type's width */
    it.each(builds)('$region: its flag words and arrays are as the reader takes them', b => {
        const probe = probed(b);
        const words = ['chest', 'switch0', 'switch1', 'clearedRoom', 'collectible'].map(w => probe.get(`cycle_${w}`));
        expect(words).toEqual([0, 4, 8, 12, 16]);
        expect(probe.get('perm_chest')).toBe(0);
        expect(probe.get('count_cycleSceneFlags')).toBe(120);
        expect(probe.get('count_invItems')).toBe(48);
        /* MM-201: s8 ammo[24], which the upgrades follow */
        expect((probe.get('save_invUpgrades') ?? 0) - (probe.get('save_invAmmo') ?? 0)).toBe(24);
        expect(probe.get('count_weekEventReg')).toBe(100);
        expect(probe.get('width_saveType')).toBe(4);
        expect(probe.get('width_fileCompletedAt')).toBe(8);
        expect(probe.get('hint_poe_sister_meg')).toBe(0x50);
    });

    it.each(builds)('$region: what the reader reads lies inside the save and an actor', b => {
        const probe = probed(b);
        const { saveHeadBytes, saveTailBytes, actor } = readerBuild(b);
        const O = b.offsets;
        const endOf = (at: keyof typeof O.save, bytes: number) => O.save[at] + bytes;
        expect(saveHeadBytes).toBeGreaterThanOrEqual(endOf('saveType', 4));
        expect(saveHeadBytes).toBeGreaterThanOrEqual(endOf('fileCompletedAt', 8));
        const tailEnd = O.save.fileNum + saveTailBytes;
        expect(tailEnd).toBeGreaterThanOrEqual(endOf('cycleSceneFlags', 120 * O.save.cycleSceneStride));
        expect(tailEnd).toBeLessThanOrEqual(probe.get('sizeof_SaveContext') ?? 0);
        expect(actor.bytes).toBeLessThanOrEqual(probe.get('sizeof_Actor') ?? 0);
    });

    /* gSaveContext's size in 2s2h.elf's own symbol table, and SaveContext's in 2ship.exe's 2ship.pdb */
    it.each(builds)('$region: the probed save is the size of the program’s own', b => {
        expect(probed(b).get('sizeof_SaveContext')).toBe(b.version === '4.0.2' ? 47592 : 51656);
    });

    /* `llvm-pdbutil dump --publics` on the release's 2ship.pdb: both in section 3, which
     * `llvm-readobj --sections 2ship.exe` puts at 0x127a000, and at 0x1203000 in 5.0.1's */
    it('each Windows build’s two addresses are its own debug file’s', () => {
        expect(TWOSHIP_GLOBALS_4_0_2_WINDOWS).toEqual({
            gSaveContext: 0x127a000 + 1727424,
            gPlayState: 0x127a000 + 1672224,
        });
        expect(TWOSHIP_GLOBALS_5_0_1_WINDOWS).toEqual({
            gSaveContext: 0x1203000 + 1952736,
            gPlayState: 0x1203000 + 1897552,
        });
        expect(builds.map(b => [b.version, b.os, b.globals])).toEqual([
            ['4.0.2', 'linux', undefined],
            ['4.0.2', 'windows', TWOSHIP_GLOBALS_4_0_2_WINDOWS],
            ['5.0.1', 'linux', undefined],
            ['5.0.1', 'windows', TWOSHIP_GLOBALS_5_0_1_WINDOWS],
        ]);
    });

    /* where each program's own code loads them: `GetInstance` for the notes, and for the id its name, which
     * the elf exports and 2ship.pdb puts in section 3 */
    it('each build finds the enemies’ full health where its own program keeps it', () => {
        expect(builds.map(b => [b.version, b.os, b.enemyHealth.notes])).toEqual([
            ['4.0.2', 'linux', { instance: 0x27c4f20, maximumHealthId: 0x26f8518, library: 'libstdc++' }],
            ['4.0.2', 'windows', { instance: 0x13f6f20, maximumHealthId: 0x127a000 + 601988, library: 'msvc' }],
            ['5.0.1', 'linux', { instance: 0x1c9d420, maximumHealthId: 0x1bcce48, library: 'libstdc++' }],
            ['5.0.1', 'windows', { instance: 0x13b6f20, maximumHealthId: 0x1203000 + 588884, library: 'msvc' }],
        ]);
        expect(TWOSHIP_ENEMY_HEALTH_5_0_1.initAt).toBe(TWOSHIP_ENEMY_HEALTH_4_0_2.initAt);
    });

    it('names its version and system in what the plugin gives the core', () => {
        for (const b of builds) expect(b.region).toBe(`2s2h-${b.version}-${b.os}-x64`);
    });
});
