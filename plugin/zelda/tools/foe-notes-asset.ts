import {
    actorLabelToSlug,
    ActorNotesFileSchema,
    type AssetList,
    type AssetOutput,
    type InputFile,
    type InputPick,
} from '@gameslate/sdk';
import type { AssetExtractor } from '@gameslate/sdk/plugin';

/*
 * The pack's own tips on beating each enemy, as one more asset of its extraction run: the app reads
 * an enemy's card from a built file (the catalogue's `actorNotes`), so the text the plugin carries
 * reaches the card through a build. It reads nothing of the player's.
 */
export const FOE_NOTES = 'foes';

/** The notes file's text: a tip under the key the app makes from the enemy's name. */
export function foeNotesJson(tips: Readonly<Record<string, string>>): string {
    const actors: Record<string, { tip: string }> = {};
    for (const [label, tip] of Object.entries(tips)) actors[actorLabelToSlug(label)] = { tip };
    return JSON.stringify(ActorNotesFileSchema.parse({ actors }));
}

/** `extractor`'s assets, then the tips, when there is anything to build at all. */
export function withFoeNotes(
    extractor: AssetExtractor,
    tips: Readonly<Record<string, string>>,
): AssetExtractor {
    return {
        listAssets(inputs: readonly InputFile[], pick: InputPick): AssetList {
            const list = extractor.listAssets(inputs, pick);
            /* files that build nothing aren't this game's: tips alone would call them so */
            if (list.assets.length === 0) return list;
            const notes = { id: FOE_NOTES, label: 'How to beat each enemy' };
            return { ...list, assets: [...list.assets, notes] };
        },
        buildAsset(id: string, inputs: readonly InputFile[]): AssetOutput[] {
            if (id !== FOE_NOTES) return extractor.buildAsset(id, inputs);
            return [{ kind: 'notes', id: FOE_NOTES, json: foeNotesJson(tips) }];
        },
    };
}
