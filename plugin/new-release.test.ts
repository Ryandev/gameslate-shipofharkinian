import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TWOSHIP_SUPPORTED_BUILDS } from './2ship2harkinian/offsets.js';
import manifest from './manifest.json' with { type: 'json' };
import { SOH_BUILDS } from './ship-of-harkinian/offsets.js';

/*
 * .github/workflows/new-release.yml's two scripts, run as written, with a `gh` that answers from
 * files and writes down the issue it was asked to open. No network.
 */
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const workflow = fs.readFileSync(path.join(ROOT, '.github/workflows/new-release.yml'), 'utf8');

/** The `run: |` scripts, in order, without their indent. */
const scripts = [...workflow.matchAll(/^( +)run: \|\n((?:\1 {2}.*\n|\n)+)/gm)].map(m =>
    (m[2] ?? '').replaceAll(new RegExp(`^${m[1] ?? ''}  `, 'gm'), ''),
);

/** The ports it asks about, as the workflow lists them, each with the environment its script gets. */
const ports = [...workflow.matchAll(/^ {10}- port: (.+)\n((?: {12}\w+: .+\n)+)/gm)].map(m => {
    const said = new Map([...(m[2] ?? '').matchAll(/^ +(\w+): (.+)$/gm)].map(f => [f[1] ?? '', f[2] ?? '']));
    const [repo = '', pack = '', probe = '', newest = ''] = ['repo', 'pack', 'probe', 'newest'].map(k => said.get(k));
    return { newest, env: { PORT: m[1] ?? '', REPO: repo, PACK: pack, PROBE: probe } };
});
const PORTS = [
    { env: { PORT: 'Ship of Harkinian', REPO: 'HarbourMasters/Shipwright', PACK: 'ship-of-harkinian', PROBE: 'probe-soh' }, newest: '${{ needs.supported.outputs.soh }}' },
    { env: { PORT: '2 Ship 2 Harkinian', REPO: '2ship2harkinian/2ship2harkinian', PACK: '2ship2harkinian', PROBE: 'probe-2ship' }, newest: '${{ needs.supported.outputs.twoship }}' },
];

const GH = `#!/bin/bash
case "$*" in
  "api repos/$REPO/releases?per_page=30 --jq .[] | select(.draft or .prerelease | not) | .tag_name") cat "$FAKE/latest" ;;
  "issue list --state all --limit 1000 --json title --jq .[].title") cat "$FAKE/titles" ;;
  "issue create --title "*) [ "$5" = --body ] && echo "$4" >> "$FAKE/titles" && echo "$6" > "$FAKE/body" ;;
  *) echo "unexpected: $*" >&2; exit 1 ;;
esac
`;

let dir = '';
beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'new-release-'));
    fs.writeFileSync(path.join(dir, 'gh'), GH, { mode: 0o755 });
    fs.writeFileSync(path.join(dir, 'titles'), 'Another issue\n');
});
afterEach(() => fs.rmSync(dir, { recursive: true }));

const run = (script: string | undefined, env: Record<string, string> = {}, cwd = ROOT) =>
    execFileSync('bash', ['-c', script ?? 'exit 9'], {
        cwd,
        env: { PATH: `${dir}:${process.env['PATH'] ?? ''}`, FAKE: dir, GITHUB_OUTPUT: path.join(dir, 'out'), ...env },
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf8',
    });

function report(latest: string, newest = '9.3.3', env = PORTS[0]?.env): string[] {
    fs.writeFileSync(path.join(dir, 'latest'), `${latest}\n`);
    run(scripts[1], { ...env, NEWEST: newest });
    return fs.readFileSync(path.join(dir, 'titles'), 'utf8').trim().split('\n').slice(1);
}

describe('the check for a new version of either port (OOT-31, MM-148)', () => {
    it('reads the newest supported version of each port from its offsets table', () => {
        expect(scripts).toHaveLength(2);
        run(scripts[0]);
        const newest = (builds: ReadonlyMap<string, { version: string }>) =>
            [...builds.values()]
                .map(b => b.version)
                .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
                .at(-1);
        expect(fs.readFileSync(path.join(dir, 'out'), 'utf8')).toBe(
            `soh=${newest(SOH_BUILDS)}\ntwoship=${newest(TWOSHIP_SUPPORTED_BUILDS)}\n`,
        );
    });

    /* the two ports' reports are jobs of their own: a value left empty fails that port's alone */
    it('MM-148: one port with an unreadable table leaves the other checked', () => {
        const table = path.join(dir, 'plugin/ship-of-harkinian/offsets.ts');
        const other = path.join(dir, 'plugin/2ship2harkinian/offsets.ts');
        for (const file of [table, other]) fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(table, 'nothing it knows\n');
        fs.writeFileSync(other, "            version: '5.0.1',\n");
        expect(run(scripts[0], {}, dir)).toContain('::error::no supported version found in ship-of-harkinian/offsets.ts');
        expect(fs.readFileSync(path.join(dir, 'out'), 'utf8')).toBe('soh=\ntwoship=5.0.1\n');
        fs.rmSync(table);
        fs.rmSync(path.join(dir, 'out'));
        expect(run(scripts[0], {}, dir)).toContain('::error::no supported version found in ship-of-harkinian/offsets.ts');
        expect(fs.readFileSync(path.join(dir, 'out'), 'utf8')).toBe('soh=\ntwoship=5.0.1\n');
        expect(() => report('9.3.3', '')).toThrow(/the supported version didn't arrive/);
    });

    /* until 2026-12-26 it asked about Ship of Harkinian alone, and 2 Ship 2 Harkinian 5.0.0 and 5.0.1
     * came out with nobody told */
    it('MM-148: asks about every port the plugin reads a program of', () => {
        expect(ports).toEqual(PORTS);
        const read = manifest.games.filter(g => g.builds.some(b => b.kind === 'program')).map(g => g.id);
        expect(read.length).toBeGreaterThan(1);
        expect(ports.map(p => p.env.PACK).sort()).toEqual(read.sort());
        for (const { env } of ports) {
            expect(fs.existsSync(path.join(ROOT, `plugin/${env.PACK}/offsets.ts`))).toBe(true);
            expect(fs.existsSync(path.join(ROOT, `tools/probes/${env.PROBE}.c`))).toBe(true);
        }
    });

    it('MM-148: 2 Ship 2 Harkinian 5.0.1 is reported to a pack that reads 4.0.2, on its own page and once', () => {
        const releases = '5.0.1\n5.0.0\n4.0.2';
        const title = "2 Ship 2 Harkinian 5.0.1 is out, and the pack doesn't read it yet";
        expect(report(releases, '4.0.2', PORTS[1]?.env)).toEqual([title]);
        const body = fs.readFileSync(path.join(dir, 'body'), 'utf8');
        expect(body).toContain('github.com/2ship2harkinian/2ship2harkinian/releases/tag/5.0.1');
        expect(body).toContain('`tools/probes/probe-2ship.c`');
        expect(body).toContain('`plugin/2ship2harkinian/fixtures/probe-2ship-4.0.2.txt`');
        expect(body).toContain('`plugin/2ship2harkinian/offsets.ts`');
        expect(report(releases, '4.0.2', PORTS[1]?.env)).toEqual([title]);
    });

    it('opens none for 2 Ship 2 Harkinian once the pack reads its newest', () => {
        expect(report('5.0.1\n5.0.0', '5.0.1', PORTS[1]?.env)).toEqual([]);
    });

    it('OOT-31: runs every day by itself, hands the version from one job to the next, and may open an issue', () => {
        expect(workflow).toMatch(/^on:\n {2}schedule:\n {4}- cron: '\d+ \d+ \* \* \*'$/m);
        const [supported = '', opens = ''] = workflow.split(/^ {2}report:$/m);
        expect(supported).toContain('      soh: ${{ steps.newest.outputs.soh }}\n');
        expect(supported).toContain('      twoship: ${{ steps.newest.outputs.twoship }}\n');
        expect(supported).toContain('      - id: newest\n');
        expect(opens).toContain('    needs: supported\n');
        expect(opens).toContain('      issues: write\n');
        expect(opens).toContain('      fail-fast: false\n');
        const given = { PORT: 'port', REPO: 'repo', PACK: 'pack', PROBE: 'probe', NEWEST: 'newest' };
        for (const [name, field] of Object.entries(given))
            expect(opens).toContain(`          ${name}: \${{ matrix.${field} }}\n`);
        expect(() => report('9.3.3', '')).toThrow(/the supported version didn't arrive/);
    });

    it('OOT-31: opens one issue for a newer version, and no second one', () => {
        const title = "Ship of Harkinian 9.3.10 is out, and the pack doesn't read it yet";
        expect(report('9.3.10')).toEqual([title]);
        expect(fs.readFileSync(path.join(dir, 'body'), 'utf8')).toContain('releases/tag/9.3.10');
        expect(fs.readFileSync(path.join(dir, 'body'), 'utf8')).toContain('The Windows zip is a build of its own');
        expect(report('9.3.10')).toEqual([title]);
        expect(report('9.4.0')).toHaveLength(2);
    });

    it.each(['9.3.3', '9.2.3'])('opens none for %s, which is no newer', latest => {
        expect(report(latest)).toEqual([]);
    });

    it('takes the newest of the releases, whichever comes first, and skips a tag that is no version', () => {
        const title = "Ship of Harkinian 9.4.0 is out, and the pack doesn't read it yet";
        expect(report('9.2.9\nnightly\n9.4.0\n9.9.9 $(id)\n9.3.3')).toEqual([title]);
    });

    it.each(['', '9.4.0 $(id)', 'nightly'])('fails, opening nothing, when no tag is a version: "%s"', latest => {
        expect(() => report(latest)).toThrow(/no release is named like a version/);
        expect(fs.readFileSync(path.join(dir, 'titles'), 'utf8')).toBe('Another issue\n');
    });

    it('opens nothing when GitHub can’t list the issues', () => {
        fs.writeFileSync(path.join(dir, 'latest'), '9.4.0\n');
        fs.rmSync(path.join(dir, 'titles'));
        expect(() => run(scripts[1], { ...PORTS[0]?.env, NEWEST: '9.3.3' })).toThrow();
        expect(fs.existsSync(path.join(dir, 'body'))).toBe(false);
    });
});
