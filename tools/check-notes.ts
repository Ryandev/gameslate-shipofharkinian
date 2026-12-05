/*
 * CLI: OoT's check notes from a SoH source tarball, as the `check-notes` asset builds them in
 * the sandbox (for comparing runs on the dev machine; players get them from the cog's build).
 *   yarn check-notes --tarball FILE --out FILE [--loc-map FILE]
 * The tarball is SoH's source at SOH_SHA (the manifest's `soh-source` download). This file runs
 * on import, so nothing should import it.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { checkNotesJson, OOT_LOC_MAP, pyText, readSohSource, toLocMap } from '../plugin/ship-of-harkinian/tools/notes.js';
import { readSohTarball } from '../plugin/ship-of-harkinian/tools/soh-source.js';

function main(argv: string[]): number {
    const { values } = parseArgs({
        args: argv,
        options: {
            tarball: { type: 'string' },
            out: { type: 'string' },
            'loc-map': { type: 'string' },
        },
    });
    const { tarball, out } = values;
    if (!tarball || !out) {
        console.error('usage: yarn check-notes --tarball FILE --out FILE [--loc-map FILE]');
        return 1;
    }
    const bytes = readFileSync(tarball);
    const source = { name: tarball, size: bytes.length, read: (o: number, n: number) => bytes.subarray(o, o + n) };
    const locMapFile = values['loc-map'];
    const locMap = locMapFile
        ? toLocMap(z.record(z.string(), z.string()).parse(JSON.parse(pyText(readFileSync(locMapFile)))))
        : OOT_LOC_MAP;
    writeFileSync(out, checkNotesJson(readSohSource(readSohTarball(source)), locMap));
    return 0;
}

/* `yarn vite-node file -- args` may pass the separator through */
const args = process.argv.slice(2);
process.exitCode = main(args[0] === '--' ? args.slice(1) : args);
