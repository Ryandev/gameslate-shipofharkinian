/*
 * Builds check-notes.json from the parsed SoH source: per-location chest/Gold Skulltula notes, by
 * the id the map extractor gives their pins (zelda/tools/map/room-pins.ts), and the collectible
 * sets (Gold Skulltulas, Pieces of Heart, chests) in the @mabelguide/sdk shape.
 */
import { guardNotNull, type Condition, type PinNote } from '@mabelguide/sdk';
import type { Location, SceneInfo } from './parse.js';
import { KEY_CHEST_NEEDS } from '../catalogue/key-needs.js';
import { MASTER_QUEST } from '../catalogue/master-quest.js';
import { exprToNeeds, placeName } from './needs.js';
import { CHEST_PLACES, HEART_PLACES, TOKEN_PLACES } from './data/check-names.js';
import { pyIntBase0, pyIntDecimal, pyRe } from '../../shared/py-text.js';
import { gsCollectedBy, ootChestCollectedBy, type BitCondition } from '../../zelda/live.js';
import { OOT_CHEST_GI_LABELS } from '../../zelda/tools/data/actor-labels.js';
import { grottoChestPin, OOT_GROTTO_CHEST_PLACES } from '../../zelda/tools/map/grotto-holes.js';
import { findGivenHeartPin } from '../../zelda/tools/map/oot-given-pins.js';

export const SOH_REPO = 'HarbourMasters/Shipwright';
export const SOH_TAG = '9.1.2';
/*
 * 9.1.2's source for every supported version, on purpose. Compared on 2026-12-23: 9.3.3 lists the
 * same 100 Gold Skulltulas, 36 Pieces of Heart and 168 chests under the same ids and flags, so one
 * file ticks on both. What it rewrote is the requirements, for abilities only its randomizer takes
 * away (opening a chest, climbing, speaking Hylian): read from there, 116 of the entries would say
 * "Needs: Open Chest" to someone playing the plain game. 9.3 also dropped the cartridge layouts the
 * icons are placed by (soh-source.ts).
 */
export const SOH_SHA = '0dc6989438d29513b960866539f63455701d296f';

export interface SohParsed {
    scenes: Map<string, SceneInfo>;
    locs: Location[];
    logic: Map<string, string[]>;
}

/** locationId -> scene file key, in the order Python's dict held it. */
export type LocMap = Map<string, string>;

/** Where each check is, in our words, by the game's own numbers (data/check-names.ts). */
export interface CheckPlaces {
    chests: ReadonlyMap<string, string>;
    tokens: ReadonlyMap<string, string>;
    hearts: ReadonlyMap<string, string>;
}

export const CHECK_PLACES: CheckPlaces = {
    chests: CHEST_PLACES,
    tokens: TOKEN_PLACES,
    hearts: HEART_PLACES,
};

type CheckNote = PinNote;

/** A location's notes by pin id. */
type LocationNotes = Map<string, CheckNote>;

interface RawBase {
    name: string;
    scene: number;
    sceneName: string;
    locationId?: string;
    needs?: string[][];
    /** set where Master Quest has its own instead: listed on the plain game's files only */
    when?: Condition;
}

type RawTrack =
    | { track: 'gs'; area: number; mask: number }
    | { track: 'chest' | 'collect' | 'itemGetInf' | 'event'; flag: number }
    | { track: 'untracked' };

type RawEntry = RawBase & RawTrack;

interface NoteSources {
    parsed: SohParsed;
    places: CheckPlaces;
}

export interface CollectibleEntry {
    id: string;
    name: string;
    locationId?: string;
    locationName: string;
    collectedBy?: BitCondition;
    needs?: string[][];
    when?: Condition;
    /** its mark on that place's map */
    pinId?: string;
}

const isVanilla = (l: Location): boolean =>
    l.quest === 'RCQUEST_VANILLA' || l.quest === 'RCQUEST_BOTH';

/* Master Quest moves this chest or token (SoH's list gives that quest its own) */
const notInMasterQuest = (l: Location): { when?: Condition } =>
    l.quest === 'RCQUEST_VANILLA' ? { when: { not: MASTER_QUEST } } : {};

/* what a key's, map's or compass's chest takes is its row's on Items; every other check's, SoH's rules' */
function withNeeds<T extends object>(entry: T, { logic }: SohParsed, l: Location, scene: number): T {
    const own = l.kind === 'chest' ? KEY_CHEST_NEEDS.get(`${scene}_${l.flag}`) : undefined;
    const needs = own ?? exprToNeeds(logic.get(l.rc) ?? []);
    return needs === null ? entry : { ...entry, needs };
}

/* the randomizer turns the Treasure Chest Game's rooms into checks; its chests shut at every visit */
const CHEST_GAME = 'SCENE_TREASURE_BOX_SHOP';

function placeOf(places: ReadonlyMap<string, string>, key: string, l: Location): string {
    const place = places.get(key);
    guardNotNull(place, `no name for ${key} (${l.rc}): add it to data/check-names.ts`);
    return place;
}

const chestPlace = (places: CheckPlaces, l: Location, scene: number): string =>
    placeOf(places.chests, `${scene}_${l.flag}`, l);

const tokenPlace = (places: CheckPlaces, l: Location, scene: number): string =>
    placeOf(places.tokens, `${gsArea(l, scene)}_${l.flag}`, l);

/* a chest's actor parameters hold the item it gives in bits 5 to 11, as the map reads them */
const CHEST_ITEM_SHIFT = 5;
const CHEST_ITEM_MASK = 0x7f;

/** A chest's name: what the map calls its pin, then where it is, so a pin and its card agree. */
function chestName(places: CheckPlaces, l: Location, scene: number): string {
    const params = l.args[l.args.findIndex(a => a.startsWith('"')) - 2] ?? '';
    const item = (Number(params) >> CHEST_ITEM_SHIFT) & CHEST_ITEM_MASK;
    const label = OOT_CHEST_GI_LABELS.get(item)?.label ?? 'Chest';
    return `${label} · ${chestPlace(places, l, scene)}`;
}

/* The pin a chest or token check names, and its title on the spot card; other checks (hearts)
 * have no pin of their own. */
function notedPin(
    places: CheckPlaces,
    l: Location,
    scene: number,
): { id: string; name: string } | undefined {
    if (l.scene === CHEST_GAME) return undefined;
    if (l.kind === 'chest') return { id: `chest_${l.flag}`, name: chestName(places, l, scene) };
    if (l.kind !== 'gs') return undefined;
    const name = `Gold Skulltula · ${tokenPlace(places, l, scene)}`;
    return { id: `gs_${gsArea(l, scene)}_${l.flag}`, name };
}

function buildLocations(
    { parsed, places }: NoteSources,
    locMap: LocMap,
): Map<string, LocationNotes> {
    const byScene = new Map<string, LocationNotes>();
    const atHoles: Array<{ place: string; pinId: string; note: CheckNote }> = [];
    for (const l of parsed.locs) {
        const sc = isVanilla(l) ? parsed.scenes.get(l.scene) : undefined;
        const pin = sc && notedPin(places, l, sc.num);
        if (!sc || !pin) continue;
        const notes = byScene.get(sc.key) ?? new Map<string, CheckNote>();
        byScene.set(sc.key, notes);
        const note = withNeeds<CheckNote>({ name: pin.name }, parsed, l, sc.num);
        const hole = l.kind === 'chest' ? holePlaceOf(sc.num, l.flag) : undefined;
        if (hole !== undefined) atHoles.push({ place: hole, pinId: grottoChestPin(l.flag), note });
        else if (!notes.has(pin.id)) notes.set(pin.id, note);
    }
    const locations = new Map<string, LocationNotes>();
    for (const [lid, sc] of locMap) {
        const bucket = byScene.get(sc);
        if (bucket) locations.set(lid, bucket);
    }
    for (const { place, pinId, note } of atHoles)
        locations.set(place, new Map([...(locations.get(place) ?? []), [pinId, note]]));
    return locations;
}

function firstLocationPerScene(locMap: LocMap): Map<string, string> {
    const sceneToLoc = new Map<string, string>();
    for (const [lid, sk] of locMap) {
        if (!sceneToLoc.has(sk)) sceneToLoc.set(sk, lid);
    }
    return sceneToLoc;
}

function rawBase(
    parsed: SohParsed,
    sceneToLoc: Map<string, string>,
    l: Location,
): Omit<RawBase, 'name'> | undefined {
    const sc = parsed.scenes.get(l.scene);
    if (!sc) return undefined;
    const locationId = sceneToLoc.get(sc.key);
    const e = { scene: sc.num, sceneName: placeName(l.scene) };
    return withNeeds(locationId === undefined ? e : { ...e, locationId }, parsed, l, sc.num);
}

const AREA_LITERAL = /^(?:0x[0-9A-Fa-f]+|\p{Nd}+)$/u;
const ITEM_GET_INF = pyRe('ItemGetInf\\(({d}+)\\)');

/* gsFlags byte = the explicit GSToken area argument after the name, else the scene number. */
function gsArea(l: Location, scene: number): number {
    const ni = l.args.findIndex(a => a.startsWith('"'));
    const tail = l.args.slice(ni + 1).filter(a => AREA_LITERAL.test(a));
    return tail[0] === undefined ? scene : pyIntBase0(tail[0]);
}

function gsTrack(l: Location, scene: number): RawTrack {
    return { track: 'gs', area: gsArea(l, scene), mask: l.flag };
}

/* the frogs' and the House of Skulltula's, by the names SoH's z64save.h gives them */
const EVENT_NAMES: ReadonlyMap<string, number> = new Map([
    ['EVENTCHKINF_SONGS_FOR_FROGS_CHOIR', 0xd0],
    ['EVENTCHKINF_SONGS_FOR_FROGS_STORMS', 0xd6],
]);
const EVENT_CHK_INF = pyRe('EventChkInf\\(({w}+)\\)');
/* ITEMGETINF_DEKU_SCRUB_HEART_PIECE, set by the scrub that sells one (z_en_dns.c); the location
 * list names only the randomizer's own flag for it */
const HEART_SCRUB = { actor: 'ACTOR_EN_DNS', flag: 0x0b };

function eventTrack(args: string): RawTrack | undefined {
    const name = EVENT_CHK_INF.exec(args)?.[1];
    if (name === undefined) return undefined;
    const flag = EVENT_NAMES.get(name) ?? (AREA_LITERAL.test(name) ? pyIntBase0(name) : undefined);
    return flag === undefined ? undefined : { track: 'event', flag };
}

function heartTrack(l: Location): RawTrack {
    const args = l.args.join(' ');
    const m = ITEM_GET_INF.exec(args);
    if (m) return { track: 'itemGetInf', flag: pyIntDecimal(m[1] ?? '') };
    if (l.args.includes(HEART_SCRUB.actor)) return { track: 'itemGetInf', flag: HEART_SCRUB.flag };
    if (l.kind === 'chest') return { track: 'chest', flag: l.flag };
    if (l.kind === 'collect') return { track: 'collect', flag: l.flag };
    return eventTrack(args) ?? { track: 'untracked' };
}

function heartName(places: CheckPlaces, l: Location, scene: number, track: RawTrack): string {
    switch (track.track) {
        case 'chest':
            return chestPlace(places, l, scene);
        case 'collect':
            return placeOf(places.hearts, `collect_${scene}_${track.flag}`, l);
        case 'itemGetInf':
        case 'event':
            return placeOf(places.hearts, `${track.track}_${track.flag}`, l);
        case 'gs':
        case 'untracked':
            return placeOf(places.hearts, `scene_${scene}`, l);
    }
}

/* the Treasure Chest Game's prize, listed as its last chest, and the scrub's, on sale */
const isHeart = (l: Location): boolean =>
    l.args.includes('RG_PIECE_OF_HEART') || l.args.includes('RG_TREASURE_GAME_HEART');
/* these two came to the list after the others: last, so the others keep the ids they had */
const isLateHeart = (l: Location): boolean =>
    l.args.includes('RG_TREASURE_GAME_HEART') || l.args.includes(HEART_SCRUB.actor);

/** Every vanilla Gold Skulltula and Piece of Heart, with how its collected state is tracked. */
function buildCollectibles(
    { parsed, places }: NoteSources,
    sceneToLoc: Map<string, string>,
): { gs: RawEntry[]; hearts: RawEntry[] } {
    const gs: RawEntry[] = [];
    const hearts: RawEntry[] = [];
    const late: RawEntry[] = [];
    for (const l of parsed.locs) {
        const e = isVanilla(l) ? rawBase(parsed, sceneToLoc, l) : undefined;
        if (e === undefined) continue;
        if (l.kind === 'gs') {
            const name = tokenPlace(places, l, e.scene);
            gs.push({ ...e, name, ...notInMasterQuest(l), ...gsTrack(l, e.scene) });
        } else if (isHeart(l)) {
            const track = heartTrack(l);
            const heart = { ...e, name: heartName(places, l, e.scene, track), ...track };
            (isLateHeart(l) ? late : hearts).push(heart);
        }
    }
    return { gs, hearts: [...hearts, ...late] };
}

/** Every vanilla chest, in the same raw shape as the hearts. */
function allChests({ parsed, places }: NoteSources, sceneToLoc: Map<string, string>): RawEntry[] {
    const out: RawEntry[] = [];
    for (const l of parsed.locs) {
        if (l.kind !== 'chest' || !isVanilla(l) || l.scene === CHEST_GAME) continue;
        const e = rawBase(parsed, sceneToLoc, l);
        if (!e) continue;
        const name = chestName(places, l, e.scene);
        out.push({ ...e, name, ...notInMasterQuest(l), track: 'chest', flag: l.flag });
    }
    return out;
}

const FLAG_BITS_PER_BYTE = 8;
const SCENE_FLAG_BYTES = 4;

/* Floor division and a non-negative remainder, as Python's >> 3 and & 7 give for any int. */
function bit(set: string, flagBit: number, byteOffset = 0): BitCondition {
    const index = byteOffset + Math.floor(flagBit / FLAG_BITS_PER_BYTE);
    const shift = ((flagBit % FLAG_BITS_PER_BYTE) + FLAG_BITS_PER_BYTE) % FLAG_BITS_PER_BYTE;
    return { bit: { set, index, mask: 2 ** shift } };
}

/**
 * The @mabelguide/sdk condition matching the OoT decoder's v2 flag sets: gs = gsFlags bytes;
 * chests/collect = SavedSceneFlags words flattened 4 bytes per scene; itemGetInf and eventChkInf =
 * u16 words as little-endian bytes. undefined = not tracked.
 */
function collectedBy(raw: RawEntry): BitCondition | undefined {
    switch (raw.track) {
        case 'gs':
            return gsCollectedBy(raw.area, raw.mask);
        case 'chest':
            /* the map's chest pins use the same one (room-pins.ts), so a pin matches its entry */
            return ootChestCollectedBy(raw.scene, raw.flag);
        case 'collect':
            return bit('collect', raw.flag, raw.scene * SCENE_FLAG_BYTES);
        case 'itemGetInf':
            return bit('itemGetInf', raw.flag);
        case 'event':
            return bit('eventChkInf', raw.flag);
        case 'untracked':
            return undefined;
    }
}

function entryIdParts(raw: RawEntry, n: number): [number, number] {
    switch (raw.track) {
        case 'gs':
            return [raw.area, raw.mask];
        case 'chest':
        case 'collect':
        case 'itemGetInf':
            return [raw.flag, n];
        /* an event's heart keeps the id it had before its flag was read */
        case 'event':
        case 'untracked':
            return [n, n];
    }
}

const GROTTOS = 0x3e;

/* the place whose hole leads to a grotto's chest, where the grotto is shared by several (OOT-161) */
const holePlaceOf = (scene: number, flag: number): string | undefined =>
    scene === GROTTOS ? OOT_GROTTO_CHEST_PLACES.get(flag) : undefined;

/* a heart the game ties to no flag the pack reads is won where another pin already stands */
const UNTRACKED_HEART_PINS: ReadonlyMap<number, string> = new Map([
    [53, 'act_r0_1'], // the lady who lost her dog
    [73, 'fishing'],
    [93, 'archery'],
]);

type PinLink = Pick<CollectibleEntry, 'locationId' | 'pinId'>;

/* where a row's mark is, for "Show on map" (OOT-160): a place with no map has none */
function pinLink(raw: RawEntry): PinLink {
    if (raw.locationId === undefined) return {};
    const here = (pinId: string | undefined): PinLink => ({
        locationId: raw.locationId,
        ...(pinId === undefined ? {} : { pinId }),
    });
    switch (raw.track) {
        case 'gs':
            return here(`gs_${raw.area}_${raw.mask}`);
        case 'chest': {
            const hole = holePlaceOf(raw.scene, raw.flag);
            return hole === undefined ? here(`chest_${raw.flag}`) : { locationId: hole, pinId: grottoChestPin(raw.flag) };
        }
        case 'collect':
            return findGivenHeartPin(`collect_${raw.scene}_${raw.flag}`) ?? here(`heart_c${raw.flag}`);
        case 'itemGetInf':
        case 'event':
            return findGivenHeartPin(`${raw.track}_${raw.flag}`) ?? here(undefined);
        case 'untracked':
            return here(UNTRACKED_HEART_PINS.get(raw.scene));
    }
}

function toEntry(raw: RawEntry, kind: string, n: number): CollectibleEntry {
    const [a, b] = entryIdParts(raw, n);
    const cond = collectedBy(raw);
    return {
        id: `${kind}-${raw.scene}-${a}-${b}`,
        name: raw.name,
        ...pinLink(raw),
        locationName: raw.sceneName,
        ...(cond ? { collectedBy: cond } : {}),
        ...(raw.needs === undefined ? {} : { needs: raw.needs }),
        ...(raw.when === undefined ? {} : { when: raw.when }),
    };
}

function toEntries(raws: RawEntry[], kind: string): CollectibleEntry[] {
    const entries = raws.map((r, i) => toEntry(r, kind, i));
    if (new Set(entries.map(e => e.id)).size !== entries.length) {
        throw new Error(`duplicate collectible ids in ${kind}`);
    }
    return entries;
}

export interface CheckNotes {
    schemaVersion: number;
    gameId: string;
    source: { repo: string; tag: string; sha: string };
    locations: Map<string, LocationNotes>;
    collectibleSets: {
        gs: CollectibleEntry[];
        hearts: CollectibleEntry[];
        chests: CollectibleEntry[];
    };
}

export function buildCheckNotes(
    parsed: SohParsed,
    locMap: LocMap,
    places: CheckPlaces = CHECK_PLACES,
): CheckNotes {
    const sources = { parsed, places };
    const sceneToLoc = firstLocationPerScene(locMap);
    const col = buildCollectibles(sources, sceneToLoc);
    return {
        schemaVersion: 4,
        gameId: 'ship-of-harkinian',
        source: { repo: SOH_REPO, tag: SOH_TAG, sha: SOH_SHA },
        locations: buildLocations(sources, locMap),
        collectibleSets: {
            gs: toEntries(col.gs, 'gs'),
            hearts: toEntries(col.hearts, 'hearts'),
            chests: toEntries(allChests(sources, sceneToLoc), 'chests'),
        },
    };
}
