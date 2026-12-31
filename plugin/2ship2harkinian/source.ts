import type { GamePlugin } from '@mabelguide/sdk/plugin';
import {
    MIN_HEAP_POINTER,
    MM_CHESTS_SET,
    MM_CLEARS_SET,
    MM_CHEST_SET_PREFIX,
    MM_COLLECT_SET,
    MM_CLEAR_SET_PREFIX,
    MM_SAVED_SWITCHES_SET,
    MM_SWITCH_SET_PREFIX,
    MM_WEEK_EVENTS_SET,
    DUNGEON_ITEMS_SET,
    FINISHED_SET,
    ROOMS_ENTERED_SET,
    PC_X64,
    readPtrAt,
} from '../zelda/live.js';
import { findPortGlobals } from '../zelda/sample.js';
import { FAIRIES_THIS_CYCLE, RETURNS_TO_FIRST_DAY } from './data/run-record.js';
import { MM_SMITHY_SET } from './data/smithy.js';
import { MM_LIFTED_CLOUDS_SET, MM_REGIONS_SET } from './data/world-map-record.js';
import { createMmSession, type MmBuild } from './mm-reader.js';
import {
    TWOSHIP_CONTROL_4_0_2,
    TWOSHIP_PERM_SCENE_OWN_4_0_2,
    TWOSHIP_PERM_SCENE_ROOMS_4_0_2,
    TWOSHIP_PLAY_BYTES_4_0_2,
    TWOSHIP_SUPPORTED_BUILDS,
    type TwoShipBuild,
} from './offsets.js';

/* 2 Ship 2 Harkinian on x64: where the save and PlayState are, the Linux program's own symbols say,
 * and for the Windows one its build does. */

/** What the reader takes of one build. The numbers here are every build's so far; offsets.test.ts holds
 * each of them, and each build's own table, to that build's probe. */
export const readerBuild = ({ offsets, enemyHealth }: TwoShipBuild): MmBuild => ({
    save: offsets.save,
    play: offsets.play,
    actor: { ...offsets.actor, bytes: 0x180, platform: PC_X64 },
    /* the save proper, then from fileNum to its end, skipping the large gap between them */
    saveHeadBytes: 0x1048,
    saveTailBytes: 0xc58,
    playBytes: TWOSHIP_PLAY_BYTES_4_0_2,
    control: TWOSHIP_CONTROL_4_0_2,
    permSceneRooms: TWOSHIP_PERM_SCENE_ROOMS_4_0_2,
    permSceneOwn: TWOSHIP_PERM_SCENE_OWN_4_0_2,
    fileCompletedAt: offsets.save.fileCompletedAt,
    enemyHealth: { ...enemyHealth, healthAt: offsets.actor.health },
});

export const twoShipPlugin: GamePlugin = {
    gameId: '2ship2harkinian',
    stateSchemaVersion: 1,
    capabilities: ['location', 'map_2d', 'objectives', 'inventory', 'stats', 'chat_chips'],
    supportedBuildIds: TWOSHIP_SUPPORTED_BUILDS,
    executableHints: ['2s2h.elf', '2ship.exe'],
    /* a wrapper from before contract 4 sends no chests:<scene> (mmChestSet); one from before
     * 0.6.0 no switches:<scene> or clears:<scene> (the map's doors); one from before 0.8.18 no
     * chests, collect or switches of every scene, and no weekEvents */
    wrapperMayOmit: {
        counters: ['clockMinutes', FAIRIES_THIS_CYCLE, RETURNS_TO_FIRST_DAY],
        flagSets: [
            'owls',
            MM_CHESTS_SET,
            MM_COLLECT_SET,
            MM_SAVED_SWITCHES_SET,
            MM_CLEARS_SET,
            MM_WEEK_EVENTS_SET,
            DUNGEON_ITEMS_SET,
            ROOMS_ENTERED_SET,
            MM_SMITHY_SET,
            MM_REGIONS_SET,
            MM_LIFTED_CLOUDS_SET,
            FINISHED_SET,
        ],
        flagSetPrefixes: [MM_CHEST_SET_PREFIX, MM_SWITCH_SET_PREFIX, MM_CLEAR_SET_PREFIX],
    },

    createSession(memory) {
        /* the running program's own id says which build it is: one that isn't in the table is never read */
        const known = memory.buildId === null ? undefined : TWOSHIP_SUPPORTED_BUILDS.get(memory.buildId);
        if (!known) return null;
        const globals = findPortGlobals(memory, known.globals);
        if (!globals) return null;
        const { saveAt, playPtrAt } = globals;
        const build = readerBuild(known);
        return createMmSession(memory, build, {
            saveAt,
            /* the port clears its pointer as gameplay ends (Play_Destroy, z_play.c): null is by
             * design (the logo, the file select), anything else a PlayState that must be there */
            playState(reader) {
                const play = readPtrAt(reader, playPtrAt, PC_X64);
                return play > MIN_HEAP_POINTER && reader.holds(play, build.playBytes)
                    ? play
                    : null;
            },
            saveType: head => head.readInt32LE(known.offsets.save.saveType),
        });
    },
};
