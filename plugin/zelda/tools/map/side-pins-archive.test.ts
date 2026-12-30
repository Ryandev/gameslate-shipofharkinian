import path from 'node:path';
import type { CatalogueMission, GameState, KnownGoalPins, MapLandmark, RowPin, SpoilerLevel } from '@mabelguide/sdk';
import { evaluate, isPinHidden, rowPinProblems, worldToMapPoint } from '@mabelguide/sdk';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { MM_BOMBER_SCHEDULE } from '../../../2ship2harkinian/data/bombers.js';
import { EVERYONE_MET, momentOf, NOTEBOOK_TIMES, SIDE_QUEST_STATES as MM_STATES } from '../../../2ship2harkinian/fixtures/side-quests.js';
import mmPack from '../../../2ship2harkinian/pack.js';
import { NOTEBOOK_PINS } from '../../../2ship2harkinian/side-pins.js';
import { holding, SIDE_QUEST_STATES as OOT_STATES } from '../../../ship-of-harkinian/fixtures/side-quests.js';
import ootPack from '../../../ship-of-harkinian/pack.js';
import { drawnSideQuests, isTicked, keptBackAt, sideQuests } from '../../side-row-checks.js';
import { MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import type { ZeldaGame } from '../icons.js';
import { VIEW_H, VIEW_W } from './affine.js';
import { ARCHIVES, closeArchives, openArchive } from './archive-files.js';
import { buildLocationMap } from './location.js';
import { readSceneData, type SceneData } from './scene-data.js';

/* the first test of each game builds its maps; not a time budget */
vi.setConfig({ testTimeout: 300_000 });

/*
 * Every pin a side quest's row or a Notebook event goes to, on the maps built from the player's own archives (local
 * tier: ZELDA_OOT_O2R, ZELDA_MM_O2R). A pin that no map has leaves only the place's name in words.
 */

afterAll(closeArchives);

interface Built {
    data: SceneData;
    pins: MapLandmark[];
    /** pins that are off the picture */
    off: string[];
}
const games: Partial<Record<ZeldaGame, Map<string, Built>>> = {};

function mapsOf(game: ZeldaGame, wanted: ReadonlySet<string>): Map<string, Built> {
    const ready = games[game];
    if (ready) return ready;
    const file = ARCHIVES[game];
    if (!file) throw new Error(`no archive for ${game}`);
    const base = openArchive(file);
    const out = new Map<string, Built>();
    for (const spec of game === 'oot' ? OOT_SCENES : MM_SCENES) {
        if (!wanted.has(spec.id)) continue;
        const data = readSceneData(base, game, spec.scene);
        const layers = data && buildLocationMap(game, spec, data)?.location.map?.layers;
        if (!data || !layers) throw new Error(`no map of ${spec.id}`);
        out.set(spec.id, {
            data,
            pins: layers.flatMap(l => l.landmarks.filter(p => p.kind !== 'calibration')),
            off: layers.flatMap(l =>
                l.landmarks
                    .filter(({ world: [x, y, z] }) => {
                        const { u, v } = worldToMapPoint(l, { x, y, z, headingDeg: 0 });
                        return u < 0 || u > VIEW_W || v < 0 || v > VIEW_H;
                    })
                    .map(p => p.id),
            ),
        });
    }
    games[game] = out;
    return out;
}

const rowsOf = (missions: readonly CatalogueMission[]) => missions.flatMap(m => (m.pins ? [{ where: m.id, pins: m.pins }] : []));
const OOT_ROWS = rowsOf(sideQuests(ootPack.catalogue));
const MM_ROWS = [
    ...rowsOf(sideQuests(mmPack.catalogue)),
    ...Object.entries(NOTEBOOK_PINS).map(([where, pins]) => ({ where, pins })),
];
const placesIn = (rows: ReadonlyArray<{ pins: readonly RowPin[] }>) => new Set(rows.flatMap(r => r.pins.map(p => p.locationId)));
const pinIds = (maps: Map<string, Built>): KnownGoalPins[] =>
    [...maps].map(([locationId, { pins }]) => ({ locationId, pinIds: pins.map(p => p.id) }));

/** The states whose pin isn't whom the quest needs then. */
const wrongName = (maps: Map<string, Built>, states: ReadonlyArray<{ of: string; goes?: string; whom?: string }>): string[] =>
    states.flatMap(({ of, goes, whom }) => {
        if (goes === undefined) return [];
        const [place = '', pinId = ''] = goes.split('/');
        const label = maps.get(place)?.pins.find(p => p.id === pinId)?.label;
        return whom !== undefined && (label === whom || label?.startsWith(`${whom} (`)) ? [] : [`${of}: ${goes} is ${label ?? 'no pin'}, not ${whom ?? 'said'}`];
    });

/* a fairy's own row says it is one: the route goes to a find's "?" and never names it (core #745) */
const SAID_BY_THE_ROW = /^Stray Fairy/;

/** What the button's pin says and shows that the player hasn't met, at each level. */
function tooSoon(p: {
    maps: Map<string, Built>;
    pack: typeof ootPack;
    gameId: string;
    state: GameState;
    goes: string;
    levels: readonly SpoilerLevel[];
}): string[] {
    const { maps, state, goes } = p;
    const [place = '', pinId = ''] = goes.split('/');
    const pin = maps.get(place)?.pins.find(x => x.id === pinId);
    if (!pin) return [`${goes}: no pin`];
    const manifestPath = path.resolve(import.meta.dirname, `../../../registry/games/${p.gameId}/manifest.json`);
    const { catalogue } = p.pack;
    return [
        ...(isPinHidden(pin, catalogue.pinRules ?? [], state) ? [`${goes}: hidden`] : []),
        ...p.levels
            .filter(
                level =>
                    keptBackAt({ catalogue, state, level, manifestPath })(pin.label) ||
                    (level !== 'all' && pin.revealWhen !== undefined && evaluate(pin.revealWhen, state) !== 'met') ||
                    /* a find not made yet is a "?" on the Map */
                    (level !== 'all' &&
                        pin.collectedBy !== undefined &&
                        !SAID_BY_THE_ROW.test(pin.label) &&
                        evaluate(pin.collectedBy, state) !== 'met'),
            )
            .map(level => `${goes} at ${level}: "${pin.label}"`),
    ];
}

/** The states whose pin the Map draws as done, on the pin's own map, on each save as it is and with everything else done that a mark there could be ticked by. */
const ticked = (
    maps: Map<string, Built>,
    pack: typeof ootPack,
    states: ReadonlyArray<{ of: string; state: GameState; goes: string | undefined }>,
): string[] =>
    states.flatMap(({ of, state, goes }) => {
        if (goes === undefined) return [];
        const [place = '', pinId = ''] = goes.split('/');
        const pin = maps.get(place)?.pins.find(p => p.id === pinId);
        if (!pin) return [`${of}: no ${goes}`];
        /* but not another kind of file: the marks of where things were made never tick there */
        const flags = Object.fromEntries(Object.entries(state.flags ?? {}).map(([f, on]) => [f, f === 'things_moved' ? on : true]));
        const owls = Array<number>(8).fill(0xff);
        const later = { ...state, flags, flagSets: { ...state.flagSets, owls } };
        return [state, later].some(s => isTicked(pack.catalogue, pin, { ...s, locationId: place })) ? [`${of}: ${goes} is ticked`] : [];
    });

const LEVELS: readonly SpoilerLevel[] = ['found', 'left', 'all'];
/* a row's button is drawn only where its own words are */
const drawnAt = (pack: typeof ootPack, gameId: string, quest: string, state: GameState) => {
    const manifestPath = path.resolve(import.meta.dirname, `../../../registry/games/${gameId}/manifest.json`);
    return LEVELS.filter(level => drawnSideQuests({ catalogue: pack.catalogue, state, level, manifestPath }).includes(quest));
};

describe.skipIf(!ARCHIVES.oot)('Ocarina’s side quests on the built maps', () => {
    const maps = () => mapsOf('oot', placesIn(OOT_ROWS));

    it('OOT-170: every pin a row names is on its place’s map, and on the picture', () => {
        expect(rowPinProblems(OOT_ROWS, pinIds(maps()))).toEqual([]);
        const off = OOT_ROWS.flatMap(r => r.pins.filter(p => maps().get(p.locationId)?.off.includes(p.pinId)).map(p => p.pinId));
        expect(off).toEqual([]);
    });

    it('OOT-170: each part’s pin is the person or place it needs, by name', () =>
        expect(wrongName(maps(), OOT_STATES.map(([quest, when, , goes, whom]) => ({ of: `${quest}, ${when}`, goes, whom })))).toEqual([]));

    it('OOT-172: no pin a row sends the player to is one the Map ticks as done', () =>
        expect(ticked(maps(), ootPack, OOT_STATES.map(([quest, when, h, goes]) => ({ of: `${quest}, ${when}`, state: holding(h), goes })))).toEqual([]));

    it('OOT-172: no pin a row sends the player to is hidden, a “?” or names what a level keeps back', () => {
        const wrong = OOT_STATES.flatMap(([quest, when, h, goes]) => {
            const state = holding(h);
            if (goes === undefined) return [];
            const levels = drawnAt(ootPack, 'ship-of-harkinian', quest, state);
            return tooSoon({ maps: maps(), pack: ootPack, gameId: 'ship-of-harkinian', state, goes, levels }).map(w => `${quest}, ${when}: ${w}`);
        });
        expect(wrong).toEqual([]);
    });
});

/* the half days an actor is listed for, day 1, night 1, day 2 …: seven bits of its x turn and seven of its z, the
 * first two for the day before the first (Actor_GetHalfDaysBit in zeldaret/mm) */
const HALF_DAYS = [0x80, 0x40, 0x20, 0x10, 0x08, 0x04];
const ALWAYS = 0;
const halfDaysOf = ({ rotX, rotZ }: { rotX: number; rotZ: number }) => ((rotX & 7) << 7) | (rotZ & 0x7f);

describe.skipIf(!ARCHIVES.mm)('Majora’s Mask’s Notebook and side quests on the built maps', () => {
    const maps = () => mapsOf('mm', placesIn(MM_ROWS));

    it('MM-180: every pin a row or an event names is on its place’s map, and on the picture', () => {
        expect(rowPinProblems(MM_ROWS, pinIds(maps()))).toEqual([]);
        const off = MM_ROWS.flatMap(r => r.pins.filter(p => maps().get(p.locationId)?.off.includes(p.pinId)).map(p => p.pinId));
        expect(off).toEqual([]);
    });

    it('MM-180: each part’s pin is the person or place it needs, by name', () => {
        const rows = MM_STATES.map(([quest, when, , goes, whom]) => ({ of: `${quest}, ${when}`, goes, whom }));
        const events = NOTEBOOK_TIMES.map(([event, { at = [] }, goes, whom]) => ({ of: `${event}, ${at.join(' ')}`, goes, whom }));
        expect(wrongName(maps(), [...rows, ...events])).toEqual([]);
    });

    it('MM-182: no pin a row or an event sends the player to is one the Map ticks as done', () => {
        const rows = MM_STATES.map(([quest, when, moment, goes]) => ({ of: `${quest}, ${when}`, state: momentOf(moment), goes }));
        const events = NOTEBOOK_TIMES.map(([event, moment, goes]) => ({ of: event, state: momentOf(moment), goes }));
        expect(ticked(maps(), mmPack, [...rows, ...events])).toEqual([]);
    });

    it('MM-182: no pin a row sends the player to is hidden, a “?” or names what a level keeps back', () => {
        const wrong = MM_STATES.flatMap(([quest, when, moment, goes]) => {
            const state = momentOf(moment);
            if (goes === undefined) return [];
            const levels = drawnAt(mmPack, '2ship2harkinian', quest, state);
            return tooSoon({ maps: maps(), pack: mmPack, gameId: '2ship2harkinian', state, goes, levels }).map(w => `${quest}, ${when}: ${w}`);
        });
        expect(wrong).toEqual([]);
    });

    /* the Notebook's entries are drawn at every level, so their pins have to be fit for each */
    it('MM-182: no pin an event sends the player to is hidden, a “?” or names what a level keeps back', () => {
        const wrong = NOTEBOOK_TIMES.flatMap(([event, moment, goes]) => {
            const entry = MM_BOMBER_SCHEDULE.find(e => e.id === event);
            if (!entry) throw new Error(`no event ${event}`);
            const state = momentOf({ ...moment, week: [...EVERYONE_MET, ...(moment.week ?? [])] });
            return tooSoon({ maps: maps(), pack: mmPack, gameId: '2ship2harkinian', state, goes, levels: LEVELS }).map(w => `${event}: ${w}`);
        });
        expect(wrong).toEqual([]);
    });

    it('MM-180: whoever an event points at is listed there for that day or night', () => {
        const away = NOTEBOOK_TIMES.flatMap(([event, { at }, goes]) => {
            const [, place = '', room, index] = /^(.*)\/act_r(\d+)_(\d+)$/.exec(goes) ?? [];
            if (!at || room === undefined) return [];
            const actor = maps().get(place)?.data.actors.get(Number(room))?.[Number(index)];
            if (!actor) return [`${event}: nobody at ${goes}`];
            const [day, hour] = at;
            const bit = HALF_DAYS[(day - 1) * 2 + (hour >= 6 && hour < 18 ? 0 : 1)] ?? 0;
            const listed = halfDaysOf(actor);
            return listed === ALWAYS || (listed & bit) !== 0 ? [] : [`${event}: ${goes} not on ${at.join(' ')} (${listed.toString(16)})`];
        });
        expect(away).toEqual([]);
    });
});
