import type { SceneSpec } from './specs.js';

/*
 * Quest objectives done once the player holds an item (the stone or medallion a dungeon gives).
 * Every location listing one gets its `completedByItems`, in the committed registry and in the
 * map the player's PC extracts, so the sdk decides them: complete with the item, unknown while
 * the inventory isn't read (the title), and not at all in a randomizer, where items prove nothing.
 */
export const OOT_OBJECTIVE_ITEMS: Readonly<Record<string, string>> = {
    emerald: 'kokiri_emerald',
    ruby: 'goron_ruby',
    sapphire: 'zora_sapphire',
    forest_medallion: 'medallion_forest',
    fire_medallion: 'medallion_fire',
    water_medallion: 'medallion_water',
    shadow_medallion: 'medallion_shadow',
    spirit_medallion: 'medallion_spirit',
};

export const MM_OBJECTIVE_ITEMS: Readonly<Record<string, string>> = {
    ocarina_reclaimed: 'ocarina_of_time',
    odolwa: 'remains_odolwa',
    goht: 'remains_goht',
    gyorg: 'remains_gyorg',
    twinmold: 'remains_twinmold',
};

/** The scenes with each listed objective completed by its item. */
export function withObjectiveItems(
    scenes: readonly SceneSpec[],
    objectiveItems: Readonly<Record<string, string>>,
): SceneSpec[] {
    return scenes.map(scene =>
        scene.objectives
            ? {
                  ...scene,
                  objectives: scene.objectives.map(o => {
                      const item = objectiveItems[o.id];
                      if (item === undefined) return o;
                      if (o.completedByItems)
                          throw new Error(`${scene.id}: objective ${o.id} already names its items`);
                      return { ...o, completedByItems: [item] };
                  }),
              }
            : scene,
    );
}
