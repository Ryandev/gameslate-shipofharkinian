import type { RoomThingKind } from '@mabelguide/sdk';

/*
 * What there is to use in a room, for the chat (core CHAT-20 to CHAT-22): the words for each kind.
 * Which are where is read from the player's own archive (tools/map/room-things.ts, which cites the
 * decompilations they come from). A line that names something the player hasn't seen stays behind by
 * itself.
 */

const PRESSED = { used: 'pressed', unused: 'not pressed' };
const RAISED = { used: 'raised', unused: 'sunk into the floor' };
const OPEN = { used: 'open', unused: 'shut' };

const COMMON: RoomThingKind[] = [
    { id: 'floor_switch', name: 'Floor switch', workedBy: 'standing on it', states: PRESSED },
    {
        id: 'held_floor_switch',
        name: 'Floor switch that comes back up',
        workedBy: 'standing on it, or something heavy left on it',
        note: 'It counts only while something is on it.',
        states: PRESSED,
    },
    {
        id: 'crystal_switch',
        name: 'Crystal switch',
        workedBy: 'hitting it, with a sword or from afar',
        states: { used: 'on', unused: 'off' },
    },
    /* only one something stands in is placed: its state is whether that is in the way */
    { id: 'door', name: 'Door' },
    /* its flag is set by something the room's list doesn't hold, so nothing is said of what */
    { id: 'barred_door', name: 'Barred door', states: OPEN },
    {
        id: 'switch_door',
        name: 'Barred door',
        workedBy: 'the switch in this room that opens it',
        states: OPEN,
    },
    {
        id: 'clear_door',
        name: 'Barred door that waits for a fight',
        workedBy: 'beating everything in this room',
        states: OPEN,
    },
];

const eyes = (workedBy: string): RoomThingKind[] => [
    { id: 'eye_switch', name: 'Eye switch', workedBy, states: { used: 'closed', unused: 'open' } },
    {
        id: 'frozen_eye_switch',
        name: 'Frozen eye switch',
        workedBy,
        note: 'Ice covers it at first, and fire melts that.',
        states: { used: 'closed', unused: 'open' },
    },
];

export const OOT_ROOM_THINGS: RoomThingKind[] = [
    ...COMMON,
    ...eyes('an arrow or a Deku Seed shot at it'),
    {
        id: 'rusty_floor_switch',
        name: 'Rusty floor switch',
        workedBy: 'the Megaton Hammer',
        states: PRESSED,
    },
];

const GORON_POUND = 'a Goron Pound while standing on it';
const HOW_TO_POUND = 'how_goron';

export const MM_ROOM_THINGS: RoomThingKind[] = [
    ...COMMON,
    ...eyes('an arrow shot at it'),
    {
        id: 'big_floor_switch',
        name: 'Big floor switch',
        workedBy: 'a Goron standing on it',
        states: PRESSED,
    },
    {
        id: 'held_big_floor_switch',
        name: 'Big floor switch that comes back up',
        workedBy: 'a Goron standing on it',
        note: 'It counts only while that weight is on it.',
        states: PRESSED,
    },
    {
        id: 'ceiling_switch',
        name: 'Floor switch on the ceiling',
        note: 'It hangs upside down here, so nobody can stand on it this way up.',
        states: PRESSED,
    },
    {
        id: 'yellow_goron_switch',
        name: 'Yellow floor switch',
        workedBy: GORON_POUND,
        states: PRESSED,
        reference: HOW_TO_POUND,
    },
    /* the same switch in a room with a yellow pillar of its flag: elsewhere it works something else */
    {
        id: 'yellow_pillar_switch',
        name: 'Yellow floor switch',
        workedBy: GORON_POUND,
        does: 'Raises the yellow pillars and blocks that go with it.',
        note: 'Once pressed, pounding it again does nothing. It comes back up when a yellow pillar is pounded down.',
        states: PRESSED,
        reference: HOW_TO_POUND,
    },
    {
        id: 'green_goron_switch',
        name: 'Green floor switch',
        workedBy: GORON_POUND,
        does: 'Raises the green block for about 24 seconds.',
        note: 'It comes back up when the block sinks, so it can be pounded again.',
        states: PRESSED,
        reference: HOW_TO_POUND,
    },
    {
        id: 'yellow_pillar',
        moves: true,
        name: 'Yellow pillar',
        workedBy: 'a Goron Pound on its top while it is raised',
        does: 'Sinks, and every yellow block raised with it sinks too.',
        states: RAISED,
        reference: HOW_TO_POUND,
    },
    {
        id: 'yellow_block',
        moves: true,
        name: 'Yellow block',
        note: 'Pounding it does nothing: it rises with the yellow switch, and sinks when the yellow pillar is pounded down.',
        states: RAISED,
    },
    {
        id: 'yellow_door_block',
        moves: true,
        name: 'Yellow block at a door',
        note: 'While it is raised it bars the door beside it, so sink it before you head for that door: pound the yellow pillar down. Pounding the block itself does nothing.',
        states: RAISED,
    },
    {
        id: 'green_block',
        moves: true,
        name: 'Green block',
        does: 'A step up to a high ledge while it is raised.',
        note: 'It sinks by itself about 24 seconds after the green switch, and at once if pounded, so don’t pound it. If a yellow block still bars the door you want, sink that first. Climb it with no mask on: a Goron can’t climb.',
        states: RAISED,
    },
];
