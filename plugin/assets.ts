import type { PluginAssetsModule } from '@gameslate/sdk/plugin';
import { MM_FOE_TIPS } from './2ship2harkinian/foes.js';
import { MM_CARTRIDGE } from './2ship2harkinian/tools/cartridge-icons.js';
import { OOT_FOE_TIPS } from './ship-of-harkinian/foes.js';
import { withCartridgeIcons } from './ship-of-harkinian/tools/cartridge-icons.js';
import { withCartridgeIcons as withIcons } from './zelda/tools/cartridge/icons.js';
import { withCheckNotes } from './ship-of-harkinian/tools/check-notes-asset.js';
import { zeldaExtractor } from './zelda/tools/assets.js';
import { withFoeNotes } from './zelda/tools/foe-notes-asset.js';
import { bossNames } from './zelda/tools/map/boss-pins.js';

/* What the cog's extraction jobs build: icons, tokens and maps from the player's archives, and
 * Ocarina of Time's check notes from SoH's source (a download the core fetches), and last the
 * plugin's own tips on beating each enemy, with each boss's picture beside its tip. */
const plugin: PluginAssetsModule = {
    id: 'shipofharkinian',
    extractors: new Map([
        /* icons from the N64 cartridge when there's no oot.o2r (cartridge-icons.ts) */
        ['ship-of-harkinian', () => withFoeNotes(withCheckNotes(withCartridgeIcons(zeldaExtractor('oot'))), { tips: OOT_FOE_TIPS, pictured: bossNames('oot') })],
        ['2ship2harkinian', () => withFoeNotes(withIcons(zeldaExtractor('mm'), MM_CARTRIDGE), { tips: MM_FOE_TIPS, pictured: bossNames('mm') })],
    ]),
};
export default plugin;
