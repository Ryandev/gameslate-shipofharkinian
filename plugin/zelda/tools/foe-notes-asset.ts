import {
    ActorNotesFileSchema,
    guardNotNull,
    type AssetList,
    type AssetOutput,
    type InputFile,
    type InputPick,
} from '@mabelguide/sdk';
import type { AssetExtractor } from '@mabelguide/sdk/plugin';
import { foeActors, type FoeList, type FoePlaces } from '../foe-list.js';
import { foeScenes, readFoePlaces } from './foe-places.js';
import type { ZeldaExtractor } from './assets.js';
import type { ZeldaGame } from './icons.js';

/*
 * The pack's own tips on beating each enemy, as one more asset of its extraction run: the app reads
 * an enemy's card from a built file (the catalogue's `actorNotes`), so the text the plugin carries
 * reaches the card through a build. With them goes what makes each an entry of Ref's list of enemies
 * (foe-list.ts): where it stands, read from the player's own archive, and what says it was met. A
 * picture is named, not drawn, here: the Map token the build draws under the same key.
 */
export const FOE_NOTES = 'foes';

/** What the cards say of one game's enemies: each one's tip by its name, and the list they are entries of. */
export interface FoeCards {
    game: ZeldaGame;
    tips: Readonly<Record<string, string>>;
    list: FoeList;
}

/* our own place names have a straight apostrophe, and the page a curly one */
const placeName = (game: ZeldaGame) => (place: string) => {
    const spec = foeScenes(game).find(s => s.id === place);
    guardNotNull(spec, `no place ${place}`);
    return spec.name.replaceAll("'", '’');
};

/** The notes file's text, each enemy under the key the app makes from its name. */
export const foeNotesJson = ({ game, tips, list }: FoeCards, places: FoePlaces): string =>
    JSON.stringify(ActorNotesFileSchema.parse({ actors: foeActors(list, tips, places, placeName(game)) }));

/** `extractor`'s assets, then the tips, when there is anything to build at all; `archive` finds the player's. */
export function withFoeNotes(
    extractor: AssetExtractor,
    cards: FoeCards,
    archive: Pick<ZeldaExtractor, 'archiveIn'>,
): AssetExtractor {
    return {
        listAssets(inputs: readonly InputFile[], pick: InputPick): AssetList {
            const list = extractor.listAssets(inputs, pick);
            /* files that build nothing aren't this game's: tips alone would call them so */
            if (list.assets.length === 0) return list;
            const notes = { id: FOE_NOTES, label: 'Each enemy: where it is, and how to beat it' };
            return { ...list, assets: [...list.assets, notes] };
        },
        buildAsset(id: string, inputs: readonly InputFile[]): AssetOutput[] {
            if (id !== FOE_NOTES) return extractor.buildAsset(id, inputs);
            const base = archive.archiveIn(inputs);
            const places = base ? readFoePlaces(base, cards.game) : new Map<string, Set<string>>();
            return [{ kind: 'notes', id: FOE_NOTES, json: foeNotesJson(cards, places) }];
        },
    };
}
