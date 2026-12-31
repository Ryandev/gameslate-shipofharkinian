import {
    actorLabelToSlug,
    checkCatalogue,
    createEvaluationContext,
    evaluate,
    GameStateSchema,
    getCollectibleStatus,
    type Condition,
    type GameState,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { NOTEBOOK_DEEDS, NOTEBOOK_MARKS } from './achievements-notebook.js';
import { MM_ACHIEVEMENT_CREDIT, MM_ACHIEVEMENTS, type AchievementFollow, type MmAchievement } from './achievements.js';
import { catalogue } from './catalogue.js';
import { MM_OWL_STATUES } from './data/masks.js';
import { decodeTwoShipSnapshot, type TwoShipRawSnapshot } from './decode.js';
import { MM_FOE_LIST } from './foe-list.js';
import { MM_FOE_TIPS } from './foes.js';
import { afterSongOfTime } from './fixtures/cycle.js';
import { mmSnapshot } from './fixtures/snapshots.js';
import { MM_ITEM_IDS, MM_NOTEBOOK_MET, MM_QUEST_BITS, MM_SCENE_IDS } from './ids.js';

/* MM-217 to MM-219: the achievements' list, what the save shows of each, and what closes a chance. */

interface Save {
    items?: string[];
    quest?: string[];
    week?: ReadonlyArray<readonly [number, number]>;
    /** collectible flags taken, and chests opened: [scene, flag] */
    collect?: ReadonlyArray<readonly [number, number]>;
    chests?: ReadonlyArray<readonly [number, number]>;
    owls?: number;
    clouds?: number;
    regions?: number;
    fairies?: [number, number, number, number];
    upgrades?: number;
    returns?: number;
    raw?: Partial<TwoShipRawSnapshot>;
}

const keyOf = (table: Iterable<readonly [number | string, string]>, id: string): number => {
    for (const [k, v] of table) if (v === id) return Number(k);
    throw new Error(`no id for ${id}`);
};

const SCENES = 0x71;
const sceneWords = (flags: Save['collect']): number[] => {
    const words = Array<number>(SCENES).fill(0);
    for (const [scene, flag] of flags ?? []) words[scene] = ((words[scene] ?? 0) | (1 << flag)) >>> 0;
    return words;
};

/* a human Link in a new cycle with nothing got: no magic, three hearts, a sword and a shield */
function snapshot(s: Save): TwoShipRawSnapshot {
    const weekEventReg = Array<number>(100).fill(0);
    for (const [i, mask] of s.week ?? []) weekEventReg[i] = (weekEventReg[i] ?? 0) | mask;
    const invItems = Array<number>(48).fill(0xff);
    (s.items ?? []).forEach((id, i) => (invItems[i] = keyOf(Object.entries(MM_ITEM_IDS), id)));
    return {
        ...mmSnapshot(),
        isFirstCycle: 0,
        playerForm: 4,
        equippedBtn0: 0x4d,
        magicLevel: 0,
        strayFairies: 0,
        invItems,
        invUpgrades: s.upgrades ?? 0,
        questItems: (s.quest ?? []).reduce((bits, q) => bits | (1 << keyOf(MM_QUEST_BITS, q)), 0) >>> 0,
        weekEventReg,
        sceneFlags: { chests: sceneWords(s.chests), collect: sceneWords(s.collect), switches: Array<number>(SCENES * 2).fill(0), clears: sceneWords([]) },
        owlActivationFlags: s.owls ?? 0,
        liftedClouds: s.clouds ?? 0,
        regionsVisited: s.regions ?? 0,
        dungeonFairies: s.fairies ?? [0, 0, 0, 0],
        returnsToFirstDay: s.returns ?? 1,
        finished: false,
        ...s.raw,
    };
}
const decode = (snap: TwoShipRawSnapshot): GameState => GameStateSchema.parse(decodeTwoShipSnapshot(snap));
const stateOf = (s: Save): GameState => decode(snapshot(s));
const afterSong = (s: Save): GameState => decode(afterSongOfTime(snapshot(s)));
const read = (c: Condition, s: GameState) => evaluate(c, s, createEvaluationContext(catalogue, s));

function conditionsOf(f: AchievementFollow): Condition[] {
    switch (f.kind) {
        case 'things':
            return f.things.map(t => t.met);
        case 'once':
            return [f.met];
        case 'number':
            return [{ counter: f.counter, gte: f.target }];
    }
}
const followed = MM_ACHIEVEMENTS.flatMap(a => (a.follow ? [{ ...a, follow: a.follow }] : []));
const closing = MM_ACHIEVEMENTS.flatMap(a => (a.closes ? [{ ...a, closes: a.closes }] : []));
const answers = (f: AchievementFollow, s: GameState) => conditionsOf(f).map(c => read(c, s));
const numberOf = (a: { id: string }) => Number(a.id.replace('ra_', ''));
const metIds = (s: GameState): number[] =>
    followed.filter(a => answers(a.follow, s).every(r => r === 'met')).map(numberOf).sort((a, b) => a - b);
const get = (no: number): MmAchievement => {
    const found = MM_ACHIEVEMENTS.find(a => numberOf(a) === no);
    if (!found) throw new Error(`no achievement ${no}`);
    return found;
};
const answersTo = (no: number, s: GameState) => {
    const { follow } = get(no);
    if (!follow) throw new Error(`${no} isn't followed`);
    return answers(follow, s);
};
const countMet = (no: number, s: GameState): number => answersTo(no, s).filter(r => r === 'met').length;

const REMAINS = ['remains_odolwa', 'remains_goht', 'remains_gyorg', 'remains_twinmold'];
const ids = (n: number) => Array.from({ length: n }, (_, i) => i);
const LAIR_FLAGS: ReadonlyArray<readonly [string, number]> = [['odolwas_lair', 0x1f], ['gohts_lair', 0x44], ['gyorgs_lair', 0x5f], ['twinmolds_lair', 0x36]];
const CONTAINER = 0x1f;

describe('MM-217: the list', () => {
    it('MM-217: has the 96, each once, with the credit and the date the words were taken', () => {
        expect(MM_ACHIEVEMENTS).toHaveLength(96);
        expect(new Set(MM_ACHIEVEMENTS.map(a => a.id)).size).toBe(96);
        expect(MM_ACHIEVEMENT_CREDIT).toEqual({ from: 'RetroAchievements', taken: '2026-12-31' });
    });

    it.each(MM_ACHIEVEMENTS.map(a => [a.id, a] as const))('MM-217: %s holds only what the contract names, and its words fit it', (_, a) => {
        const allowed = ['id', 'title', 'description', 'group', 'safe', 'easyToMiss', 'follow', 'whyNot', 'note', 'place', 'enemy', 'closes'];
        expect(Object.keys(a).filter(k => !allowed.includes(k))).toEqual([]);
        expect(a.id).toMatch(/^ra_\d+$/);
        const words = [[a.title, 120], [a.description, 320], [a.note ?? 'none', 320], [a.whyNot ?? 'none', 120], [a.closes?.by ?? 'none', 320]] as const;
        for (const [text, most] of words) {
            expect(text).toBe(text.trim());
            expect(text.length).toBeGreaterThan(0);
            expect(text.length).toBeLessThanOrEqual(most);
            expect(text).not.toMatch(/[\p{Cc}\p{Cf}]|https?:/u);
        }
    });

    it('MM-217: 69 can be followed, and the other 27 each say why not', () => {
        expect(followed).toHaveLength(69);
        expect(MM_ACHIEVEMENTS.filter(a => (a.follow === undefined) !== (a.whyNot !== undefined))).toEqual([]);
        const why = new Map<string, number>();
        for (const a of MM_ACHIEVEMENTS) if (a.whyNot) why.set(a.whyNot, (why.get(a.whyNot) ?? 0) + 1);
        expect([...why.values()].sort((a, b) => a - b)).toEqual([1, 5, 8, 13]);
        expect(why.get('Going back in time clears it.')).toBe(8);
    });

    it('MM-217: our own words never say that one is earned or unlocked', () => {
        for (const a of MM_ACHIEVEMENTS) {
            const f = a.follow;
            const left = !f ? [] : f.kind === 'things' ? f.things.map(t => t.label) : [f.kind === 'once' ? f.left : f.noun];
            for (const text of [...left, a.note, a.whyNot, a.closes?.by]) expect(text ?? '').not.toMatch(/earned|unlock|achieved/i);
        }
    });

    it('MM-217: a title shown early names no item, person, region or boss of the story', () => {
        /* plain words of the first hours: every file starts with them */
        const plain = new Set(['bombs', 'compass']);
        const names = [
            ...catalogue.items.map(i => i.label),
            ...MM_OWL_STATUES.map(o => o.name).filter(n => n !== 'Clock Town'),
            ...Object.keys(MM_FOE_LIST.bosses),
            'Ikana', 'Darmani', 'Mikau', 'Kafei', 'Anju', 'Honey', 'The Moon', 'Shrine', 'Fortress',
        ].map(n => n.toLowerCase()).filter(n => !plain.has(n));
        const safe = MM_ACHIEVEMENTS.filter(a => a.safe);
        expect(safe.length).toBeGreaterThan(50);
        for (const a of safe) expect(names.filter(n => a.title.toLowerCase().includes(n)), a.title).toEqual([]);
        for (const no of [55529, 55507, 55503, 55482, 55570]) expect(get(no).safe, String(no)).toBeUndefined();
    });

    it('MM-217: an item is called what Items calls it', () => {
        const labels = new Map(catalogue.items.map(i => [i.id, i.label]));
        const held = followed.flatMap(({ id, follow: f }) => (f.kind === 'once' && 'has' in f.met ? [{ id, left: f.left, label: labels.get(f.met.has) }] : []));
        expect(held.length).toBeGreaterThan(40);
        expect(held.filter(h => h.left !== h.label)).toEqual([]);
    });

    it('MM-217: every enemy and place named is the pack’s', () => {
        const enemies = new Set(Object.keys(MM_FOE_TIPS).map(actorLabelToSlug));
        const named = MM_ACHIEVEMENTS.flatMap(a => a.enemy ?? []);
        expect(named).toHaveLength(8);
        expect(named.filter(e => !enemies.has(e))).toEqual([]);
        const scenes = new Set(Object.values(MM_SCENE_IDS));
        const places = MM_ACHIEVEMENTS.flatMap(a => a.place ?? []);
        expect(places.length).toBeGreaterThan(45);
        expect(places.filter(p => !scenes.has(p.locationId) || p.pinId === '')).toEqual([]);
        /* the two fountains written here by hand are the ones her quests lead to */
        const herPins = catalogue.missions.filter(m => m.id.startsWith('fairy_')).flatMap(m => m.pins ?? []);
        for (const no of [55564, 55565]) expect(herPins, String(no)).toContainEqual(expect.objectContaining(get(no).place));
    });
});

describe('MM-218: what the save shows', () => {
    it('MM-218: every link names items, marks and counters the pack has', () => {
        const asQuests = (conditions: readonly Condition[]) => ({
            ...catalogue,
            missions: [...catalogue.missions, ...conditions.map((done, i) => ({ id: `link-${i}`, title: `Link ${i}`, group: 'side' as const, done }))],
        });
        const links = [
            ...followed.flatMap(a => conditionsOf(a.follow)),
            ...followed.flatMap(a => (a.follow.kind === 'things' ? a.follow.things.flatMap(t => t.revealWhen ?? []) : [])),
            ...closing.flatMap(a => [a.closes.soon, ...(a.closes.gone ? [a.closes.gone] : [])]),
        ];
        expect(checkCatalogue(asQuests(links))).toEqual([]);
        for (const bad of [{ has: 'nope' }, { counter: 'nope', gte: 1 }, { bit: { set: 'nope', index: 0, mask: 1 } }] satisfies Condition[])
            expect(checkCatalogue(asQuests([bad])).join()).toContain('nope');
    });

    it('MM-218: each says what is left, no two things alike', () => {
        for (const a of followed) {
            const words = a.follow.kind === 'things' ? a.follow.things.map(t => t.label) : [a.follow.kind === 'once' ? a.follow.left : a.follow.noun];
            expect(words.length, a.id).toBeGreaterThan(0);
            expect(new Set(words).size, a.id).toBe(words.length);
            expect(words.filter(w => w.trim() === ''), a.id).toEqual([]);
        }
    });

    it('MM-218: a file with nothing got has none, and not one thing of any', () => {
        const s = stateOf({});
        expect(s.phase).toBe('in_stage');
        for (const a of followed) expect(answers(a.follow, s).filter(r => r !== 'unmet'), a.id).toEqual([]);
    });

    it('MM-218: with no save read, none is said to be met or missing', () => {
        const s = stateOf({ raw: { hasValidSave: false } });
        expect(s.phase).toBe('menu');
        for (const a of followed) expect(answers(a.follow, s).filter(r => r !== 'unknown'), a.id).toEqual([]);
    });

    /* what the item and mask screens have a place for: a song, a sword on B and the shield are elsewhere */
    const IN_A_PLACE = new Set(Object.values(MM_ITEM_IDS).filter(i => i !== 'gilded_sword'));
    /* everything but the containers, one of which costs 55573 */
    const EVERYTHING: Save = {
        items: followed.flatMap(a => (a.follow.kind === 'once' && 'has' in a.follow.met ? [a.follow.met.has] : [])).filter(i => IN_A_PLACE.has(i)),
        quest: MM_QUEST_BITS.map(([, id]) => id),
        week: ids(100).map(i => [i, i === 25 ? 0xfd : 0xff] as const),
        collect: ids(SCENES).filter(s => !LAIR_FLAGS.some(([, lair]) => lair === s)).flatMap(s => ids(32).map(f => [s, f] as const)),
        owls: 0x3ff,
        clouds: 0x7fff,
        fairies: [15, 15, 15, 15],
        upgrades: 3 | (3 << 3) | (2 << 12),
        returns: 2,
        raw: { healthCapacity: 20 * 0x10, magicLevel: 2, doubleDefense: 1, equipsMask: 0x23, finished: true },
    };

    it('MM-218: a save with everything has them all', () => {
        expect(metIds(stateOf(EVERYTHING))).toEqual(followed.map(numberOf).sort((a, b) => a - b));
    });

    it('MM-218: the Song of Time clears the 60 fairies of the cycle, ends the one-song run, and nothing else', () => {
        const kept = followed.map(numberOf).filter(no => no !== 55559 && no !== 55572);
        expect(metIds(afterSong(EVERYTHING))).toEqual(kept.sort((a, b) => a - b));
        /* thing by thing too: half a list isn't lost with the whole still unmet */
        const before = stateOf(EVERYTHING);
        for (const no of [55527, 55557, 55558, 55878]) expect(countMet(no, afterSong(EVERYTHING)), String(no)).toBe(countMet(no, before));
    });

    const item = (id: string): Save => ({ items: [id] });
    const quest = (id: string): Save => ({ quest: [id] });
    const week = (i: number, mask: number): Save => ({ week: [[i, mask]] });
    const raw = (r: Partial<TwoShipRawSnapshot>): Save => ({ raw: r });
    const MASKS = [
        'postmans_hat', 'all_night_mask', 'blast_mask', 'stone_mask', 'great_fairys_mask', 'keaton_mask', 'bremen_mask', 'bunny_hood', 'don_geros_mask',
        'mask_of_scents', 'romanis_mask', 'circus_leaders_mask', 'kafeis_mask', 'couples_mask', 'mask_of_truth', 'kamaros_mask', 'gibdo_mask', 'garos_mask',
        'captains_hat', 'giants_mask', 'deku_mask', 'goron_mask', 'zora_mask',
    ];

    /* each mark alone in an otherwise new file, and every achievement it meets; kept by the song unless it says so */
    const ALONE: ReadonlyArray<readonly [what: string, save: Save, met: readonly number[]]> = [
        ['the ocarina', item('ocarina_of_time'), [55474]],
        ['the bow', item('heros_bow'), [55475]],
        ['Bombchu', item('bombchu'), [55476]],
        ['Magic Beans', item('magic_beans'), [55477]],
        ['the Pictograph Box', item('pictograph_box'), [55479]],
        ['the Lens of Truth', item('lens_of_truth'), [55480]],
        ['the Hookshot', item('hookshot'), [55481]],
        ['the Great Fairy’s Sword', item('great_fairys_sword'), [55482]],
        ['Fire Arrows', item('fire_arrows'), [55483]],
        ['Ice Arrows', item('ice_arrows'), [55484]],
        ['Light Arrows', item('light_arrows'), [55485]],
        ['Deku Nuts', item('deku_nut'), [55571]],
        ['a powder keg, which is about spring', item('powder_keg'), []],
        ...MASKS.map((id, i) => [id, item(id), [55486 + i]] as const),
        ['the Fierce Deity’s Mask, which may be taken back', item('fierce_deity_mask'), []],
        ['a bottle from nobody known', item('bottle'), []],
        ['Kotake’s bottle', week(12, 0x10), [55510]],
        ['Epona’s Song', quest('song_epona'), [55522]],
        ['the Lullaby’s beginning', quest('song_lullaby_intro'), []],
        ...REMAINS.map((id, i) => [id, quest(id), [55529 + i]] as const),
        ['the Razor Sword', raw({ equipsMask: 0x12, equippedBtn0: 0x4e }), []],
        ['the Gilded Sword', raw({ equipsMask: 0x13, equippedBtn0: 0x4f }), [55552]],
        ['the Mirror Shield', raw({ equipsMask: 0x21 }), [55556]],
        ['the second wallet', { upgrades: 1 << 12 }, [55515]],
        ['the third wallet', { upgrades: 2 << 12 }, [55515, 55516]],
        ['the second Bomb Bag', { upgrades: 2 << 3 }, []],
        ['the third Bomb Bag', { upgrades: 3 << 3 }, [55517]],
        ['the second Quiver', { upgrades: 2 }, []],
        ['the third Quiver', { upgrades: 3 }, [55518]],
        ['the short story', week(50, 0x02), [55543]],
        ['the long story', week(50, 0x04), [55543]],
        ['Honey and Darling’s Piece of Heart', week(22, 0x80), [55544]],
        ['the Swordsman’s', week(63, 0x20), [55545]],
        ['Keaton’s', week(79, 0x80), [55546]],
        ['the bank’s', week(59, 0x08), [55547]],
        ['the Secret Shrine’s, as its chest is remembered', { collect: [[0x60, 10]] }, [55566]],
        ['the Deku trial’s', { collect: [[0x2a, 1]] }, [55567]],
        ['the Zora trial’s', { collect: [[0x47, 1]] }, [55568]],
        ['the Link trial’s', { collect: [[0x66, 1]] }, [55569]],
        ['the Goron trial’s', { collect: [[0x3f, 1]] }, [55570]],
        ['19 hearts and three pieces', raw({ healthCapacity: 19 * 0x10, questItems: 0x30000000 }), []],
        ['20 hearts', raw({ healthCapacity: 20 * 0x10 }), [55553]],
        ['magic', raw({ magicLevel: 1 }), [55563]],
        ['more magic', raw({ magicLevel: 2 }), [55563, 55564]],
        ['the stronger defence', raw({ doubleDefense: 1 }), [55565]],
        ['nine statues', { owls: 0x1ff }, []],
        ['ten statues', { owls: 0x3ff }, [55557]],
        ['a cloud of each map', { clouds: 0x2000 | 0x200 | 0x100 | 0x20 | 0x4 | 0x1 }, [55558]],
        ['five maps', { clouds: 0x7fff & ~0x100 }, []],
        ['Clock Town’s fairy', { week: [[8, 0x80]], raw: { strayFairies: 1 } }, []],
        ['the port’s note alone, as a timed run may leave it', raw({ finished: true }), []],
        ['the four remains, the last fight still ahead', { quest: REMAINS }, [55529, 55530, 55531, 55532]],
    ];
    it.each(ALONE)('MM-218: %s', (_, save, met) => {
        expect(metIds(stateOf(save))).toEqual([...met]);
        expect(metIds(afterSong(save))).toEqual([...met]);
    });

    const SONGS = ['sonata', 'goron_lullaby', 'bossa_nova', 'elegy', 'oath', 'time', 'healing', 'epona', 'soaring', 'storms'].map(s => `song_${s}`);
    it('MM-218: the ten songs of the quest screen, one short and whole', () => {
        for (const left of SONGS) expect(countMet(55527, stateOf({ quest: SONGS.filter(s => s !== left) })), left).toBe(9);
        expect(metIds(stateOf({ quest: SONGS }))).toEqual([55522, 55527]);
        expect(answersTo(55527, stateOf({}))).toHaveLength(10);
    });

    it('MM-218: the song takes the Fierce Deity’s Mask back until the last fight is won, so it isn’t followed', () => {
        const held = item('fierce_deity_mask');
        const fromTheMoon: Save = { ...held, ...week(84, 0x20) };
        expect(stateOf(fromTheMoon).inventory).toContain('fierce_deity_mask');
        expect(afterSong(fromTheMoon).inventory).not.toContain('fierce_deity_mask');
        expect(afterSong(held).inventory).toContain('fierce_deity_mask');
        expect(get(55509)).toMatchObject({ whyNot: expect.stringMatching(/takes it back/) });
    });

    it.each<[string, Save['fairies'], number]>([
        ['59 fairies', [15, 15, 15, 14], 59],
        ['four temples emptied', [15, 15, 15, 15], 60],
        ['one temple', [0, 0, 15, 0], 15],
    ])('MM-218: %s count for this cycle only', (_, fairies, count) => {
        const { follow } = get(55559);
        if (follow?.kind !== 'number') throw new Error('not a number');
        const save: Save = { fairies: fairies ?? [0, 0, 0, 0] };
        expect(stateOf(save).counters?.[follow.counter]).toBe(count);
        expect(metIds(stateOf(save))).toEqual(count === 60 ? [55559] : []);
        expect(afterSong(save).counters?.[follow.counter]).toBe(0);
        expect(follow.noun).toMatch(/this cycle/);
    });

    it('MM-218: the Notebook has 55 marks, each its own: the 20 people the pack knows and 35 things done', () => {
        expect(NOTEBOOK_MARKS).toHaveLength(55);
        const marks = [...MM_NOTEBOOK_MET.map(([, i, m]) => [i, m] as const), ...NOTEBOOK_DEEDS.map(([, i, m]) => [i, m] as const)];
        expect(new Set(marks.map(m => m.join())).size).toBe(55);
        /* 66 to 72 whole, but for the last bit, which the game has no mark for */
        expect(marks.reduce((sum, [i, m]) => sum + (i >= 66 && i <= 72 ? m : NaN), 0)).toBe(7 * 0xff - 0x80);
        const people = new Set(MM_NOTEBOOK_MET.map(([id]) => id));
        expect(NOTEBOOK_DEEDS.filter(([person]) => !people.has(person))).toEqual([]);
        for (const [i, m] of marks) {
            expect(countMet(55878, stateOf(week(i, m))), `${i}, ${m}`).toBe(1);
            expect(countMet(55878, afterSong(week(i, m))), `${i}, ${m}`).toBe(1);
        }
        const all = week(72, 0x7f);
        expect(metIds(stateOf({ week: [...ids(6).map(i => [66 + i, 0xff] as const), ...(all.week ?? [])] }))).toEqual([55878]);
    });

    it('MM-218: the Notebook’s things name no mask or present, and wait for their person', () => {
        const names = catalogue.items.map(i => i.label.toLowerCase()).filter(n => !/notebook/.test(n));
        for (const [person, , , label] of NOTEBOOK_DEEDS) expect(names.filter(n => label.toLowerCase().includes(n)), `${person}: ${label}`).toEqual([]);
        const shown = (s: Save) => NOTEBOOK_MARKS.filter(t => t.revealWhen && read(t.revealWhen, stateOf(s)) === 'met').map(t => t.label);
        expect(NOTEBOOK_MARKS.filter(t => !t.revealWhen)).toEqual([]);
        expect(shown({})).toEqual([]);
        expect(shown(week(67, 0x80))).toEqual(['Grog', 'Grog: his chicks grown up']);
    });

    it('MM-218: a statue, a map and a song still to get are named only once the save shows the place or the song', () => {
        const shown = (no: number, s: Save) => {
            const { follow } = get(no);
            if (follow?.kind !== 'things') throw new Error('not things');
            return follow.things.filter(t => t.revealWhen && read(t.revealWhen, stateOf(s)) === 'met').map(t => t.label);
        };
        for (const no of [55527, 55557, 55558]) expect(shown(no, {}), String(no)).toEqual([]);
        /* Ikana Canyon walked into: its own statue and the map of its parts, not the tower's statue */
        expect(shown(55557, { regions: 1 << 8 })).toEqual(['Ikana Canyon']);
        expect(shown(55558, { regions: 1 << 8 })).toEqual(['Stone Tower']);
        expect(shown(55557, { owls: 1 << 9 })).toEqual(['Stone Tower']);
        expect(shown(55527, quest('song_storms'))).toEqual(['Song of Storms']);
    });

    it.each<[string, number[]]>([
        ['Clock Town', [0, 1]],
        ['Woodfall', [2, 3, 4]],
        ['Snowhead', [5, 6, 7]],
        ['Romani Ranch', [8]],
        ['Great Bay', [9, 10, 11, 12]],
        ['Stone Tower', [13, 14]],
    ])('MM-218: each cloud Tingle’s map of %s lifts ticks that map alone', (name, clouds) => {
        const { follow } = get(55558);
        if (follow?.kind !== 'things') throw new Error('not things');
        for (const cloud of clouds) {
            const s = stateOf({ clouds: 1 << cloud });
            expect(follow.things.filter(t => read(t.met, s) === 'met').map(t => t.label), String(cloud)).toEqual([name]);
        }
    });

    it('MM-218: on a save half way, every count is the one the pack’s own cards show', () => {
        const s = stateOf({
            items: ['bottle', 'heros_bow'],
            quest: ['song_time', 'song_healing', 'song_sonata', 'remains_odolwa'],
            collect: [[0x2a, 1]],
            week: [[12, 0x10], [59, 0x08], [68, 0x08], [66, 0x01], [68, 0x10]],
            fairies: [15, 2, 0, 0],
            raw: { healthCapacity: 7 * 0x10, magicLevel: 1 },
        });
        const collected = (set: string, id: string) => {
            const entry = catalogue.collectibles.find(c => c.id === set)?.entries?.find(e => e.id === id);
            if (!entry) throw new Error(`no ${id}`);
            return getCollectibleStatus(entry, s);
        };
        for (const [no, set, id] of [[55567, 'pieces_of_heart', 'heart_moon_deku'], [55568, 'pieces_of_heart', 'heart_moon_zora'], [55547, 'pieces_of_heart', 'heart_bank'], [55510, 'bottles', 'bottle_kotake']] as const)
            expect(answersTo(no, s)[0] === 'met', id).toBe(collected(set, id) === 'collected');
        expect([countMet(55527, s), countMet(55878, s), s.counters?.['fairiesThisCycle'], s.counters?.['heartContainers']]).toEqual([3, 3, 17, 7]);
    });

    const won = (more: Save = {}): Save => ({ quest: REMAINS, ...more, raw: { finished: true, ...more.raw } });
    const wins = (s: GameState) => metIds(s).filter(no => [55554, 55572, 55573].includes(no));

    it.each<[string, Save, number[]]>([
        ['as the last blow lands, on one song', won({ returns: 1, week: [[25, 0x02]] }), [55554, 55572, 55573]],
        ['once the credits have run, on one song', won({ returns: 2 }), [55554, 55572, 55573]],
        ['as the last blow lands, on two songs', won({ returns: 2, week: [[25, 0x02]] }), [55554, 55573]],
        ['once the credits have run, on two songs', won({ returns: 3 }), [55554, 55573]],
        ['with one container taken', won({ returns: 2, collect: [[0x5f, CONTAINER]] }), [55554, 55572]],
        ['with a Piece of Heart taken, which is no container', won({ returns: 2, collect: [[0x2a, 1]] }), [55554, 55572, 55573]],
        ['one of the remains short', { ...won({ returns: 2 }), quest: REMAINS.slice(1) }, []],
    ])('MM-218: the last fight won, %s', (_, save, met) => expect(wins(stateOf(save))).toEqual(met));

    it('MM-218: a win stays through later songs, but the one-song run can’t be told from a later song', () => {
        expect(wins(afterSong(won({ returns: 2 })))).toEqual([55554, 55573]);
        expect(get(55572).note).toMatch(/moon crash.*doesn’t keep which came first/);
        expect(get(55573).note).toMatch(/doesn’t keep which came first/);
    });

    it('MM-218: where the game notes no win, as on a cartridge, the three say nothing with all four remains held', () => {
        const cartridge = stateOf({ quest: REMAINS, raw: { finished: undefined } });
        expect([55554, 55572, 55573].map(no => answersTo(no, cartridge))).toEqual([['unknown'], ['unknown'], ['unknown']]);
        const early = stateOf({ raw: { finished: undefined } });
        expect([55554, 55572, 55573].map(no => answersTo(no, early))).toEqual([['unmet'], ['unmet'], ['unmet']]);
    });
});

describe('MM-219: what closes a chance', () => {
    const closes = (no: number) => {
        const c = get(no).closes;
        if (!c) throw new Error(`${no} never closes`);
        return c;
    };
    const asked = (no: number, s: GameState) => {
        const { soon, gone } = closes(no);
        return [read(soon, s), gone ? read(gone, s) : 'never said'];
    };
    const scene = (id: string) => keyOf(Object.entries(MM_SCENE_IDS), id);

    it('MM-219: three close, all easy to miss; the powder keg’s words don’t say, so it has none', () => {
        expect(closing.map(numberOf)).toEqual([55551, 55572, 55573]);
        expect(MM_ACHIEVEMENTS.filter(a => a.easyToMiss).map(numberOf)).toEqual([55478, 55551, 55572, 55573]);
    });

    it.each(LAIR_FLAGS)('MM-219: no Heart Container: in %s the warning is due until one is taken, and then the chance is gone', (lair, flag) => {
        const here = (more: Save = {}): Save => ({ ...more, raw: { sceneId: scene(lair), ...more.raw } });
        expect(asked(55573, stateOf(here()))).toEqual(['met', 'unmet']);
        expect(asked(55573, stateOf(here({ collect: [[flag, CONTAINER]] })))).toEqual(['unmet', 'met']);
        /* taken before, in another temple, and after the Song of Time */
        expect(asked(55573, afterSong({ collect: [[flag, CONTAINER]] }))).toEqual(['unmet', 'met']);
        /* after the win it no longer matters */
        const after = { quest: REMAINS, raw: { finished: true } };
        expect(asked(55573, stateOf(here(after)))).toEqual(['unmet', 'unmet']);
        expect(asked(55573, stateOf(here({ ...after, collect: [[flag, CONTAINER]] })))).toEqual(['unmet', 'unmet']);
    });

    it('MM-219: no Heart Container: outside a boss’s room there is nothing to warn of', () => {
        expect(asked(55573, stateOf({}))).toEqual(['unmet', 'unmet']);
    });

    it.each<[string, Save, string[]]>([
        ['before the first song', { returns: 0 }, ['unmet', 'unmet']],
        ['after the first song', { returns: 1 }, ['met', 'unmet']],
        ['after the second', { returns: 2 }, ['unmet', 'met']],
        ['won on one', { returns: 2, quest: REMAINS, raw: { finished: true } }, ['unmet', 'unmet']],
        ['won as the last blow lands', { returns: 1, quest: REMAINS, raw: { finished: true } }, ['unmet', 'unmet']],
    ])('MM-219: the Song of Time once: %s', (_, save, expected) => expect(asked(55572, stateOf(save))).toEqual(expected));

    it.each<[string, Save, string]>([
        ['the guard has the code', { quest: ['song_healing'], week: [[73, 0x80]] }, 'met'],
        ['he hasn’t', { quest: ['song_healing'] }, 'unmet'],
        ['Link is still cursed, and walks out as a Deku Scrub', { week: [[73, 0x80]] }, 'unmet'],
        ['the Notebook is held', { quest: ['song_healing', 'bombers_notebook'], week: [[73, 0x80]] }, 'unmet'],
    ])('MM-219: the Notebook at the door: %s', (_, save, expected) => expect(asked(55551, stateOf(save))).toEqual([expected, 'never said']));

    it('MM-219: the Notebook at the door: the code is told again each cycle, so the song takes the warning away', () => {
        expect(asked(55551, afterSong({ quest: ['song_healing'], week: [[73, 0x80]] }))[0]).toBe('unmet');
    });

    it('MM-219: on a cartridge, which notes no win, the warnings still come', () => {
        const at = (s: Save): GameState => stateOf({ ...s, raw: { ...s.raw, finished: undefined } });
        expect(asked(55573, at({ quest: REMAINS, raw: { sceneId: scene('twinmolds_lair') } }))[0]).toBe('met');
        expect(asked(55572, at({ quest: REMAINS, returns: 1 }))[0]).toBe('met');
        expect(asked(55572, at({ quest: REMAINS, returns: 2 }))).toEqual(['unmet', 'unknown']);
    });
});
