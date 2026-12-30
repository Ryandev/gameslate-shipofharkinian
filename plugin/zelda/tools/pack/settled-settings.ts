import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import type { ZeldaExtractor } from '../assets.js';
import { startAfresh } from './pack-texture.js';

/*
 * The game saves its settings file while a build runs, and each builder reads it for itself: one
 * that caught it half written would draw every map by the port's defaults, and those would be kept
 * as good. So where the listing itself couldn't read the file (it is damaged, and stays so), each
 * part's id says that defaults are meant; a builder that finds it otherwise fails its part, and the
 * next build tries again. (An id is all that asset code can hand from the listing to a part.)
 */

const DEFAULTS = 'defaults.';

export function withSettledSettings(inner: AssetExtractor, zelda: Pick<ZeldaExtractor, 'archiveIn' | 'usesDefaults'>): AssetExtractor {
    return {
        listAssets(inputs, pick) {
            const list = inner.listAssets(inputs, pick);
            if (!zelda.usesDefaults(inputs)) return list;
            return { ...list, assets: list.assets.map(a => ({ ...a, id: `${DEFAULTS}${a.id}` })) };
        },
        buildAsset(id, inputs) {
            const meant = id.startsWith(DEFAULTS);
            const archive = inputs.find(f => f.name === zelda.archiveIn(inputs)?.name);
            if (archive && zelda.usesDefaults(inputs) !== meant)
                startAfresh(archive, "the game's settings file changed while this was built: build again");
            return inner.buildAsset(meant ? id.slice(DEFAULTS.length) : id, inputs);
        },
    };
}
