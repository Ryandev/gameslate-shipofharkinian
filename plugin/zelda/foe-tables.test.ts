import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
    evidenceFaults,
    FoeSource,
    strongClaimFaults,
    weaponsClaimed,
    weaponsNamed,
    type FoeWeapons,
} from './foe-tables.js';
import { tipFaults } from './foe-tips-check.js';

/* the reader the gated tests trust, on a made-up actor: a claim the source denies is a fault */
type Weapon = 'nut' | 'stick' | 'bomb';
const WEAPONS: FoeWeapons<Weapon> = {
    rows: { nut: [0], stick: [1], bomb: [3] },
    any: ['stick', 'bomb'],
    words: [
        [/big sticks?/g, ['bomb']],
        [/sticks?/g, ['stick']],
        [/any weapon/g, ['any']],
    ],
};
const src = mkdtempSync(path.join(tmpdir(), 'foe-tables-'));
afterAll(() => rmSync(src, { recursive: true, force: true }));

const rows = (first: readonly string[]) =>
    Array.from({ length: 32 }, (_, i) => `DMG_ENTRY(${first[i] ?? '0, 0x0'}),`).join('\n');
const table = (name: string, first: readonly string[]) =>
    `static DamageTable ${name} = {\n${rows(first)}\n};\n`;
const collider = (mask: string) => `{ 0x00000000, 0x00, 0x00 },\n{ ${mask}, 0x00, 0x00 },\n`;
function actor(name: string, text: string): string {
    const dir = path.join(src, 'overlays/actors', `ovl_${name}`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, `z_${name.toLowerCase()}.c`), text);
    return name;
}
mkdirSync(path.join(src, 'code'), { recursive: true });
writeFileSync(
    path.join(src, 'code/z_collision_btltbls.c'),
    rows(['0, 0x1', '1, 0x0']) + rows(['0, 0x1', '0, 0xF', '0, 0x0', '2, 0x0']),
);
const faults = (evidence: Parameters<typeof evidenceFaults<Weapon>>[1]) =>
    evidenceFaults(new FoeSource(src), evidence, WEAPONS);

describe('OOT-102, MM-102: reading a claim against an actor’s source', () => {
    const own = actor(
        'En_Own',
        table('sDamageTable[]', ['0, 0x1', '2, 0x0', '0, 0x0', '4, X_DMGEFF_NONE']) +
            collider('0x00000003') +
            'void EnOwn_Hurt(EnOwn* this) {\n}\nvoid EnOwn_Later(EnOwn* this);\n',
    );

    it('bears out a hit, a stun and a harmless weapon, and faults the opposite of each', () => {
        expect(faults({ actor: own, hurts: ['stick'], stuns: ['nut'] })).toEqual([]);
        expect(
            faults({
                actor: own,
                hurts: ['nut'],
                stuns: ['stick'],
                harmless: ['stick'],
            }),
        ).toHaveLength(3);
    });

    it('takes a weapon no collider lets through as harmless, whatever its row', () => {
        expect(faults({ actor: own, harmless: ['bomb'] })).toEqual([]);
        expect(faults({ actor: own, hurts: ['any'] })).toEqual(['En_Own: bomb is not hurting']);
        expect(faults({ actor: own, borrowedCollider: true, hurts: ['any'] })).toEqual([]);
    });

    it('wants each function named to have a body', () => {
        expect(faults({ actor: own, code: ['EnOwn_Hurt'] })).toEqual([]);
        expect(faults({ actor: own, code: ['EnOwn_Later'] })).toEqual([
            'En_Own: no function EnOwn_Later',
        ]);
    });

    it('wants the evidence to name a function that sets a mask as the game runs', () => {
        const shifty = actor(
            'En_Shifty',
            collider('0xFFFFFFFF') +
                'void EnShifty_Up(EnShifty* this) {\n    this->body.info.bumper.dmgFlags = 0x2;\n}\n' +
                'void EnShifty_Idle(EnShifty* this) {\n    if (x.bumper.dmgFlags == 2) {}\n}\n',
        );
        const fault = 'En_Shifty: name in code what sets its mask: EnShifty_Up';
        expect(faults({ actor: shifty, hurts: ['any'] })).toEqual([fault]);
        expect(faults({ actor: shifty, code: ['EnShifty_Idle'] })).toEqual([fault]);
        expect(faults({ actor: shifty, hurts: ['any'], code: ['EnShifty_Up'] })).toEqual([]);
    });

    it('takes "nothing" at its word: no damage, no effect', () => {
        expect(faults({ actor: own, nothing: ['bomb'] })).toEqual([]);
        expect(faults({ actor: own, nothing: ['nut'] })).toEqual([
            'En_Own: nut is not doing nothing',
        ]);
    });

    it('wants "only" to leave no other weapon that hurts', () => {
        const both = actor(
            'En_Both',
            table('sT', ['0, 0', '1, 0', '0, 0', '1, 0']) + collider('0xFFFFFFFF'),
        );
        expect(faults({ actor: both, hurts: ['any'], only: 'table' })).toEqual([]);
        expect(faults({ actor: both, hurts: ['bomb'], only: 'table' })).toHaveLength(1);
    });

    it('reads which way a hookshot pulls from the actor’s flags', () => {
        const pulled = actor(
            'En_Pulled',
            `FLAGS (ACTOR_FLAG_HOOKSHOT_PULLS_PLAYER)\n${collider('0x00000001')}`,
        );
        expect(faults({ actor: pulled, pulls: 'you' })).toEqual([]);
        expect(faults({ actor: pulled, pulls: 'it' })).toHaveLength(1);
    });

    it.each([
        ['watches for a shot', 'shot = Actor_GetProjectileActor(play, &this->actor, 600.0f);'],
        [
            'watches for a shot in Majora’s Mask',
            'shot = func_800BC270(play, &this->actor, 80.0f, 1);',
        ],
        ['turns hard', 'this->body.base.acFlags |= AC_HARD;'],
        ['turns soft', 'this->body.base.acFlags &= ~AC_HARD;'],
    ])('wants a note of when the claims hold for an enemy that %s', (what, line) => {
        const name = `En_${what.replace(/\W/g, '')}`;
        const shy = actor(name, `${collider('0xFFFFFFFF')}void X(void) {\n    ${line}\n}\n`);
        expect(faults({ actor: shy })).toEqual([
            `${name}: dodges or hardens: say when its claims hold`,
        ]);
        expect(faults({ actor: shy, when: 'on the ground' })).toEqual([]);
    });

    it('reads the numbered preset an actor asks for', () => {
        const preset = actor('En_Preset', `DamageTable_Get(1);\n${collider('0xFFFFFFFF')}`);
        expect(faults({ actor: preset, hurts: ['bomb'], stuns: ['stick', 'nut'] })).toEqual([]);
    });

    it('takes an actor with no table as hurt by a weapon’s own damage, a nut having none', () => {
        const plain = actor('En_Plain', collider('0xFFFFFFFF'));
        expect(faults({ actor: plain, hurts: ['any'], stuns: ['nut'] })).toEqual([]);
    });

    it('refuses to guess: two tables unnamed, a table not read, no collider', () => {
        const two = actor('En_Two', table('sA', []) + table('sB', ['1, 0x0']) + collider('0x1'));
        expect(() => faults({ actor: two })).toThrow('name one');
        expect(() => faults({ actor: two, table: 'sC' })).toThrow('no table sC');
        const odd = actor('En_Odd', `ODD(DMG_ENTRY(1, 0x0))${collider('0x00000001')}`);
        expect(() => faults({ actor: odd })).toThrow("wasn't read");
        expect(() => faults({ actor: actor('En_Bare', table('sA', [])) })).toThrow('no collider');
    });
});

describe('the weapons a tip names', () => {
    it('takes the longer wording first, and "any weapon" as every one it stands for', () => {
        expect(weaponsNamed('Use a big stick.', WEAPONS)).toEqual([['bomb']]);
        expect(weaponsNamed('Use a stick or any weapon.', WEAPONS)).toEqual([['stick'], ['any']]);
        expect([...weaponsClaimed([{ actor: 'En_Own', hurts: ['any'] }], WEAPONS)].sort()).toEqual([
            'any',
            'bomb',
            'stick',
        ]);
    });
});

describe('the strong claims of a tip', () => {
    const said = (tip: string, evidence: Parameters<typeof evidenceFaults<Weapon>>[1]) =>
        strongClaimFaults(tip, [evidence], WEAPONS);

    it('must each be made by its evidence', () => {
        const mild = { actor: 'En_Own', harmless: ['stick'] } as const;
        expect(said('Hit it, and a stick does nothing.', mild)).toEqual(['stick does nothing']);
        expect(
            said('Hit it, and a stick does nothing.', {
                actor: 'En_Own',
                nothing: ['stick'],
            }),
        ).toEqual([]);
        expect(said('The hookshot only pulls you to it.', mild)).toEqual([
            'the hookshot pulls you',
        ]);
        expect(said('The hookshot pulls it to you.', { ...mild, pulls: 'it' })).toEqual([]);
        expect(said('Only a stick hurts it.', mild)).toEqual(['only']);
        expect(said('Only a stick hurts it.', { ...mild, only: 'code' })).toEqual([]);
    });
});

describe('OOT-101, MM-101: what a tip may not do', () => {
    it.each([
        ['x'.repeat(180) + '.', '181 characters'],
        ['One. Two. Three. Four.', '4 sentences'],
        ['No stop', 'ends with no full stop'],
        ['Come back as an adult.', 'tells of adult'],
    ])('%.30s', (tip, fault) => {
        expect(tipFaults({ Foe: tip })).toEqual([`Foe: ${fault}`]);
        expect(tipFaults({ Foe: 'Hit it.' })).toEqual([]);
    });
});
