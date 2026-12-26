import type { OnScreenThing } from '../../zelda/on-screen-page.js';

/** What the game draws over play, as the first day has it (MM-143). Our own words; the facts are the decomp's. */
export const MM_ON_SCREEN: readonly OnScreenThing[] = [
    { label: 'Hearts', text: 'Your health. A hit empties part of a heart or more; picking up a small heart fills one. A beep warns you when they run low.', mark: [130, 26] },
    { label: 'B', text: 'What the B button does: your sword. It changes with the shape you are in.', mark: [201, 34] },
    { label: 'A', text: 'What the A button does right now. The word changes with where you are: Open at a door, Speak beside someone. Attack, while you run, is a roll.', mark: [266, 80] },
    { label: 'C buttons', text: 'Left, down and right each hold an item you choose in the menu, with how many you have left. An arrow means it is empty.', mark: [348, 65] },
    { label: 'Rupees', text: 'Your money. Grey with none, green when your wallet is full.', mark: [131, 214] },
    { label: 'Time of day', text: 'The sun crosses the arch by day and the moon by night, the hour beside it. The small star goes round once an hour: those are the minutes.', mark: [143, 170] },
    { label: 'Which day', text: '1st, 2nd or Final. Each day begins at six in the morning.', mark: [259, 219] },
    { label: 'Tatl', text: 'Her name shows on the top C button when she has something to tell you. Press it to listen.' },
    { label: 'The last hours', text: 'From midnight on the last night the middle of the clock counts down the hours, minutes and seconds until the moon falls.' },
];
