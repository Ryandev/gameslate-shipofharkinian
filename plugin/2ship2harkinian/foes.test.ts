import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { actorLabelToSlug, CatalogueSchema } from '@gameslate/sdk';
import assets from '../assets.js';
import { evidenceFaults, FoeSource, strongClaimFaults, weaponsClaimed, weaponsNamed } from '../zelda/foe-tables.js';
import { tipFaults, labelsOf } from '../zelda/foe-tips-check.js';
import { MM_ENEMY_ACTOR_LABELS } from '../zelda/tools/data/actor-labels.js';
import { foeNotesJson } from '../zelda/tools/foe-notes-asset.js';
import { bossNames } from '../zelda/tools/map/boss-pins.js';
import { getMmEnemyLabel } from './actors.js';
import { catalogue } from './catalogue.js';
import { MM_FOE_EVIDENCE, MM_WEAPONS } from './foe-evidence.js';
import { MM_FOE_TIPS } from './foes.js';

const labels = labelsOf(getMmEnemyLabel, MM_ENEMY_ACTOR_LABELS);

describe('MM-100: every enemy and boss says how to beat it', () => {
    it('has a tip for every name an enemy is drawn under, and none for a name none has', () => {
        expect(labels.size).toBeGreaterThan(50);
        expect(Object.keys(MM_FOE_TIPS).sort()).toEqual([...labels].sort());
    });

    it('builds them last, into the file the catalogue reads', () => {
        const extractor = assets.extractors.get('2ship2harkinian')?.();
        const [out] = extractor?.buildAsset('foes', []) ?? [];
        if (out?.kind !== 'notes') throw new Error('no notes built');
        expect(CatalogueSchema.parse(catalogue).actorNotes).toEqual({ file: `notes/${out.id}.json` });
        expect(out.json).toBe(foeNotesJson({ tips: MM_FOE_TIPS, pictured: bossNames('mm') }));
        const { actors } = JSON.parse(out.json) as { actors: Record<string, { tip: string }> };
        for (const label of labels)
            expect(actors[actorLabelToSlug(label)]?.tip).toBe(MM_FOE_TIPS[label]);
    });
});

describe('MM-101: a tip can be read mid-fight and gives nothing away', () => {
    it('is one to three short sentences that name no place, nobody else and no turn of the story', () => {
        expect(tipFaults(MM_FOE_TIPS)).toEqual([]);
    });
});

describe('MM-102: a tip says only what the game does', () => {
    it.each(Object.entries(MM_FOE_TIPS))('%s: every weapon it names is in its evidence', (label, tip) => {
        const evidence = MM_FOE_EVIDENCE[label];
        if (!evidence) throw new Error(`no evidence for ${label}`);
        const claimed = weaponsClaimed(evidence, MM_WEAPONS);
        const unproved = weaponsNamed(tip, MM_WEAPONS).filter(ids => !ids.some(id => claimed.has(id)));
        expect(unproved).toEqual([]);
        expect(strongClaimFaults(tip, evidence, MM_WEAPONS)).toEqual([]);
        for (const e of evidence)
            if (e.inCode) expect(e.code, `${label}: ${e.actor} names no code`).toBeDefined();
    });

    const checkout = process.env.TWOSHIP_SOURCE;
    it.skipIf(!checkout)('bears each out in the actor’s damage table, colliders and code (TWOSHIP_SOURCE)', () => {
        const source = new FoeSource(path.join(checkout ?? '', 'mm/src'));
        const faults = Object.entries(MM_FOE_EVIDENCE).flatMap(([label, evidence]) =>
            evidence.flatMap(e => evidenceFaults(source, e, MM_WEAPONS).map(f => `${label}: ${f}`)),
        );
        expect(faults).toEqual([]);
    });
});
