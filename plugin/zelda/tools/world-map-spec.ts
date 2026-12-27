import type { Condition } from '@gameslate/sdk';

/*
 * A game's own world map, as the maker of the Whole map takes it (world-map.ts): where its code draws each
 * cloud and marks each place on the picture, in the picture's own pixels, and what the save says of them.
 * The picture and the clouds themselves are the player's own textures; nothing of them is here.
 */

/** A spot on the picture. */
export type Spot = readonly [x: number, y: number];

/** Left, top, width and height on the picture. */
export type PictureBox = readonly [left: number, top: number, width: number, height: number];

/** A cloud on the picture: its texture, and its left and top. */
export type Cloud = readonly [texture: string, left: number, top: number];

/** Part of the ground under some clouds: what is nearer its spot than another part's. */
export interface Ground {
    at: Spot;
    liftedWhen: Condition;
}

export interface WorldFog {
    clouds: readonly Cloud[];
    ground: readonly Ground[];
}

/** One spot on the map, and the places it stands for. */
export interface WorldArea {
    at: Spot;
    /** the place it is, then the houses, caves and dungeons one goes into from it */
    places: readonly string[];
    /** the part of the picture the first is walked in, where that is wide enough to see Link move */
    walked?: PictureBox;
    /** when the save has a place of these down as reached; one it can't be sure of isn't here */
    reached?: Readonly<Record<string, Condition>>;
}

export interface WorldName {
    label: string;
    /** the place that has to be reached for it to be read */
    place: string;
}

export interface WorldGoal {
    locationId: string;
    pinId: string;
}

export interface WorldMapSpec {
    picture: { texture: string; palette: string; size: readonly [width: number, height: number] };
    /** which of a cloud's texels cover: a bright one, or an opaque one */
    cloudsBy: 'brightness' | 'alpha';
    /** for land drawn on a sheet of paper: where the game starts, which has no cloud. The paper isn't drawn */
    start?: PictureBox;
    fog: readonly WorldFog[];
    areas: readonly WorldArea[];
    /** the most telling first: where they can't all be drawn, the first are */
    names: readonly WorldName[];
    /** the pins the steps name */
    goals: readonly WorldGoal[];
}
