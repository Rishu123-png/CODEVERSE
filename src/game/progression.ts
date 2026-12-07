import type { DistrictName } from './cityLayout';
import { CODING_CHALLENGES } from './codingChallenges';

export const PROGRESSION_KEY = 'codeverse:progression:v1';
export const DISTRICT_DISCOVERY_XP = 40;
export const DRIVE_COMPLETE_XP = 200;

export interface ProgressionSnapshot {
  xp: number;
  level: number;
  levelXp: number;
  nextLevelXp: number;
  rank: string;
  completedChallenges: string[];
  totalChallenges: number;
  discoveredDistricts: DistrictName[];
  driveAwarded: boolean;
}

export interface ProgressionReward {
  xpAwarded: number;
  leveledUp: boolean;
  previousLevel: number;
  snapshot: ProgressionSnapshot;
}

const RANKS = [
  'Grid Novice',
  'Loop Runner',
  'Module Crafter',
  'Async Architect',
  'Systems Builder',
  'City Engineer',
  'CodeVerse Fellow',
];

export function xpRequiredForLevel(level: number): number {
  const normalized = Math.max(1, Math.floor(level));
  return 100 + (normalized - 1) * 75;
}

export function levelFromXp(totalXp: number): {
  level: number;
  levelXp: number;
  nextLevelXp: number;
} {
  let remaining = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (remaining >= xpRequiredForLevel(level)) {
    remaining -= xpRequiredForLevel(level);
    level++;
  }
  return {
    level,
    levelXp: remaining,
    nextLevelXp: xpRequiredForLevel(level),
  };
}

export function rankForLevel(level: number): string {
  const index = Math.min(
    RANKS.length - 1,
    Math.floor((Math.max(1, level) - 1) / 2),
  );
  return RANKS[index];
}

export function readChallengeDraft(
  challengeId: string,
  fallback: string,
): string {
  try {
    const raw = localStorage.getItem(PROGRESSION_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredProgression>;
    const draft = parsed?.drafts?.[challengeId];
    return typeof draft === 'string' && draft.length <= 16000
      ? draft
      : fallback;
  } catch {
    return fallback;
  }
}

interface StoredProgression {
  version: 1;
  xp: number;
  completedChallenges: string[];
  discoveredDistricts: DistrictName[];
  driveAwarded: boolean;
  drafts: Record<string, string>;
}

export class PlayerProgression {
  private xp = 0;
  private completed = new Set<string>();
  private districts = new Set<DistrictName>();
  private driveAwarded = false;
  private drafts: Record<string, string> = {};

  constructor() {
    this.load();
  }

  private load() {
    try {
      const raw = localStorage.getItem(PROGRESSION_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<StoredProgression>;
      if (parsed?.version !== 1) return;
      if (Number.isFinite(parsed.xp) && (parsed.xp ?? 0) >= 0) {
        this.xp = Math.floor(parsed.xp!);
      }
      if (Array.isArray(parsed.completedChallenges)) {
        for (const id of parsed.completedChallenges) {
          if (typeof id === 'string') this.completed.add(id);
        }
      }
      if (Array.isArray(parsed.discoveredDistricts)) {
        for (const d of parsed.discoveredDistricts) {
          if (typeof d === 'string') this.districts.add(d as DistrictName);
        }
      }
      this.driveAwarded = !!parsed.driveAwarded;
      if (parsed.drafts && typeof parsed.drafts === 'object') {
        for (const [k, v] of Object.entries(parsed.drafts)) {
          if (typeof v === 'string' && v.length <= 16000) this.drafts[k] = v;
        }
      }
    } catch {
      /* Optional/corrupt storage never blocks gameplay. */
    }
  }

  private save() {
    try {
      const data: StoredProgression = {
        version: 1,
        xp: this.xp,
        completedChallenges: [...this.completed],
        discoveredDistricts: [...this.districts],
        driveAwarded: this.driveAwarded,
        drafts: this.drafts,
      };
      localStorage.setItem(PROGRESSION_KEY, JSON.stringify(data));
    } catch {
      /* Optional storage. */
    }
  }

  snapshot(): ProgressionSnapshot {
    const progress = levelFromXp(this.xp);
    return {
      xp: this.xp,
      level: progress.level,
      levelXp: progress.levelXp,
      nextLevelXp: progress.nextLevelXp,
      rank: rankForLevel(progress.level),
      completedChallenges: [...this.completed],
      totalChallenges: CODING_CHALLENGES.length,
      discoveredDistricts: [...this.districts],
      driveAwarded: this.driveAwarded,
    };
  }

  draftFor(challengeId: string, fallback: string): string {
    return this.drafts[challengeId] ?? fallback;
  }

  saveDraft(challengeId: string, code: string) {
    this.drafts[challengeId] = code.slice(0, 16000);
    this.save();
  }

  private addXp(amount: number): ProgressionReward {
    const previousLevel = levelFromXp(this.xp).level;
    this.xp += Math.max(0, Math.floor(amount));
    const snapshot = this.snapshot();
    this.save();
    return {
      xpAwarded: Math.max(0, Math.floor(amount)),
      leveledUp: snapshot.level > previousLevel,
      previousLevel,
      snapshot,
    };
  }

  discoverDistrict(
    district: DistrictName,
  ): ProgressionReward & { newlyDiscovered: boolean } {
    if (this.districts.has(district)) {
      const snapshot = this.snapshot();
      return {
        newlyDiscovered: false,
        xpAwarded: 0,
        leveledUp: false,
        previousLevel: snapshot.level,
        snapshot,
      };
    }
    this.districts.add(district);
    return { newlyDiscovered: true, ...this.addXp(DISTRICT_DISCOVERY_XP) };
  }

  completeChallenge(
    challengeId: string,
    xp: number,
    code: string,
  ): ProgressionReward & { newlyCompleted: boolean } {
    this.drafts[challengeId] = code.slice(0, 16000);
    if (this.completed.has(challengeId)) {
      const snapshot = this.snapshot();
      this.save();
      return {
        newlyCompleted: false,
        xpAwarded: 0,
        leveledUp: false,
        previousLevel: snapshot.level,
        snapshot,
      };
    }
    this.completed.add(challengeId);
    return { newlyCompleted: true, ...this.addXp(xp) };
  }

  awardDriveObjective(): ProgressionReward & { awarded: boolean } {
    if (this.driveAwarded) {
      const snapshot = this.snapshot();
      return {
        awarded: false,
        xpAwarded: 0,
        leveledUp: false,
        previousLevel: snapshot.level,
        snapshot,
      };
    }
    this.driveAwarded = true;
    return { awarded: true, ...this.addXp(DRIVE_COMPLETE_XP) };
  }
}
