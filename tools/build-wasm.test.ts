import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { compileModule, MODULE, shippedProblem } from './build-wasm.mjs';

/* `yarn check` and the release run `build-wasm.mjs --check` on the plugin they built. */

let made: Uint8Array;
beforeAll(async () => {
    made = await compileModule();
});

function built(module: Uint8Array | null, pinned: Uint8Array | null = module) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'soh-wasm-'));
    if (module) fs.writeFileSync(path.join(dir, MODULE), module);
    const sha256 = pinned && createHash('sha256').update(pinned).digest('hex');
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(sha256 ? { wasm: [{ file: MODULE, sha256 }] } : {}));
    return dir;
}

describe('the WebAssembly module', () => {
    it('is the same bytes from the same source, and passes as what ships', async () => {
        expect(Buffer.compare(await compileModule(), made)).toBe(0);
        expect(shippedProblem(built(made), made)).toBeNull();
    });

    it('is refused when it is missing, is not its source’s, or the manifest pins another', () => {
        const altered = made.slice();
        altered[altered.length - 1] = (altered.at(-1) ?? 0) ^ 1;
        expect(shippedProblem(built(null), made)).toMatch(/ships no pack-texture\.wasm/);
        expect(shippedProblem(built(altered), made)).toMatch(/isn't what tools\/wasm\/pack-texture\.as makes/);
        expect(shippedProblem(built(made, altered), made)).toMatch(/pins another/);
    });

    it('asks for its memory and the one read asset code has, and no more', async () => {
        const imports = WebAssembly.Module.imports(await WebAssembly.compile(made.slice()));
        expect(imports.map(i => `${i.module}.${i.name}`).sort()).toEqual(['env.memory', 'gameslate.input_read']);
    });

    it('says why source that does not compile does not', async () => {
        const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'soh-wasm-')), 'bad.as');
        fs.writeFileSync(file, 'export function f(): i32 { return nothing; }');
        await expect(compileModule(file)).rejects.toThrow(/didn't compile/);
    });

    /* GitHub's checkout has no node_modules: `yarn node` finds the compiler there, a bare `node` doesn't.
     * It passed on every machine of ours and stopped the release of v0.8.34. */
    it('is checked by the release through yarn, never by a bare node', () => {
        const dir = path.join(import.meta.dirname, '../.github/workflows');
        const calls = fs
            .readdirSync(dir)
            .flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').match(/(?:yarn )?\bnode tools\/\S+/g) ?? []);
        expect(calls).toContain('yarn node tools/build-wasm.mjs');
        /* these import node's own modules and each other only, so they need no yarn; the same lines in every plugin repo */
        const NEEDS_NO_PACKAGES = ['audit-sync.mjs', 'release-page.mjs'];
        const files = new Set(NEEDS_NO_PACKAGES);
        const packages: string[] = [];
        for (const file of files) {
            const source = fs.readFileSync(path.join(import.meta.dirname, file), 'utf8');
            for (const [, from = ''] of source.matchAll(/^(?:import|\}).* from '([^']+)';/gm)) {
                if (from.startsWith('./')) files.add(from.slice(2));
                else if (!from.startsWith('node:')) packages.push(`${file}: ${from}`);
            }
        }
        expect(files).toContain('release-private.mjs');
        expect(packages).toEqual([]);
        expect(calls.filter(c => !c.startsWith('yarn ') && !NEEDS_NO_PACKAGES.includes(path.basename(c)))).toEqual([]);
    });
});
