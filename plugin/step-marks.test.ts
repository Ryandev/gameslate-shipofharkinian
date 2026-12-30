import type { ZeldaGame } from './zelda/tools/icons.js';
import { describe, expect, it } from 'vitest';
import mmPack from './2ship2harkinian/pack.js';
import sohPack from './ship-of-harkinian/pack.js';
import { MM_ALSO_MEANT, MM_STEPS_INSIDE } from './zelda/tools/map/mm-step-pins.js';
import { OOT_ALSO_MEANT, OOT_STEPS_INSIDE } from './zelda/tools/map/oot-step-pins.js';
import { PAST_THE_DOOR } from './testing/step-marks.js';

/* what the maps themselves mark is held in `archive.test.ts`, on the player's own files; this runs without them */
const GAMES: Readonly<Record<ZeldaGame, typeof sohPack>> = { oot: sohPack, mm: mmPack };
const stepsOf = (game: ZeldaGame) =>
    (GAMES[game].catalogue.walkthrough?.chapters ?? []).flatMap(c =>
        c.steps.map(s => ({ id: s.id, at: s.locationId ?? c.locationId, pinId: s.pinId })),
    );
/* a way out's pin, or the emblem that is one */
const isWayOut = (pinId: string | undefined) => /^ex_|^tower_turns$/.test(pinId ?? '');

describe.each([
    ['OOT-208', 'oot', 24],
    ['MM-215', 'mm', 22],
] as const)('%s: a step that sends Link through a door says what is marked past it', (_id, game, count) => {
    it(`every such step of ${game}, and no other`, () => {
        const through = stepsOf(game).filter(s => isWayOut(s.pinId));
        expect(through).toHaveLength(count);
        expect(Object.keys(PAST_THE_DOOR[game]).sort()).toEqual(through.map(s => s.id).sort());
    });

    it('a mark stands for a pin some step names', () => {
        const named = new Set(stepsOf(game).map(s => `${s.at} ${s.pinId}`));
        const [also, inside] = game === 'oot' ? [OOT_ALSO_MEANT, OOT_STEPS_INSIDE] : [MM_ALSO_MEANT, MM_STEPS_INSIDE];
        const goals = [...Object.values(also).flatMap(pins => Object.values(pins)), ...inside.map(s => s.goal)];
        expect(goals.length).toBeGreaterThan(2);
        expect(goals.map(g => `${g.locationId} ${g.pinId}`).filter(g => !named.has(g))).toEqual([]);
    });
});
