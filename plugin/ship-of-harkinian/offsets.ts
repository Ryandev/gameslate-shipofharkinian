import type { PinnedGlobals } from '../zelda/sample.js';

/**
 * Compiler-verified 64-bit struct offsets for Ship of Harkinian 9.1.2 (Copper Charlie, commit `0dc6989`),
 * verified via `offsetof()` + `sizeof(SaveContext) === 138240` against `soh.elf` Build ID
 * `0cd3fd52dd8834afa2fee593e555cb3ea893fab2`.
 */
export const SOH_OFFSETS_9_1_2 = {
    save: {
        entranceIndex: 0x00,
        linkAge: 0x04,
        cutsceneIndex: 0x08,
        dayTime: 0x0c,
        nightFlag: 0x10,
        newf: 0x1c,
        healthCapacity: 0x2e,
        health: 0x30,
        magicLevel: 0x32,
        magic: 0x33,
        rupees: 0x34,
        bgsFlag: 0x3e, // 1 = Biggoron's Sword, 0 = Giant's Knife (same equipment bit)
        savedSceneNum: 0x76,
        equipsButtonItems: 0x78,
        equipsMask: 0x88,
        invItems: 0x8c,
        invAmmo: 0xa4,
        invEquipment: 0xb4,
        invUpgrades: 0xb8,
        invQuestItems: 0xbc,
        invDungeonItems: 0xc0,
        invDungeonKeys: 0xd4,
        invGsTokens: 0xe8,
        gsFlags: 0xeb4, // s32 gsFlags[6]; offsetof verified with probe_soh against SoH 9.1.2 headers
        sceneFlags: 0xec,
        sceneFlagsStride: 0x1c,
        eventChkInf: 0xeec,
        // SavedSceneFlags fields within each 0x1c-stride entry (offsetof-verified): chest +0x0, collect +0xc
        sceneFlagsChest: 0x0,
        sceneFlagsCollect: 0xc,
        itemGetInf: 0xf08,
        infTable: 0xf10,
        worldMapAreaData: 0xf50,
        fileNum: 0x1370,
        gameMode: 0x1378,
        sceneSetupIndex: 0x137c,
        magicCapacity: 0x1414,
        shipQuestId: 0x21af0,
    },
    play: {
        stateFrames: 0x1b4,
        sceneNum: 0x1c0,
        playerActorHead: 0x21f8,
        npcActorHead: 0x2218,
        enemyActorHead: 0x2228,
        propActorHead: 0x2238,
        itemActionActorHead: 0x2248,
        bossActorHead: 0x2268,
        actorFlagsChest: 0x2350,
        actorFlagsCollect: 0x235c, // live collectible flags of the current scene (offsetof-verified)
        csState: 0x23a8,
        pauseState: 0x1ba00,
        curRoomNum: 0x20e50,
    },
    actor: {
        id: 0x00,
        room: 0x03,
        params: 0x1c,
        worldPos: 0x24,
        health: 0xc3,
        shapeRotY: 0xca,
        next: 0x150,
        update: 0x168,
    },
} as const;

/* What Player_InBlockingCsMode (z_player_lib.c) reads, from tools/probes/probe-soh.c compiled for x64
 * against SoH's headers at tag 9.1.2 (0dc6989). The probe reproduces the table above
 * (sizeof(SaveContext) 138240, csState 0x23a8, npc list 0x2218) before giving these. */
export const SOH_CONTROL_9_1_2 = {
    player: { stateFlags1: 0x7f0, stateFlags3: 0x812, csAction: 0x518 },
    play: { transitionTrigger: 0x21061 },
    /* PLAYER_STATE1_DEAD | _IN_CUTSCENE | _LOADING */
    stateFlags1Blocking: 0x20000081,
    stateFlags3Blocking: 0x80,
    transTriggerStart: 0x14,
} as const;

/**
 * What SoH counts each enemy beaten under (its CountIDs COUNT_ENEMIES_DEFEATED_*, from 0), in that order: the
 * same in both versions by the probe.
 */
export const SOH_BEATEN_KINDS = [
    'ANUBIS', 'ARMOS', 'ARWING', 'BARI', 'BEAMOS', 'BIG_OCTO', 'BIRI', 'BUBBLE_GREEN', 'BUBBLE_BLUE',
    'BUBBLE_WHITE', 'BUBBLE_RED', 'BUSINESS_SCRUB', 'DARK_LINK', 'DEAD_HAND', 'DEKU_BABA', 'DEKU_BABA_BIG',
    'DEKU_SCRUB', 'DINOLFOS', 'DODONGO', 'DODONGO_BABY', 'DOOR_TRAP', 'FLARE_DANCER', 'FLOORMASTER',
    'FLYING_POT', 'FLOOR_TILE', 'FREEZARD', 'GERUDO_THIEF', 'GIBDO', 'GOHMA_LARVA', 'GUAY', 'IRON_KNUCKLE',
    'IRON_KNUCKLE_NABOORU', 'KEESE', 'KEESE_FIRE', 'KEESE_ICE', 'LEEVER', 'LEEVER_BIG', 'LIKE_LIKE',
    'LIZALFOS', 'MAD_SCRUB', 'MOBLIN', 'MOBLIN_CLUB', 'OCTOROK', 'PARASITIC_TENTACLE', 'PEAHAT',
    'PEAHAT_LARVA', 'POE', 'POE_BIG', 'POE_COMPOSER', 'POE_SISTERS', 'REDEAD', 'SHABOM', 'SHELLBLADE',
    'SKULLTULA', 'SKULLTULA_BIG', 'SKULLTULA_GOLD', 'SKULLWALLTULA', 'SKULL_KID', 'SPIKE', 'STALCHILD',
    'STALFOS', 'STINGER', 'TAILPASARAN', 'TEKTITE_BLUE', 'TEKTITE_RED', 'TORCH_SLUG', 'WALLMASTER',
    'WITHERED_DEKU_BABA', 'WOLFOS', 'WOLFOS_WHITE',
] as const;
export type SohBeatenKind = (typeof SOH_BEATEN_KINDS)[number];

/* Read only where verified (OotBuild.extras): the switch and room-clear words, saved and live, and
 * the double defense byte. offsetof from tools/probes/probe-soh.c against SoH's headers at 9.1.2
 * (0dc6989), on 2026-12-09; the same run reproduced sizeof(SaveContext) 138240, sceneFlags 0xec
 * (stride 0x1c), bgsFlag 0x3e and the live chest/collect words 0x2350/0x235c above. The
 * rooms entered: the same probe on 2026-12-23. The save's worldMapAreaData above and SoH's own counts of
 * the enemies beaten: the same probe on 2026-12-26, and when Ganon was beaten on 2026-12-27; each gave every
 * earlier number again. */
export const SOH_EXTRAS_9_1_2 = {
    save: {
        sceneFlagsSwitch: 0x4,
        sceneFlagsClear: 0x8,
        sceneFlagsRooms: 0x14,
        isDoubleDefenseAcquired: 0x3d,
        beatenCounts: 0x217fc,
        ganonBeatenAt: 0x1758,
    },
    play: { actorFlagsSwitch: 0x2340, actorFlagsClear: 0x2354 },
} as const;

/*
 * Ship of Harkinian 9.3.3 (Dewey Delta, commit f78e25d). The same probe, compiled against that tag's
 * headers on 2026-12-23, gave 9.1.2's number for every field but one: 9.3 added fields to SoH's own
 * part of the save, before the quest id. Its sizeof(SaveContext), 138496, is the size of soh.elf's
 * own gSaveContext symbol. Both probes' whole output is in fixtures/probe-soh-<version>.txt, which
 * offsets.test.ts holds these tables to.
 */
export const SOH_OFFSETS_9_3_3 = {
    ...SOH_OFFSETS_9_1_2,
    save: { ...SOH_OFFSETS_9_1_2.save, shipQuestId: 0x21b68 },
} as const;
/* the counts moved too, by the probe of 2026-12-26 */
export const SOH_EXTRAS_9_3_3 = {
    ...SOH_EXTRAS_9_1_2,
    save: { ...SOH_EXTRAS_9_1_2.save, beatenCounts: 0x2186c },
} as const;

/*
 * Enemies' health (enemy-health.ts). The actors' own fields are the probe's, the same in both
 * versions. SoH's notes of each enemy's full health are C++ of its own, and the program exports a name
 * for their id only, not for where they are kept: both read on 2026-12-25 from each official soh.elf,
 * by its build id below, in the code of ObjectExtension::GetInstance and GetActorMaximumHealth
 * (README, Builds).
 */
const SOH_ENEMY_FIELDS = {
    initAt: 0x158,
    drawAt: 0x170,
    naviEnemyId: 0x133,
    kingDodongoHealth: 0x200,
} as const;
export const SOH_ENEMY_HEALTH_9_1_2 = {
    ...SOH_ENEMY_FIELDS,
    notes: { instance: 0x27fbf60, maximumHealthId: 0x258f1a4, library: 'libstdc++' },
} as const;
export const SOH_ENEMY_HEALTH_9_3_3 = {
    ...SOH_ENEMY_FIELDS,
    notes: { instance: 0x318eb40, maximumHealthId: 0x2dc10a4, library: 'libstdc++' },
} as const;
/* 9.3.3's soh.exe (2026-12-28): the id by its name in soh.pdb, and by GetActorMaximumHealth's own code, which
 * also shows how MSVC's map is laid out, hashed and searched; the instance in GetInstance's code. soh.pdb's type records
 * put every member of the map and its nodes where that code reads them. */
export const SOH_ENEMY_HEALTH_9_3_3_WINDOWS = {
    ...SOH_ENEMY_FIELDS,
    notes: { instance: 0x1cba6b0, maximumHealthId: 0x1870d34, library: 'msvc' },
} as const;

/*
 * Ship of Harkinian 9.3.3 on Windows x64 (soh.exe, built with MSVC). It exports neither global, so
 * they are pinned as distances from where the program is loaded. Each was found twice, in the exe of
 * the official SoH-Dewey-Delta-Win64.zip (2026-12-24):
 * - soh.pdb's public symbols, from the same zip (its id and age are the ones soh.exe names);
 * - the exe's code alone: the console's `reload` handler, found by its text "gPlayState == nullptr",
 *   takes nextEntranceIndex from gSaveContext.entranceIndex (offset 0) and puts it in *gPlayState.
 * Both seen in the running game on Windows 11, 2026-12-25 (README, Verification).
 */
export const SOH_GLOBALS_9_3_3_WINDOWS = { gSaveContext: 0x1ce2000, gPlayState: 0x1cdd9d0 } as const;

/** One pinned build: its offsets sit beside its name, under its id, so neither can be given to
 * another build. */
export interface SohBuild {
    version: string;
    os: 'linux' | 'windows';
    region: string;
    /** from the program's load address; absent when the program exports its globals by name */
    globals?: PinnedGlobals;
    offsets: typeof SOH_OFFSETS_9_1_2 | typeof SOH_OFFSETS_9_3_3;
    control: typeof SOH_CONTROL_9_1_2;
    extras: typeof SOH_EXTRAS_9_1_2 | typeof SOH_EXTRAS_9_3_3;
    enemyHealth:
        | typeof SOH_ENEMY_HEALTH_9_1_2
        | typeof SOH_ENEMY_HEALTH_9_3_3
        | typeof SOH_ENEMY_HEALTH_9_3_3_WINDOWS;
}

/* By soh.elf's ELF build id, or soh.exe's PDB GUID (memory-offsets.md); a build that isn't here is
 * refused. 9.3.3's were read from the official SoH-Dewey-Delta.appimage (sha256 31f2acdb…) and
 * SoH-Dewey-Delta-Win64.zip (sha256 d67985ff…), as GitHub publishes them. */
export const SOH_BUILDS: ReadonlyMap<string, SohBuild> = new Map<string, SohBuild>([
    [
        '0cd3fd52dd8834afa2fee593e555cb3ea893fab2',
        {
            version: '9.1.2',
            os: 'linux',
            region: 'soh-9.1.2-linux-x64',
            offsets: SOH_OFFSETS_9_1_2,
            control: SOH_CONTROL_9_1_2,
            extras: SOH_EXTRAS_9_1_2,
            enemyHealth: SOH_ENEMY_HEALTH_9_1_2,
        },
    ],
    [
        '1bef0c52c153f99b32de4776051d3c9a59beb19b',
        {
            version: '9.3.3',
            os: 'linux',
            region: 'soh-9.3.3-linux-x64',
            offsets: SOH_OFFSETS_9_3_3,
            /* the probe gave 9.1.2's numbers for every one of these */
            control: SOH_CONTROL_9_1_2,
            extras: SOH_EXTRAS_9_3_3,
            enemyHealth: SOH_ENEMY_HEALTH_9_3_3,
        },
    ],
    [
        '2def128adc82aa4d87a1dd1c614915ee',
        {
            version: '9.3.3',
            os: 'windows',
            region: 'soh-9.3.3-windows-x64',
            globals: SOH_GLOBALS_9_3_3_WINDOWS,
            /* MSVC lays every field read out as Linux's compiler does: the probe for its target, and
             * the type records in the release's own soh.pdb, gave Linux 9.3.3's numbers throughout
             * (fixtures/probe-soh-9.3.3-windows.txt) */
            offsets: SOH_OFFSETS_9_3_3,
            control: SOH_CONTROL_9_1_2,
            extras: SOH_EXTRAS_9_3_3,
            enemyHealth: SOH_ENEMY_HEALTH_9_3_3_WINDOWS,
        },
    ],
]);
