import type { AssetExtractor, PluginAssetsModule } from '@mabelguide/sdk/plugin';
import { MM_FOE_LIST } from './2ship2harkinian/foe-list.js';
import { MM_FOE_TIPS } from './2ship2harkinian/foes.js';
import { MM_WORLD_MAP } from './2ship2harkinian/world-map.js';
import { MM_CARTRIDGE } from './2ship2harkinian/tools/cartridge-icons.js';
import { OOT_FOE_LIST } from './ship-of-harkinian/foe-list.js';
import { OOT_FOE_TIPS } from './ship-of-harkinian/foes.js';
import { OOT_WORLD_MAP } from './ship-of-harkinian/world-map.js';
import { withCartridgeIcons } from './ship-of-harkinian/tools/cartridge-icons.js';
import { withCartridgeIcons as withIcons } from './zelda/tools/cartridge/icons.js';
import { withCheckNotes } from './ship-of-harkinian/tools/check-notes-asset.js';
import { zeldaExtractor } from './zelda/tools/assets.js';
import { withSettledSettings } from './zelda/tools/pack/settled-settings.js';
import { withFoeNotes } from './zelda/tools/foe-notes-asset.js';

/* What the cog's extraction jobs build: icons, tokens and maps from the player's archives, and
 * Ocarina of Time's check notes from SoH's source (a download the core fetches), and last the
 * plugin's own tips on beating each enemy, with its picture and where it is found. */
function ootExtractor(): AssetExtractor {
    const zelda = zeldaExtractor('oot', OOT_WORLD_MAP);
    /* icons from the N64 cartridge when there's no oot.o2r (cartridge-icons.ts) */
    const built = withCheckNotes(withCartridgeIcons(zelda));
    return withSettledSettings(withFoeNotes(built, { game: 'oot', tips: OOT_FOE_TIPS, list: OOT_FOE_LIST }, zelda), zelda);
}

function mmExtractor(): AssetExtractor {
    const zelda = zeldaExtractor('mm', MM_WORLD_MAP);
    const built = withIcons(zelda, MM_CARTRIDGE);
    return withSettledSettings(withFoeNotes(built, { game: 'mm', tips: MM_FOE_TIPS, list: MM_FOE_LIST }, zelda), zelda);
}

const plugin: PluginAssetsModule = {
    id: 'shipofharkinian',
    extractors: new Map([
        ['ship-of-harkinian', ootExtractor],
        ['2ship2harkinian', mmExtractor],
    ]),
};
export default plugin;
