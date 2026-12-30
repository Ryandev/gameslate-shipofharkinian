/*
 * SoH access-logic expression -> human requirements, in disjunctive normal form: a list of
 * alternatives, each a list of needs ("Child", "Hookshot", "at night").
 */
import { pyCompareStrings } from '../../shared/py.js';
import {
    ADULT_ONLY,
    AGE_NEEDS,
    CHILD_ONLY,
    ENEMY_NAMES,
    EVENT_NAMES,
    FN_NAMES,
    ITEM_NAMES,
    PLACE_WORDS,
} from './data/names.js';
import {
    pyCapitalize,
    pyIntDecimal,
    pyIsSpace,
    pyRe,
    pySplit,
    pyStrip,
} from '../../shared/py-text.js';
import { append } from '@mabelguide/sdk';

/** Stands for a token data/names.ts doesn't name: an alternative that holds it is never shown. */
export const UNNAMED = '?';
export type Need = string | boolean | null;

/** A scene's constant as a place's name: SCENE_ZORAS_RIVER is "Zora’s River". */
export function placeName(scene: string): string {
    const words = pySplit(scene.replace(/^SCENE_/u, '').replaceAll('_', ' ')).map(pyCapitalize);
    const [first, ...rest] = words.map(w => PLACE_WORDS.get(w) ?? w);
    return first === undefined ? scene : [first, ...rest].join(' ');
}

/* Randomizer-only plumbing that never matters in a normal playthrough: treated as false. */
const FALSE_PREFIXES = ['ctx->', 'CallGossipFairy', 'logic->CallGossipFairy'];

type AtomRule = [RegExp, (m: RegExpExecArray) => Need];

function enemyDropNeed(m: RegExpExecArray): Need {
    const ed = m[1] ?? '';
    if (ed.includes('BOOMERANG')) return 'Hookshot or Boomerang';
    if (ed.includes('HOOKSHOT')) return 'Hookshot';
    /* Collecting a token/drop up close needs nothing; at range it needs a grabber */
    return true;
}

function smallKeysNeed(m: RegExpExecArray): Need {
    const n = pyIntDecimal(m[1] ?? '');
    return `${n} small key${n !== 1 ? 's' : ''}`;
}

function heartsNeed(m: RegExpExecArray): Need {
    return `${pyIntDecimal(m[2] ?? '') + (m[1] === '>' ? 1 : 0)}+ hearts`;
}

function wordNeed(m: RegExpExecArray): Need {
    return FN_NAMES.get(m[1] ?? '') ?? UNNAMED;
}

/* re.match semantics: each pattern is anchored at the start only (and `$` only where Python had it). */
const ATOM_RULES: AtomRule[] = [
    [
        /* one of SoH's own has a stray ";" after it */
        pyRe('^(CanUse|HasItem)\\((RG_{w}+)\\);?$'),
        m => ITEM_NAMES.get(m[2] ?? '') ?? UNNAMED,
    ],
    [pyRe('^CanGetEnemyDrop\\({s}*RE_{w}+{s}*(?:,{s}*(ED_{w}+))?'), enemyDropNeed],
    [pyRe('^SmallKeys\\({s}*SCENE_{w}+{s}*,{s}*({d}+)'), smallKeysNeed],
    [
        pyRe('^CanKillEnemy\\((RE_{w}+)'),
        m => ENEMY_NAMES.get(m[1] ?? '') ?? UNNAMED,
    ],
    [pyRe('^Get\\((LOGIC_{w}+)\\)'), m => EVENT_NAMES.get(m[1] ?? '') ?? UNNAMED],
    [pyRe('^GetGSCount\\(\\){s}*>={s}*({d}+)'), m => `${pyIntDecimal(m[1] ?? '')} tokens`],
    [pyRe('^Hearts\\(\\){s}*(>=|>){s}*({d}+)'), heartsNeed],
    [pyRe('^({w}+)'), wordNeed],
];

export function atomToNeed(atom: string): Need {
    const stripped = pyStrip(atom);
    if (stripped === 'true') return true;
    if (stripped === 'false') return false;
    if (
        FALSE_PREFIXES.some(p => stripped.startsWith(p)) ||
        stripped.includes('GetTrickOption') ||
        stripped.includes('GetOption')
    ) {
        return false;
    }
    const a = stripped.replaceAll('logic->', '');
    for (const [re, toNeed] of ATOM_RULES) {
        const m = re.exec(a);
        if (m) return toNeed(m);
    }
    return null;
}

/* An atom runs to the next top-level && / || / ), keeping balanced call parens and comparisons. */
function atomEnd(expr: string, start: number): number {
    let j = start;
    let depth = 0;
    while (j < expr.length) {
        const c = expr.charAt(j);
        if (c === '(') depth++;
        else if (c === ')') {
            if (depth === 0) break;
            depth--;
        } else if (depth === 0 && (expr.startsWith('&&', j) || expr.startsWith('||', j))) break;
        j++;
    }
    return j;
}

export function tokenize(expr: string): string[] {
    const toks: string[] = [];
    let i = 0;
    while (i < expr.length) {
        const c = expr.charAt(i);
        if (pyIsSpace(c)) {
            i++;
        } else if (expr.startsWith('&&', i) || expr.startsWith('||', i)) {
            toks.push(expr.slice(i, i + 2));
            i += 2;
        } else if (c === '!' || c === '(' || c === ')') {
            toks.push(c);
            i++;
        } else {
            const j = atomEnd(expr, i);
            toks.push(pyStrip(expr.slice(i, j)));
            i = j;
        }
    }
    return toks;
}

export type LogicNode =
    | { kind: 'atom'; atom: string }
    | { kind: 'not'; inner: LogicNode }
    | { kind: 'and' | 'or'; left: LogicNode; right: LogicNode };

/** The Python parser's IndexError: the expression ended where an operand was expected. */
export class TokensExhausted extends Error {}

class Parser {
    private pos = 0;
    constructor(private readonly tokens: string[]) {}

    private peek(): string | undefined {
        return this.tokens[this.pos];
    }

    private take(): string {
        const tok = this.tokens[this.pos];
        this.pos++;
        if (tok === undefined) throw new TokensExhausted('logic expression ended early');
        return tok;
    }

    parseOr(): LogicNode {
        let node = this.parseAnd();
        while (this.peek() === '||') {
            this.take();
            node = { kind: 'or', left: node, right: this.parseAnd() };
        }
        return node;
    }

    private parseAnd(): LogicNode {
        let node = this.parseNot();
        while (this.peek() === '&&') {
            this.take();
            node = { kind: 'and', left: node, right: this.parseNot() };
        }
        return node;
    }

    private parseNot(): LogicNode {
        if (this.peek() === '!') {
            this.take();
            return { kind: 'not', inner: this.parseNot() };
        }
        if (this.peek() === '(') {
            this.take();
            const n = this.parseOr();
            if (this.peek() === ')') this.take();
            return n;
        }
        return { kind: 'atom', atom: this.take() };
    }
}

/* Unparsed trailing tokens are ignored, as in the Python original. */
export const parseLogicExpr = (tokens: string[]): LogicNode => new Parser(tokens).parseOr();

/** A frozenset of needs, held sorted and unique so equal sets compare by key. */
type NeedSet = readonly string[];

const setKey = (s: NeedSet): string => s.join('\u0000');

function union(a: NeedSet, b: NeedSet): NeedSet {
    return [...new Set([...a, ...b])].sort(pyCompareStrings);
}

const isProperSubset = (o: NeedSet, r: NeedSet): boolean =>
    o.length < r.length && o.every(n => r.includes(n));

/* dict.fromkeys de-duplication, then absorption: drop alternatives that are supersets of another. */
function absorb(alts: NeedSet[]): NeedSet[] {
    const unique = [...new Map(alts.map(s => [setKey(s), s])).values()];
    return unique.filter(r => !unique.some(o => isProperSubset(o, r)));
}

const ALWAYS: NeedSet[] = [[]];
const NEVER: NeedSet[] = [];

function atomDnf(atom: string): NeedSet[] {
    const need = atomToNeed(atom);
    if (need === true || need === null) return ALWAYS;
    if (need === false) return NEVER;
    return [[need]];
}

/* Only negations of constants/plumbing are meaningful here; anything else is no constraint. */
function notDnf(inner: LogicNode): NeedSet[] {
    if (inner.kind === 'atom') {
        const need = atomToNeed(inner.atom);
        if (need === false) return ALWAYS;
        if (need === true) return NEVER;
    }
    return ALWAYS;
}

/** Alternatives, each a set of needs. [] = impossible, [[]] = always. */
export function dnf(node: LogicNode): NeedSet[] {
    switch (node.kind) {
        case 'atom':
            return atomDnf(node.atom);
        case 'not':
            return notDnf(node.inner);
        case 'or':
            return absorb([...dnf(node.left), ...dnf(node.right)]);
        case 'and': {
            const a = dnf(node.left);
            const b = dnf(node.right);
            return absorb(a.flatMap(x => b.map(y => union(x, y))));
        }
    }
}

/** Age first, items/abilities next, time-of-day last. */
function needRank(n: string): [number, string] {
    if (n === 'Child' || n === 'Adult') return [0, n];
    if (n === 'at night' || n === 'during the day') return [2, n];
    return [1, n.toLowerCase()];
}

function compareNeeds(a: string, b: string): number {
    const [ra, sa] = needRank(a);
    const [rb, sb] = needRank(b);
    return ra - rb || pyCompareStrings(sa, sb);
}

/* key=(len(s), sorted(s)): NeedSets are already sorted, so compare them element-wise. */
function compareAlternatives(a: NeedSet, b: NeedSet): number {
    if (a.length !== b.length) return a.length - b.length;
    for (let i = 0; i < a.length; i++) {
        const d = pyCompareStrings(a[i] ?? '', b[i] ?? '');
        if (d !== 0) return d;
    }
    return 0;
}

const MAX_ALTERNATIVES = 3;

/* Link is one age at a time, and a need no one put in words says nothing. */
const isShowable = (alt: NeedSet): boolean =>
    !alt.includes(UNNAMED) &&
    !(alt.some(n => CHILD_ONLY.has(n)) && alt.some(n => ADULT_ONLY.has(n)));

/* "Hookshot or Boomerang" beside "Adult" is only the one that Link can use at that age. */
function forAge(alt: NeedSet): NeedSet {
    const age = AGE_NEEDS.find(([a]) => alt.includes(a))?.[1];
    return age === undefined ? alt : union([], alt.map(n => age.get(n) ?? n));
}

/** Needs for a check from all its access expressions: null = unreachable or not in words, [] =
 * none. */
export function exprToNeeds(exprs: readonly string[]): string[][] | null {
    const alts: NeedSet[] = [];
    for (const e of exprs) {
        try {
            append(alts, dnf(parseLogicExpr(tokenize(e))));
        } catch (err) {
            if (!(err instanceof TokensExhausted)) throw err;
        }
    }
    const kept = absorb(alts.filter(isShowable).map(forAge));
    if (kept.length === 0) return null;
    if (kept.some(a => a.length === 0)) return [];
    return [...kept]
        .sort(compareAlternatives)
        .slice(0, MAX_ALTERNATIVES)
        .map(a => [...a].sort(compareNeeds));
}
