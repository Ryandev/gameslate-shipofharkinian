import { describe, expect, it } from 'vitest';
import { ReferenceSectionSchema } from '@gameslate/sdk';
import { MM_ICON_RESOURCES, MM_TINTED_ICONS } from '../zelda/tools/data/icon-tables.js';
import { catalogue } from './catalogue.js';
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

    it("draws the song sections as slots, each on a song's item", () => {
        const sections = (catalogue.reference ?? []).filter(s => s.slots);
        expect(sections.map(s => s.id)).toEqual(['songs_utility', 'songs_story']);
        const ids = new Set(songs.map(s => s.id));
        for (const s of sections) {
            expect(ReferenceSectionSchema.safeParse(s).success).toBe(true);
            for (const e of s.entries) expect(ids).toContain(e.item);
        }
    });
});
