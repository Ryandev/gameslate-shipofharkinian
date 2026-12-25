import type { GamePlugin } from '@gameslate/sdk/plugin';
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
    ROOMS_ENTERED_SET,
    PC_X64,
    readPtrAt,
} from '../zelda/live.js';
import { findPortGlobals } from '../zelda/sample.js';
import { createMmSession, type MmBuild } from './mm-reader.js';
import {
    TWOSHIP_CONTROL_4_0_2,
    TWOSHIP_ENEMY_HEALTH_4_0_2,
    TWOSHIP_OFFSETS_4_0_2 as O,
    TWOSHIP_PERM_SCENE_ROOMS_4_0_2,
    TWOSHIP_PLAY_BYTES_4_0_2,
    TWOSHIP_SUPPORTED_BUILDS,
} from './offsets.js';

/* 2 Ship 2 Harkinian on Linux x64: its own symbols say where the save and PlayState are. */

const TWOSHIP_4_0_2: MmBuild = {
    save: O.save,
    play: O.play,
    actor: { ...O.actor, bytes: 0x180, platform: PC_X64 },
    /* the save proper, then the tail from fileNum, skipping the large gap between them */
    saveHeadBytes: 0x1040,
    saveTailBytes: 0x1260,
    playBytes: TWOSHIP_PLAY_BYTES_4_0_2,
    control: TWOSHIP_CONTROL_4_0_2,
    permSceneRooms: TWOSHIP_PERM_SCENE_ROOMS_4_0_2,
    enemyHealth: { ...TWOSHIP_ENEMY_HEALTH_4_0_2, healthAt: O.actor.health },
};

export const twoShipPlugin: GamePlugin = {
    gameId: '2ship2harkinian',
    stateSchemaVersion: 1,
    capabilities: ['location', 'map_2d', 'objectives', 'inventory', 'stats', 'chat_chips'],
    supportedBuildIds: TWOSHIP_SUPPORTED_BUILDS,
    executableHints: ['2s2h.elf'],
    /* a wrapper from before contract 4 sends no chests:<scene> (mmChestSet); one from before
     * 0.6.0 no switches:<scene> or clears:<scene> (the map's doors); one from before 0.8.18 no
     * chests, collect or switches of every scene, and no weekEvents */
    wrapperMayOmit: {
        counters: ['clockMinutes'],
        flagSets: [
            'owls',
            MM_CHESTS_SET,
            MM_COLLECT_SET,
            MM_SAVED_SWITCHES_SET,
            MM_CLEARS_SET,
            MM_WEEK_EVENTS_SET,
            DUNGEON_ITEMS_SET,
            ROOMS_ENTERED_SET,
        ],
        flagSetPrefixes: [MM_CHEST_SET_PREFIX, MM_SWITCH_SET_PREFIX, MM_CLEAR_SET_PREFIX],
    },

    createSession(memory) {
        const globals = findPortGlobals(memory);
        if (!globals) return null;
        const { saveAt, playPtrAt } = globals;
        return createMmSession(memory, TWOSHIP_4_0_2, {
            saveAt,
            /* the port clears its pointer as gameplay ends (Play_Destroy, z_play.c): null is by
             * design (the logo, the file select), anything else a PlayState that must be there */
            playState(reader) {
                const play = readPtrAt(reader, playPtrAt, PC_X64);
                return play > MIN_HEAP_POINTER && reader.holds(play, TWOSHIP_4_0_2.playBytes)
                    ? play
                    : null;
            },
            saveType: head => head.readInt32LE(O.save.saveType),
        });
    },
};
