import { Bytes } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { classifyActor } from '../zelda/tools/map/room-pins.js';
import { getOotEnemyLabel, getOotNpcLabel } from './actors.js';
import { ootHealthRule, type OotEnemyFields } from './enemy-health.js';

/*
 * Ship of Harkinian 9.3.3's online rooms (Anchor) put each other person's Link in the list of people as En_OE2, an
 * actor the game itself never uses (soh/Network/Anchor/HookHandlers.cpp). Until the actor's first frame it is a Link
 * like the player's own, and it is one again as it goes (DummyPlayer.cpp).
 */
const SOMEBODY_ELSES_LINK = [0x004f, 0x0000];
const EVERY_PARAMS = Array.from({ length: 0x10000 }, (_, i) => i);
const FIELDS: OotEnemyFields = { naviEnemyId: 0, kingDodongoHealth: 0 };

describe('OOT-207: another person’s Link in an online room is never shown', () => {
    it.each(SOMEBODY_ELSES_LINK)('actor %i has no name, no pin and no health bar, whatever its params', id => {
        const named = EVERY_PARAMS.filter(p => getOotNpcLabel(id, p) !== null || getOotEnemyLabel(id, p) !== null);
        expect(named).toEqual([]);
        const pinned = EVERY_PARAMS.filter(params => classifyActor('oot', '', { id, x: 0, y: 0, z: 0, rotX: 0, rotZ: 0, params }));
        expect(pinned).toEqual([]);
        const bytes = new Bytes(new Uint8Array(0x400));
        const barred = EVERY_PARAMS.filter(params => ootHealthRule({ id, params, flags: 0, bytes, actor: { y: 0 } }, FIELDS, 0x30));
        expect(barred).toEqual([]);
    });
});
