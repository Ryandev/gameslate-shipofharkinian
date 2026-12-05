import fs from 'node:fs';
import path from 'node:path';
import { expandEnv, VerifySpecSchema } from '@gameslate/sdk/host';
import { describe, expect, it } from 'vitest';

/*
 * The repo's `gameslate-plugin verify` specs: machine paths, the GameSlate bundle included, come
 * from `${NAME}`s set on the machine that runs them.
 */
const VERIFY = path.resolve(__dirname, '../verify');
const specFiles = fs
    .readdirSync(VERIFY)
    .filter(f => f.endsWith('.json'))
    .map(f => path.join(VERIFY, f));
const ENV = { GAMESLATE: '/gs/gameslate.mjs', GOPHER64: '/emu/gopher64', N64_ROMS: '/roms' };
const read = (file: string): unknown => JSON.parse(fs.readFileSync(file, 'utf8'));

describe('verify specs', () => {
    it('exist', () => {
        expect(specFiles.length).toBeGreaterThan(0);
    });
    it.each(specFiles.map(f => [path.basename(f), f]))('%s', (_, file) => {
        const spec = VerifySpecSchema.parse(expandEnv(read(file), ENV));
        expect(spec.gameslate).toBe(ENV.GAMESLATE);
        expect(spec.emulator?.command[0]).toBe(ENV.GOPHER64);
        expect(spec.emulator?.command[1]?.startsWith(`${ENV.N64_ROMS}/`)).toBe(true);
        expect(() => expandEnv(read(file), {})).toThrow(/GAMESLATE|GOPHER64|N64_ROMS/);
    });
});
