import type { AssetList, AssetOutput, InputFile, InputPick } from '@mabelguide/sdk';
import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import { MM_ACTOR_OBJECTS, OOT_ACTOR_OBJECTS } from './data/actor-tables.js';
import { MM_SCENES } from './data/mm-scenes.js';
import { OOT_SCENES } from './data/oot-scenes.js';
import type { SceneSpec } from './data/specs.js';
import { affineMatrix, VIEW_H, VIEW_W } from './map/affine.js';
import { buildLocationMap } from './map/location.js';
import type { LocationMap } from './map/location.js';
import { floorTriangles } from './map/floors.js';
import { hasScene, readSceneData, type SceneData } from './map/scene-data.js';
import { MM_TINTED_ICONS, OOT_TINTED_ICONS } from './data/icon-tables.js';
import { fitIcon, ICON_PX, iconPaths, tintIcon, type ZeldaGame } from './icons.js';
import type { RgbaImage } from './otex.js';
import { modelTriangles } from './display-list.js';
import { actorModel, pickedModel } from './model.js';
import { ON_SCREEN_PICTURE } from '../on-screen-page.js';
import { ON_SCREEN_PICTURES } from './data/on-screen.js';
import { onScreenPicture } from './on-screen.js';
import { MM_PORTRAITS, OOT_PORTRAITS, portraitIcon } from './data/portraits.js';
import { renderToken } from './token.js';
import { renderLayer } from './map-render.js';
import { buildMesh } from './mesh.js';
import type { O2rArchive } from './o2r.js';
import { ZeldaResources } from './resources.js';
import {
    collisionSubfloor,
    entryDisplayLists,
    heightBandOf,
    roomFiles,
    sceneDir,
    type Batch,
    type LayerTask,
} from './scene.js';
import { walkEntry } from './scene-walk.js';
import type { Collision } from './map/collision.js';
import { withWaterPainted } from './water-top.js';
import { paintedScene, standsIn } from './backdrop.js';
import { DrawnGround, floorsApart, withoutLids, type Apart } from './scene-ground.js';
import { SceneGrid } from './scene-grid.js';
import { depthsOf } from './pits.js';
import { sceneryOf } from './scenery.js';
import { withoutEaves } from './eaves.js';
import { roomBeforeLair, withoutRoomBefore } from './lair.js';
import { withoutLight } from './way-out-light.js';
import { besideWorldMap, sharedWorldLayer } from './world-map.js';
import { buildWorldMap, hasWorldMap, WHOLE_MAP } from './world-map-picture.js';
import type { WorldMapSpec } from './world-map-spec.js';

/*
 * The Zelda ports' assets, built in the core's sandbox from the player's archives (oot.o2r /
 * mm.o2r and the texture packs in mods/): item icons, actor tokens, and for each location its
 * map (floorplans, pins and layers, from the scene's collision and actor lists) and the layers'
 * top-down renders and meshes.
 */

const ICONS = 'icons';
const ACTOR = 'actor.';
const PORTRAIT = 'portrait.';
const ON_SCREEN = 'on_screen';
const MAP = 'map.';
const RENDER = 'render.';

/** The port's base archive. */
export const archiveName = (game: ZeldaGame) => `${game}.o2r`;

export function findArchive(inputs: readonly InputFile[], game: ZeldaGame): InputFile | undefined {
    return inputs.find(f => f.name === archiveName(game));
}

function buildIcons(resources: ZeldaResources, game: ZeldaGame): AssetOutput[] {
    const outputs: AssetOutput[] = [];
    for (const [item, at] of iconPaths(resources.base, game)) {
        const found = resources.icon(at, ICON_PX);
        const icon = found && fitIcon(found.image, found.fromMod);
        if (!icon) continue;
        outputs.push(iconOutput(item, icon));
        const tinted = game === 'oot' ? OOT_TINTED_ICONS : MM_TINTED_ICONS;
        for (const [id, tint] of Object.entries(tinted)) {
            if (tint.from === item) outputs.push(iconOutput(id, tintIcon(icon, tint.rgb)));
        }
    }
    return outputs;
}

type Encoding = Extract<AssetOutput, { kind: 'image' }>['encoding'];
const iconOutput = (id: string, icon: RgbaImage, encoding: Encoding = { format: 'webp', lossless: true }): AssetOutput => ({
    kind: 'image',
    id,
    purpose: 'icon',
    encoding,
    ...icon,
});

const actorTable = (game: ZeldaGame) => (game === 'oot' ? OOT_ACTOR_OBJECTS : MM_ACTOR_OBJECTS);

/* One actor's map token (`actors/<slug>.webp`), drawn from its model in its idle pose. Each actor
 * is its own asset: its own time budget in the sandbox, and rebuilt only when it changes. */
function buildActor(resources: ZeldaResources, game: ZeldaGame, slug: string): AssetOutput[] {
    const entry = actorTable(game)[slug];
    if (!entry) throw new Error(`no actor ${slug}`);
    const model = actorModel(resources.base, entry, game);
    const token = model && renderToken(resources, modelTriangles(resources, model), model);
    if (!token) return [];
    return [
        {
            kind: 'image',
            id: slug,
            purpose: 'actor',
            encoding: { format: 'webp', lossless: true },
            ...token,
        },
    ];
}

/* the picture on Ref's On screen page (OOT-143, MM-143), where the archive has the place it is of */
function onScreenAsset(resources: ZeldaResources, game: ZeldaGame) {
    const place = scenesOf(game).find(s => s.id === ON_SCREEN_PICTURES[game].place);
    return place && hasScene(resources.base, place.scene) ? [{ id: ON_SCREEN, label: 'On screen picture' }] : [];
}

function buildOnScreen(resources: ZeldaResources, game: ZeldaGame): AssetOutput[] {
    const { place } = ON_SCREEN_PICTURES[game];
    const { whole } = locationMap(resources, game, place);
    if (!whole) throw new Error(`${place} draws nothing`);
    /* a whole view, not an icon's few colours: kept as the maps' renders are, a quarter of the size */
    return [iconOutput(ON_SCREEN_PICTURE, onScreenPicture(resources, game, whole.drawn), { format: 'webp', quality: 90 })];
}

const portraitTable = (game: ZeldaGame) => (game === 'oot' ? OOT_PORTRAITS : MM_PORTRAITS);

/* One Characters entry's picture (`icons/person_<id>.webp`), drawn as an actor's token is. */
function buildPortrait(resources: ZeldaResources, game: ZeldaGame, personId: string): AssetOutput[] {
    const table = portraitTable(game);
    const portrait = Object.hasOwn(table, personId) ? table[personId] : undefined;
    if (!portrait) throw new Error(`no portrait ${personId}`);
    /* each portrait was drawn from the base archive before it went in the table, so one that
     * draws nothing is a wrong table or archive, not an expected absence */
    const model = pickedModel(resources.base, portrait, game);
    if (!model) throw new Error(`portrait ${personId}: no ${portrait.objectDir} in this archive`);
    const token = renderToken(resources, modelTriangles(resources, model), model);
    if (!token) throw new Error(`portrait ${personId}: ${portrait.objectDir} draws nothing`);
    return [iconOutput(portraitIcon(personId), token)];
}

/* the people whose object the archive has (a partial archive lists the rest as nothing to build) */
function portraitIds(resources: ZeldaResources, game: ZeldaGame): string[] {
    const objects = new Set<string>();
    for (const p of resources.base.paths()) {
        const [top, dir] = p.split('/');
        if (top === 'objects' && dir) objects.add(dir);
    }
    return Object.entries(portraitTable(game))
        .filter(([, portrait]) => objects.has(portrait.objectDir))
        .map(([id]) => id)
        .sort();
}

export const scenesOf = (game: ZeldaGame): readonly SceneSpec[] =>
    game === 'oot' ? OOT_SCENES : MM_SCENES;

function specOf(game: ZeldaGame, locId: string): SceneSpec {
    const spec = scenesOf(game).find(s => s.id === locId);
    if (!spec) throw new Error(`no location ${locId}`);
    return spec;
}

/** A location of one layer: the whole scene, and what its map draws of it. */
interface WholeScene extends Apart {
    data: SceneData;
    drawn: Batch[];
}

/* what a scene of one layer draws, and the floors in it nobody can be on; undefined for one drawn floor by
 * floor, whose rooms hold no such scenery */
function wholeSceneOf(resources: ZeldaResources, sceneKey: string, data: SceneData, map: LocationMap): WholeScene | undefined {
    if (map.layers.length !== 1) return undefined;
    const task = layerTask(sceneKey, map, 0);
    const all = withoutEaves(drawnBatches(resources, task, data.collision), data);
    const before = roomBeforeLair(map, data);
    const drawn = before === undefined
        ? all
        : withoutRoomBefore(all, drawnBatches(resources, { ...task, rooms: [before] }, data.collision), data);
    if (!drawn.length) return undefined;
    /* stand-ins have no lids to tell: nothing in them is drawn as the game shows it */
    if (standsIn(drawn)) return { data, drawn, lids: [], aloft: [] };
    const solid = drawn.filter(b => !b.translucent).flatMap(b => b.tris);
    const ground = new DrawnGround(new SceneGrid(floorTriangles(data.collision)), solid);
    const apart = floorsApart(data, ground);
    return { data: withoutLids(data, apart.lids), drawn, ...apart };
}

/* a location's map; undefined when its scene has no floor to draw */
export function locationMap(resources: ZeldaResources, game: ZeldaGame, locId: string) {
    const spec = specOf(game, locId);
    const data = readSceneData(resources.base, game, spec.scene);
    if (!data) throw new Error(`${resources.base.name} has no scene ${spec.scene}`);
    const map = buildLocationMap(game, spec, data);
    const whole = map && wholeSceneOf(resources, spec.scene, data, map);
    if (!whole?.lids.length) return { spec, map, whole, data };
    const without = buildLocationMap(game, spec, whole.data);
    /* where the lids decide how the place splits into floors, it keeps the floors it has, and them */
    if (without?.layers.length !== 1) return { spec, map, whole: { ...whole, data, lids: [] }, data };
    return { spec, map: without, whole, data };
}

/* One location's map: each layer's floorplan (`maps/<layer>.svg`) and walk graph
 * (`navs/<layer>.json`), and the location entry. */
function buildMap(resources: ZeldaResources, game: ZeldaGame, locId: string): AssetOutput[] {
    const { map } = locationMap(resources, game, locId);
    if (!map) return [];
    return [
        ...map.layers.flatMap((l): AssetOutput[] => [
            { kind: 'floorplan', id: l.layer.id, drawing: l.drawing },
            { kind: 'nav', id: l.layer.id, graph: l.nav.graph },
        ]),
        { kind: 'location', id: locId, location: map.location },
    ];
}

/** What the renderer needs of one map layer. */
export function layerTask(sceneKey: string, map: LocationMap, index: number): LayerTask {
    const built = map.layers[index];
    if (!built) throw new Error(`no layer ${index}`);
    const single = map.layers.length === 1;
    return {
        id: built.layer.id,
        sceneKey,
        rooms: built.plan.rooms,
        yRange: single ? null : built.plan.yRange,
        wholeScene: single || built.plan.rooms.length === 0,
        affine: affineMatrix(built.affine),
        viewBox: [VIEW_W, VIEW_H],
    };
}

/* One location's layers drawn from the scene's own meshes: renders, atlases and meshes. Its entry
 * comes again, the same as its plain map's: the core tells screens to look again only when a part
 * writes a place (MAP-52), and stores this one after the plain map it draws over (MAP-21). */
function buildRenders(resources: ZeldaResources, game: ZeldaGame, locId: string): AssetOutput[] {
    const { spec, map, whole, data } = locationMap(resources, game, locId);
    if (!map) return [];
    const drawn = map.layers.flatMap((_, i) => {
        const task = layerTask(spec.scene, map, i);
        const batches = whole ? wholeBatches(resources, spec.scene, whole) : layerBatches(resources, task, data.collision);
        return buildLayer(resources, task, batches, data.collision);
    });
    if (!drawn.length) return [];
    return [...drawn, { kind: 'location', id: locId, location: map.location }];
}

/** A whole scene's batches as its map draws them. */
export function wholeBatches(resources: ZeldaResources, sceneKey: string, { data, drawn, ...apart }: WholeScene): Batch[] {
    return standsIn(drawn)
        ? paintedScene(resources, sceneKey, data, drawn)
        : sceneryOf(resources, data, drawn, apart);
}

/* A layer's triangle batches in drawing order: a whole scene's collision underlay first, then
 * each entry list's triangles, translucent batches last. */
export function layerBatches(resources: ZeldaResources, task: LayerTask, collision: Collision): Batch[] {
    const drawn = drawnBatches(resources, task, collision);
    const rooms = roomFiles(resources.base, task.sceneKey, task.rooms);
    const sub = rooms.length && task.wholeScene ? collisionSubfloor(resources.base, task.sceneKey) : [];
    return sub.length ? [{ translucent: false, tris: sub }, ...drawn] : drawn;
}

/** What the game draws of a layer, its translucent batches last, with the top of its water painted solid. */
export function drawnBatches(resources: ZeldaResources, task: LayerTask, collision: Collision): Batch[] {
    const base = resources.base;
    const rooms = roomFiles(base, task.sceneKey, task.rooms);
    if (!rooms.length) return [];
    const dir = sceneDir(base, task.sceneKey) ?? `scenes/nonmq/${task.sceneKey}/`;
    const sceneAnyTex =
        [...base.paths()]
            .filter(p => p.startsWith(dir) && p.includes('Tex_') && !p.includes('TLUT'))
            .sort()[0] ?? null;
    const ctx = { res: resources, sceneAnyTex, words: new Map(), vertices: new Map() };
    const batches = entryDisplayLists(base, task, rooms).flatMap(dl => walkEntry(ctx, dl));
    return withWaterPainted(withoutLight(resources, batches, collision), collision.waterBoxes, t => resources.isSheet(t.tex, t.tlut));
}

/** One map layer: its top-down render (`maps/<id>.webp`) and WebGL mesh with its atlas. */
export function buildLayer(
    resources: ZeldaResources,
    task: LayerTask,
    batches: readonly Batch[],
    collision: Collision,
): AssetOutput[] {
    if (!batches.length) return [];
    const { picture, tilt } = depthsOf(batches, task, collision);
    const outputs: AssetOutput[] = [];
    const mesh = buildMesh(resources, tilt, heightBandOf(task));
    if (mesh) {
        outputs.push(
            {
                kind: 'image',
                id: task.id,
                purpose: 'atlas',
                encoding: { format: 'webp', quality: 88 },
                ...mesh.atlas,
            },
            { kind: 'mesh', id: task.id, data: mesh.mesh, atlas: task.id },
        );
    }
    const render = renderLayer(resources, task, picture);
    if (render) {
        outputs.push({
            kind: 'image',
            id: task.id,
            purpose: 'map',
            encoding: { format: 'webp', quality: 88 },
            ...render,
        });
    }
    return outputs;
}

/** The extractor, and the archive it reads, for what else is built from it. */
export interface ZeldaExtractor extends AssetExtractor {
    /** null where these files hold no archive (icons from a cartridge alone) */
    archiveIn(inputs: readonly InputFile[]): O2rArchive | null;
    /** whether the port's settings file couldn't be read when the archive was opened */
    usesDefaults(inputs: readonly InputFile[]): boolean;
}

export function zeldaExtractor(game: ZeldaGame, world?: WorldMapSpec): ZeldaExtractor {
    /* one run's archives, opened once (their directories and path index are large) */
    let opened: { key: string; resources: ZeldaResources } | null = null;
    const resourcesFor = (inputs: readonly InputFile[], file: InputFile) => {
        /* keyed on names and sizes, which also hold across runs that hand over new file objects */
        const key = inputs.map(f => `${f.name}:${f.size}`).join('|');
        if (opened?.key !== key)
            opened = { key, resources: ZeldaResources.open(inputs, game, file) };
        return opened.resources;
    };
    /* the game's own picture of its world, where these files have it, asked once a run: every place's map asks again */
    let drawable: { resources: ZeldaResources; has: boolean } | null = null;
    const worldIn = (resources: ZeldaResources): WorldMapSpec | undefined => {
        if (!world) return undefined;
        if (drawable?.resources !== resources) drawable = { resources, has: hasWorldMap(resources, world) };
        return drawable.has ? world : undefined;
    };
    /* each place says whether the save has it reached, and tells its own map from the Whole one */
    const withWorld = (resources: ZeldaResources, outputs: AssetOutput[]): AssetOutput[] => {
        const spec = worldIn(resources);
        if (!spec) return outputs;
        return outputs.map(o => (o.kind === 'location' ? { ...o, location: besideWorldMap(spec, o.id, o.location) } : o));
    };
    /* every location whose scene the archive has, once as its plain map and once in detail; each
     * part names its place, so the core builds the player's own place first (its MAP-51) */
    const mapAssets = (resources: ZeldaResources, prefix: string, label: string) =>
        scenesOf(game)
            .filter(s => hasScene(resources.base, s.scene))
            .map(s => ({ id: `${prefix}${s.id}`, label: `${label}: ${s.name}`, locations: [s.id] }));
    return {
        archiveIn(inputs) {
            const file = findArchive(inputs, game);
            return file ? resourcesFor(inputs, file).base : null;
        },
        usesDefaults(inputs) {
            const file = findArchive(inputs, game);
            return file !== undefined && resourcesFor(inputs, file).usesDefaults;
        },
        /* OOT-32, MM-31: the order a build goes in, but for the player's own place. The pictures take
         * about half a minute and the detailed maps many: last, a first build had no item icons for
         * nine. */
        listAssets(inputs: readonly InputFile[], _pick: InputPick): AssetList {
            const file = findArchive(inputs, game);
            if (!file) return { assets: [], notes: [`no ${archiveName(game)} in these files`] };
            const resources = resourcesFor(inputs, file);
            return {
                assets: [
                    ...mapAssets(resources, MAP, 'Map'),
                    ...(worldIn(resources) ? [{ id: WHOLE_MAP, label: 'Whole map' }] : []),
                    { id: ICONS, label: 'Item icons' },
                    ...Object.keys(actorTable(game))
                        .sort()
                        .map(slug => ({ id: `${ACTOR}${slug}`, label: `Token: ${slug}` })),
                    ...portraitIds(resources, game).map(id => ({
                        id: `${PORTRAIT}${id}`,
                        label: `Portrait: ${id}`,
                    })),
                    /* near a minute by itself, so after the quick ones */
                    ...onScreenAsset(resources, game),
                    ...mapAssets(resources, RENDER, 'Map render'),
                ],
                notes: resources.notes(),
            };
        },
        buildAsset(id: string, inputs: readonly InputFile[]): AssetOutput[] {
            const file = findArchive(inputs, game);
            if (!file) throw new Error(`no ${archiveName(game)} in these files`);
            const resources = resourcesFor(inputs, file);
            resources.startPart();
            if (id === ICONS) return buildIcons(resources, game);
            if (id === WHOLE_MAP && world) {
                return [...buildWorldMap(resources, world), { kind: 'sharedLayers', id: WHOLE_MAP, layers: [sharedWorldLayer(world)] }];
            }
            if (id === ON_SCREEN) return buildOnScreen(resources, game);
            if (id.startsWith(ACTOR)) return buildActor(resources, game, id.slice(ACTOR.length));
            if (id.startsWith(PORTRAIT)) {
                return buildPortrait(resources, game, id.slice(PORTRAIT.length));
            }
            if (id.startsWith(MAP)) return withWorld(resources, buildMap(resources, game, id.slice(MAP.length)));
            if (id.startsWith(RENDER)) {
                return withWorld(resources, buildRenders(resources, game, id.slice(RENDER.length)));
            }
            throw new Error(`no asset ${id}`);
        },
    };
}
