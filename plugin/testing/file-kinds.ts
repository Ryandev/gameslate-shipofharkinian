import {
    belongsNow,
    createEvaluationContext,
    referenceNow,
    type Catalogue,
    type CollectibleEntry,
    type GameState,
    type ReferenceEntry,
    type ReferenceSection,
} from '@mabelguide/sdk';
import { decodeTwoShipSnapshot, type TwoShipRawSnapshot } from '../2ship2harkinian/decode.js';
import { mmSnapshot } from '../2ship2harkinian/fixtures/snapshots.js';
import mm from '../2ship2harkinian/pack.js';
import { decodeSohSnapshot, type SohRawSnapshot } from '../ship-of-harkinian/decode.js';
import { sohSnapshot } from '../ship-of-harkinian/fixtures/snapshots.js';
import oot from '../ship-of-harkinian/pack.js';

/*
 * Both games' files by kind, for what holds of the two alike: those laid out as the game made them, and each
 * kind whose things aren't where the game put them. As the decoders give them, never a state written by hand.
 */
export interface FileKind {
    game: 'oot' | 'mm';
    kind: string;
    /** as the save says it: SoH's quest id, 2S2H's save type */
    id: number;
}

export const PLAIN_FILES: readonly FileKind[] = [
    { game: 'oot', kind: 'the plain game', id: 0 },
    { game: 'mm', kind: 'the plain game', id: 0 },
];
export const MOVED_FILES: readonly FileKind[] = [
    { game: 'oot', kind: 'a randomizer', id: 2 },
    { game: 'oot', kind: 'a Boss Rush', id: 3 },
    { game: 'mm', kind: 'a randomizer', id: 1 },
];

export const packOf = (game: FileKind['game']) => (game === 'oot' ? oot : mm);
export const catalogueOf = (game: FileKind['game']): Catalogue => packOf(game).catalogue;

const SCENES = 120;
const zeros = (n: number) => new Array<number>(n).fill(0);

const OOT_READ = (): SohRawSnapshot => ({
    ...sohSnapshot(),
    gsFlags: zeros(6),
    sceneChest: zeros(SCENES),
    sceneCollect: zeros(SCENES),
    dungeonItems: zeros(20),
    itemGetInf: zeros(4),
    infTable: zeros(30),
});
const MM_READ = (): TwoShipRawSnapshot => ({
    ...mmSnapshot(),
    sceneFlags: { chests: zeros(SCENES), collect: zeros(SCENES), switches: zeros(SCENES * 2), clears: zeros(SCENES) },
    dungeonItems: zeros(10),
    dungeonFairies: [0, 0, 0, 0],
    skullTokenCount: 0,
    owlActivationFlags: 0,
});

/** A file in play in a scene, with every flag set the reader has and none of the flags set. */
export const inPlay = ({ game, id }: Pick<FileKind, 'game' | 'id'>, scene: number, more: object = {}): GameState =>
    game === 'oot'
        ? decodeSohSnapshot({ ...OOT_READ(), questId: id, sceneNum: scene, ...more })
        : decodeTwoShipSnapshot({ ...MM_READ(), saveType: id, sceneId: scene, ...more });

/** The same, holding all there is to hold, every count full, and no spot in the game taken. */
export function holdingEverything(file: FileKind, scene: number): GameState {
    const full =
        file.game === 'oot'
            ? { gsTokens: 100, dungeonItemsByte: 0x07, dungeonItems: new Array<number>(20).fill(0x07) }
            : {
                  weekEventReg: new Array<number>(100).fill(0xff),
                  dungeonItemsByte: 0x07,
                  dungeonItems: new Array<number>(10).fill(0x07),
                  dungeonFairies: [15, 15, 15, 15],
                  strayFairies: 15,
                  skullTokenCount: (30 << 16) | 30,
                  owlActivationFlags: 0x3ff,
              };
    return { ...inPlay(file, scene, full), inventory: catalogueOf(file.game).items.map(i => i.id) };
}

/** What a list, the item guide or the reference holds of what is drawn in a state. */
export const rowsDrawn = (cat: Catalogue, rows: readonly CollectibleEntry[], state: GameState): CollectibleEntry[] =>
    rows.filter(e => belongsNow(e.when, state, createEvaluationContext(cat, state)));
export const guideDrawn = (cat: Catalogue, state: GameState): ReferenceEntry[] =>
    (cat.itemGuide ?? []).filter(e => belongsNow(e.when, state, createEvaluationContext(cat, state)));
export const referenceDrawn = (cat: Catalogue, state: GameState): ReferenceSection[] =>
    referenceNow(cat.reference, state, createEvaluationContext(cat, state));
