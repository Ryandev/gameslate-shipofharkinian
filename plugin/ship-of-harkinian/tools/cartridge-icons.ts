import type { InputFile } from '@mabelguide/sdk';
import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import {
    buildCartridgeIcons as buildIcons,
    scanCartridges,
    withCartridgeIcons as withIcons,
    type CartridgeGame,
} from '../../zelda/tools/cartridge/icons.js';
import type { Cartridge } from '../../zelda/tools/cartridge/rom.js';
import { OOT_ICON_SYMBOLS, OOT_TINTED_ICONS } from '../../zelda/tools/data/icon-tables.js';
import { readSohTarball, SOH_SOURCE_INPUT } from './soh-source.js';

/* Ocarina of Time's icons from the N64 cartridge (zelda/tools/cartridge/icons.ts), placed by SoH's
 * layouts for the build: OOT-06. */

export { CARTRIDGE_ICONS, parseTextureLayouts } from '../../zelda/tools/cartridge/icons.js';

const XMLS = 'soh/assets/xml/N64_NTSC_12/';

/* the builds whose layouts SoH carries (offsets-n64.ts supports CZLE.2) */
export const OOT_CARTRIDGE: CartridgeGame = {
    game: 'oot',
    title: 'Ocarina of Time',
    layouts: new Map([
        [
            'CZLE.2',
            {
                fileList: 'soh/assets/extractor/filelists/ntsc_12_oot.txt',
                /* the layout files holding every icon OOT_ICON_SYMBOLS names */
                xmls: [
                    'textures/icon_item_static.xml',
                    'textures/icon_item_24_static.xml',
                    'textures/icon_item_dungeon_static.xml',
                    'textures/parameter_static.xml',
                    'objects/object_mag.xml',
                ].map(x => XMLS + x),
            },
        ],
    ]),
    /* CZLE (US), CZLJ (Japan), NZLP (Europe) */
    otherBuild: /^(CZL[EJ]|NZLP)\./,
    sourceInput: SOH_SOURCE_INPUT,
    readSource: readSohTarball,
    icons: OOT_ICON_SYMBOLS,
    tints: OOT_TINTED_ICONS,
};

export const CARTRIDGE_LAYOUTS = OOT_CARTRIDGE.layouts;

/** The cartridge SoH has layouts for, among the inputs, or undefined. */
export const findCartridge = (inputs: readonly InputFile[]) => scanCartridges(inputs, OOT_CARTRIDGE).cart;

export const buildCartridgeIcons = (cart: Cartridge, files: ReadonlyMap<string, Uint8Array>) =>
    buildIcons(cart, OOT_CARTRIDGE, files);

export const withCartridgeIcons = (extractor: AssetExtractor) => withIcons(extractor, OOT_CARTRIDGE);
