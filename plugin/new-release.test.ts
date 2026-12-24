import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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

const GH = `#!/bin/bash
case "$*" in
  "api repos/HarbourMasters/Shipwright/releases?per_page=30 --jq .[] | select(.draft or .prerelease | not) | .tag_name") cat "$FAKE/latest" ;;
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

const run = (script: string | undefined, env: Record<string, string> = {}) =>
    execFileSync('bash', ['-c', script ?? 'exit 9'], {
        cwd: ROOT,
        env: { PATH: `${dir}:${process.env['PATH'] ?? ''}`, FAKE: dir, GITHUB_OUTPUT: path.join(dir, 'out'), ...env },
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf8',
    });

function report(latest: string, newest = '9.3.3'): string[] {
    fs.writeFileSync(path.join(dir, 'latest'), `${latest}\n`);
    run(scripts[1], { NEWEST: newest });
    return fs.readFileSync(path.join(dir, 'titles'), 'utf8').trim().split('\n').slice(1);
}

describe('the check for a new Ship of Harkinian (OOT-31)', () => {
    it('reads the newest supported version from the offsets table', () => {
        expect(scripts).toHaveLength(2);
        run(scripts[0]);
        const versions = [...SOH_BUILDS.values()].map(b => b.version);
        const newest = versions.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1);
        expect(fs.readFileSync(path.join(dir, 'out'), 'utf8')).toBe(`version=${newest}\n`);
    });

    it('OOT-31: runs every day by itself, hands the version from one job to the next, and may open an issue', () => {
        expect(workflow).toMatch(/^on:\n {2}schedule:\n {4}- cron: '\d+ \d+ \* \* \*'$/m);
        const [supported = '', opens = ''] = workflow.split(/^ {2}report:$/m);
        expect(supported).toContain('      newest: ${{ steps.newest.outputs.version }}\n');
        expect(supported).toContain('      - id: newest\n');
        expect(opens).toContain('    needs: supported\n');
        expect(opens).toContain('      issues: write\n');
        expect(opens).toContain('          NEWEST: ${{ needs.supported.outputs.newest }}\n');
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
        expect(() => run(scripts[1], { NEWEST: '9.3.3' })).toThrow();
        expect(fs.existsSync(path.join(dir, 'body'))).toBe(false);
    });
});
