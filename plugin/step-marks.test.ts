import type { ZeldaGame } from './zelda/tools/icons.js';
import { evaluate } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import mmPack from './2ship2harkinian/pack.js';
import sohPack from './ship-of-harkinian/pack.js';
import { MM_ALSO_MEANT, MM_STEPS_INSIDE } from './zelda/tools/map/mm-step-pins.js';
import { OOT_ALSO_MEANT, OOT_STEPS_INSIDE } from './zelda/tools/map/oot-step-pins.js';
import { saveBefore } from './ship-of-harkinian/fixtures/story.js';
import { ootEventChkInf } from './zelda/live.js';
import { PAST_THE_DOOR, UNRINGED_PEOPLE } from './testing/step-marks.js';

/* what the maps themselves mark is held in `archive.test.ts`, on the player's own files; this runs without them */
const GAMES: Readonly<Record<ZeldaGame, typeof sohPack>> = { oot: sohPack, mm: mmPack };
const stepsOf = (game: ZeldaGame) =>
    (GAMES[game].catalogue.walkthrough?.chapters ?? []).flatMap(c =>
        c.steps.map(s => ({ id: s.id, at: s.locationId ?? c.locationId, pinId: s.pinId })),
    );
/* a way out's pin, or the emblem that is one */
const isWayOut = (pinId: string | undefined) => /^ex_|^tower_turns$/.test(pinId ?? '');

describe('OOT-208: the door of a child’s dungeon boss is behind Link once he is in the lair, before the fight has begun', () => {
    it.each([
        ['basement_web', 'deku_tree_boss', 0x70],
        ['dodongo_mouth', 'dodongos_cavern_boss', 0x71],
        ['jabu_last_switch', 'jabu_jabu_boss', 0x76],
    ])('%s', (id, lair, begun) => {
        const step = sohPack.catalogue.walkthrough?.chapters.flatMap(c => c.steps).find(s => s.id === id);
        const save = saveBefore(id);
        const notBegun = evaluate(ootEventChkInf(begun), save);
        const doneAt = (locationId: string) => step && evaluate(step.done ?? { flag: 'none' }, { ...save, locationId });
        expect([notBegun, doneAt('hyrule_field'), doneAt(lair)]).toEqual(['unmet', 'unmet', 'met']);
    });
});

describe.each([
    ['OOT-208', 'oot', 24],
    ['MM-215', 'mm', 21],
] as const)('%s: a step that sends Link through a door says what is marked past it', (_id, game, count) => {
    it(`every such step of ${game}, and no other`, () => {
        const through = stepsOf(game).filter(s => isWayOut(s.pinId));
        expect(through).toHaveLength(count);
        expect(Object.keys(PAST_THE_DOOR[game]).sort()).toEqual(through.map(s => s.id).sort());
    });

    it('the people who lose the mark in play are listed, each of them and nobody else', () => {
        const also = game === 'oot' ? OOT_ALSO_MEANT : MM_ALSO_MEANT;
        /* a person's pin, which gives way to the live one of its room */
        const people = Object.entries(also).flatMap(([place, pins]) => {
            const ids = Object.keys(pins).filter(id => id.startsWith('act_r'));
            return ids.length > 0 ? [[place, ids.sort()] as const] : [];
        });
        expect(Object.fromEntries(people)).toEqual(UNRINGED_PEOPLE[game]);
    });

    it('a mark stands for a pin some step names', () => {
        const named = new Set(stepsOf(game).map(s => `${s.at} ${s.pinId}`));
        const [also, inside] = game === 'oot' ? [OOT_ALSO_MEANT, OOT_STEPS_INSIDE] : [MM_ALSO_MEANT, MM_STEPS_INSIDE];
        const goals = [...Object.values(also).flatMap(pins => Object.values(pins)), ...inside.map(s => s.goal)];
        expect(goals.length).toBeGreaterThan(2);
        expect(goals.map(g => `${g.locationId} ${g.pinId}`).filter(g => !named.has(g))).toEqual([]);
    });
});
