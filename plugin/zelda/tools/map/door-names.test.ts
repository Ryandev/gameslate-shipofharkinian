import { guard } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { MM_EXTRA_LOCATIONS, MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import type { ZeldaGame } from '../icons.js';
import { doorSays, NAMED_OTHERWISE } from './door-names.js';
import { MM_ENTRANCE_PLACES, MM_SPAWN_LABELS, mmExitLabel } from './mm-pins.js';
import { ENTRANCES, NAMED_ENTRANCE_PLACES, ootExitName } from './oot-pins.js';

const NAMES: Record<ZeldaGame, ReadonlyMap<string, string>> = {
    oot: new Map(OOT_SCENES.map(s => [s.id, s.name])),
    mm: new Map([...MM_SCENES, ...MM_EXTRA_LOCATIONS].map(s => [s.id, s.name])),
};

const known = (value: string | undefined, what: string): string => {
    guard(value !== undefined && value !== '', () => `no name for ${what}`);
    return value;
};

interface Door {
    label: string;
    opens: string;
}
/* each door's words and the map's, where they aren't one name */
const otherwise = (game: ZeldaGame, doors: readonly Door[]): string[] => {
    const pairs = doors.flatMap(({ label, opens }) => {
        const map = known(NAMES[game].get(opens), opens);
        return doorSays(label) === doorSays(`Exit to ${map}`) ? [] : [`${doorSays(label)} > ${map}`];
    });
    return [...new Set(pairs)].sort();
};
const listed = (game: ZeldaGame): string[] => Object.keys(NAMED_OTHERWISE[game]).sort();

describe('OOT-202, MM-207: a door is called what the map it opens is called, but for the listed', () => {
    it('for every entrance of Ocarina of Time', () => {
        const doors = [ENTRANCES, NAMED_ENTRANCE_PLACES]
            .flatMap(t => Object.entries(t))
            .flatMap(([opens, entrances]) => entrances.map(e => ({ label: ootExitName(e).label, opens })));
        expect(doors.length).toBeGreaterThan(200);
        expect(otherwise('oot', doors)).toEqual(listed('oot'));
    });

    it('for every entrance scene of Majora’s Mask, and every way in with words of its own', () => {
        /* a spawn no label is given for */
        const plain = MM_ENTRANCE_PLACES.flatMap((opens, scene) =>
            opens ? [{ label: mmExitLabel((scene << 9) | (0x1f << 4)), opens }] : [],
        );
        const own = [...MM_SPAWN_LABELS].map(([key, label]) => ({
            label,
            opens: known(MM_ENTRANCE_PLACES[Number(key.split(':')[0])], key),
        }));
        expect(plain.length).toBeGreaterThan(90);
        expect(otherwise('mm', [...plain, ...own])).toEqual(listed('mm'));
    });

    /* the player's own title cards show these, where the maps' names said something else */
    it.each([
        ['mm', 'ghost_hut', 'Ghost Hut'],
        ['mm', 'milk_bar', 'Milk Bar'],
        ['mm', 'marine_research_lab', 'Marine Research Lab'],
        ['mm', 'tourist_information', 'Tourist Information'],
        ['oot', 'hyrule_castle', 'Hyrule Castle'],
        ['oot', 'lon_lon_stable', 'Stable'],
        ['oot', 'fairys_fountain', "Fairy's Fountain"],
    ] as const)('%s: %s is named as its title card', (game, id, name) => {
        expect(NAMES[game].get(id)).toBe(name);
    });
});
