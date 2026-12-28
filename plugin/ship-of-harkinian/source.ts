import type { GamePlugin } from '@gameslate/sdk/plugin';
import { FINISHED_SET, MIN_HEAP_POINTER, OOT_INF_TABLE_SET, PC_X64, readPtrAt } from '../zelda/live.js';
import { findPortGlobals } from '../zelda/sample.js';
import { createOotSession, type OotBuild } from './oot-reader.js';
import { SOH_BEATEN_KINDS, SOH_BUILDS, type SohBuild } from './offsets.js';

export const readerBuild = (b: SohBuild): OotBuild => ({
    save: b.offsets.save,
    play: b.offsets.play,
    actor: { ...b.offsets.actor, bytes: 0x178, platform: PC_X64 },
    saveBytes: 0x1430,
    playBytes: 0x21100,
    control: b.control,
    extras: b.extras,
    record: {
        beatenCounts: b.extras.save.beatenCounts,
        beatenKinds: SOH_BEATEN_KINDS.length,
        ganonBeatenAt: b.extras.save.ganonBeatenAt,
    },
    ...(b.enemyHealth ? { enemyHealth: { ...b.enemyHealth, healthAt: b.offsets.actor.health } } : {}),
});

export const shipOfHarkinianPlugin: GamePlugin = {
    gameId: 'ship-of-harkinian',
    stateSchemaVersion: 1,
    capabilities: ['location', 'map_2d', 'objectives', 'inventory', 'stats', 'chat_chips'],
    supportedBuildIds: SOH_BUILDS,
    executableHints: ['soh.elf', 'soh.exe'],
    /* a wrapper from before 0.8.41 sends neither (OOT-177) */
    wrapperMayOmit: { flagSets: [OOT_INF_TABLE_SET, FINISHED_SET] },

    createSession(memory) {
        /* the running program's own id picks the offsets: one that isn't in the table is never read */
        const known = memory.buildId === null ? undefined : SOH_BUILDS.get(memory.buildId);
        if (!known) return null;
        const globals = findPortGlobals(memory, known.globals);
        if (!globals) return null;
        const { saveAt, playPtrAt } = globals;
        const build = readerBuild(known);
        return createOotSession(memory, build, {
            saveAt,
            /* the port clears its pointer as gameplay ends (Play_Destroy, z_play.c): null is by
             * design (the logo, the file select), anything else a PlayState that must be there */
            playState(reader) {
                const play = readPtrAt(reader, playPtrAt, PC_X64);
                return play > MIN_HEAP_POINTER && reader.holds(play, build.playBytes)
                    ? play
                    : null;
            },
            /* SoH's own field: vanilla, Master Quest or another quest (a randomizer save) */
            questId: reader =>
                reader.read(saveAt + BigInt(known.offsets.save.shipQuestId), 1).readUInt8(0),
        });
    },
};
