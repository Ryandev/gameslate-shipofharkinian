import { MM_SCENE_IDS } from '../../../2ship2harkinian/ids.js';
import { OOT_SCENE_IDS } from '../../../ship-of-harkinian/ids.js';
import type { SceneSpec } from '../data/specs.js';
import type { ZeldaGame } from '../icons.js';

/*
 * The scene number a map's chest pins name (their flags are that scene's). A location the
 * decoder reaches from one scene number has it; one it reaches from several (day and night,
 * child and adult, the seasons) names the number of the folder the map renders, from the
 * decomps' include/tables/scene_table.h.
 */
const RENDERED_SCENE: Readonly<Record<string, number>> = {
    market_day_scene: 0x20,
    hairal_niwa_scene: 0x45,
    entra_scene: 0x1b,
    market_alley_scene: 0x1e,
    shrine_scene: 0x23,
    daiyousei_izumi_scene: 0x3b,
    kokiri_home_scene: 0x26,
    drag_scene: 0x30,
    souko_scene: 0x4c,
    Z2_20SICHITAI: 0x45,
    Z2_10YUKIYAMANOMURA: 0x50,
    Z2_17SETUGEN: 0x5d,
    Z2_11GORONNOSATO: 0x4d,
};

/** The scene numbers the decoder names `locationId` for. */
export function sceneNumbersOf(game: ZeldaGame, locationId: string): number[] {
    const ids = game === 'oot' ? OOT_SCENE_IDS : MM_SCENE_IDS;
    return Object.entries(ids).flatMap(([n, id]) => (id === locationId ? [Number(n)] : []));
}

/** The scene number of the map `spec` renders; throws when it can't be told. */
export function getSceneNumber(game: ZeldaGame, spec: Pick<SceneSpec, 'id' | 'scene'>): number {
    const numbers = sceneNumbersOf(game, spec.id);
    const rendered = RENDERED_SCENE[spec.scene];
    const [only, ...others] = numbers;
    if (rendered === undefined && only !== undefined && others.length === 0) return only;
    if (rendered !== undefined && numbers.includes(rendered)) return rendered;
    throw new Error(
        `${spec.id} (${spec.scene}): scene numbers ${numbers.join(', ') || 'none'}; which one does the map render?`,
    );
}
