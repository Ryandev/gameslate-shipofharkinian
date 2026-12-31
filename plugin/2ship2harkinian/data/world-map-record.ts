import type { Condition } from '@mabelguide/sdk';

/*
 * What the save keeps of its world map (z64save.h): `regionsVisited`, a bit for each region, set as one of its scenes
 * loads (Scene_CommandSetRegionVisitedFlag, gSceneIdsPerRegion), and `worldMapCloudVisibility`, a bit for each cloud a
 * map bought from Tingle has lifted. The Song of Time keeps both (Sram_SaveEndOfCycle writes neither).
 */
export const MM_REGIONS_SET = 'worldRegions';
export const MM_LIFTED_CLOUDS_SET = 'liftedClouds';

/** The game's regions, by their bit (RegionId). */
export const MM_REGIONS = {
    great_bay: 0,
    zora_hall: 1,
    romani_ranch: 2,
    deku_palace: 3,
    woodfall: 4,
    clock_town: 5,
    snowhead: 6,
    ikana_graveyard: 7,
    ikana_canyon: 8,
    goron_village: 9,
    stone_tower: 10,
} as const;
export type MmRegion = keyof typeof MM_REGIONS;
export const isMmRegion = (id: string): id is MmRegion => Object.hasOwn(MM_REGIONS, id);

export const mmRegionVisited = (region: MmRegion): Condition => {
    const bit = MM_REGIONS[region];
    return { bit: { set: MM_REGIONS_SET, index: bit >> 3, mask: 1 << (bit & 7) } };
};

/** The clouds each of Tingle's six maps lifts, by the region it is sold as. */
export const MM_TINGLE_MAPS = {
    clock_town: 0x3,
    woodfall: 0x1c,
    snowhead: 0xe0,
    romani_ranch: 0x100,
    great_bay: 0x1e00,
    stone_tower: 0x6000,
} as const;

/** Any of the clouds in `mask` lifted: Tingle's maps each lift all of a region's at once. */
export const mmCloudsLifted = (mask: number): Condition => ({
    any: [0, 1]
        .map(index => ({ set: MM_LIFTED_CLOUDS_SET, index, mask: (mask >> (index * 8)) & 0xff }))
        .filter(bit => bit.mask !== 0)
        .map(bit => ({ bit })),
});
