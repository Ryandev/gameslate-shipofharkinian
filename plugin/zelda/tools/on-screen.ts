import { WIDE } from '../on-screen-page.js';
import { ON_SCREEN_PICTURES } from './data/on-screen.js';
import { modelTriangles } from './display-list.js';
import { drawHud } from './hud.js';
import type { ZeldaGame } from './icons.js';
import { pickedModel } from './model.js';
import type { RgbaImage } from './otex.js';
import type { ZeldaResources } from './resources.js';
import type { Batch } from './scene.js';
import { SceneView } from './scene-view.js';

/*
 * The picture on Ref's On screen page: a place in the game with what the game draws over it, put together
 * from the player's own archive (data/on-screen.ts says of what). Nothing of it is in the plugin.
 */

const SIZE = { width: 1280, height: 720 };
/* Link's model is made a hundred times his size */
const LINK_SCALE = 0.01;

export function onScreenPicture(resources: ZeldaResources, game: ZeldaGame, place: readonly Batch[]): RgbaImage {
    const { camera, link, sky, pieces } = ON_SCREEN_PICTURES[game];
    const model = pickedModel(resources.base, link, game);
    if (!model) throw new Error(`no ${link.objectDir} in this archive`);
    const view = new SceneView(resources, camera, SIZE);
    view.drawScene(place);
    const [x, y, z] = link.at;
    view.drawFigure(modelTriangles(resources, model), { at: { x, y, z }, yaw: (link.yaw * Math.PI) / 180, scale: LINK_SCALE });
    const picture = view.picture(sky);
    drawHud(resources, picture, WIDE, pieces);
    return picture;
}
