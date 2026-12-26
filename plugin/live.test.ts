import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
    checkCatalogue,
    packViewsFor,
    progressCountProblems,
    spoilerProblems,
    type AssetOutput,
    type GameState,
    type InputFile,
} from '@gameslate/sdk';
import { buildPlugin } from '@gameslate/sdk/build';
import {
    AssetSandbox,
    InputSet,
    inspectPlugin,
    loadQuickJs,
    readPluginManifest,
    type BuiltAsset,
    type InspectedPlugin,
} from '@gameslate/sdk/host';
import { zipSync } from 'fflate';
import { beforeAll, describe, expect, it } from 'vitest';
import { asSdkKeeps } from './testing/as-sdk-keeps.js';
import { alwaysDrawn } from './testing/always-drawn.js';
import { packInputs } from './testing/pack-inputs.js';
import { packZip } from './testing/pack-zip.js';
import { NAMED_IN_OOT } from './testing/named-from-the-start.js';
import assets from './assets.js';
import twoShipPack from './2ship2harkinian/pack.js';
import { twoShipPlugin } from './2ship2harkinian/source.js';
import { shipOfHarkinianPlugin } from './ship-of-harkinian/source.js';
import { FOE_NOTES } from './zelda/tools/foe-notes-asset.js';
import { SOH_SHA } from './ship-of-harkinian/tools/build.js';
import { CHECK_NOTES } from './ship-of-harkinian/tools/check-notes-asset.js';
import { SOH_SOURCE_INPUT } from './ship-of-harkinian/tools/soh-source.js';
import { SOH_TINY, sourceTarGz } from './ship-of-harkinian/fixtures/tarball.js';
import { rooftopScene } from './zelda/tools/map/fixture-scene.js';
import { gameMemoryOf, type FakeProcess } from './zelda/fake-process.js';

/*
 * A clock that never moves: this test isn't about the sandbox's time budgets, and on the real
 * clock a load or poll slow on a loaded machine was cut off as over its budget (2026-12-18).
 * The core holds each budget with its own test. The plugin's code here must end by itself.
 */
const stillClock = (): number => 0;

/*
 * The plugin as the core runs it: built with the sdk's builder, checked and loaded by the sdk's
 * host (the core's own sandbox), and compared with the same code run natively.
 */

let plugin: InspectedPlugin;

beforeAll(async () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'shipofharkinian-'));
    await buildPlugin({ srcDir: path.resolve(__dirname), outDir: out, testedWith: ['test'] });
    const read = readPluginManifest(out);
    if ('problem' in read) throw new Error(read.problem);
    const inspected = inspectPlugin(await loadQuickJs(), out, read.manifest, {
        coreVersion: 'test',
        log: () => {},
        now: stillClock,
    });
    if (typeof inspected === 'string') throw new Error(inspected);
    plugin = inspected;
}, 60_000);

/* The title and file-select screens: gPlayState is null and the save context is still empty. */
const menuProcess = (buildId: string | undefined): FakeProcess => ({
    buildId: buildId ?? null,
    moduleBase: 0n,
    refreshMappings: () => undefined,
    isValidRange: () => true,
    resolveSymbol: name => ({ gSaveContext: 0x100000n, gPlayState: 0x200000n })[name] ?? null,
    read: (_address, length) => new Uint8Array(length),
});

const withoutClock = (s: GameState | null | undefined) =>
    s ? { ...s, provenance: { ...s.provenance, asOf: 0 } } : s;

describe('in the sandbox', () => {
    it('is accepted by the core, with no warnings, and every pack passes the contract', () => {
        expect(plugin.warnings).toEqual([]);
        expect(plugin.live.packs.map(p => p.id)).toEqual(['ship-of-harkinian', '2ship2harkinian']);
        expect(plugin.assets?.games.sort()).toEqual(['2ship2harkinian', 'ship-of-harkinian']);
        for (const pack of plugin.live.packs) expect(checkCatalogue(pack.catalogue)).toEqual([]);
        /* always-drawn text (a chip, a title) names nothing the pack gates with revealWhen: the core's
         * spoiler level would hold the gated thing back and the text would give it away */
        for (const pack of plugin.live.packs)
            expect(spoilerProblems(alwaysDrawn(pack.catalogue), { allowedNames: NAMED_IN_OOT })).toEqual([]);
    });

    /*
     * Design rule 12 (ITEMS-42): a count toward a whole opens the checklist of what's left. All of
     * them do (OOT-84): a new one that opens nothing fails here.
     */
    it('lists every count toward a whole that opens nothing', () => {
        const open = Object.fromEntries(
            plugin.live.packs.map(p => [
                p.id,
                progressCountProblems(p.catalogue).map(m => /^counter "([^"]+)"/.exec(m)?.[1]),
            ]),
        );
        expect(open).toEqual({
            'ship-of-harkinian': [],
            '2ship2harkinian': [],
        });
    });

    it.each([
        ['ship-of-harkinian', shipOfHarkinianPlugin],
        ['2ship2harkinian', twoShipPlugin],
    ] as const)('reads %s menus exactly as natively', (gameId, native) => {
        /* the first source for a game is the PC port's; the N64 cartridge's follows */
        const boxed = plugin.live.sources.find(s => s.gameId === gameId);
        const buildId = [...native.supportedBuildIds.keys()][0];
        const fromBox = boxed?.createSession(gameMemoryOf(menuProcess(buildId)))?.poll();
        expect(fromBox?.phase).toBe('menu');
        expect(withoutClock(fromBox)).toEqual(
            withoutClock(native.createSession(gameMemoryOf(menuProcess(buildId)))?.poll()),
        );
    });

    it("computes Majora's Mask views exactly as the native pack does", () => {
        const pack = plugin.live.packs.find(p => p.id === '2ship2harkinian');
        const state: GameState = {
            phase: 'in_stage',
            provenance: { source: 'ram', asOf: 0 },
            locationId: 'clock_town',
            position: null,
            inventory: [],
            objectives: {},
            flags: {},
            difficulty: 'day_2',
            counters: { clockMinutes: 600, heartContainers: 5 },
        };
        const views = pack && packViewsFor(pack, state);
        expect(views).toEqual(packViewsFor(twoShipPack, state));
        expect(views?.statusStrip).not.toBeNull();
        expect(views?.timelines.length).toBeGreaterThan(0);
    });
});

/* A square RGBA32 OTEX texture (version 0), opaque grey: 32 px like vanilla, or bigger (HD). */
function otex32(px = 32, grey = VANILLA_GREY): Uint8Array {
    const raw = new Uint8Array(80 + px * px * 4).fill(grey, 80);
    const v = new DataView(raw.buffer);
    raw.set([0x58, 0x45, 0x54, 0x4f], 4);
    v.setUint32(64, 1, true);
    v.setUint32(68, px, true);
    v.setUint32(72, px, true);
    v.setUint32(76, px * px * 4, true);
    return raw;
}

const VANILLA_GREY = 128;
const HD_GREY = 200;
const BOW = 'icon_item_static_yar/gItemIconBowTex';
const BOMBS = 'icon_item_static_yar/gItemIconBombTex';

/* The binary outputs inlined, so a sandbox build compares with a native one. */
const withHeights = <D extends { heights?: object }>(o: { kind: 'floorplan'; id: string; drawing: D }, data: Iterable<number>) => ({
    ...o,
    drawing: { ...o.drawing, heights: { ...o.drawing.heights, data: [...data] } },
});
const inlined = (built: BuiltAsset) =>
    built.outputs.map(o =>
        o.kind === 'image'
            ? { ...o, pixels: [...(built.binaries[o.pixels] ?? [])] }
            : o.kind === 'mesh'
              ? { ...o, data: [...(built.binaries[o.data] ?? [])] }
              : o.kind === 'floorplan' && o.drawing.heights
                ? withHeights(o, built.binaries[o.drawing.heights.data] ?? [])
                : o,
    );
const nativeInlined = (outputs: AssetOutput[]) =>
    outputs.map(o =>
        o.kind === 'image'
            ? { ...o, pixels: [...o.pixels] }
            : o.kind === 'mesh'
              ? { ...o, data: [...o.data] }
              : o.kind === 'floorplan' && o.drawing.heights
                ? withHeights(o, o.drawing.heights.data)
                : o,
    );

const fileInput = (file: string, name: string): InputFile => {
    const bytes = fs.readFileSync(file);
    return { name, size: bytes.length, read: (o, l) => bytes.subarray(o, o + l) };
};

/* Each icon's id and the grey of its centre pixel (which texture it was drawn from). */
const iconGreys = (outputs: BuiltAsset) =>
    outputs.outputs
        .map(o => {
            if (o.kind !== 'image') return [o.kind];
            const centre = (Math.floor(o.height / 2) * o.width + Math.floor(o.width / 2)) * 4;
            return [o.id, outputs.binaries[o.pixels]?.[centre]];
        })
        .sort((a, b) => String(a[0]).localeCompare(String(b[0])));

function nativeOf(gameId: string) {
    const make = assets.extractors.get(gameId);
    if (!make) throw new Error(`no extractor for ${gameId}`);
    return make();
}

/* Builds every asset of a Majora's Mask run in the sandbox and natively; returns the icons and
 * the asset ids. */
async function buildMmRun(dir: string, names: string[], pick: 'files' | 'folder') {
    const inputs = new InputSet(
        names.map(n => path.join(dir, n)),
        pick === 'folder' ? dir : undefined,
    );
    const boxed = new AssetSandbox(await loadQuickJs(), {
        name: 'shipofharkinian',
        code: plugin.assets?.code ?? '',
        inputs,
        wasm: plugin.assets?.wasm ?? [],
        log: () => {},
        now: stillClock,
    });
    const native = nativeOf('2ship2harkinian');
    const { inputs: files } = await packInputs(
        Object.fromEntries(names.map(n => [pick === 'folder' ? n : path.basename(n), new Uint8Array(fs.readFileSync(path.join(dir, n)))])),
    );
    try {
        const list = boxed.list('2ship2harkinian', pick);
        expect(list).toEqual(native.listAssets(files, pick));
        /* every asset builds (the actor tokens find no models in these archives and draw nothing) */
        for (const { id } of list.assets) {
            expect(inlined(boxed.build('2ship2harkinian', id))).toEqual(
                asSdkKeeps(nativeInlined(native.buildAsset(id, files))),
            );
        }
        return {
            icons: iconGreys(boxed.build('2ship2harkinian', 'icons')),
            notes: list.notes,
            ids: list.assets.map(a => a.id),
        };
    } finally {
        boxed.dispose();
        inputs.close();
    }
}

describe("Majora's Mask assets in the sandbox", () => {
    /* QuickJS has no TextDecoder or TextEncoder (the archive reader used them and failed only there). */
    it('builds the item icons from an archive', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'soh-icons-'));
        fs.writeFileSync(path.join(dir, 'mm.o2r'), zipSync({ [BOW]: otex32() }));
        const { icons } = await buildMmRun(dir, ['mm.o2r'], 'files');
        expect(icons).toEqual([['heros_bow', VANILLA_GREY]]);
    }, 60_000);

    /* Regression: the job replaced a texture pack's HD icons with vanilla ones on the PC, since it
     * never saw the port's mods/ folder. */
    it("draws a texture pack's HD icon where it has one, and the base archive's elsewhere", async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'soh-mods-'));
        fs.mkdirSync(path.join(dir, 'mods'));
        fs.writeFileSync(path.join(dir, 'mm.o2r'), zipSync({ [BOW]: otex32(), [BOMBS]: otex32() }));
        fs.writeFileSync(
            path.join(dir, 'mods/hd.o2r'),
            packZip([
                { path: `alt/${BOW}`, data: otex32(256, HD_GREY) },
                /* damaged: the game's own is drawn (MM-152) */
                { path: `alt/${BOMBS}`, data: otex32(256, HD_GREY), claims: { crc: 1 } },
            ]),
        );
        fs.writeFileSync(path.join(dir, 'mods/legacy.otr'), 'MPQ\x1a not a zip');
        const settings = { CVars: { gEnhancements: { Mods: { AlternateAssets: 1 } } } };
        fs.writeFileSync(path.join(dir, '2ship2harkinian.json'), JSON.stringify(settings));
        const { icons, notes } = await buildMmRun(
            dir,
            ['mm.o2r', 'mods/hd.o2r', 'mods/legacy.otr', '2ship2harkinian.json'],
            'folder',
        );
        expect(icons).toEqual([
            ['bombs', VANILLA_GREY],
            ['heros_bow', HD_GREY],
        ]);
        expect(notes).toEqual(["legacy.otr can't be read as a texture pack, so none of its pictures are used."]);
    }, 60_000);

    /* The game saves its settings while builders open them: one that caught it half written drew by
     * the port's defaults for the rest of the build, and those were kept as good (OOT-148, MM-151). */
    it.each([
        ['half written in a builder', '{"CVars": {}}', '{"CVa'],
        ['whole only in a builder', '{"CVa', '{"CVars": {}}'],
    ])('fails a part when the settings file was %s, and the core replaces the builder', async (_, listed, built) => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'soh-settings-'));
        const paths = ['mm.o2r', '2ship2harkinian.json'].map(n => path.join(dir, n));
        fs.writeFileSync(paths[0] ?? '', zipSync({ [BOW]: otex32() }));
        const sandbox = async (settings: string) => {
            fs.writeFileSync(paths[1] ?? '', settings);
            const inputs = new InputSet(paths, dir);
            const { code = '', wasm = [] } = plugin.assets ?? {};
            return new AssetSandbox(await loadQuickJs(), { name: 'shipofharkinian', code, wasm, inputs, log: () => {}, now: stillClock });
        };
        const icons = (box: AssetSandbox) => box.list('2ship2harkinian', 'folder').assets.find(a => a.id.endsWith('icons'))?.id ?? '';
        const id = icons(await sandbox(listed));
        const caught = await sandbox(built);
        expect(() => caught.build('2ship2harkinian', id)).toThrow();
        /* what has the core open the files again (renewingSandbox, its job.ts) */
        expect(caught.switchedOff).toBeTruthy();
        /* a file damaged for good is damaged in every builder, and still builds */
        const same = await sandbox(listed);
        expect(iconGreys(same.build('2ship2harkinian', id))).toEqual([['heros_bow', VANILLA_GREY]]);
    }, 60_000);

    /* the maps use BigInt (half-even rounding) and typed-array views the interpreter must have */
    it('builds a location map in the sandbox as it does natively', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'soh-map-'));
        fs.writeFileSync(path.join(dir, 'mm.o2r'), zipSync(rooftopScene()));
        const { ids } = await buildMmRun(dir, ['mm.o2r'], 'files');
        expect(ids).toContain('map.clock_tower_rooftop');
    }, 60_000);
});

/* "Closing the sandbox": the check notes moved from Node (extract.mjs) into the sandbox, which has
 * no TextDecoder, Buffer or zlib; the tarball comes in as a download the core fetched. */
/* soh-tiny with one real place in it, so the shipped names (check-names.ts) have its checks */
function dekuTreeSource(dir: string): string {
    const root = path.join(dir, 'soh');
    fs.cpSync(SOH_TINY, root, { recursive: true });
    fs.writeFileSync(
        path.join(root, 'soh/include/tables/scene_table.h'),
        'DEFINE_SCENE(ydan_scene, g_ydan, SCENE_DEKU_TREE)\n',
    );
    fs.writeFileSync(
        path.join(root, 'soh/soh/Enhancements/randomizer/location_list.cpp'),
        [
            'Location::Chest(RC_C1, RCQUEST_VANILLA, RCTYPE_CHEST, ACTOR_EN_BOX, SCENE_DEKU_TREE, 0x07E3, 3, "Map", RHT_X, RG_X);',
            'Location::GSToken(RC_G1, RCQUEST_VANILLA, SCENE_DEKU_TREE, 0x01, "GS", RHT_X);',
        ].join('\n'),
    );
    return root;
}

describe('Ocarina of Time check notes in the sandbox', () => {
    it('build from the downloaded source exactly as they do natively', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'soh-notes-'));
        const tarball = path.join(dir, 'soh-source.tar.gz');
        fs.writeFileSync(tarball, sourceTarGz(dekuTreeSource(dir), `Shipwright-${SOH_SHA}`));
        const inputs = new InputSet([], undefined, [{ path: tarball, name: SOH_SOURCE_INPUT }]);
        const boxed = new AssetSandbox(await loadQuickJs(), {
            name: 'shipofharkinian',
            code: plugin.assets?.code ?? '',
            inputs,
            log: () => {},
            now: stillClock,
        });
        const native = nativeOf('ship-of-harkinian');
        const files = [fileInput(tarball, SOH_SOURCE_INPUT)];
        try {
            const list = boxed.list('ship-of-harkinian', 'folder');
            expect(list).toEqual(native.listAssets(files, 'folder'));
            expect(list.assets.map(a => a.id)).toEqual([CHECK_NOTES, FOE_NOTES]);
            const built = boxed.build('ship-of-harkinian', CHECK_NOTES);
            expect(built.outputs).toEqual(native.buildAsset(CHECK_NOTES, files));
            expect(built.outputs[0]?.kind).toBe('notes');
        } finally {
            boxed.dispose();
            inputs.close();
        }
    }, 60_000);
});
