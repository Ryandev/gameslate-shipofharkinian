import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    TWOSHIP_CONTROL_4_0_2 as C,
    TWOSHIP_ENEMY_HEALTH_4_0_2,
    TWOSHIP_ENEMY_HEALTH_5_0_1,
    TWOSHIP_PERM_SCENE_OWN_4_0_2,
    TWOSHIP_PERM_SCENE_ROOMS_4_0_2,
    TWOSHIP_PLAY_BYTES_4_0_2,
    TWOSHIP_SUPPORTED_BUILDS,
    type TwoShipBuild,
} from './offsets.js';
import { readerBuild } from './source.js';

/*
 * The offsets against what the compiler said: fixtures/probe-2ship-<version>.txt is the output of tools/probes/probe-2ship.c on that version's own headers, one "<name> <number>" a
 * line.
 */
function probed({ version }: TwoShipBuild): Map<string, number> {
    const file = new URL(`./fixtures/probe-2ship-${version}.txt`, import.meta.url);
    const rows = fs.readFileSync(file, 'utf8').trim().split('\n');
    return new Map(rows.map(r => [r.split(' ')[0] ?? '', Number(r.split(' ')[1])]));
}

const named = (table: string, fields: Record<string, number>) =>
    Object.entries(fields).map(([field, at]) => [`${table}_${field}`, at] as const);

describe('MM-147: the offsets of each 2 Ship 2 Harkinian build', () => {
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

    /* gSaveContext's size in 2s2h.elf's own symbol table */
    it.each(builds)('$region: the probed save is the size of the program’s own', b => {
        expect(probed(b).get('sizeof_SaveContext')).toBe(b.version === '4.0.2' ? 47592 : 51656);
    });

    /* where each elf's own code loads them: `GetInstance` for the notes, the exported name for the id */
    it('each Linux build finds the enemies’ full health where its own program keeps it', () => {
        expect(builds.map(b => [b.version, b.enemyHealth.notes])).toEqual([
            ['4.0.2', { instance: 0x27c4f20, maximumHealthId: 0x26f8518 }],
            ['5.0.1', { instance: 0x1c9d420, maximumHealthId: 0x1bcce48 }],
        ]);
        expect(TWOSHIP_ENEMY_HEALTH_5_0_1.initAt).toBe(TWOSHIP_ENEMY_HEALTH_4_0_2.initAt);
    });

    it('names its version and system in what the plugin gives the core', () => {
        for (const b of builds) expect(b.region).toBe(`2s2h-${b.version}-linux-x64`);
    });
});
