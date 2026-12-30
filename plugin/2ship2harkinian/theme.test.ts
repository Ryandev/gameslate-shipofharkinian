import { describe, expect, it } from 'vitest';
import { ReferenceSectionSchema } from '@mabelguide/sdk';
import { MM_ICON_RESOURCES, MM_TINTED_ICONS } from '../zelda/tools/data/icon-tables.js';
import { catalogue } from './catalogue.js';
import { MM_GREAT_FAIRY_FOUNTAINS } from './data/masks.js';
import pack from './pack.js';

const built = new Set([...Object.keys(MM_ICON_RESOURCES), ...Object.keys(MM_TINTED_ICONS)]);

describe("Majora's Mask's theme", () => {
    it('MM-02: draws the gold pages, as Ship of Harkinian does', () => {
        expect(pack.theme?.frame).toBe('page');
        expect(pack.theme?.colors?.pageTop).toBeTruthy();
    });

    it("names tab icons the extractor builds (else the app's icons stand in)", () => {
        const icons = Object.values(pack.theme?.tabIcons ?? {});
        expect(icons).toHaveLength(5);
        for (const id of icons) expect(Object.keys(MM_ICON_RESOURCES)).toContain(id);
    });

    it("MM-04: heads the bar with the title screen's logo, which the extractor builds", () => {
        expect(pack.theme?.logo).toBe('game_logo');
        expect(MM_ICON_RESOURCES.game_logo).toBe('objects/object_mag/gTitleScreenZeldaLogoTex');
    });

    /* green says done everywhere: what's picked must not borrow it */
    it('keeps the selection colours apart from the green', () => {
        const c = pack.theme?.colors;
        expect(c?.accent).not.toBe(c?.secondary);
        expect(c?.activeBg).not.toBe(c?.secondary);
    });
});

describe("Majora's Mask's song icons", () => {
    const songs = catalogue.items.filter(i => i.category === 'song');

    it('MM-01: gives every song a note of its own colour', () => {
        expect(songs).toHaveLength(10);
        expect(new Set(songs.map(s => s.icon)).size).toBe(10);
        expect(songs.map(s => s.icon)).not.toContain('song_note');
        const colours = Object.values(MM_TINTED_ICONS).map(t => t.rgb.join(','));
        expect(new Set(colours).size).toBe(colours.length);
    });

    /* a tinted icon is derived from one the extractor reads, else it's never built */
    it('names only icons the extractor builds', () => {
        for (const s of songs) expect(built).toContain(s.icon);
        for (const t of Object.values(MM_TINTED_ICONS))
            expect(Object.keys(MM_ICON_RESOURCES)).toContain(t.from);
    });

    /* a tile wraps a name between words and cuts a word that is wider than it: about eleven letters on a phone */
    it('MM-59: no song has a word too long for its tile', () => {
        const words = songs.flatMap(s => s.label.split(' '));
        expect(words).toContain('Awakening');
        expect(words.filter(w => w.length > 10)).toEqual([]);
    });

    it("draws every song on the Songs page on a song's item, its notes with it", () => {
        const sections = (catalogue.reference ?? []).filter(s => s.id === 'songs');
        expect(sections.map(s => s.entries.filter(e => e.sequence).length)).toEqual([12]);
        const ids = new Set(songs.map(s => s.id));
        for (const s of sections) {
            expect(ReferenceSectionSchema.safeParse(s).success).toBe(true);
            for (const e of s.entries) expect(ids).toContain(e.item);
        }
    });
});

describe("Majora's Mask's pictures (design rules 1 and 5)", () => {
    /* an icon the extractor doesn't build leaves its card a word beside pictured neighbours */
    it('MM-12: names only icons the extractor builds, on every item, counter and set', () => {
        const named = [
            ...catalogue.items.map(i => [i.id, i.icon]),
            ...catalogue.counters.map(c => [c.id, c.icon]),
            ...catalogue.collectibles.map(c => [c.id, c.icon]),
        ].filter((pair): pair is [string, string] => pair[1] !== undefined);
        expect(named.length).toBeGreaterThan(0);
        expect(named.filter(([, icon]) => !built.has(icon))).toEqual([]);
    });

    it("MM-12: the Wallet, Bomb Bag and Hearts cards draw Majora's Mask's own pictures", () => {
        const icon = (id: string) => catalogue.counters.find(c => c.id === id)?.icon;
        expect(icon('walletTier')).toBe('adults_wallet');
        expect(icon('bombBagTier')).toBe('bomb_bag');
        expect(icon('heartContainers')).toBe('heart_container');
        expect(icon('heartContainers')).not.toBe(icon('heartPieces'));
    });

    it("MM-12: each temple's fairy counter draws that temple's stray fairy", () => {
        const temples = MM_GREAT_FAIRY_FOUNTAINS.filter(f => f.statKey);
        expect(temples).toHaveLength(4);
        for (const f of temples) {
            expect(catalogue.counters.find(c => c.id === f.statKey)?.icon).toBe(f.iconId);
            expect(f.iconId).toMatch(/^stray_fairy_/);
        }
    });
});

describe("Majora's Mask's capacity cards", () => {
    /* a dash reads as "not reported"; no bag is a known answer (the core's design rule 4) */
    it.each(['quiverTier', 'bombBagTier'])('MM-16: %s says None with no bag, never a dash', id => {
        const display = catalogue.counters.find(c => c.id === id)?.display;
        expect(display?.['0']).toBe('None');
        expect(Object.values(display ?? {})).not.toContain('—');
    });
});
