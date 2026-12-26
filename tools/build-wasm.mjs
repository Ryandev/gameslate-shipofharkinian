#!/usr/bin/env node
/*
 * The plugin's WebAssembly, built from its source in tools/wasm/ (AssemblyScript) into plugin/wasm/,
 * which is git-ignored: `gameslate-plugin build` copies it into the bundle and pins its sha256 in
 * the manifest.
 *
 *   yarn build:wasm                          build it (`yarn build` and `yarn check` do)
 *   node tools/build-wasm.mjs --check <dir>  fail unless the built plugin in <dir> ships exactly
 *                                            what the source makes with the locked compiler
 *                                            (a stale or altered module, not a bad compiler)
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import asc from 'assemblyscript/asc';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = 'pack-texture.as';
/* the name the compiler knows it by: it takes only .ts, and a .ts file here would be typechecked as TypeScript */
const ENTRY = 'pack-texture.ts';
/** The module's name in plugin/wasm/ and in the built plugin. */
export const MODULE = 'pack-texture.wasm';
/* what its memory may grow to: its own buffers, a 4096 x 4096 picture and that picture packed */
const MEMORY_PAGES = 2304;

/** The module's bytes, compiled in memory: the same source always makes the same bytes. */
export async function compileModule(source = path.join(ROOT, 'tools/wasm', SOURCE)) {
    const text = fs.readFileSync(source, 'utf8');
    let made = null;
    const { error, stderr } = await asc.main(
        [
            ENTRY,
            '--outFile=out.wasm',
            '-O3',
            '--runtime=stub',
            '--importMemory',
            '--initialMemory=16',
            `--maximumMemory=${MEMORY_PAGES}`,
            '--use=abort=',
        ],
        {
            readFile: name => (name === ENTRY ? text : null),
            writeFile: (_name, bytes) => {
                made = Uint8Array.from(bytes);
            },
            listFiles: () => [],
        },
    );
    if (error || !made) throw new Error(`${SOURCE} didn't compile: ${stderr.toString()}`);
    return made;
}

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

/** Why the plugin built in `dir` doesn't ship `expected`, or null. */
export function shippedProblem(dir, expected) {
    const file = path.join(dir, MODULE);
    if (!fs.existsSync(file)) return `${dir} ships no ${MODULE}`;
    if (!fs.readFileSync(file).equals(expected))
        return `${file} isn't what tools/wasm/${SOURCE} makes: run yarn build`;
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    const pinned = manifest.wasm?.find(w => w.file === MODULE)?.sha256;
    return pinned === sha256(expected) ? null : `${dir}/manifest.json pins another ${MODULE}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const [flag, dir] = process.argv.slice(2);
    const bytes = await compileModule();
    if (flag === '--check' && dir) {
        const problem = shippedProblem(path.resolve(dir), bytes);
        if (problem) {
            console.error(problem);
            process.exit(1);
        }
        console.log(`${dir} ships ${MODULE} as its source makes it (sha256 ${sha256(bytes)})`);
    } else if (flag === undefined) {
        const out = path.join(ROOT, 'plugin/wasm');
        fs.mkdirSync(out, { recursive: true });
        fs.writeFileSync(path.join(out, MODULE), bytes);
        console.log(`plugin/wasm/${MODULE}: ${bytes.length} bytes`);
    } else {
        console.error('usage: node tools/build-wasm.mjs [--check <built plugin folder>]');
        process.exit(2);
    }
}
