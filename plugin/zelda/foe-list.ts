import {
    actorLabelToSlug,
    guardNotNull,
    type ActorFacts,
    type ActorFilter,
    type Catalogue,
    type Condition,
} from '@mabelguide/sdk';
import { OFF_THE_TITLE } from './moved.js';

/*
 * Ref's list of enemies (OOT-137 to OOT-139, MM-137 to MM-139): every enemy with a tip, by name, with where it
 * is met and what says it was. Where it stands is read from the player's own archive as the maps are built
 * (tools/foe-places.ts) and never committed; what is here is how a game's places group into areas, and the
 * record that says each was reached.
 *
 * The app draws an enemy whose `seenWhen` reads unknown as met, so each condition here is met or unmet on every
 * state the readers give, the title screen's too.
 */

type FoesReference = NonNullable<NonNullable<Catalogue['actorNotes']>['reference']>;

export interface FoeArea {
    id: string;
    label: string;
    /** its places, each said by its own name; the first is where the filter opens on it */
    places: readonly [string, ...string[]];
    /** places said by the area's own name: a boss's lair, which names the boss, or a nameless grave */
    within?: readonly string[];
    /** the save's record of having come here; standing in one of its places counts too */
    record?: Condition;
    /** no filter before this, though the place was there: nothing in it to meet, and what comes is a twist */
    notBefore?: Condition;
    /** no filter of its own: a hole in the ground that could be anywhere */
    unlisted?: true;
    /**
     * a dungeon: its name waits until Link has come to it. What it holds is the dungeons the story has taken him
     * through by then, in the plain game.
     */
    dungeonAfter?: readonly string[];
    /** as `dungeonAfter`, for a country only reached that late */
    after?: readonly string[];
}

export interface FoeBoss {
    lair: string;
    /** when it may be named: the pack's own gate, as Missions has it */
    met: Condition;
}

export interface FoeList {
    /** in the order the story comes to them, which is the list's */
    areas: readonly FoeArea[];
    /** places an enemy may stand in that no area takes: a shop's game */
    ignored: ReadonlySet<string>;
    bosses: Readonly<Record<string, FoeBoss>>;
    /** what says an ordinary enemy was met, from the areas it is found in and its places there */
    metIn(name: string, areas: readonly FoeArea[], places: ReadonlySet<string>): Condition | undefined;
    /** names with a tip for the Map's card that the list leaves out, and why */
    leftOut: Readonly<Record<string, string>>;
}

/** Each enemy's places, by the name its tip has. */
export type FoePlaces = ReadonlyMap<string, ReadonlySet<string>>;

const KIND_FILTER = 'kind';
const BOSS_CHOICE = 'boss';
const AREA_FILTER = 'area';
export const FOES_REFERENCE_ID = 'enemies';

const placesOf = (a: FoeArea): readonly string[] => [...a.places, ...(a.within ?? [])];

/** Come to at some time: the save's record of it, or being there now. */
export const reached = (a: FoeArea): Condition => ({
    any: [...placesOf(a).map(at => ({ at })), ...(a.record ? [a.record] : [])],
});

const offeredWhen = (a: FoeArea): Condition => (a.notBefore ? { all: [a.notBefore, reached(a)] } : reached(a));

/** Met on no state but one with a player's file open. */
export const inAFile = (when: Condition): Condition => ({ all: [OFF_THE_TITLE, when] });

/** The first enemy or boss met, for a list that has nothing to show before it. */
export const anyFoeMet = (list: Pick<FoeList, 'bosses'>, others: readonly Condition[]): Condition =>
    inAFile({ any: [...others, ...Object.values(list.bosses).map(b => b.met)] });

/** The heading of Ref's Enemies and its buttons. */
export function foesReference({ areas }: Pick<FoeList, 'areas'>, intro: string): FoesReference {
    /* the core keeps this order in the one row they make: the places, then the bosses */
    const filters: ActorFilter[] = [
        {
            id: AREA_FILTER,
            label: 'Area',
            startsOnHere: true,
            choices: areas
                .filter(a => !a.unlisted)
                .map(a => ({ id: a.id, label: a.label, locationId: a.places[0], revealWhen: inAFile(offeredWhen(a)) })),
        },
        { id: KIND_FILTER, label: 'Kind', choices: [{ id: BOSS_CHOICE, label: 'Bosses' }] },
    ];
    return { id: FOES_REFERENCE_ID, title: 'Enemies', intro, filters };
}

/** The areas of these places, in the list's order. */
function areasOf(list: FoeList, places: ReadonlySet<string>): FoeArea[] {
    for (const place of places)
        if (!list.ignored.has(place))
            guardNotNull(list.areas.find(a => placesOf(a).includes(place)), `an enemy stands in ${place}, in no area`);
    return list.areas.filter(a => placesOf(a).some(p => places.has(p)));
}

/* true wherever Link is: he may be standing in one of them */
const OTHERS = 'other places';
const NONE_SURE = 'More than one dungeon';

const been = (a: FoeArea): readonly string[] => a.dungeonAfter ?? a.after ?? [];

/**
 * Where an enemy is, on a card that is the same on every save (the app gates the card, not its lines). So a dungeon
 * is named only where Link has been to it however he came to meet the enemy: it is the one place it lives in, or
 * comes before every other. The countries are named, the first by its own places; the rest are "other places".
 */
function whereOf(areas: readonly FoeArea[], places: ReadonlySet<string>, nameOf: (place: string) => string): string[] {
    const [first] = areas;
    if (!first) return [];
    const sure = (a: FoeArea) => areas.every(b => b === a || been(b).includes(a.id));
    const inFull = (a: FoeArea) => [
        ...a.places.filter(p => places.has(p)).map(nameOf),
        ...(a.within?.some(p => places.has(p)) ? [a.label] : []),
    ];
    const told = areas.filter(a => !a.dungeonAfter || sure(a));
    const names = [...new Set(told.flatMap(a => (a === first || sure(a) ? inFull(a) : [a.label])))];
    if (names.length === 0) return [NONE_SURE];
    return [told.length === areas.length ? names.join(', ') : `${names.join(', ')}, and ${OTHERS}`];
}

/**
 * One enemy's part of the notes file that makes it an entry of the list. With no archive to read places from,
 * an ordinary enemy says neither where it is nor, where that is what tells, that it was met.
 */
function entryOf(list: FoeList, name: string, places: ReadonlySet<string>, nameOf: (place: string) => string) {
    const boss = Object.hasOwn(list.bosses, name) ? list.bosses[name] : undefined;
    const areas = areasOf(list, boss ? new Set([boss.lair]) : places);
    const chips = areas.filter(a => !a.unlisted).map(a => a.id);
    const met = boss ? boss.met : list.metIn(name, areas, places);
    const where = whereOf(areas, boss ? new Set([boss.lair]) : places, nameOf);
    const filters = {
        ...(boss ? { [KIND_FILTER]: [BOSS_CHOICE] } : {}),
        ...(chips.length > 0 ? { [AREA_FILTER]: chips } : {}),
    };
    const facts: Omit<ActorFacts, 'tip'> = {
        name,
        picture: actorLabelToSlug(name),
        ...(met ? { seenWhen: inAFile(met) } : {}),
        ...(where.length > 0 ? { where } : {}),
        ...(Object.keys(filters).length > 0 ? { filters } : {}),
    };
    /* in the order the story comes to its first area, a boss last there; one found nowhere, at the end */
    const [first] = areas;
    const at = first ? list.areas.indexOf(first) : list.areas.length;
    return { facts, order: at * 2 + (boss ? 1 : 0) };
}

/** The notes of every enemy, those the list names first and in its order. */
export function foeActors(
    list: FoeList,
    tips: Readonly<Record<string, string>>,
    places: FoePlaces,
    nameOf: (place: string) => string,
): Record<string, ActorFacts> {
    const named = Object.keys(tips).filter(name => !Object.hasOwn(list.leftOut, name));
    const entries = named
        .map(name => ({ name, ...entryOf(list, name, places.get(name) ?? new Set(), nameOf) }))
        .sort((a, b) => a.order - b.order);
    const tipOf = (name: string): string => {
        const tip = tips[name];
        guardNotNull(tip, `${name} has no tip`);
        return tip;
    };
    const actors: Record<string, ActorFacts> = {};
    for (const { name, facts } of entries) actors[actorLabelToSlug(name)] = { ...facts, tip: tipOf(name) };
    for (const name of Object.keys(list.leftOut)) actors[actorLabelToSlug(name)] ??= { tip: tipOf(name) };
    return actors;
}
