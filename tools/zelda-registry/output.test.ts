import fs from 'node:fs';
import path from 'node:path';
import {
    GameManifestSchema,
    getActiveObjectivesForDifficulty,
    getObjectiveStatus,
    HintGraphSchema,
    isPinCollected,
    objectivesById,
    variantShuffling,
    type GameState,
    type MapLandmark,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import mmPack from '../../plugin/2ship2harkinian/pack.js';
import { decodeTwoShipSnapshot } from '../../plugin/2ship2harkinian/decode.js';
import { decodeSohSnapshot } from '../../plugin/ship-of-harkinian/decode.js';
import { waterTempleSnapshot } from '../../plugin/ship-of-harkinian/fixtures/snapshots.js';
import { MM_OBJECTIVE_ITEMS, OOT_OBJECTIVE_ITEMS } from '../../plugin/zelda/tools/data/objective-items.js';
import { MM_SCENE_IDS } from '../../plugin/2ship2harkinian/ids.js';
import { OOT_SCENE_IDS } from '../../plugin/ship-of-harkinian/ids.js';
import { mmSnapshot } from '../../plugin/2ship2harkinian/fixtures/snapshots.js';
import { MM_SCENES } from '../../plugin/zelda/tools/data/mm-scenes.js';
import { OOT_SCENES } from '../../plugin/zelda/tools/data/oot-scenes.js';
import { roomPins } from '../../plugin/zelda/tools/map/room-pins.js';

/*
 * The committed registry entries (plugin/registry/, written by yarn registry:build), checked as
 * the app will use them. The maps and their pins are built on the player's machine: their checks
 * are in plugin/zelda/tools/map/, on hand-made scenes and (given the archives) on the real ones.
 */

const REGISTRY_DIR = path.resolve(__dirname, '../../plugin/registry');
/* gSaveContext.gameMode on the title screen */
const TITLE = 1;
const readJson = (file: string): unknown =>
    JSON.parse(fs.readFileSync(path.join(REGISTRY_DIR, file), 'utf8'));

const sohManifest = GameManifestSchema.parse(readJson('games/ship-of-harkinian/manifest.json'));
const sohHints = HintGraphSchema.parse(readJson('games/ship-of-harkinian/hints.json'));
const mmManifest = GameManifestSchema.parse(readJson('games/2ship2harkinian/manifest.json'));
const mmHints = HintGraphSchema.parse(readJson('games/2ship2harkinian/hints.json'));

/* the pins the extractor makes for these MM actors in one room (an Owl Statue, a Stray Fairy) */
const mmPins = (actors: Array<{ id: number; params: number }>): MapLandmark[] =>
    roomPins({
        hidesRooms: false,
        game: 'mm',
        sceneKey: 'Z2_21MITURINMAE',
        sceneNum: 0x46,
        actors: new Map([[0, actors.map((a, i) => ({ ...a, x: i * 100, y: 0, z: 0, rotX: 0, rotZ: 0 }))]]),
        otherSetupActors: new Map(),
        rooms: [0],
        inBounds: () => true,
    });

describe('the Zelda registry data', () => {
    it('names a location for 100% of OoT & MM scene IDs, and has every mapped location', () => {
        for (const locId of Object.values(OOT_SCENE_IDS)) {
            expect(sohManifest.locations[locId], `Unmapped OoT scene ${locId}`).toBeDefined();
        }
        for (const locId of Object.values(MM_SCENE_IDS)) {
            expect(mmManifest.locations[locId], `Unmapped MM scene ${locId}`).toBeDefined();
        }
        for (const [manifest, scenes] of [
            [sohManifest, OOT_SCENES],
            [mmManifest, MM_SCENES],
        ] as const) {
            for (const spec of scenes) expect(manifest.locations[spec.id]?.name).toBe(spec.name);
            expect(Object.values(manifest.locations).some(l => l.map)).toBe(false);
        }
    });

    it("marks an activated Owl Statue and a finished temple's Stray Fairies collected", () => {
        const state = decodeTwoShipSnapshot({
            ...mmSnapshot(),
            isFirstCycle: 0,
            day: 2,
            isNight: 0,
            playerForm: 4,
            sceneId: 0x46, // Woodfall
            questItems: (1 << 12) | (1 << 13) | (1 << 15),
            owlActivationFlags: (1 << 4) | (1 << 6) | (1 << 7), // Clock Town, Woodfall, Southern Swamp
            dungeonFairies: [15, 7, 3, 0], // 15/15 Woodfall Stray Fairies
        });
        const rules = mmPack.catalogue.pinRules ?? [];
        const [owl, fairy] = mmPins([
            { id: 0x0223, params: 0 },
            { id: 0x01b0, params: 0 },
        ]);
        if (owl?.label !== 'Owl Statue' || fairy?.label !== 'Stray Fairy') {
            throw new Error('an Owl Statue and a Stray Fairy pin');
        }
        expect(isPinCollected(owl, rules, state)).toBe(true);
        expect(isPinCollected(fairy, rules, { ...state, locationId: 'woodfall_temple' })).toBe(
            true,
        );
        const woodfallOwlUnset = decodeTwoShipSnapshot({
            ...mmSnapshot(),
            sceneId: 0x46,
            owlActivationFlags: (1 << 4) | (1 << 7),
        });
        expect(isPinCollected(owl, rules, woodfallOwlUnset)).toBe(false);
    });

    it('resolves sub-goals from live inventory while keeping the boss goal active', () => {
        const state = decodeTwoShipSnapshot({ ...mmSnapshot(), day: 2, isNight: 0 });
        const dpGoals = getActiveObjectivesForDifficulty(mmManifest, 'deku_palace', 'day_2');
        expect(dpGoals.length).toBe(2);
        const [sonataGoal, bossGoal] = dpGoals;
        if (!sonataGoal || !bossGoal) throw new Error('no Deku Palace goals');
        if (!state.inventory) throw new Error('an in-play snapshot reads the inventory');
        const withSonata = { ...state, inventory: [...state.inventory, 'song_sonata'] };
        const shuffled = (s: GameState) => variantShuffling(s, mmPack.catalogue) !== 'plain';
        /* a randomizer save (unsupported) decodes to an undeclared variant */
        const unknownSave = { ...withSonata, variant: decodeTwoShipSnapshot({ ...mmSnapshot(), saveType: 1 }).variant };
        expect(getObjectiveStatus(sonataGoal, withSonata, shuffled(withSonata))).toBe('complete');
        expect(getObjectiveStatus(bossGoal, withSonata, shuffled(withSonata))).toBe('incomplete');
        /* on an unknown variant the song proves nothing: holding it, or not
         * (sdk 0.3.36: unknown, shown "Not tracked") */
        expect(getObjectiveStatus(sonataGoal, unknownSave, shuffled(unknownSave))).toBe('unknown');
        expect(
            getObjectiveStatus(sonataGoal, { ...unknownSave, inventory: state.inventory }, true),
        ).toBe('unknown');
    });

    /* The decoders report no objectives: the registry's completedByItems decide the stones,
     * medallions, Ocarina and Remains, and on the title (no save read) they can't be known. */
    it.each([
        [
            'Ocarina of Time',
            sohManifest,
            OOT_OBJECTIVE_ITEMS,
            decodeSohSnapshot({ ...waterTempleSnapshot(), gameMode: TITLE }),
            decodeSohSnapshot(waterTempleSnapshot()),
        ],
        [
            "Majora's Mask",
            mmManifest,
            MM_OBJECTIVE_ITEMS,
            decodeTwoShipSnapshot({ ...mmSnapshot(), gameMode: TITLE }),
            decodeTwoShipSnapshot(mmSnapshot()),
        ],
    ] as const)(
        '%s: item objectives read unknown on the title, and follow the item in play',
        (_, manifest, table, title, inPlay) => {
            const objectives = objectivesById(manifest);
            for (const [id, item] of Object.entries(table)) {
                const meta = objectives.get(id);
                if (!meta) throw new Error(`no objective ${id}`);
                expect(getObjectiveStatus(meta, title, false), id).toBe('unknown');
                const others = (inPlay.inventory ?? []).filter(i => i !== item);
                const held = { ...inPlay, inventory: [...others, item] };
                expect(getObjectiveStatus(meta, held, false), id).toBe('complete');
                expect(getObjectiveStatus(meta, { ...inPlay, inventory: others }, false), id).toBe(
                    'incomplete',
                );
            }
        },
    );

    it('has hints whose locations and items all exist, on every location with a map', () => {
        for (const [manifest, graph] of [
            [sohManifest, sohHints],
            [mmManifest, mmHints],
        ] as const) {
            const covered = new Set<string>();
            for (const h of graph.hints) {
                for (const lid of h.locationIds) {
                    expect(manifest.locations[lid], `Hint ${h.id} unknown loc ${lid}`).toBeDefined();
                    covered.add(lid);
                }
                for (const item of [
                    ...(h.requires.inventory ?? []),
                    ...(h.excludes.inventory ?? []),
                ]) {
                    expect(manifest.items[item], `Hint ${h.id} unknown item ${item}`).toBeDefined();
                }
            }
            const mapped = manifest === sohManifest ? OOT_SCENES : MM_SCENES;
            for (const { id } of mapped) {
                expect(covered.has(id), `Mapped Zelda location ${manifest.gameId}:${id} has 0 hints`).toBe(
                    true,
                );
            }
        }
    });
});
