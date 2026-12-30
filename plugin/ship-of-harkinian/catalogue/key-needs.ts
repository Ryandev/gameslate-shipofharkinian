import { guardNotNull, type CollectibleEntry } from '@mabelguide/sdk';
import { OOT_SCENE_IDS } from '../ids.js';
import { EQUIPMENT } from './chests.js';
import { items } from './items.js';
import { KEY_SETS } from './keys.js';

/*
 * What the chest of a small key, Boss Key, map or compass takes, for its card on the Map, from its row
 * on Items (keys.ts): the two can't differ. Ship of Harkinian's own rules, which the other chests' cards
 * go by, say only the last step ("Joelle beaten"), and nothing of the way there.
 */

const LABELS = new Map([...items, ...EQUIPMENT].map(i => [i.id, i.label]));
const AGES: readonly string[] = ['Child', 'Adult'];

function labelOf(id: string): string {
    const label = LABELS.get(id);
    guardNotNull(label, `a key's row needs ${id}, which is no item`);
    return label;
}

/** A row's items and alternatives as a card's: each way on its own, the age first; none when a way takes nothing. */
function cardNeeds({ needItems = [], needs = [[]] }: CollectibleEntry): string[][] {
    const carried = needItems.map(labelOf);
    const ways = needs.map(way => [
        ...way.filter(n => AGES.includes(n)),
        ...carried,
        ...way.filter(n => !AGES.includes(n)),
    ]);
    return ways.some(way => way.length === 0) ? [] : ways;
}

const CHEST_PIN = 'chest_';
const sceneOf = new Map(Object.entries(OOT_SCENE_IDS).map(([scene, id]) => [id, scene]));

/** By scene number and chest flag (`3_14`), as the chests' names are (tools/data/check-names.ts). */
export const KEY_CHEST_NEEDS: ReadonlyMap<string, string[][]> = new Map(
    KEY_SETS.flatMap(set => set.entries ?? []).flatMap((row): Array<[string, string[][]]> => {
        const { locationId = '', pinId = '' } = row;
        /* one that lies loose has no chest, and its card no needs */
        if (!pinId.startsWith(CHEST_PIN)) return [];
        return [[`${sceneOf.get(locationId)}_${pinId.slice(CHEST_PIN.length)}`, cardNeeds(row)]];
    }),
);
