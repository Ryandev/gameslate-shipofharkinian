import {
    actorLabelToSlug,
    ActorNotesFileSchema,
    evaluate,
    spoilerView,
    type AssetOutput,
    type GameState,
    type SpoilerLevel,
} from '@mabelguide/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { MM_BOSS_LAIRS, mmBossStatus } from '../2ship2harkinian/boss-pins.js';
import assets from '../assets.js';
import { OOT_BOSS_LAIRS, ootBossStatus } from '../ship-of-harkinian/boss-pins.js';
import { MM_ACTOR_OBJECTS, OOT_ACTOR_OBJECTS } from './tools/data/actor-tables.js';
import type { ZeldaGame } from './tools/icons.js';
import { ARCHIVES, archiveInput, closeArchives } from './tools/map/archive-files.js';

afterAll(closeArchives);

interface BossGame {
    game: ZeldaGame;
    id: string;
    /** each boss by its lair, written out here: a boss the list in the code lost is missed by this one */
    bosses: Readonly<Record<string, string>>;
    lairs: Readonly<Record<string, unknown>>;
    tokens: Readonly<Record<string, unknown>>;
    revealOf: (lair: string) => ReturnType<typeof mmBossStatus>['revealWhen'];
}

const GAMES: Array<[criterion: string, BossGame]> = [
    [
        'OOT-130',
        {
            game: 'oot',
            id: 'ship-of-harkinian',
            bosses: {
                deku_tree_boss: 'Queen Gohma',
                dodongos_cavern_boss: 'King Dodongo',
                jabu_jabu_boss: 'Barinade',
                forest_temple_boss: 'Phantom Ganon',
                fire_temple_boss: 'Volvagia',
                water_temple_boss: 'Morpha',
                spirit_temple_boss: 'Twinrova',
                shadow_temple_boss: 'Bongo Bongo',
                ganondorf_boss: 'Ganondorf',
                ganon_boss: 'Ganon',
            },
            lairs: OOT_BOSS_LAIRS,
            tokens: OOT_ACTOR_OBJECTS,
            revealOf: lair => ootBossStatus(lair, { scene: 1, room: 1 }).revealWhen,
        },
    ],
    [
        'MM-133',
        {
            game: 'mm',
            id: '2ship2harkinian',
            bosses: {
                odolwas_lair: 'Odolwa',
                gohts_lair: 'Goht',
                gyorgs_lair: 'Gyorg',
                twinmolds_lair: 'Twinmold',
                majoras_lair: 'Majora',
            },
            lairs: MM_BOSS_LAIRS,
            tokens: MM_ACTOR_OBJECTS,
            revealOf: lair => mmBossStatus(lair).revealWhen,
        },
    ],
];

function extractorOf(id: string) {
    const make = assets.extractors.get(id);
    if (!make) throw new Error(`no extractor for ${id}`);
    return make();
}

function cardsOf(id: string) {
    const [out] = extractorOf(id).buildAsset('foes', []);
    if (out?.kind !== 'notes') throw new Error('no notes built');
    return ActorNotesFileSchema.parse(JSON.parse(out.json)).actors;
}

/* a save that has met nobody */
const NEW_GAME: GameState = {
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 0 },
    locationId: 'elsewhere',
    position: null,
    inventory: [],
    counters: {},
    objectives: {},
    flags: { things_moved: false },
    flagSets: {
        clears: Array<number>(500).fill(0),
        eventChkInf: Array<number>(28).fill(0),
        weekEvents: Array<number>(100).fill(0),
    },
    variant: 'vanilla',
};

/* how much of the 128 px square a picture draws; a speck or a sliver is no picture */
const LEAST_DRAWN = 0.1;
function drawnShare(out: AssetOutput | undefined): number {
    if (out?.kind !== 'image' || !(out.pixels instanceof Uint8Array)) return 0;
    const alphas = out.pixels.filter((_, i) => i % 4 === 3);
    return alphas.filter(a => a > 0).length / alphas.length;
}

/* a figure cut off runs out of its picture; one drawn whole stops short of every edge */
function isCutOff(out: AssetOutput | undefined): boolean {
    if (out?.kind !== 'image' || !(out.pixels instanceof Uint8Array)) throw new Error('no picture');
    const { width, height, pixels } = out;
    const drawn = (x: number, y: number) => (pixels[(y * width + x) * 4 + 3] ?? 0) > 0;
    const across = Array.from({ length: width }, (_, x) => drawn(x, 0) || drawn(x, height - 1));
    const down = Array.from({ length: height }, (_, y) => drawn(0, y) || drawn(width - 1, y));
    return [...across, ...down].includes(true);
}

describe.each(GAMES)('%s, a boss’s card', (criterion, g) => {
    const names = Object.values(g.bosses);

    it(`${criterion}: every boss’s card names the picture the build draws of it`, () => {
        expect(Object.keys(g.bosses).sort()).toEqual(Object.keys(g.lairs).sort());
        const cards = cardsOf(g.id);
        const pictures = names.map(name => [name, cards[actorLabelToSlug(name)]?.picture]);
        expect(pictures).toEqual(names.map(name => [name, actorLabelToSlug(name)]));
        /* the token of that key is an asset of the build */
        expect(names.filter(name => !Object.hasOwn(g.tokens, actorLabelToSlug(name)))).toEqual([]);
    });

    it(`${criterion}: a boss not met yet shows none below "Everything"`, () => {
        const viewAt = (level: SpoilerLevel, lair: string, state: GameState) => {
            const reveal = g.revealOf(lair);
            if (!reveal) throw new Error(`${lair}'s pin has no reveal`);
            return spoilerView(level, { found: 'unmet', safe: evaluate(reveal, state), kind: 'title' });
        };
        /* a card opens only from its pin, and the app draws neither for one held back (its SPOILERS-12) */
        for (const lair of Object.keys(g.bosses)) {
            expect([lair, viewAt('found', lair, NEW_GAME)]).toEqual([lair, 'withheld']);
            expect([lair, viewAt('left', lair, NEW_GAME)]).toEqual([lair, 'masked']);
            expect([lair, viewAt('left', lair, { ...NEW_GAME, locationId: lair })]).toEqual([lair, 'shown']);
        }
        /* nor does Ref's list of them, which names one no sooner (OOT-138, MM-138) */
        const cards = cardsOf(g.id);
        for (const [lair, name] of Object.entries(g.bosses)) {
            const seenWhen = cards[actorLabelToSlug(name)]?.seenWhen;
            if (!seenWhen) throw new Error(`${name} has no gate on the list`);
            const at = (locationId: string) => evaluate(seenWhen, { ...NEW_GAME, locationId });
            expect([name, at('elsewhere'), at(lair)]).toEqual([name, 'unmet', 'met']);
        }
    });

    it.skipIf(!ARCHIVES[g.game])(
        `${criterion}: each is drawn from the archive`,
        () => {
            const inputs = [archiveInput(ARCHIVES[g.game] ?? '')];
            const extractor = extractorOf(g.id);
            const faint = names
                .map(name => ({ name, drawn: drawnShare(extractor.buildAsset(`actor.${actorLabelToSlug(name)}`, inputs)[0]) }))
                .filter(({ drawn }) => drawn < LEAST_DRAWN);
            expect(faint).toEqual([]);
        },
        300_000, // room for a loaded machine, not a budget
    );

    /* a finished temple's picture on Missions; Ganondorf's is from the knees up, as a tall person's is */
    it.skipIf(!ARCHIVES[g.game])(
        `${criterion}: each but Ganondorf is drawn whole`,
        () => {
            const inputs = [archiveInput(ARCHIVES[g.game] ?? '')];
            const extractor = extractorOf(g.id);
            const cut = names.filter(name => isCutOff(extractor.buildAsset(`actor.${actorLabelToSlug(name)}`, inputs)[0]));
            expect(cut).toEqual(names.filter(name => name === 'Ganondorf'));
        },
        300_000, // room for a loaded machine, not a budget
    );
});
