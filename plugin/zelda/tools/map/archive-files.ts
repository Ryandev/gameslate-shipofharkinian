import fs from 'node:fs';
import path from 'node:path';
import type { ZeldaGame } from '../icons.js';
import { O2rArchive } from '../o2r.js';

/*
 * The player's own archives for the tests that build from them (local tier, never committed),
 * gated on ZELDA_OOT_O2R / ZELDA_MM_O2R. Only tests import this.
 */

export const ARCHIVES: Record<ZeldaGame, string | undefined> = {
    oot: process.env['ZELDA_OOT_O2R'],
    mm: process.env['ZELDA_MM_O2R'],
};

/* the descriptors the archives read through, closed by closeArchives */
const openFds: number[] = [];

export function openArchive(file: string): O2rArchive {
    const fd = fs.openSync(file, 'r');
    openFds.push(fd);
    return O2rArchive.open({
        name: path.basename(file),
        size: fs.fstatSync(fd).size,
        read: (offset, length) => {
            const out = new Uint8Array(length);
            fs.readSync(fd, out, 0, length, offset);
            return out;
        },
    });
}

/** Close every archive opened here (a test file's afterAll). */
export function closeArchives(): void {
    for (const fd of openFds.splice(0)) fs.closeSync(fd);
}
