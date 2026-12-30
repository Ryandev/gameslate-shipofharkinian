import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { guard, guardNotNull } from '@mabelguide/sdk';

/*
 * Test support: what a tip on beating an enemy claims, and the reader that checks it against the
 * games' own source (a checkout on the developer's machine; nothing of it is kept here).
 *
 * An actor's damage table has one row a weapon, `DMG_ENTRY(damage, effect)`, and each of its
 * colliders a mask of the weapons that can touch it. An actor with no table takes each weapon's
 * own damage. The number is the damage itself in Ocarina of Time; in Majora's Mask it picks a
 * multiplier of the weapon's own damage (z_collision_check.c, sDamageMultipliers), so a bigger
 * number there is not a harder hit.
 */

/** Which way a hookshot pulls, in the tips' own words. */
export type Pull = 'it' | 'you';
const PULL_FLAGS = {
    it: 'ACTOR_FLAG_HOOKSHOT_PULLS_ACTOR',
    you: 'ACTOR_FLAG_HOOKSHOT_PULLS_PLAYER',
};

/** What one actor's source says of the weapons a tip names. */
export interface FoeEvidence<W extends string> {
    /** the actor's overlay, `En_Test` */
    actor: string;
    /** its damage table, when the actor has several */
    table?: string;
    /** its source declares no collider: Dark Link wears the player's, which anything touches */
    borrowedCollider?: true;
    /** touches it and does damage */
    hurts?: readonly (W | 'any')[];
    /** touches it, does no damage and has an effect (a stun, a freeze) */
    stuns?: readonly W[];
    /** does no damage: masked out, or a row of 0 */
    harmless?: readonly W[];
    /** does nothing at all: no damage, no effect, and a hookshot takes no hold */
    nothing?: readonly W[];
    /** a hookshot takes hold and pulls the enemy to the player, or the player to it */
    pulls?: Pull;
    /** no weapon outside this evidence does it damage: by its table, or by the functions in `code` */
    only?: 'table' | 'code';
    /** when the claims hold, for an actor that dodges shots or turns hard and soft as it moves */
    when?: string;
    /** what `code` decides, not the table: a bomb in the mouth, a ball of light knocked back */
    inCode?: readonly W[];
    /** the functions that hold when it is open, and what a weapon does beyond its row */
    code?: readonly string[];
}

export type FoeEvidenceBook<W extends string> = Readonly<
    Record<string, readonly [FoeEvidence<W>, ...FoeEvidence<W>[]]>
>;

export interface FoeWeapons<W extends string> {
    /** each weapon's rows in a damage table, as bit numbers; all of them must bear a claim out */
    rows: Readonly<Record<W, readonly number[]>>;
    /** what a tip's "any weapon" stands for */
    any: readonly W[];
    /** how a tip words each weapon; the longer wording first, as it is taken out of the text */
    words: readonly (readonly [RegExp, readonly (W | 'any')[]])[];
}

/** The weapons a tip names, each as the ids any one of which may bear it out. */
export function weaponsNamed<W extends string>(tip: string, { words }: FoeWeapons<W>) {
    const named: (readonly (W | 'any')[])[] = [];
    let rest = tip;
    for (const [wording, ids] of words) {
        const without = rest.replace(wording, ' ');
        if (without !== rest) named.push(ids);
        rest = without;
    }
    return named;
}

/** What a tip claims beyond naming a weapon: does nothing, pulls, and is the only one. */
export function strongClaims<W extends string>(tip: string, weapons: FoeWeapons<W>) {
    const clauses = tip.split(/[.;:]|, (?:and|but|so) /);
    return {
        nothing: clauses
            .filter(c => /\b(do|does) nothing\b/.test(c))
            .flatMap(c => weaponsNamed(c, weapons)),
        pulls: /hookshot (?:only )?pulls (it|you)\b/.exec(tip)?.[1],
        only: /\bOnly [^.;:]*\b(hurts?|works?|destroys?)\b/.test(tip),
    };
}

/** The strong claims of a tip that its evidence doesn't make. */
export function strongClaimFaults<W extends string>(
    tip: string,
    evidence: readonly FoeEvidence<W>[],
    weapons: FoeWeapons<W>,
): string[] {
    const { nothing, pulls, only } = strongClaims(tip, weapons);
    const idle = new Set<W | 'any'>(evidence.flatMap(e => e.nothing ?? []));
    return [
        ...nothing
            .filter(ids => !ids.some(id => idle.has(id)))
            .map(ids => `${ids[0]} does nothing`),
        ...(pulls && !evidence.some(e => e.pulls === pulls) ? [`the hookshot pulls ${pulls}`] : []),
        ...(only && !evidence.some(e => e.only) ? ['only'] : []),
    ];
}

/** Every weapon the evidence of one enemy speaks of. */
export function weaponsClaimed<W extends string>(
    evidence: readonly FoeEvidence<W>[],
    { any }: FoeWeapons<W>,
) {
    const claimed = new Set(
        evidence.flatMap(e => [
            ...(e.hurts ?? []),
            ...(e.stuns ?? []),
            ...(e.harmless ?? []),
            ...(e.nothing ?? []),
            ...(e.inCode ?? []),
        ]),
    );
    if (claimed.has('any')) for (const id of any) claimed.add(id);
    return claimed;
}

interface Row {
    damage: number;
    /** whether the row names an effect at all */
    effect: boolean;
}
const ROWS = 32;
const NUT_BIT = 0;
const EVERY_WEAPON = 0xffffffff;

const rowsIn = (text: string): Row[] =>
    [...text.matchAll(/DMG_ENTRY\(\s*(\d+)\s*,\s*([^)]+?)\s*\)/g)].map(m => ({
        damage: Number(m[1]),
        effect: !/^(0|0x0|\w*DMGEFF\w*_(NONE|IMMUNE(_\w)?))$/.test(m[2] ?? ''),
    }));

/** Reads the actors of one checkout: `src` is its folder holding `overlays/` and `code/`. */
export class FoeSource {
    constructor(private readonly src: string) {}

    text(actor: string): string {
        const dir = path.join(this.src, 'overlays/actors', `ovl_${actor}`);
        const files = readdirSync(dir).filter(f => /^z_.*\.c$/.test(f));
        return files.map(f => readFileSync(path.join(dir, f), 'utf8')).join('\n');
    }

    hasFunction(actor: string, name: string): boolean {
        return new RegExp(`^[\\w* ]+\\b${name}\\([^;{]*\\)\\s*\\{`, 'm').test(this.text(actor));
    }

    /** The 32 rows of an actor's table; null when it takes each weapon's own damage. */
    rows(actor: string, table?: string): Row[] | null {
        const text = this.text(actor);
        const own = [...text.matchAll(/DamageTable\s+(\w+)(?:\[\])?\s*=\s*\{([\s\S]*?)\};/g)];
        const preset = /DamageTable_Get\((\w+)\)/.exec(text)?.[1];
        guard(
            own.length > 0 || !text.includes('DMG_ENTRY'),
            () => `${actor}: its table wasn't read`,
        );
        const wanted = table === undefined ? own : own.filter(m => m[1] === table);
        guard(table === undefined || wanted.length === 1, () => `${actor} has no table ${table}`);
        guard(wanted.length < 2, () => `${actor} has ${wanted.length} tables: name one`);
        const [only] = wanted;
        if (only) return this.whole(actor, rowsIn(only[2] ?? ''));
        return preset === undefined ? null : this.preset(Number(preset));
    }

    private preset(n: number): Row[] {
        const all = rowsIn(readFileSync(path.join(this.src, 'code/z_collision_btltbls.c'), 'utf8'));
        return this.whole(`preset ${n}`, all.slice(n * ROWS, (n + 1) * ROWS));
    }

    private whole(what: string, rows: Row[]): Row[] {
        guard(rows.length === ROWS, () => `${what}: ${rows.length} rows, not ${ROWS}`);
        return rows;
    }

    /** The functions that change a collider's mask as the game runs, which `touchedBy` can't see. */
    maskSetters(actor: string): string[] {
        const functions = this.text(actor).matchAll(
            /^[\w* ]+\b(\w+)\([^;{]*\)\s*\{([\s\S]*?)^\}/gm,
        );
        return [...functions]
            .filter(m => /\b(bumper|acDmgInfo)\.dmgFlags\s*[|&]?=[^=]/.test(m[2] ?? ''))
            .map(m => m[1] ?? '');
    }

    /** Whether it watches for shots, or turns its collider hard and soft: a table can't say when. */
    changesGuard(actor: string): boolean {
        return /Actor_GetProjectileActor|func_800BC(270|444)|_DodgeRanged\(|acFlags\s*[|&]=\s*~?\(?AC_HARD/.test(
            this.text(actor),
        );
    }

    /** Every weapon that can touch some part of the actor: its colliders' bumper masks together. */
    touchedBy(actor: string): number {
        const elements = this.text(actor).matchAll(
            /\{\s*0x[0-9A-Fa-f]{8},\s*0x\w+,\s*0x\w+\s*\},\s*\{\s*(0x[0-9A-Fa-f]{8}),/g,
        );
        const masks = [...elements].map(m => Number(m[1]));
        guard(masks.length > 0, () => `${actor}: no collider read`);
        return masks.reduce((all, mask) => (all | mask) >>> 0, 0);
    }
}

/** What the source says against one actor's evidence; empty when it bears every claim out. */
export function evidenceFaults<W extends string>(
    source: FoeSource,
    evidence: FoeEvidence<W>,
    weapons: FoeWeapons<W>,
): string[] {
    const { actor, table, borrowedCollider } = evidence;
    const rows = source.rows(actor, table);
    const mask = borrowedCollider ? EVERY_WEAPON : source.touchedBy(actor);
    const rowOf = (bit: number): Row => {
        if (((mask >>> bit) & 1) === 0) return { damage: 0, effect: false };
        if (rows === null) return { damage: bit === NUT_BIT ? 0 : 1, effect: bit === NUT_BIT };
        const row = rows[bit];
        guardNotNull(row, `${actor}: no row ${bit}`);
        return row;
    };
    const check = (ids: readonly (W | 'any')[], word: string, holds: (row: Row) => boolean) =>
        ids
            .flatMap(id => (id === 'any' ? weapons.any : [id]))
            .filter(id => !weapons.rows[id].every(bit => holds(rowOf(bit))))
            .map(id => `${actor}: ${id} is not ${word}`);
    const isWeapon = (id: string): id is W => id in weapons.rows;
    const idle = evidence.nothing ?? [];
    const pulled = Object.values(PULL_FLAGS).some(flag => source.text(actor).includes(flag));
    const { pulls } = evidence;
    const claimed = weaponsClaimed([evidence], weapons);
    const others =
        evidence.only === 'table'
            ? Object.keys(weapons.rows)
                  .filter(isWeapon)
                  .filter(id => !claimed.has(id))
            : [];
    const missing = (evidence.code ?? []).filter(name => !source.hasFunction(actor, name));
    /* a mask set at run time can deny what the written ones allow: the evidence must know of it */
    const setters = borrowedCollider ? [] : source.maskSetters(actor);
    const unread = setters.length > 0 && !setters.some(name => evidence.code?.includes(name));
    return [
        ...(source.changesGuard(actor) && !evidence.when
            ? [`${actor}: dodges or hardens: say when its claims hold`]
            : []),
        ...(unread ? [`${actor}: name in code what sets its mask: ${setters.join(', ')}`] : []),
        ...check(evidence.hurts ?? [], 'hurting', row => row.damage > 0),
        ...check(evidence.stuns ?? [], 'stunning', row => row.damage === 0 && row.effect),
        ...check(evidence.harmless ?? [], 'harmless', row => row.damage === 0),
        ...check(idle, 'doing nothing', row => row.damage === 0 && !row.effect),
        ...(idle.some(id => String(id) === 'hookshot') && pulled
            ? [`${actor}: a hookshot pulls`]
            : []),
        ...(pulls && !source.text(actor).includes(PULL_FLAGS[pulls])
            ? [`${actor}: a hookshot does not pull ${pulls}`]
            : []),
        ...check(others, 'harmless, so its weapons are not the only ones', row => row.damage === 0),
        ...missing.map(name => `${actor}: no function ${name}`),
    ];
}
