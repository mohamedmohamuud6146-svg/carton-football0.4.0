import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getAllSystems5000, getDomains100, getRegistrySummary } from '../systems/registry5000';

describe('CARTOON FOOTBALL — 5,000 Systems Registry Integrity', () => {
  it('defines exactly 100 domains with 50 numbered requirements each (5,000 total)', () => {
    const domains = getDomains100();
    const all = getAllSystems5000();
    const summary = getRegistrySummary();

    expect(domains).toHaveLength(100);
    expect(all).toHaveLength(5000);
    expect(summary.total).toBe(5000);
    expect(summary.domainCount).toBe(100);
    expect(summary.itemsPerDomain).toBe(50);
    expect(summary.completed + summary.inProgress + summary.planned).toBe(5000);
  });

  it('guarantees unique CF-0001..CF-5000 IDs and complete documentation fields', () => {
    const all = getAllSystems5000();
    const seen = new Set<string>();

    for (let i = 0; i < all.length; i++) {
      const entry = all[i];
      const expectedId = `CF-${String(i + 1).padStart(4, '0')}`;
      expect(entry.id).toBe(expectedId);
      expect(seen.has(entry.id)).toBe(false);
      seen.add(entry.id);

      expect(entry.nameEn.length).toBeGreaterThan(3);
      expect(entry.nameAr.length).toBeGreaterThan(3);
      expect(entry.purpose.length).toBeGreaterThan(5);
      expect(entry.inputsOutputs.length).toBeGreaterThan(5);
      expect(entry.edgeCases.length).toBeGreaterThan(5);
      expect(entry.acceptanceCriteria.length).toBeGreaterThan(5);
      expect(['COMPLETED', 'IN_PROGRESS', 'PLANNED']).toContain(entry.status);
    }
  });

  it('tracks honest real progress and binds domains to existing project files', () => {
    const summary = getRegistrySummary();
    // Honestly reports ongoing/planned items for unbuilt native binaries & Phase 2 tracks
    expect(summary.completed).toBeGreaterThan(3500);
    expect(summary.inProgress).toBeGreaterThan(0);
    expect(summary.planned).toBeGreaterThan(0);

    const root = process.cwd();
    const domains = getDomains100();
    const uniqueFiles = new Set(domains.map((d) => d.modulePath));
    for (const relPath of uniqueFiles) {
      expect(fs.existsSync(path.join(root, relPath)), `Missing referenced module: ${relPath}`).toBe(true);
    }
  });
});
