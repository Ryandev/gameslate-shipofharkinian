import type { PinnedGlobals } from '../zelda/sample.js';

/**
 * Struct offsets for 2 Ship 2 Harkinian 4.0.2 (Keiichi Charlie, commit `acfd617`): `offsetof` from
 * tools/probes/probe-2ship.c against its own headers, whose sizeof(SaveContext), 47592, is that of
 * 2s2h.elf's own gSaveContext. The probe's whole output is in fixtures/probe-2ship-4.0.2.txt (and
 * -windows.txt), which offsets.test.ts holds every table here to.
 */
export const TWOSHIP_OFFSETS_4_0_2 = {
    save: {
        entrance: 0x00,
        equippedMask: 0x04,
        isFirstCycle: 0x05,
        cutsceneIndex: 0x08,
        time: 0x0c,
        isNight: 0x10,
        day: 0x18,
        playerForm: 0x20,
        snowheadCleared: 0x21,
        newf: 0x24,
        resetCount: 0x2a,
        healthCapacity: 0x34,
        health: 0x36,
        magicLevel: 0x38,
        magic: 0x39,
        rupees: 0x3a,
        doubleDefense: 0x42,
        owlActivationFlags: 0x46,
        savedSceneId: 0x4a,
        equipsButtonItems: 0x4c,
        equipsMask: 0x6c,
        invItems: 0x70,
        invAmmo: 0xa0,
        invUpgrades: 0xb8,
        invQuestItems: 0xbc,
        invDungeonItems: 0xc0,
        invDungeonKeys: 0xca,
        invStrayFairies: 0xd4,
        permSceneFlags: 0xf8,
        permSceneStride: 0x1c,
        skullTokenCount: 0xec0,
        weekEventReg: 0xef8,
        regionsVisited: 0xf5c, // this and the next: the same probe on 2026-12-27
        worldMapCloudVisibility: 0xf60,
        saveType: 0x1034,
        fileCompletedAt: 0x1040,
        fileNum: 0xad90,
        gameMode: 0xad98,
        magicCapacity: 0xb01e,
        cycleSceneFlags: 0xb058,
        cycleSceneStride: 0x14,
    },
    play: {
        stateFrames: 0x1b4,
        sceneId: 0x1c0,
        playerActorFirst: 0x2168,
        npcActorFirst: 0x2198,
        enemyActorFirst: 0x21b0,
        propActorFirst: 0x21c8,
        itemActionActorFirst: 0x21e0,
        bossActorFirst: 0x2210,
        /* actorCtx.sceneFlags.switches and .clearedRoom: tools/probes/probe-2ship.c */
        actorFlagsSwitches: 0x2400,
        actorFlagsChest: 0x2410,
        actorFlagsClearedRoom: 0x2414,
        actorFlagsCollect: 0x241c,
        csState: 0x2580,
        pauseState: 0x17ae8,
        pauseDebug: 0x17aea,
        curRoomNum: 0x1a368,
    },
    actor: {
        id: 0x00,
        room: 0x03,
        flags: 0x04,
        params: 0x1c,
        worldPos: 0x24,
        health: 0xcb,
        shapeRotY: 0xd2,
        next: 0x158,
        update: 0x170,
    },
} as const;

/*
 * 5.0.1 (Battler Bravo, commit `8a24047`): the same probe against its own headers, for both targets
 * (fixtures/probe-2ship-5.0.1.txt and -windows.txt). Of the 97 numbers five differ, all by one cause:
 * its randomizer's part of the save is 4,064 bytes longer (sizeof(SaveContext) 51656), so what the
 * game keeps after the saved file sits that much further on.
 */
export const TWOSHIP_OFFSETS_5_0_1 = {
    ...TWOSHIP_OFFSETS_4_0_2,
    save: {
        ...TWOSHIP_OFFSETS_4_0_2.save,
        fileNum: 0xbd70,
        gameMode: 0xbd78,
        magicCapacity: 0xbffe,
        cycleSceneFlags: 0xc038,
    },
} as const;

/* What Player_InBlockingCsMode (z_player_lib.c) reads, from tools/probes/probe-2ship.c compiled for x64
 * against 2Ship's headers at tag 4.0.2 (acfd617). */
export const TWOSHIP_CONTROL_4_0_2 = {
    player: { stateFlags1: 0xc68, stateFlags3: 0xc70, csAction: 0x4c8 },
    play: { transitionTrigger: 0x1a5c1, transitionMode: 0x1ab32, isOverrideInputOn: 0x2518 },
    stateFlags1Blocking: 0x20000281,
    stateFlags3Blocking: 0x80,
    transTriggerStart: 0x14,
    transModeOff: 0,
} as const;

/* sizeof(PlayState) on that build (the same probe) */
export const TWOSHIP_PLAY_BYTES_4_0_2 = 0x1b2b0;

/* offsetof(PermanentSceneFlags, rooms) on that build (the same probe, 2026-12-23) */
export const TWOSHIP_PERM_SCENE_ROOMS_4_0_2 = 0x18;
/* offsetof(PermanentSceneFlags, unk_14), the word a scene keeps for its own use, on both builds (2026-12-27) */
export const TWOSHIP_PERM_SCENE_OWN_4_0_2 = 0x14;

/*
 * Enemies' health (enemy-health.ts): the actor's own fields are the probe's. 2Ship's notes of each
 * actor's full health are C++ of its own, and the program exports a name for their id only, not for
 * where they are kept: both read on 2026-12-25 from the official 2s2h.elf, by the build id below, in the code of
 * ObjectExtension::GetInstance and GetActorMaximumHealth (README, Builds).
 */
export const TWOSHIP_ENEMY_HEALTH_4_0_2 = {
    initAt: 0x160,
    drawAt: 0x178,
    hintId: 0x13b,
    notes: { instance: 0x27c4f20, maximumHealthId: 0x26f8518, library: 'libstdc++' },
} as const;

/* 5.0.1's, read the same way on 2026-12-26 from its official 2s2h.elf. The code that makes, fills and
 * searches the notes is 4.0.2's, instruction for instruction, so they are laid out alike. */
export const TWOSHIP_ENEMY_HEALTH_5_0_1 = {
    ...TWOSHIP_ENEMY_HEALTH_4_0_2,
    notes: { instance: 0x1c9d420, maximumHealthId: 0x1bcce48, library: 'libstdc++' },
} as const;

/* The two 2ship.exe's (2026-12-28): each id by its name in that release's 2ship.pdb, each instance in GetInstance's code.
 * Their map is MSVC's, as soh.exe's is: the key's hash is the same code in all three, and each .pdb's type records put
 * the members of the map and its nodes in the same places. */
export const TWOSHIP_ENEMY_HEALTH_4_0_2_WINDOWS = {
    ...TWOSHIP_ENEMY_HEALTH_4_0_2,
    notes: { instance: 0x13f6f20, maximumHealthId: 0x130cf84, library: 'msvc' },
} as const;
export const TWOSHIP_ENEMY_HEALTH_5_0_1_WINDOWS = {
    ...TWOSHIP_ENEMY_HEALTH_4_0_2,
    notes: { instance: 0x13b6f20, maximumHealthId: 0x1292c54, library: 'msvc' },
} as const;

/*
 * 2 Ship 2 Harkinian 4.0.2 on Windows x64 (2ship.exe, built with MSVC). It exports neither global, so
 * they are pinned as distances from where the program is loaded. Each was found twice, in the exe of
 * the official 2Ship-Keiichi-Charlie-Win64.zip (2026-12-26):
 * - 2ship.pdb's public symbols, from the same zip (its id and age are the ones 2ship.exe names);
 * - the exe's code alone: the console's `reload` handler, found by its text "gPlayState == nullptr",
 *   takes nextEntrance from gSaveContext.save.entrance (offset 0) and puts it in *gPlayState.
 * Both seen in the running game on Windows 11, 2026-12-26 (README, Verification).
 */
export const TWOSHIP_GLOBALS_4_0_2_WINDOWS = { gSaveContext: 0x141fbc0, gPlayState: 0x1412420 } as const;

/* 5.0.1's 2ship.exe, each found the same two ways in its own zip (2Ship-Battler-Bravo-Win64.zip). */
export const TWOSHIP_GLOBALS_5_0_1_WINDOWS = { gSaveContext: 0x13dfbe0, gPlayState: 0x13d2450 } as const;

/** One pinned build, under its id. A version's Windows build has its Linux one's offsets: MSVC lays every
 * field read out as Linux's compiler does, by the probe for its target and the type records in the
 * release's 2ship.pdb. */
export interface TwoShipBuild {
    version: string;
    os: 'linux' | 'windows';
    region: string;
    offsets: typeof TWOSHIP_OFFSETS_4_0_2 | typeof TWOSHIP_OFFSETS_5_0_1;
    /** from the program's load address; absent when the program exports its globals by name */
    globals?: PinnedGlobals;
    enemyHealth:
        | typeof TWOSHIP_ENEMY_HEALTH_4_0_2
        | typeof TWOSHIP_ENEMY_HEALTH_5_0_1
        | typeof TWOSHIP_ENEMY_HEALTH_4_0_2_WINDOWS
        | typeof TWOSHIP_ENEMY_HEALTH_5_0_1_WINDOWS;
}

/* By 2s2h.elf's ELF build id, or 2ship.exe's PDB GUID (memory-offsets.md); a build that isn't here is
 * refused. Each was read from the official release: 4.0.2's 2Ship-Keiichi-Charlie-Win64.zip (sha256
 * 3443d78f…, as GitHub publishes it), and 5.0.1's 2Ship-Battler-Bravo-Linux.zip (6cdd4fe0…) and
 * -Win64.zip (a46664a0…), as it publishes them too. */
export const TWOSHIP_SUPPORTED_BUILDS: ReadonlyMap<string, TwoShipBuild> = new Map<string, TwoShipBuild>([
    [
        '6d7eb1038a1eab8e024a0fa78c02b9ac4ccdff86',
        {
            version: '4.0.2',
            os: 'linux',
            region: '2s2h-4.0.2-linux-x64',
            offsets: TWOSHIP_OFFSETS_4_0_2,
            enemyHealth: TWOSHIP_ENEMY_HEALTH_4_0_2,
        },
    ],
    [
        '8b97d00ae863054089485cd2c2691d6b',
        {
            version: '4.0.2',
            os: 'windows',
            region: '2s2h-4.0.2-windows-x64',
            offsets: TWOSHIP_OFFSETS_4_0_2,
            globals: TWOSHIP_GLOBALS_4_0_2_WINDOWS,
            enemyHealth: TWOSHIP_ENEMY_HEALTH_4_0_2_WINDOWS,
        },
    ],
    [
        '647eaa9b4de93af76a18450edb66256679dd949a',
        {
            version: '5.0.1',
            os: 'linux',
            region: '2s2h-5.0.1-linux-x64',
            offsets: TWOSHIP_OFFSETS_5_0_1,
            enemyHealth: TWOSHIP_ENEMY_HEALTH_5_0_1,
        },
    ],
    [
        '4900875e9b7c1d4089eb9fdb30518d03',
        {
            version: '5.0.1',
            os: 'windows',
            region: '2s2h-5.0.1-windows-x64',
            offsets: TWOSHIP_OFFSETS_5_0_1,
            globals: TWOSHIP_GLOBALS_5_0_1_WINDOWS,
            enemyHealth: TWOSHIP_ENEMY_HEALTH_5_0_1_WINDOWS,
        },
    ],
]);
