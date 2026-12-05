/* The shapes of this repo's own Zelda tables: locations, items and map pin labels. */

export interface Objective {
    id: string;
    label: string;
    completedByItems?: string[];
    completedByFlags?: string[];
}

export interface SceneSpec {
    id: string;
    name: string;
    act: string;
    /** the scene's folder name in the archive */
    scene: string;
    objectives?: Objective[];
}

/** A location with no map (a menu, a cutscene). */
export interface ExtraLocationSpec {
    id: string;
    name: string;
    act: string;
}

export interface ItemSpec {
    name: string;
    category: string;
}

export type PinKind = 'poi' | 'objective' | 'enemy' | 'npc' | 'entry' | 'exit';

export interface ChestLabel {
    label: string;
    kind: PinKind;
}
