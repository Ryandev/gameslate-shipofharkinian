import path from 'node:path';
import type { SpoilerLevel } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { drawnSideQuests, goesTo, mentions, sideQuests, wordsOf } from '../../zelda/side-row-checks.js';
import { holding, SIDE_QUEST_STATES } from '../fixtures/side-quests.js';
import pack from '../pack.js';
import { TRADE_SEQUENCE } from './items.js';

const catalogue = pack.catalogue;
const manifestPath = path.resolve(import.meta.dirname, '../../registry/games/ship-of-harkinian/manifest.json');

/* a list of a hundred spiders: each has its own row and mark under Lists */
const NO_ONE_PLACE = /^skulltula_house_/;

describe('OOT-170: a side quest’s Show on map', () => {
    it.each(SIDE_QUEST_STATES.map(([quest, when, state, goes]) => [quest, when, state, goes] as const))('%s, %s', (quest, _when, state, goes) => {
        expect(goesTo(catalogue, quest, holding(state))).toBe(goes);
    });

    it('is on every side quest but those with no one place, and each is in the table above', () => {
        const rows = sideQuests(catalogue);
        expect(rows.filter(m => !m.pins).map(m => m.id).filter(id => !NO_ONE_PLACE.test(id))).toEqual([]);
        const tabled = new Set(SIDE_QUEST_STATES.map(([quest]) => quest));
        expect(rows.filter(m => m.pins).map(m => m.id).filter(id => !tabled.has(id))).toEqual([]);
    });

    it('has a state in the table for every pin of every quest', () => {
        const went = new Set(SIDE_QUEST_STATES.map(([quest, , , goes]) => `${quest} ${goes ?? ''}`));
        const never = sideQuests(catalogue).flatMap(m =>
            (m.pins ?? []).map(p => `${m.id} ${p.locationId}/${p.pinId}`).filter(pin => !went.has(pin)),
        );
        expect(never).toEqual([]);
    });

    it('sends each trade’s thing to someone, never to the next one’s', () => {
        const trades = TRADE_SEQUENCE.map(t =>
            goesTo(catalogue, 'biggoron_trade', holding({ has: ['master_sword', t.id], events: [0x14], adult: true })),
        );
        expect(trades).not.toContain(undefined);
    });
});

/* the states a level leaves without a button though there is somewhere to go: the row's own words are kept back,
 * and it is a "?" till it is pressed */
const keptAt = (level: SpoilerLevel): string[] =>
    SIDE_QUEST_STATES.flatMap(([quest, when, h, goes]) => {
        const state = holding(h);
        const drawn = drawnSideQuests({ catalogue, state, level, manifestPath }).includes(quest);
        return goes === undefined || drawn ? [] : [`${quest}: ${when}`];
    });

const NAMED_FOR_A_THING_NOT_HELD: string[] = [
    'biggoron_trade: grown, nothing in hand',
    'biggoron_trade: the egg',
    'epona: no song, her father away',
    'epona: no song, her father awake but not home',
    'epona: no song, her father home',
    'gerudo_training: none freed',
    'gerudo_training: one freed',
    'gerudo_training: the second freed first',
    'gerudo_training: two freed',
    'gerudo_training: one left',
    'gerudo_training: things moved, the card and none freed',
    'fire_arrows_quest: grown',
    'diving_scale: no scale',
    'diving_scale: no scale, grown',
    'diving_scale: things moved, a scale and the game not won',
    'song_sun_quest: not learned',
    'song_storms_quest: grown',
    'spell_dins_fire: one met',
    'spell_farores_wind: one met',
    'spell_nayrus_love: grown',
];

describe('OOT-173: the side quests a spoiler level leaves without a button', () => {
    it('Everything: none', () => expect(keptAt('all')).toEqual([]));
    it.each(['left', 'found'] as const)('%s: those whose own title names what isn’t held yet', level =>
        expect(keptAt(level)).toEqual(NAMED_FOR_A_THING_NOT_HELD));
});

/* what a row calls someone or somewhere the Map has a name for */
const DESCRIBED_AS: Readonly<Record<string, string>> = {
    Talon: 'the man napping',
    'Sunrise Spot': 'the rising sun',
};

describe('OOT-174: what Show on map shows is in the row’s own words', () => {
    it.each(SIDE_QUEST_STATES.filter(([, , , goes]) => goes !== undefined).map(([quest, when, , , whom]) => [quest, when, whom] as const))(
        '%s, %s: %s',
        (quest, _when, whom) => {
            const row = catalogue.missions.find(m => m.id === quest);
            if (!row) throw new Error(`no mission ${quest}`);
            expect([wordsOf(row), mentions(wordsOf(row), whom ?? '', DESCRIBED_AS)]).toEqual([wordsOf(row), true]);
        },
    );
});
