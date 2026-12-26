import { WIDE } from '../../on-screen-page.js';
import type { HudPiece } from '../hud.js';
import type { ModelPick, Rgb } from '../model.js';
import type { RgbaImage } from '../otex.js';
import type { Camera } from '../painted-view.js';

/*
 * What the picture on Ref's On screen page is put together from (on-screen.ts): a place each game soon
 * reaches, seen from a camera of ours, Link in it, and over it what the game draws there with a new file's
 * hearts, Rupees and buttons. Each piece is where, as large and of the colour the game's code draws it, on a
 * 16:9 screen as each port lays it out: Ship of Harkinian holds the pieces to the screen's sides, 2 Ship 2
 * Harkinian keeps the console's 4:3 in the middle. From the decomps (zeldaret/oot and mm, as the ports have
 * them): `Interface_Draw`, `Interface_DrawItemButtons` and `Interface_DrawActionButton` (z_parameter.c),
 * `HealthMeter_Draw` (z_lifemeter.c), `Minimap_Draw` and `Minimap_DrawCompassIcons` (z_map_exp.c), and
 * Majora's `Interface_DrawClock`.
 */

/* the console's screen is 320 wide; 16:9 is this much more */
const SPARE = WIDE.width - 320;

export interface OnScreenPicture {
    /** the location drawn, by its id */
    place: string;
    camera: Camera;
    link: { objectDir: string; pick: ModelPick; at: readonly [number, number, number]; yaw: number };
    sky: { top: Rgb; low: Rgb };
    pieces: readonly HudPiece[];
}

type Box = HudPiece['box'];
const WHITE: Rgb = [255, 255, 255];
const radians = (degrees: number) => (degrees * Math.PI) / 180;
const moved = ([x, y, w, h]: Box, by: number, down = 0): Box => [x + by, y + down, w, h];
const at = (piece: HudPiece, by: number): HudPiece => ({ ...piece, box: moved(piece.box, by) });

/* three hearts, their middles ten apart */
const HEART_AT = [30, 40, 50];
const hearts = (texture: string, size: number): HudPiece[] =>
    HEART_AT.map(x => ({ texture, box: [x - size / 2, 26 - size / 2, size, size], bright: [255, 70, 50], dark: [50, 40, 60] }));

/* no Rupees yet: a grey 00, as wide as the first wallet's count */
const rupees = (icon: string, nought: string): HudPiece[] => [
    { texture: icon, box: [26, 206, 16, 16], bright: [200, 255, 100], dark: [0, 80, 0] },
    ...[42, 50].map((x): HudPiece => ({ texture: nought, box: [x, 206, 8, 16], bright: [100, 100, 100], shape: true })),
];

const C_LEFT: Box = [227, 18, 27, 27];
const C_DOWN: Box = [249, 34, 27, 27];
const C_RIGHT: Box = [271, 18, 27, 27];
/* the top one shows only while the fairy has something to say, half the size of the rest */
const C_UP: Box = [254, 16, 16, 16];

interface Colours {
    a: Rgb;
    b: Rgb;
    c: Rgb;
}

/* the empty C buttons, each with its arrow, and the top one with the fairy's name on it */
function cButtons(folder: string, disc: string, { c }: Colours, name: HudPiece): HudPiece[] {
    const arrows: ReadonlyArray<[string, Box]> = [['gEmptyCLeftArrowTex', C_LEFT], ['gEmptyCDownArrowTex', C_DOWN], ['gEmptyCRightArrowTex', C_RIGHT]];
    return [
        ...arrows.map(([, box]): HudPiece => ({ texture: disc, box, bright: c })),
        { texture: disc, box: C_UP, bright: c },
        name,
        ...arrows.map(([arrow, box]): HudPiece => ({ texture: `${folder}/${arrow}`, box, bright: c })),
    ];
}

const KOKIRI_TUNIC: Rgb = [30, 105, 27];
/* running, when the A button says Attack in both games */
const RUNNING = { anim: 'gPlayerAnim_link_normal_run_free', animObject: 'gameplay_keep', colours: { base: { env: KOKIRI_TUNIC } } };
const DAY_SKY = { top: [70, 110, 200], low: [170, 200, 235] } as const;

/* you on the small map: an arrowhead pointing up, drawn here */
const ARROW_PX = 32;
function arrowhead(): RgbaImage {
    const pixels = new Uint8Array(ARROW_PX * ARROW_PX * 4).fill(255);
    for (let y = 0; y < ARROW_PX; y++) {
        for (let x = 0; x < ARROW_PX; x++) {
            const half = (y / ARROW_PX) * (ARROW_PX / 2);
            const notch = ARROW_PX - Math.max(0, ARROW_PX / 4 - Math.abs(x - ARROW_PX / 2));
            pixels[(y * ARROW_PX + x) * 4 + 3] = Math.abs(x + 0.5 - ARROW_PX / 2) <= half && y < notch ? 255 : 0;
        }
    }
    return { width: ARROW_PX, height: ARROW_PX, pixels };
}

const OOT_FOLDER = 'textures/parameter_static';
const OOT_DISC = `${OOT_FOLDER}/gButtonBackgroundTex`;
/* the port's own colours for its buttons */
const OOT_COLOURS: Colours = { a: [90, 90, 255], b: [0, 150, 0], c: [255, 160, 0] };
const OOT_LINK = { at: [2, 0, 520], yaw: 160 } as const;
/* where Link stands on Kokiri Forest's small map (`sOwCompassInfo`: units to a pixel, and its middle) */
const OOT_ON_MAP = [160 + (660 + OOT_LINK.at[0] / 8) / 10, 120 + (730 + OOT_LINK.at[2] / 8) / 10] as const;

const OOT: OnScreenPicture = {
    place: 'kokiri_forest',
    camera: { eye: { x: -31, y: 60, z: 620 }, yaw: radians(160), pitch: radians(-10), fovDeg: 60 },
    link: {
        objectDir: 'object_link_child',
        /* he has no sword yet */
        pick: { skel: 'gLinkChildSkel', ...RUNNING, limbs: { gLinkChildSwordAndSheathNearDL: [] } },
        ...OOT_LINK,
    },
    sky: DAY_SKY,
    pieces: [
        ...hearts(`${OOT_FOLDER}/gHeartFullTex`, 11.2),
        ...rupees(`${OOT_FOLDER}/gRupeeCounterIconTex`, `${OOT_FOLDER}/gCounterDigit0Tex`),
        ...[
            { texture: 'textures/map_grand_static/gKokiriForestMinimapTex', box: [202, 160, 96, 62], bright: [0, 255, 255] } as const,
            { texture: arrowhead(), box: [OOT_ON_MAP[0] - 3, OOT_ON_MAP[1] - 4, 6, 8], bright: [200, 255, 0] } as const,
            { texture: OOT_DISC, box: [160, 17, 29, 29], bright: OOT_COLOURS.b } as const,
            ...cButtons(OOT_FOLDER, OOT_DISC, OOT_COLOURS, { texture: `${OOT_FOLDER}/gNaviCUpENGTex`, box: [247, 20, 32, 8], bright: WHITE }),
            { texture: OOT_DISC, box: [194, 17, 29, 29], bright: OOT_COLOURS.a } as const,
            { texture: 'textures/do_action_static/gAttackDoActionENGTex', box: [184, 24, 49, 16], bright: WHITE } as const,
        ].map(piece => at(piece, SPARE)),
    ],
};

const MM_FOLDER = 'parameter_static';
const MM_DISC = `${MM_FOLDER}/gButtonBackgroundTex`;
const MM_COLOURS: Colours = { a: [100, 200, 255], b: [100, 255, 120], c: [255, 240, 0] };

/* a button's disc stands off the screen by a shadow */
const shadowOf = (piece: HudPiece): HudPiece => ({ ...piece, box: moved(piece.box, 2, 2), bright: [0, 0, 0], alpha: 100 / 255 });
const withShadows = (pieces: readonly HudPiece[]): HudPiece[] => pieces.flatMap(p => (p.texture === MM_DISC ? [shadowOf(p), p] : [p]));

/* eight in the morning: the sun and the hour climb the clock from the left, its star just past the hour */
const HOUR = 8;
const MINUTE = 10;
const DAY_TURN = ((HOUR + MINUTE / 60) / 24) * 2 * Math.PI;
const CLOCK_FOOT = 214;
const CUT = 215;
const PALE: Rgb = [255, 255, 155];
const hourTurn = { by: DAY_TURN - Math.PI, about: [160, CLOCK_FOOT] as const };
const clock: HudPiece[] = [
    { texture: `${MM_FOLDER}/gThreeDayClockHourLinesTex`, box: [96, 180, 128, 35], bright: [130, 130, 130], shape: true, mirrored: true },
    { texture: `${MM_FOLDER}/gThreeDayClockBorderTex`, box: [96, 168, 128, 48], bright: WHITE, shape: true, mirrored: true },
    { texture: `${MM_FOLDER}/gThreeDayClockDiamondTex`, box: [140, 190, 40, 32], bright: [0, 170, 100] },
    { texture: 'week_static/gClockDay1stTex', box: [137, 192, 48, 27], bright: PALE, shape: true },
    { texture: `${MM_FOLDER}/gThreeDayClockStarMinuteTex`, box: [152, 182, 16, 16], bright: [255, 255, 110], shape: true, turned: { by: (MINUTE / 60) * 2 * Math.PI, about: [160, 206] } },
    { texture: `${MM_FOLDER}/gThreeDayClockSunHourTex`, box: [148 - Math.sin(DAY_TURN) * 40, CLOCK_FOOT - 12 + Math.cos(DAY_TURN) * 34, 24, 24], bright: [255, 100, 110], bottom: CUT },
    { texture: `${MM_FOLDER}/gThreeDayClockHour${HOUR}Tex`, box: [153, 156, 16, 11], bright: [0, 0, 0], shape: true, turned: hourTurn, bottom: CUT },
    { texture: `${MM_FOLDER}/gThreeDayClockHour${HOUR}Tex`, box: [152, 155, 16, 11], bright: PALE, shape: true, turned: hourTurn, bottom: CUT },
];

const MM: OnScreenPicture = {
    place: 'south_clock_town',
    camera: { eye: { x: -278, y: 60, z: 300 }, yaw: Math.PI, pitch: radians(-10), fovDeg: 60 },
    link: { objectDir: 'object_link_child', pick: { skel: 'gLinkHumanSkel', ...RUNNING }, at: [-278, 0, 180], yaw: 180 },
    sky: DAY_SKY,
    pieces: withShadows([
        ...hearts(`${MM_FOLDER}/gHeartFullTex`, 10.88),
        ...rupees(`${MM_FOLDER}/gRupeeCounterIconTex`, `${MM_FOLDER}/gCounterDigit0Tex`),
        ...clock,
        { texture: MM_DISC, box: [167, 17, 29, 29], bright: MM_COLOURS.b },
        { texture: 'icon_item_static_yar/gItemIconKokiriSwordTex', box: [167, 17, 30, 30], bright: WHITE },
        ...cButtons(MM_FOLDER, MM_DISC, MM_COLOURS, { texture: `${MM_FOLDER}/gTatlCUpENGTex`, box: [247, 18, 32, 12], bright: WHITE }),
        { texture: MM_DISC, box: [198, 31, 29, 29], bright: MM_COLOURS.a },
        { texture: 'do_action_static/gDoActionAttackENGTex', box: [186, 36.5, 53, 18], bright: WHITE },
    ]).map(piece => {
        const inMiddle = at(piece, SPARE / 2);
        return piece.turned ? { ...inMiddle, turned: { ...piece.turned, about: [piece.turned.about[0] + SPARE / 2, piece.turned.about[1]] } } : inMiddle;
    }),
};

export const ON_SCREEN_PICTURES = { oot: OOT, mm: MM } as const;
