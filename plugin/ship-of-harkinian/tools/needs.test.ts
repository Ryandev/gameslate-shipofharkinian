import { describe, expect, it } from 'vitest';
import { atomToNeed, exprToNeeds, placeName, UNNAMED, parseLogicExpr, tokenize } from './needs.js';

describe('placeName', () => {
    it.each([
        ['SCENE_DEKU_TREE', 'Deku Tree'],
        ['SCENE_ZORAS_RIVER', 'Zora’s River'],
        ['SCENE_BOTTOM_OF_THE_WELL', 'Bottom of the Well'],
        ['SCENE_WINDMILL_AND_DAMPES_GRAVE', 'Windmill and Dampé’s Grave'],
    ])('OOT-50: %s', (scene, expected) => {
        expect(placeName(scene)).toBe(expected);
    });
});

describe('atomToNeed', () => {
    it.each<[string, string | boolean | null]>([
        ['true', true],
        [' false ', false],
        ['ctx->GetOption(RSK_X)', false],
        ['logic->CallGossipFairy()', false],
        ['logic->GetTrickOption(RT_X)', false],
        ['logic->CanUse(RG_HOOKSHOT)', 'Hookshot'],
        ['logic->HasItem(RG_NEW_THING)', UNNAMED],
        ['logic->HasItem(RG_GORONS_BRACELET);', "Goron's Bracelet"],
        ['logic->HasItem(RG_CHILD_WALLET)', true],
        ['logic->BombchusEnabled()', true],
        ['logic->CanGroundJump()', false],
        ['logic->GetGSCount() >= 50', '50 tokens'],
        ['logic->CanUse(RG_HOOKSHOT) x', UNNAMED],
        ['logic->CanGetEnemyDrop(RE_GOLD_SKULLTULA)', true],
        ['logic->CanGetEnemyDrop(RE_GOLD_SKULLTULA, ED_BOOMERANG)', 'Hookshot or Boomerang'],
        ['logic->CanGetEnemyDrop(RE_GOLD_SKULLTULA, ED_LONGSHOT_HOOKSHOT)', 'Hookshot'],
        ['logic->SmallKeys(SCENE_X, 1)', '1 small key'],
        ['logic->SmallKeys(SCENE_X, 3)', '3 small keys'],
        ['logic->CanKillEnemy(RE_GOLD_SKULLTULA)', 'a weapon'],
        ['logic->CanKillEnemy(RE_STALFOS)', 'a way to beat the Stalfos'],
        ['logic->CanKillEnemy(RE_NEW)', UNNAMED],
        ['logic->Get(LOGIC_COULD_PLAY_BOWLING)', 'a Bomb Bag'],
        ['logic->Get(LOGIC_NEW)', UNNAMED],
        ['logic->Hearts() >= 3', '3+ hearts'],
        ['logic->Hearts() > 3', '4+ hearts'],
        ['logic->IsChild', 'Child'],
        ['logic->SomethingNew()', UNNAMED],
        ['== 3', null],
    ])('%s', (atom, expected) => {
        expect(atomToNeed(atom)).toBe(expected);
    });
});

describe('tokenize', () => {
    it.each<[string, string[]]>([
        ['a && b', ['a', '&&', 'b']],
        ['!(a||f(b, c))', ['!', '(', 'a', '||', 'f(b, c)', ')']],
        ['x >= 2 && y', ['x >= 2', '&&', 'y']],
        ['a != b', ['a != b']],
        ['  ', []],
    ])('%j', (expr, expected) => {
        expect(tokenize(expr)).toEqual(expected);
    });
});

describe('parseLogicExpr', () => {
    it('binds && tighter than || and tolerates a missing )', () => {
        expect(parseLogicExpr(tokenize('a || b && (c'))).toEqual({
            kind: 'or',
            left: { kind: 'atom', atom: 'a' },
            right: {
                kind: 'and',
                left: { kind: 'atom', atom: 'b' },
                right: { kind: 'atom', atom: 'c' },
            },
        });
    });
});

describe('exprToNeeds', () => {
    it.each<[string[], string[][] | null]>([
        [[], null],
        [['false'], null],
        [['true'], []],
        [
            ['logic->IsChild && logic->AtNight && logic->CanUse(RG_BOOMERANG)'],
            [['Child', 'Boomerang', 'at night']],
        ],
        [
            ['logic->CanUse(RG_HOOKSHOT) || (logic->IsAdult && logic->CanUse(RG_HOOKSHOT))'],
            [['Hookshot']],
        ],
        [
            ['logic->IsAdult || logic->IsChild', 'logic->CanUse(RG_FAIRY_BOW)'],
            [['Adult'], ['Bow'], ['Child']],
        ],
        [
            ['CanUse(RG_FAIRY_BOW) || CanUse(RG_STICKS) || CanUse(RG_NUTS) || CanUse(RG_EPONA)'],
            [['Bow'], ['Deku Nuts'], ['Deku Sticks']],
        ],
        /* OOT-50: a token with no words of ours takes its alternative with it, never shown raw */
        [['logic->SomethingNew() || logic->IsChild'], [['Child']]],
        [['logic->SomethingNew()'], null],
        /* what no one age can do, and what the age named makes of "either" */
        [['logic->IsAdult && logic->CanUse(RG_FAIRY_SLINGSHOT)'], null],
        [['logic->IsAdult && logic->HookshotOrBoomerang()'], [['Adult', 'Hookshot']]],
        [['logic->IsChild && logic->HookshotOrBoomerang()'], [['Child', 'Boomerang']]],
        [['!ctx->GetOption(RSK_X) && logic->IsChild'], [['Child']]],
        [['!logic->IsChild'], []],
        [['!true'], null],
        [['logic->IsChild &&', 'logic->IsAdult'], [['Adult']]],
        [['(logic->IsChild || ctx->X) && logic->HasExplosives'], [['Child', 'explosives']]],
    ])('%j', (exprs, expected) => {
        expect(exprToNeeds(exprs)).toEqual(expected);
    });
});
