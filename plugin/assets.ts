import type { PluginAssetsModule } from '@gameslate/sdk/plugin';
import { withCartridgeIcons } from './ship-of-harkinian/tools/cartridge-icons.js';
import { withCheckNotes } from './ship-of-harkinian/tools/check-notes-asset.js';
import { zeldaExtractor } from './zelda/tools/assets.js';

/* What the cog's extraction jobs build: icons, tokens and maps from the player's archives, and
 * Ocarina of Time's check notes from SoH's source (a download the core fetches). */
const plugin: PluginAssetsModule = {
    id: 'shipofharkinian',
    extractors: new Map([
        /* icons from the N64 cartridge when there's no oot.o2r (cartridge-icons.ts) */
        ['ship-of-harkinian', () => withCheckNotes(withCartridgeIcons(zeldaExtractor('oot')))],
        ['2ship2harkinian', () => zeldaExtractor('mm')],
    ]),
};
export default plugin;
