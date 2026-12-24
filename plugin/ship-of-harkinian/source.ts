import type { GameMemory, GamePlugin } from '@gameslate/sdk/plugin';
import { MIN_HEAP_POINTER, PC_X64, readPtrAt } from '../zelda/live.js';
import { createOotSession, type OotBuild } from './oot-reader.js';
import { SOH_BUILDS, type SohBuild } from './offsets.js';

export const readerBuild = (b: SohBuild): OotBuild => ({
    save: b.offsets.save,
    play: b.offsets.play,
    actor: { ...b.offsets.actor, bytes: 0x170, platform: PC_X64 },
    saveBytes: 0x1430,
    playBytes: 0x21100,
    control: b.control,
    extras: b.extras,
});

/* Where a build keeps one of its globals: from its load address when pinned so, else by its exported name. */
function globalAt(reader: GameMemory, b: SohBuild, name: 'gSaveContext' | 'gPlayState'): bigint | null {
    return b.globals ? reader.moduleBase + BigInt(b.globals[name]) : reader.resolveSymbol(name);
}

export const shipOfHarkinianPlugin: GamePlugin = {
    gameId: 'ship-of-harkinian',
    stateSchemaVersion: 1,
    capabilities: ['location', 'map_2d', 'objectives', 'inventory', 'stats', 'chat_chips'],
    supportedBuildIds: SOH_BUILDS,
    executableHints: ['soh.elf', 'soh.exe'],

    createSession(reader) {
        /* the running program's own id picks the offsets: one that isn't in the table is never read */
        const known = reader.buildId === null ? undefined : SOH_BUILDS.get(reader.buildId);
        if (!known) return null;
        const saveAt = globalAt(reader, known, 'gSaveContext');
        const playPtrAt = globalAt(reader, known, 'gPlayState');
        if (!saveAt || !playPtrAt) return null;
        const build = readerBuild(known);
        return createOotSession(reader, build, {
            saveAt,
            playState() {
                const play = readPtrAt(reader, playPtrAt, PC_X64);
                return play > MIN_HEAP_POINTER && reader.isValidRange(play, build.playBytes)
                    ? play
                    : null;
            },
            /* SoH's own field: vanilla, Master Quest or another quest (a randomizer save) */
            questId: () =>
                reader.read(saveAt + BigInt(known.offsets.save.shipQuestId), 1)?.readUInt8(0) ?? null,
        });
    },
};
