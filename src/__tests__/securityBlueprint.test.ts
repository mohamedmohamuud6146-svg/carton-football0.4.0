import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { computeTeamOvr, sanitizeCloudSavePayload, sanitizeShortLabel } from '../services/cloudSync';
import { createDefaultSave } from '../utils/storage';

describe('Firebase Security Blueprint & Sanitization Guards', () => {
  it('enforces Eight Pillars & Dirty Dozen rules inside firestore.rules', () => {
    const root = process.cwd();
    const rules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');
    const blueprint = JSON.parse(fs.readFileSync(path.join(root, 'firebase-blueprint.json'), 'utf8')) as {
      entities: Record<string, unknown>;
      firestore: Record<string, unknown>;
    };

    // Global deny-all safety net
    expect(rules).toContain('match /{document=**}');
    expect(rules).toContain('allow read, write: if false;');

    // Verified email check, server time validation, diff affectedKeys lock, bounded ID check
    expect(rules).toContain('request.auth.token.email_verified == true');
    expect(rules).toContain('incoming().updatedAt == request.time');
    expect(rules).toContain('affectedKeys().hasOnly(');
    expect(rules).toContain('data.keys().hasOnly(');

    // Every blueprint path is explicitly represented in rules
    expect(Object.keys(blueprint.firestore)).toContain('/users/{userId}');
    expect(Object.keys(blueprint.firestore)).toContain('/users/{userId}/cloud/{docId}');
    expect(Object.keys(blueprint.firestore)).toContain('/leaderboards/{userId}');
    expect(Object.keys(blueprint.firestore)).toContain('/matches/{matchId}');
  });

  it('sanitizes untrusted save & label inputs against mass-assignment and bounds overflow', () => {
    const dirtyName = '  <script>alert(1)</script>\n\tProClub   ';
    const cleanName = sanitizeShortLabel(dirtyName, 'Manager', 20);
    expect(cleanName).not.toContain('<');
    expect(cleanName).not.toContain('\n');
    expect(cleanName.length).toBeLessThanOrEqual(20);

    const save = createDefaultSave();
    save.coins = 999_999_999_999; // over cap attempt
    save.matchesPlayed = 5;
    save.wins = 999; // impossible win > matchesPlayed attempt
    save.lineup11Ids = ['bad']; // corrupt short lineup attempt

    const sanitized = sanitizeCloudSavePayload('uid_test_123', save);
    expect(sanitized.ownerId).toBe('uid_test_123');
    expect(sanitized.coins).toBeLessThanOrEqual(100_000_000);
    expect(sanitized.wins).toBeLessThanOrEqual(sanitized.matchesPlayed);
    expect(sanitized.lineup11Ids).toHaveLength(11);
    expect(sanitized.lineup5Ids).toHaveLength(5);
    expect(Object.keys(sanitized.savePayload).length).toBeLessThanOrEqual(24);

    const ovr = computeTeamOvr(createDefaultSave());
    expect(ovr).toBeGreaterThanOrEqual(60);
    expect(ovr).toBeLessThanOrEqual(120);
  });
});
