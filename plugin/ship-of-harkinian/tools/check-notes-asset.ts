import type { AssetList, AssetOutput, InputFile, InputPick } from '@gameslate/sdk';
import type { AssetExtractor } from '@gameslate/sdk/plugin';
import type { CheckPlaces, LocMap } from './build.js';
import { checkNotesJson, OOT_LOC_MAP, readSohSource } from './notes.js';
import { readSohTarball, SOH_SOURCE_INPUT } from './soh-source.js';

/*
 * Ocarina of Time's check notes as one more asset of its extraction run: built in the sandbox
 * from SoH's source tarball, which the core downloads and hands in (the manifest's
 * `soh-source`). The pack's checklists and pin cards read the result, notes/check-notes.json.
 */

export const CHECK_NOTES = 'check-notes';

const findSource = (inputs: readonly InputFile[]) =>
    inputs.find(f => f.name === SOH_SOURCE_INPUT);

/** `extractor`'s assets, plus the check notes when the run has SoH's source. */
export function withCheckNotes(
    extractor: AssetExtractor,
    locMap: LocMap = OOT_LOC_MAP,
    places?: CheckPlaces,
): AssetExtractor {
    return {
        listAssets(inputs: readonly InputFile[], pick: InputPick): AssetList {
            const list = extractor.listAssets(inputs, pick);
            /* a core older than sdk 0.3.19 downloads nothing: the pins keep their plain labels */
            if (!findSource(inputs))
                return { ...list, notes: [...list.notes, "no Ship of Harkinian source: this GameSlate doesn't download it, so pins keep their plain labels"] };
            const notes = { id: CHECK_NOTES, label: 'Check notes (from Ship of Harkinian’s source)' };
            return { ...list, assets: [...list.assets, notes] };
        },
        buildAsset(id: string, inputs: readonly InputFile[]): AssetOutput[] {
            if (id !== CHECK_NOTES) return extractor.buildAsset(id, inputs);
            const source = findSource(inputs);
            if (!source) throw new Error(`no ${SOH_SOURCE_INPUT} among the inputs`);
            const json = checkNotesJson(readSohSource(readSohTarball(source)), locMap, places);
            return [{ kind: 'notes', id: CHECK_NOTES, json }];
        },
    };
}
