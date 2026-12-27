import type { GameState, ReferenceEntry } from '@gameslate/sdk';
import {
    GameManifestSchema,
    createEvaluationContext,
    findNextStep,
    getReferenceEntryStatus,
    getStepStatus,
} from '@gameslate/sdk';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GUIDE_REFERENCE, ITEM_GUIDE } from './catalogue/guide-reference.js';
import { walkthrough } from './catalogue/walkthrough.js';
import { saveBefore } from './fixtures/story.js';
import { catalogue } from './pack.js';
import { FINISHED_SET, finishedBytes } from '../zelda/live.js';
import { keptBackWaysOut, placesNamedBy } from '../zelda/named-ways.js';

/* an adult in the Water Temple: the child era, Forest and Fire behind them, the shield burnt, items upgraded */
const adult: GameState = {
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 0 },
    locationId: 'water_temple',
    position: null,
    inventory: [
        'kokiri_sword',
        'slingshot',
        'boomerang',
        'bombs',
        'bottle',
        'ocarina_time',
        'longshot',
        'silver_gauntlets',
        'golden_scale',
        'song_lullaby',
        'song_saria',
        'kokiri_emerald',
        'goron_ruby',
        'zora_sapphire',
        'master_sword',
        'song_time',
        'medallion_light',
        'song_minuet',
        'fairy_bow',
        'medallion_forest',
        'goron_tunic',
        'song_bolero',
        'megaton_hammer',
        'medallion_fire',
        'iron_boots',
        'zora_tunic',
    ],
    objectives: {},
    flags: {
        showed_mido: true,
        deku_tree_clear: true,
        zeldas_letter_obtained: true,
        dodongo_opened: true,
        dodongo_clear: true,
        king_zora_moved: true,
        jabu_clear: true,
    },
    counters: {},
};
const ctx = createEvaluationContext(catalogue, adult);

function step(chapterId: string, stepId: string) {
    const found = walkthrough.chapters
        .find(c => c.id === chapterId)
        ?.steps.find(s => s.id === stepId);
    if (!found) throw new Error(`no step ${chapterId}/${stepId}`);
    return found;
}

function entry(id: string): ReferenceEntry {
    const found = [...ITEM_GUIDE, ...GUIDE_REFERENCE.flatMap(s => s.entries)].find(e => e.id === id);
    if (!found) throw new Error(`no reference entry ${id}`);
    return found;
}

describe('the OoT guide on an adult save', () => {
    it.each([
        ['kokiri_forest', 'deku_shield'],
        ['hyrule_castle', 'fairy_ocarina'],
        ['death_mountain', 'gorons_bracelet'],
    ])('counts %s/%s done though the save shows only what replaced it', (chapter, id) => {
        expect(getStepStatus(step(chapter, id), adult, ctx)).toBe('done');
    });

    it.each(['ocarina_fairy', 'hookshot', 'gorons_bracelet', 'silver_scale'])(
        'says the player has %s when they hold its upgrade',
        id => {
            expect(getReferenceEntryStatus(entry(id), adult, ctx)).toBe('done');
        },
    );

    it('goes back for the Shadow Temple when the Spirit Temple came first', () => {
        const spiritFirst: GameState = {
            ...adult,
            inventory: [
                ...(adult.inventory ?? []),
                'medallion_water',
                'gerudo_card',
                'song_requiem',
                'mirror_shield',
                'medallion_spirit',
            ],
        };
        const next = findNextStep(walkthrough, spiritFirst, createEvaluationContext(catalogue, spiritFirst));
        expect([next?.chapter.id, next?.step.id]).toEqual(['shadow_temple', 'nocturne']);
    });

    it('points at Morpha: the first open step in the first chapter not behind the player', () => {
        const next = findNextStep(walkthrough, adult, ctx);
        expect([next?.chapter.id, next?.step.id]).toEqual(['water_temple', 'morpha']);
    });

    /* a pin is looked up on the map of the step's location: the chapter's, unless the step says */
    it.each([
        ['deku_tree', 'slingshot', 'deku_tree'],
        ['dodongos_cavern', 'bomb_bag', 'dodongos_cavern'],
        ['jabu_jabu', 'boomerang', 'jabu_jabu'],
    ])('looks for %s/%s on the %s map', (chapterId, stepId, scene) => {
        const chapter = walkthrough.chapters.find(c => c.id === chapterId);
        expect(step(chapterId, stepId).locationId ?? chapter?.locationId).toBe(scene);
    });
});

describe("the OoT guide in Ganon's Castle", () => {
    const endGame = (trials: Record<string, boolean>): GameState => ({
        ...adult,
        locationId: 'inside_ganons_castle',
        inventory: [
            ...(adult.inventory ?? []),
            'medallion_water',
            'medallion_shadow',
            'medallion_spirit',
            'light_arrows',
            'fire_arrows',
            'mirror_shield',
            'lens_of_truth',
            'hover_boots',
        ],
        flags: { ...adult.flags, ...trials },
        flagSets: { ...adult.flagSets, [FINISHED_SET]: finishedBytes(false) },
    });
    /* the tower's boss key is beyond the barrier: no save holds it with a trial to do */
    const BARRIER_UP = { ganons_tower_barrier_dispelled: false, ganons_tower_boss_key: false };
    const nextIn = (state: GameState) => {
        const next = findNextStep(walkthrough, state, createEvaluationContext(catalogue, state));
        return [next?.chapter.id, next?.step.id];
    };

    it('points at the first trial the save has not cleared', () => {
        const state = endGame({ forest_trial_clear: true, water_trial_clear: true, spirit_trial_clear: false, ...BARRIER_UP });
        expect(nextIn(state)).toEqual(['ganons_castle', 'spirit_trial']);
    });

    it('points at the Light trial once only it is left', () => {
        const state = endGame({
            forest_trial_clear: true,
            water_trial_clear: true,
            spirit_trial_clear: true,
            shadow_trial_clear: true,
            fire_trial_clear: true,
            light_trial_clear: false,
            ...BARRIER_UP,
        });
        expect(nextIn(state)).toEqual(['ganons_castle', 'light_trial']);
    });

    it('offers Ganondorf once the tower is climbed', () => {
        const state = endGame({ ganons_tower_barrier_dispelled: true, ganons_tower_boss_key: true });
        expect(nextIn(state)).toEqual(['ganons_castle', 'ganondorf']);
    });

    it('OOT-04, OOT-55: ticks off each Great Fairy from the save: the meter, its second half, double defense', () => {
        const status = (id: string, flags: Record<string, boolean>) =>
            getReferenceEntryStatus(entry(id), endGame(flags), ctx);
        for (const [id, flag] of [
            ['great_fairy_magic', 'magic_acquired'],
            ['great_fairy_double_magic', 'double_magic'],
            ['great_fairy_defense', 'double_defense'],
        ] as const) {
            expect(status(id, { [flag]: true })).toBe('done');
            expect(status(id, { [flag]: false })).not.toBe('done');
        }
    });

    it('OOT-56: goes on to the tower with every trial done, whatever was left undone by choice', () => {
        const trials = ['forest', 'water', 'spirit', 'shadow', 'fire', 'light'];
        const state = endGame({
            ...Object.fromEntries(trials.map(t => [`${t}_trial_clear`, true])),
            ganons_tower_barrier_dispelled: true,
            double_defense: false,
            ganons_tower_boss_key: false,
        });
        expect(nextIn(state)).toEqual(['ganons_castle', 'tower']);
        const steps = walkthrough.chapters.flatMap(c => c.steps);
        expect(steps.filter(s => /optional/i.test(`${s.title} ${s.text}`)).map(s => s.id)).toEqual([]);
    });
});

describe('the guide’s places', () => {
    const manifest = GameManifestSchema.parse(
        JSON.parse(
            fs.readFileSync(
                path.resolve(__dirname, '../registry/games/ship-of-harkinian/manifest.json'),
                'utf8',
            ),
        ),
    );
    const named = [
        ...walkthrough.chapters.flatMap(c => [c.locationId, ...c.steps.map(s => s.locationId)]),
        ...[...ITEM_GUIDE, ...GUIDE_REFERENCE.flatMap(s => s.entries)].map(e => e.locationId),
    ].filter(id => id !== undefined);

    it.each([...new Set(named)])('%s is a location in the registry', id => {
        expect(Object.keys(manifest.locations)).toContain(id);
    });
});

describe('OOT-104: the Map names a way out to a place the open step names', () => {
    const REGISTRY = path.resolve(__dirname, '../registry/games/ship-of-harkinian/manifest.json');
    const steps = walkthrough.chapters.flatMap(c => c.steps);

    it.each(steps.map(s => s.id))('%s', id => {
        const state = saveBefore(id);
        const next = findNextStep(walkthrough, state, createEvaluationContext(catalogue, state))?.step;
        expect(next?.id).toBe(id);
        expect(keptBackWaysOut({ catalogue, state, manifestPath: REGISTRY, step: next ?? { title: '', text: '' } })).toEqual([]);
    });

    it('has places to name, and names none before its step', () => {
        const named = steps.filter(s => placesNamedBy(REGISTRY, s).length > 0);
        expect(named.length).toBeGreaterThan(8);
        const state = saveBefore('kokiri_sword');
        const kept = named.flatMap(step => keptBackWaysOut({ catalogue, state, manifestPath: REGISTRY, step }));
        expect(kept).toContain('left: Lake Hylia');
    });
});

/* the steps with nothing to point at, and why */
const NO_PIN: Record<string, string> = {
    web_drop: 'a web in the floor, which has no pin',
    lullaby: 'Impa comes to Link, by herself',
    skull_eyes: 'two gaps in a bridge, which have no pin',
    goron_tunic: 'the last Goron in the city rolls round it',
    escape: 'a run down the whole tower behind Zelda',
};

describe('OOT-133: a step names what the player goes to', () => {
    const steps = walkthrough.chapters.flatMap(chapter => chapter.steps.map(s => ({ chapter, step: s })));

    it('every step names a pin, but for those that are not one place', () =>
        expect(steps.filter(s => !s.step.pinId).map(s => s.step.id)).toEqual(Object.keys(NO_PIN)));

    it.each([
        /* the song's scene plays on walking in from the field (z_demo.c) */
        ['nocturne', 'hyrule_field', 'ex_2'],
        /* and the Requiem's on coming back out of the temple */
        ['requiem', 'desert_colossus', 'ex_2'],
        ['malon_egg', 'hyrule_castle', 'act_r0_14'],
        ['into_grounds', 'hyrule_castle', 'act_r0_4'],
        ['shadow_trial', 'inside_ganons_castle', 'trial_shadow'],
    ])('%s is at %s', (id, place, pin) => {
        const hit = steps.find(s => s.step.id === id);
        expect([hit?.step.locationId ?? hit?.chapter.locationId, hit?.step.pinId]).toEqual([place, pin]);
    });
});

describe('OOT-175: the way into the Water Temple', () => {
    const step = walkthrough.chapters.flatMap(c => c.steps).find(s => s.id === 'water_level');
    const status = (state: GameState) => step && getStepStatus(step, state, createEvaluationContext(catalogue, state));
    /* the Water Temple's first room, in the save's own record of rooms entered */
    const beenIn = Array.from({ length: 404 }, (_, i) => (i === 5 * 4 ? 1 : 0));

    it.each([
        ['at the lake, never in it', 'lake_hylia', Array<number>(404).fill(0), 'not_done'],
        ['in it', 'water_temple', beenIn, 'done'],
        ['out of it again', 'lake_hylia', beenIn, 'done'],
    ])('%s', (_, locationId, rooms, expected) => expect(status({ ...adult, inventory: ['iron_boots', 'zora_tunic'], locationId, flagSets: { ...adult.flagSets, rooms } })).toBe(expected));
});
