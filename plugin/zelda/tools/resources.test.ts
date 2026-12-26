import { describe, expect, it } from 'vitest';
import { packInputs } from '../../testing/pack-inputs.js';
import { packZip, plainOtex } from '../../testing/pack-zip.js';
import type { ZeldaGame } from './icons.js';
import { ZeldaResources } from './resources.js';

/*
 * Which archive a texture comes from, as each port picks it (OOT-148, MM-151). Every picture is
 * one grey, so a colour says whose it is.
 */

const BASE = 10;
const BASE_ALT = 11;

const archive = (greys: Record<string, number>) =>
    packZip(Object.entries(greys).map(([path, grey]) => ({ path, data: plainOtex(2, grey) })));
const cvars = (settings: object) => new TextEncoder().encode(JSON.stringify({ CVars: settings }));
const enabled = (names: string) => ({ gSettings: { EnabledMods: names } });

const SETTINGS: Record<ZeldaGame, string> = { oot: 'shipofharkinian.json', mm: '2ship2harkinian.json' };

/* whose `tex` is drawn, of packs given as the greys of the paths they hold */
async function open(game: ZeldaGame, packs: Record<string, Record<string, number>>, settings?: Uint8Array | object) {
    const base = { tex: BASE, nut: BASE, 'alt/nut': BASE_ALT };
    const { inputs, named } = await packInputs({
        [`${game}.o2r`]: archive(base),
        ...Object.fromEntries(Object.entries(packs).map(([name, greys]) => [`mods/${name}`, archive(greys)])),
        ...(settings && { [SETTINGS[game]]: settings instanceof Uint8Array ? settings : cvars(settings) }),
    });
    const resources = ZeldaResources.open(inputs, game, named(`${game}.o2r`));
    return {
        resources,
        grey: (path = 'tex') => resources.texture(path, null, 256)?.image.pixels[0],
    };
}

describe('the order packs win in', () => {
    const [A, B, C] = [20, 30, 40];
    const three = { 'a.o2r': { tex: A }, 'b.o2r': { tex: B }, 'C.o2r': { tex: C } };

    it.each<[string, ZeldaGame, object | undefined, number]>([
        ['Ship of Harkinian with no list: by path, capitals first, the last wins', 'oot', undefined, B],
        ['2 Ship 2 Harkinian with no list (4.0.2): by name in any case, the last wins', 'mm', undefined, C],
        ['the last on the list wins', 'oot', enabled('b|C|a'), A],
        ['on 2 Ship 2 Harkinian too', 'mm', enabled('C|b|a'), A],
        ['a pack not on the list goes after it', 'oot', enabled('b|a'), C],
        ['those not on the list go by path', 'mm', enabled('C'), B],
        ['an empty list is one with nothing on it', 'mm', enabled(''), B],
        ['a listed pack that is gone is passed over', 'oot', enabled('b|C|a|gone'), A],
        ['a name listed twice counts where it is last', 'oot', enabled('a|b|C|a'), A],
        ['a list that is no text is no list', 'mm', { gSettings: { EnabledMods: 3 } }, C],
    ])('%s', async (_, game, settings, winner) => {
        expect((await open(game, three, settings)).grey()).toBe(winner);
    });

    it('names a pack by its file without its type alone', async () => {
        const packs = { 'HD v1.2.o2r': { tex: A }, 'b.o2r': { tex: B } };
        expect((await open('oot', packs, enabled('b|HD v1.2'))).grey()).toBe(A);
    });

    it('4.0.2 sorts names without their type', async () => {
        /* with the type, "hd.o2r" is after "hd-x.o2r" */
        const packs = { 'hd.o2r': { tex: A }, 'hd-x.o2r': { tex: B } };
        expect((await open('mm', packs)).grey()).toBe(B);
        expect((await open('oot', packs)).grey()).toBe(A);
    });

    it('takes the base archive where no pack has it', async () => {
        const { grey } = await open('oot', { 'a.o2r': { other: A } });
        expect(grey()).toBe(BASE);
        expect(grey('missing')).toBeUndefined();
    });
});

describe('alternate assets', () => {
    const [PLAIN, ALT] = [20, 30];
    /* the pack with the alternate one is loaded first, so it wins only by being alternate */
    const packs = { 'a.o2r': { 'alt/tex': ALT }, 'b.o2r': { tex: PLAIN, nut: PLAIN } };
    const soh = (value: unknown) => ({ gSettings: { AltAssets: value } });
    const twoShip = (value: unknown) => ({ gEnhancements: { Mods: { AlternateAssets: value } } });

    it.each<[string, ZeldaGame, object | undefined, boolean]>([
        ['Ship of Harkinian: on by default', 'oot', undefined, true],
        ['on when set', 'oot', soh(1), true],
        ['off when set', 'oot', soh(0), false],
        ['2 Ship 2 Harkinian: off by default', 'mm', undefined, false],
        ['off with other settings saved', 'mm', { gEnhancements: { Mods: {} } }, false],
        ['on when set', 'mm', twoShip(1), true],
        ['on as a true', 'mm', twoShip(true), true],
        ['off when set', 'mm', twoShip(0), false],
        ['text is no number: the default', 'mm', twoShip('1'), false],
        ['text is no number: the default', 'oot', soh('0'), true],
        ["one port's switch is not the other's", 'mm', soh(1), false],
    ])('%s', async (_, game, settings, on) => {
        const { grey } = await open(game, packs, settings);
        /* in any archive before a plain one in any: the base archive's own before a pack's plain */
        expect([grey('tex'), grey('nut')]).toEqual(on ? [ALT, BASE_ALT] : [PLAIN, PLAIN]);
    });
});

describe('what the player is told', () => {
    it.each<[ZeldaGame, number]>([
        ['oot', 30],
        ['mm', 20],
    ])('%s: a settings file that is half written gives the defaults, and a note', async (game, grey) => {
        const packs = { 'a.o2r': { tex: 20, 'alt/tex': 30 } };
        const { resources, grey: drawn } = await open(game, packs, new TextEncoder().encode('{ half'));
        expect(drawn()).toBe(grey);
        expect(resources.notes()).toEqual([
            `${SETTINGS[game]} can't be read, so texture packs are used as the game does with nothing set. If the game was saving it, build again.`,
        ]);
    });

    it('reads a settings file that starts with a byte order mark', async () => {
        const text = `\uFEFF${JSON.stringify({ CVars: { gSettings: { AltAssets: 0 } } })}`;
        const { resources, grey } = await open('oot', { 'a.o2r': { tex: 20, 'alt/tex': 30 } }, new TextEncoder().encode(text));
        expect(grey()).toBe(20);
        expect(resources.notes()).toEqual([]);
    });

    it('names a pack that is no zip, and builds without it', async () => {
        const { inputs, named } = await packInputs({
            'oot.o2r': archive({ tex: BASE }),
            'mods/good.o2r': archive({ tex: 20 }),
            'mods/old.otr': new TextEncoder().encode('MPQ\x1a not a zip'),
        });
        const resources = ZeldaResources.open(inputs, 'oot', named('oot.o2r'));
        expect(resources.texture('tex', null, 256)?.image.pixels[0]).toBe(20);
        expect(resources.notes()).toEqual(["old.otr can't be read as a texture pack, so none of its pictures are used."]);
    });

    it('says nothing when all is well', async () => {
        expect((await open('oot', { 'a.o2r': { tex: 20 } })).resources.notes()).toEqual([]);
    });
});
