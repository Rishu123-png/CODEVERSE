import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DISTRICT_DISCOVERY_XP,
  DRIVE_COMPLETE_XP,
  levelFromXp,
  PlayerProgression,
  PROGRESSION_KEY,
  xpRequiredForLevel,
} from './progression';

afterEach(() => vi.unstubAllGlobals());

function stubStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
  });
  return data;
}

describe('unlimited player progression and persistence', () => {
  it('scales levels continuously without a hard level cap', () => {
    expect(levelFromXp(0)).toEqual({
      level: 1,
      levelXp: 0,
      nextLevelXp: 100,
    });
    const lvl1 = xpRequiredForLevel(1);
    const lvl2 = xpRequiredForLevel(2);
    expect(levelFromXp(lvl1 + lvl2 + 10)).toEqual({
      level: 3,
      levelXp: 10,
      nextLevelXp: xpRequiredForLevel(3),
    });
    expect(levelFromXp(25000).level).toBeGreaterThan(20);
  });

  it('awards unique XP for districts, challenges, and drive completion and persists drafts', () => {
    const store = stubStorage();
    const p = new PlayerProgression();

    const d1 = p.discoverDistrict('Central Plaza');
    expect(d1.newlyDiscovered).toBe(true);
    expect(d1.xpAwarded).toBe(DISTRICT_DISCOVERY_XP);

    const d1Repeat = p.discoverDistrict('Central Plaza');
    expect(d1Repeat.newlyDiscovered).toBe(false);
    expect(d1Repeat.xpAwarded).toBe(0);

    const c1 = p.completeChallenge('plaza-bootstrap', 120, 'return 1;');
    expect(c1.newlyCompleted).toBe(true);
    expect(c1.leveledUp).toBe(true);
    expect(c1.snapshot.level).toBe(2);

    const drive = p.awardDriveObjective();
    expect(drive.awarded).toBe(true);
    expect(drive.xpAwarded).toBe(DRIVE_COMPLETE_XP);

    expect(store.has(PROGRESSION_KEY)).toBe(true);

    const restored = new PlayerProgression();
    expect(restored.snapshot().completedChallenges).toEqual([
      'plaza-bootstrap',
    ]);
    expect(restored.draftFor('plaza-bootstrap', 'fallback')).toBe('return 1;');
  });

  it('ignores corrupt localStorage payloads safely', () => {
    stubStorage({ [PROGRESSION_KEY]: '{not-valid-json' });
    const p = new PlayerProgression();
    expect(p.snapshot().xp).toBe(0);
    expect(p.snapshot().level).toBe(1);
  });
});
