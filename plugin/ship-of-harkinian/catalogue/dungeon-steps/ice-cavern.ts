import type { Condition } from '@mabelguide/sdk';
import { foundIn, switchSet, type Step } from './ticks.js';

/*
 * The Ice Cavern, room by room (OOT-196). It has no keys: what stops Link is ice and bars. Red ice (BgIceShelter) keeps
 * its switch once melted, silver rupees set theirs, and the last room's chest drops once its White Wolfos is beaten
 * (EnBox type 1, in ice_doukutu's room 7).
 */

const ICE_CAVERN = 9;
/** The two switches the save keeps on the way: the red ice in the west of the blade's room, and the ice block's five silver rupees. */
export const ICE_SWITCHES = { westWall: 13, blockRupees: 9 } as const;
/** The bars the first room's five silver rupees raise. */
export const ICE_BLADE_RUPEES = 8;

const PAST_IT: Condition = { any: [{ has: 'iron_boots' }, { has: 'longshot' }] };
const BLOCK_RUPEES = switchSet(ICE_CAVERN, ICE_SWITCHES.blockRupees);

export const ICE_CAVERN_STEPS: Step[] = [
    {
        id: 'ice_blue_fire',
        title: 'Find Blue Fire in the Ice Cavern',
        text: 'Cross the ice floes of Zora’s Fountain to the cave in the north. Go north, and beat every Freezard in the first big room: the bars rise. In the next big room a long blade spins. Stay clear of it and take the five silver rupees; for the one in the air, climb to the ledge in the north-east and jump off it. The bars on that ledge rise. Past them, a passage leads to a tall round room. Climb the slope from its south side, jump over to the tall middle pillar, and scoop its blue flames into a bottle. From there a path leads to the north-west: pour Blue Fire on the red ice there, and a chest with the Dungeon Map comes free. Fill the bottle again before you leave.',
        done: foundIn(ICE_CAVERN, [0], switchSet(ICE_CAVERN, ICE_SWITCHES.westWall), BLOCK_RUPEES, PAST_IT),
        needs: ['bottle'],
        pinId: 'chest_0',
        locationId: 'ice_cavern',
    },
    {
        id: 'ice_block',
        title: 'Slide the ice block',
        text: 'Back in the room of the spinning blade, red ice blocks two ways. The east one has a Piece of Heart and more blue flames; melt the west one to go on. In the wide room behind it, a push sends the big ice block sliding until something stops it. If it falls in a pit, it comes back to its first place. Use it as a step up to the silver rupees, five in all. One is frozen in red ice on the ledge in the north; the ledge in the west has blue flames. Bars rise in the south. From its first place, push it south, west, north, east and south, and it stops below the way out.',
        done: { any: [BLOCK_RUPEES, PAST_IT] },
        needs: ['blue_fire'],
        pinId: 'step_ice_block',
        locationId: 'ice_cavern',
    },
    {
        id: 'iron_boots',
        title: 'Take the Iron Boots',
        text: 'Go up the icy passage past the raised bars, and in at the door at its end. It shuts behind you until the White Wolfos is beaten. Then a chest drops, with the Iron Boots, and Sheik comes to meet you. The far door is a short way back to the first big room.',
        done: PAST_IT,
        pinId: 'chest_2',
        locationId: 'ice_cavern',
    },
];
