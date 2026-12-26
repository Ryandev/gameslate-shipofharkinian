import type { OnScreenThing } from '../../zelda/on-screen-page.js';

/** What the game draws over play, as a new file has it (OOT-143). Our own words; the facts are the decomp's. */
export const OOT_ON_SCREEN: readonly OnScreenThing[] = [
    { label: 'Hearts', text: 'Your health. A hit empties part of a heart or more; picking up a small heart fills one. A beep warns you when they run low.', mark: [76, 26] },
    { label: 'B', text: 'What the B button does: your sword, once you have one. Empty at the start.', mark: [273, 63] },
    { label: 'A', text: 'What the A button does right now. The word changes with where you are: Open at a door, Speak beside someone. Attack, while you run, is a roll.', mark: [313, 65] },
    { label: 'C buttons', text: 'Left, down and right each hold an item you choose in the menu, with how many you have left. An arrow means it is empty.', mark: [400, 66] },
    { label: 'Rupees', text: 'Your money. Grey with none, green when your wallet is full.', mark: [80, 214] },
    { label: 'Small map', text: 'The place you are in. The yellow arrow is you; a red one marks where you came in. L hides it.', mark: [294, 186] },
    { label: 'Navi', text: 'Her name shows on the top C button when she has something to tell you. Press it to listen.' },
];
