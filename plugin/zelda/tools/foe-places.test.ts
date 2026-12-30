import { ActorNotesFileSchema, actorLabelToSlug, type InputFile } from '@mabelguide/sdk';
import { zipSync } from 'fflate';
import { afterAll, describe, expect, it } from 'vitest';
import { MM_FOE_LIST } from '../../2ship2harkinian/foe-list.js';
import { MM_FOE_TIPS } from '../../2ship2harkinian/foes.js';
import { OOT_FOE_LIST, OOT_GROWN_ONLY } from '../../ship-of-harkinian/foe-list.js';
import { OOT_FOE_TIPS } from '../../ship-of-harkinian/foes.js';
import { foeNotesJson, type FoeCards } from './foe-notes-asset.js';
import { foeNames, foeRooms, foeScenes, foesIn, readFoePlaces, UNREAD_SCENES } from './foe-places.js';
import type { ZeldaGame } from './icons.js';
import { ARCHIVES, closeArchives, openArchive } from './map/archive-files.js';
import { roomFile, sceneFile } from './map/fixture-scene.js';
import { classifyActor } from './map/room-pins.js';
import { readSceneCommands } from './map/scene-commands.js';
import { readSceneData } from './map/scene-data.js';
import { O2rArchive } from './o2r.js';

afterAll(closeArchives);

type Spawn = readonly [id: number, params?: number];
/* a hand-made scene: its rooms' own actors, and those of the room's other setups */
function archiveOf(game: ZeldaGame, scenes: Record<string, { rooms: Spawn[][]; setups?: Spawn[][] }>): O2rArchive {
    const actors = (list: readonly Spawn[]) =>
        list.map(([id, params = 0]) => ({ id, pos: [0, 0, 0] as [number, number, number], params }));
    const files: Record<string, Uint8Array> = {};
    for (const [scene, { rooms, setups = [] }] of Object.entries(scenes)) {
        const dir = `scenes/shared/${scene}/`;
        const named = rooms.map((_, i) => `${dir}room_${i}`);
        files[`${dir}${scene}`] = sceneFile({ collision: `${dir}col`, rooms: named });
        rooms.forEach((list, i) => {
            files[`${dir}room_${i}`] = roomFile(game, actors(list), i === 0 ? setups.map((_, n) => `${dir}set${n}`) : []);
        });
        setups.forEach((list, n) => (files[`${dir}set${n}`] = roomFile(game, actors(list))));
    }
    const bytes = zipSync(files);
    const file: InputFile = { name: `${game}.o2r`, size: bytes.length, read: (o, n) => bytes.slice(o, o + n) };
    return O2rArchive.open(file);
}
const placesIn = (game: ZeldaGame, scenes: Parameters<typeof archiveOf>[1]) =>
    Object.fromEntries([...readFoePlaces(archiveOf(game, scenes), game)].map(([name, at]) => [name, [...at]]));

describe('OOT-139, MM-139: where each enemy stands, from the archive’s own lists', () => {
    it('OOT-139: in every room, and every setup Link walks in, but not a cutscene’s', () => {
        const found = placesIn('oot', {
            ydan_scene: { rooms: [[[0x55]], [[0x37, 1]]] },
            spot02_scene: { rooms: [[]], setups: [[], [[0x0d]], [], [[0x13]]] },
        });
        expect(found).toEqual({ 'Deku Baba': ['deku_tree'], Skulltula: ['deku_tree'], Poe: ['graveyard'] });
    });

    it('OOT-139: and those that come out of something that stands there', () => {
        const found = placesIn('oot', {
            jyasinzou_scene: { rooms: [[[0xf6, 3]]] },
            MIZUsin_scene: { rooms: [[[0x136, 0xffff]]] },
            spot00_scene: { rooms: [[[0xa7, 2 << 11]]] },
            /* the lift Big Octo rises round, and a lift like it with none */
            bdan_scene: { rooms: [[[0xc8, 0x1f00]], [[0xc8, 0x1f02]]] },
        });
        expect(found).toEqual({
            Anubis: ['spirit_temple'],
            'Dark Link': ['water_temple'],
            Stalchild: ['hyrule_field'],
            'Big Octo': ['jabu_jabu'],
        });
        expect(placesIn('oot', { bdan_scene: { rooms: [[[0xc8, 0x1f02]]] } })).toEqual({});
    });

    it('OOT-139, MM-139: and in a scene that takes a place’s own over later, as that place', () => {
        expect(placesIn('oot', { market_ruins_scene: { rooms: [[[0x90, 0]]] } })).toEqual({ ReDead: ['market'] });
        const thawed = placesIn('mm', {
            Z2_17SETUGEN2: { rooms: [[[0x5b, 2 << 11]]] },
            /* the same place in winter, once in the list */
            Z2_17SETUGEN: { rooms: [[[0x5b, 2 << 11]]] },
        });
        expect(thawed).toEqual({ Skullfish: ['path_to_goron_village'] });
    });

    it('MM-139: under the one name it has on the list, whatever flags its id carries', () => {
        const found = placesIn('mm', {
            Z2_TOUGITES: { rooms: [[[0x1de, 0]]] },
            /* the same ghost, who sets no fight here */
            Z2_RANDOM: { rooms: [[[0x1de, 2]]] },
            Z2_SINKAI: { rooms: [[[0x20c | 0x2000]]] },
        });
        expect(found).toMatchObject({ 'Poe Sister': ['ghost_hut'], 'Deep Python': ['pinnacle_rock'] });
    });
});

const GAMES: Array<[string, FoeCards]> = [
    ['OOT-139', { game: 'oot', tips: OOT_FOE_TIPS, list: OOT_FOE_LIST }],
    ['MM-139', { game: 'mm', tips: MM_FOE_TIPS, list: MM_FOE_LIST }],
];
describe.each(GAMES)('%s, over the player’s own archive', (id, cards) => {
    const { game, list, tips } = cards;
    it.skipIf(!ARCHIVES[game])(`${id}: every scene of the game with an enemy of the list in it is read, or left out for a reason`, () => {
        const base = openArchive(ARCHIVES[game] ?? '');
        const scenes = new Set([...base.paths()].flatMap(p => /^scenes\/[^/]+\/([^/]+)\//.exec(p)?.[1] ?? []));
        const read = new Set(foeRooms(game).map(r => r.scene));
        const out = UNREAD_SCENES[game];
        expect(scenes.size).toBeGreaterThan(90);
        const missed = [...scenes]
            .filter(scene => !read.has(scene) && !Object.hasOwn(out, scene))
            .flatMap(scene => foesIn(base, game, scene).filter(n => Object.hasOwn(tips, n)).map(n => `${n} in ${scene}`));
        expect(missed).toEqual([]);
        /* and nothing is said of a scene the game hasn't, or of one that is read */
        expect(Object.keys(out).filter(scene => !scenes.has(scene) || read.has(scene))).toEqual([]);
        expect([...read].filter(scene => !scenes.has(scene))).toEqual([]);
    }, 120_000); // room for a loaded machine, not a budget

    it.skipIf(!ARCHIVES[game])(
        `${id}: every enemy the maps pin in a place is said to be there, and each on the list is somewhere`,
        () => {
            const base = openArchive(ARCHIVES[game] ?? '');
            const places = readFoePlaces(base, game);
            const aliases: Record<string, string> = { 'ReDead / Gibdo': 'ReDead', 'Pirate Leader': 'Aviel (Pirate Leader)' };
            const missed: string[] = [];
            let pinned = 0;
            for (const scene of foeScenes(game)) {
                const data = readSceneData(base, game, scene.scene);
                for (const a of [...(data?.actors.values() ?? [])].flat()) {
                    const label = classifyActor(game, scene.scene, a)?.label;
                    if (!label || !Object.hasOwn(tips, label)) continue;
                    pinned++;
                    if (!places.get(aliases[label] ?? label)?.has(scene.id)) missed.push(`${label} in ${scene.id}`);
                }
            }
            expect(pinned).toBeGreaterThan(300);
            expect(missed).toEqual([]);
            /* and the file it makes is one the app takes: every place in an area, every line short enough */
            const { actors } = ActorNotesFileSchema.parse(JSON.parse(foeNotesJson(cards, places)));
            const listed = Object.keys(tips).filter(n => !Object.hasOwn(list.leftOut, n));
            const bare = listed.filter(n => {
                const facts = actors[actorLabelToSlug(n)];
                return !facts?.where || !facts.seenWhen;
            });
            expect(bare).toEqual([]);
            expect(Object.keys(list.leftOut).filter(n => places.has(n))).toEqual([]);
            /* every button for an area narrows the list to somebody */
            const used = new Set(Object.values(actors).flatMap(a => a.filters?.['area'] ?? []));
            expect(list.areas.filter(a => !a.unlisted && !used.has(a.id)).map(a => a.id)).toEqual([]);
        },
        300_000, // room for a loaded machine, not a budget
    );
});

describe('OOT-138: who is in a place for the grown Link alone', () => {
    it.skipIf(!ARCHIVES.oot)('is as the player’s own archive has it, in every country a child walks too', () => {
        const base = openArchive(ARCHIVES.oot ?? '');
        const read = (path: string) => readSceneCommands(base.read(path) ?? new Uint8Array(), 'oot');
        const found: Record<string, string[]> = {};
        for (const { id, places } of OOT_FOE_LIST.areas.filter(a => !a.dungeonAfter))
            for (const { id: place, scene } of foeRooms('oot').filter(r => places.includes(r.id))) {
                const main = [...base.paths()].find(p => p.endsWith(`/${scene}/${scene}`));
                if (main === undefined) throw new Error(`no scene of ${id}`);
                const child = new Set<string>();
                const grown = new Set<string>();
                for (const room of read(main).rooms) {
                    /* the room's own list is the child's day; a setup left out is played as the one before it */
                    const own = read(room);
                    const [night, day, late] = own.alternateHeaders.map(h => (h === '' ? undefined : read(h).actors));
                    foeNames('oot', [...own.actors, ...(night ?? [])]).forEach(n => child.add(n));
                    foeNames('oot', [...(day ?? own.actors), ...(late ?? [])]).forEach(n => grown.add(n));
                }
                for (const name of grown)
                    if (!child.has(name) && Object.hasOwn(OOT_FOE_TIPS, name)) found[name] = [...(found[name] ?? []), place].sort();
            }
        expect(found).toEqual(OOT_GROWN_ONLY);
    }, 120_000); // room for a loaded machine, not a budget
});
