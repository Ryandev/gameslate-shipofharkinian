import { isValidAssetOutput, type InputFile } from '@mabelguide/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { ON_SCREEN_PICTURE, WIDE } from '../on-screen-page.js';
import { scenesOf, zeldaExtractor } from './assets.js';
import { ON_SCREEN_PICTURES } from './data/on-screen.js';
import { drawnArchive, level, shapeFiles, textureFile, type FixtureTriangle } from './fixture-drawn.js';
import type { ZeldaGame } from './icons.js';
import { ARCHIVES, archiveInput, closeArchives } from './map/archive-files.js';

const GAMES = ['oot', 'mm'] as const;
const ASSET = 'on_screen';

/* a resource: its magic at +4 of a 64-byte header, then the body */
function resource(magic: string, body: Uint8Array): Uint8Array {
    const raw = new Uint8Array(64 + body.length);
    raw.set(Buffer.from(magic, 'latin1'), 4);
    raw.set(body, 64);
    return raw;
}
const words = (...parts: Array<string | Uint8Array | number>) =>
    Buffer.concat(parts.map(p => (typeof p === 'number' ? Buffer.from(Uint32Array.of(p).buffer) : Buffer.from(p))));

const FLOOR: [number, number, number] = [90, 60, 30];
const WHITE: [number, number, number] = [255, 255, 255];
/* his tunic is a white texture its list colours, as Majora's is */
const TUNIC: [number, number, number] = [200, 20, 200];

/* a player's archive made up here: a floor for the place, Link as one board across his own, and every texture white */
function madeUp(game: ZeldaGame, without = ''): InputFile {
    const { place, camera, link, pieces } = ON_SCREEN_PICTURES[game];
    const scene = scenesOf(game).find(s => s.id === place);
    if (!scene) throw new Error(`no ${place}`);
    const { x, z } = camera.eye;
    const dir = `objects/${link.objectDir}`;
    /* his limbs, each the child of the one before: the board, then those drawn otherwise (no sword yet) */
    const lists = ['gBoardDL', ...Object.keys(link.pick.limbs ?? {})].map(name => `${dir}/${name}`);
    const limbs = lists.map((_, i) => `${dir}/gBoard${i}Limb`);
    /* both ways round, so that one faces the camera whichever way he is turned */
    const board: FixtureTriangle[] = [[[-1500, 0, 0], [1500, 0, 0], [0, 5000, 0]], [[1500, 0, 0], [-1500, 0, 0], [0, 5000, 0]]];
    const floor = level([x - 900, x + 900], [z - 900, z + 900], 0);
    const names = pieces.flatMap(p => (typeof p.texture === 'string' && p.texture !== without ? [p.texture] : []));
    return drawnArchive(game, {
        sceneKey: scene.scene,
        floors: [{ tris: floor }],
        shapes: [{ tris: floor, plain: FLOOR }],
        start: [x, 0, z],
        more: {
            ...Object.fromEntries(names.map(path => [path, textureFile([255, 255, 255])])),
            [`${dir}/${link.pick.skel ?? ''}`]: resource('LKSO', words(new Uint8Array(11), limbs.length, ...limbs.flatMap(l => [l.length, l]))),
            ...Object.fromEntries(limbs.map((limb, i) => {
                const list = lists[i] ?? '';
                const child = i + 1 < limbs.length ? i + 1 : 255;
                return [limb, resource('BLSO', words(list.length, list, new Uint8Array(6), Uint8Array.of(child, 255)))];
            })),
            ...shapeFiles(lists.map(() => ({ tris: board, texel: WHITE, plain: TUNIC })), i => lists[i] ?? ''),
            /* a curve: no pose of its own */
            [`objects/${link.pick.animObject ?? ''}/${link.pick.anim ?? ''}`]: resource('MNAO', words(2)),
        },
    });
}

function built(game: ZeldaGame, input: InputFile) {
    const [picture, ...more] = zeldaExtractor(game).buildAsset(ASSET, [input]);
    if (picture?.kind !== 'image' || more.length) throw new Error('not one picture');
    /* the colour at a place on the game's screen */
    const at = (x: number, y: number) => {
        const [px, py] = [Math.floor((x / WIDE.width) * picture.width), Math.floor((y / WIDE.height) * picture.height)];
        return [...picture.pixels.subarray((py * picture.width + px) * 4, (py * picture.width + px) * 4 + 3)];
    };
    return { picture, at };
}

/* the first piece of a texture so named, and its middle */
function middleOf(game: ZeldaGame, name: string) {
    const piece = ON_SCREEN_PICTURES[game].pieces.find(p => typeof p.texture === 'string' && p.texture.endsWith(`/${name}`) && p.alpha === undefined);
    if (!piece) throw new Error(`no ${name}`);
    const [x, y, w, h] = piece.box;
    return { piece, x: x + w / 2, y: y + h / 2 };
}

describe.each(GAMES)('OOT-143, MM-143: the picture on the On screen page, %s, from an archive made up here', game => {
    it('is one icon the page names, listed where the archive has the place, and not where it has not', () => {
        const { picture } = built(game, madeUp(game));
        expect(picture).toMatchObject({ id: ON_SCREEN_PICTURE, purpose: 'icon', width: 1280, height: 720 });
        expect(isValidAssetOutput(picture)).toBe(true);
        const listed = (input: InputFile) => zeldaExtractor(game).listAssets([input], 'folder').assets.map(a => a.id);
        expect(listed(madeUp(game))).toContain(ASSET);
        const elsewhere = drawnArchive(game, { sceneKey: game === 'oot' ? 'ydan_scene' : 'Z2_SEA', floors: [], shapes: [] });
        expect(listed(elsewhere).filter(id => id.startsWith('map.'))).toHaveLength(1);
        expect(listed(elsewhere)).not.toContain(ASSET);
    });

    it('has the place, the sky over it and Link in it', () => {
        const { at } = built(game, madeUp(game));
        const [r = 0, g = 0, b = 0] = at(30, 180);
        expect([r > g, g > b]).toEqual([true, true]);
        const [skyR = 0, , skyB = 0] = at(5, 5);
        expect(skyB).toBeGreaterThan(skyR + 50);
        const [linkR = 0, linkG = 0, linkB = 0] = at(WIDE.width / 2, 130);
        expect(Math.min(linkR, linkB)).toBeGreaterThan(linkG * 2);
    });

    it("has the game's hearts, Rupees and buttons where the game draws them, in its colours", () => {
        const { at } = built(game, madeUp(game));
        for (const name of ['gHeartFullTex', 'gRupeeCounterIconTex', 'gEmptyCLeftArrowTex']) {
            const { piece, x, y } = middleOf(game, name);
            expect(at(x, y), name).toEqual([...piece.bright]);
        }
    });

    it('names the texture an archive is without, not a picture with a hole in it', () => {
        const rupee = game === 'oot' ? 'textures/parameter_static/gRupeeCounterIconTex' : 'parameter_static/gRupeeCounterIconTex';
        expect(() => built(game, madeUp(game, rupee))).toThrow(`${rupee} is no texture in this archive`);
    });
});

/* gated on the player's own archives, never committed */
describe.each(GAMES)("OOT-143, MM-143: the picture from the player's own archive, %s", game => {
    const file = ARCHIVES[game];
    afterAll(closeArchives);

    it.skipIf(!file)('is listed once, and drawn: the place, and each thing over it', { timeout: 120_000 }, () => {
        const input = archiveInput(file ?? '');
        expect(zeldaExtractor(game).listAssets([input], 'folder').assets.filter(a => a.id === ASSET)).toHaveLength(1);
        const { picture, at } = built(game, input);
        const colours = new Set(new Uint32Array(picture.pixels.slice().buffer));
        expect(colours.size).toBeGreaterThan(5000);
        /* red hearts, a green Rupee, and on each C button its own colour: more red than blue */
        const heart = at(middleOf(game, 'gHeartFullTex').x, 26);
        expect(heart[0]).toBeGreaterThan(2 * (heart[2] ?? 255));
        const rupee = at(middleOf(game, 'gRupeeCounterIconTex').x, 214);
        expect(rupee[1]).toBeGreaterThan(1.3 * (rupee[2] ?? 255));
        const { x, y } = middleOf(game, 'gEmptyCDownArrowTex');
        const down = at(x, y + 9);
        expect(down[0]).toBeGreaterThan(2 * (down[2] ?? 255));
    });
});
