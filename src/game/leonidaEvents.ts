import type { Position2 } from './movement';

export type ProtagonistId = 'alex' | 'maya';

export interface ProtagonistProfile {
  id: ProtagonistId;
  name: string;
  tagline: string;
  defaultOutfit: 'male-default' | 'female-default';
  x: number;
  z: number;
  heading: number;
}

export interface StuntRamp extends Position2 {
  id: string;
  label: string;
  yaw: number;
  width: number;
  length: number;
  height: number;
}

export interface StreetRace {
  id: string;
  title: string;
  rewardCash: number;
  timeLimitSeconds: number;
  checkpoints: Position2[];
}

export const STUNT_RAMPS: readonly StuntRamp[] = [
  {
    id: 'plaza-west-ramp',
    label: 'West Avenue Launch',
    x: -64,
    z: 28,
    yaw: -Math.PI / 2,
    width: 4.2,
    length: 7.5,
    height: 1.55,
  },
  {
    id: 'east-campus-ramp',
    label: 'Meridian Air Ramp',
    x: 136,
    z: 28,
    yaw: Math.PI / 2,
    width: 4.2,
    length: 7.5,
    height: 1.55,
  },
  {
    id: 'gardens-bridge-ramp',
    label: 'River Gardens Leap',
    x: 0,
    z: 212,
    yaw: Math.PI / 2,
    width: 4.2,
    length: 7.5,
    height: 1.65,
  },
  {
    id: 'northgate-ramp',
    label: 'Northgate Boulevard Jump',
    x: -136,
    z: -180,
    yaw: Math.PI / 2,
    width: 4.2,
    length: 7.5,
    height: 1.55,
  },
];

export const STREET_RACES: readonly StreetRace[] = [
  {
    id: 'plaza-circuit',
    title: 'Central Vice Loop',
    rewardCash: 350,
    timeLimitSeconds: 55,
    checkpoints: [
      { x: 29, z: 28 },
      { x: 101, z: 28 },
      { x: 101, z: -36 },
      { x: 29, z: -36 },
      { x: 0, z: 28 },
    ],
  },
  {
    id: 'bayfront-sprint',
    title: 'River Gardens Dash',
    rewardCash: 450,
    timeLimitSeconds: 65,
    checkpoints: [
      { x: 29, z: 68 },
      { x: 29, z: 140 },
      { x: 29, z: 212 },
      { x: -29, z: 212 },
      { x: -29, z: 68 },
    ],
  },
  {
    id: 'northgate-midnight',
    title: 'Northgate Midnight Run',
    rewardCash: 550,
    timeLimitSeconds: 75,
    checkpoints: [
      { x: -29, z: -36 },
      { x: -101, z: -108 },
      { x: -101, z: -180 },
      { x: 101, z: -180 },
      { x: 101, z: -36 },
    ],
  },
];

export interface ActiveRaceState {
  raceId: string;
  title: string;
  checkpointIndex: number;
  totalCheckpoints: number;
  target: Position2;
  timeLeft: number;
  rewardCash: number;
}

export const LEONIDA_SAVE_KEY = 'codeverse:leonida:v1';

export class LeonidaWorldManager {
  cash = 500;
  stuntsCompleted = 0;
  racesWon = 0;
  activeProtagonist: ProtagonistId = 'alex';
  protagonists: Record<ProtagonistId, ProtagonistProfile> = {
    alex: {
      id: 'alex',
      name: 'Alex',
      tagline: 'Grid Runner',
      defaultOutfit: 'male-default',
      x: 0,
      z: 18,
      heading: Math.PI,
    },
    maya: {
      id: 'maya',
      name: 'Maya',
      tagline: 'Vice Strategist',
      defaultOutfit: 'female-default',
      x: 31,
      z: 165,
      heading: 0,
    },
  };
  activeRace: ActiveRaceState | null = null;
  private rampCooldown = 0;

  constructor() {
    this.load();
  }

  private load() {
    try {
      const raw = localStorage.getItem(LEONIDA_SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        version?: number;
        cash?: number;
        stuntsCompleted?: number;
        racesWon?: number;
      };
      if (parsed?.version !== 1) return;
      if (Number.isFinite(parsed.cash) && (parsed.cash ?? 0) >= 0) {
        this.cash = Math.floor(parsed.cash!);
      }
      if (
        Number.isFinite(parsed.stuntsCompleted) &&
        (parsed.stuntsCompleted ?? 0) >= 0
      ) {
        this.stuntsCompleted = Math.floor(parsed.stuntsCompleted!);
      }
      if (Number.isFinite(parsed.racesWon) && (parsed.racesWon ?? 0) >= 0) {
        this.racesWon = Math.floor(parsed.racesWon!);
      }
    } catch {
      /* optional storage */
    }
  }

  save() {
    try {
      localStorage.setItem(
        LEONIDA_SAVE_KEY,
        JSON.stringify({
          version: 1,
          cash: this.cash,
          stuntsCompleted: this.stuntsCompleted,
          racesWon: this.racesWon,
        }),
      );
    } catch {
      /* optional storage */
    }
  }

  addCash(amount: number) {
    this.cash = Math.max(0, Math.round(this.cash + amount));
    this.save();
  }

  spendCash(amount: number): boolean {
    if (this.cash < amount) return false;
    this.cash -= amount;
    this.save();
    return true;
  }

  swapProtagonist(
    currentPos: Position2,
    currentHeading: number,
  ): ProtagonistProfile {
    const prev = this.protagonists[this.activeProtagonist];
    prev.x = currentPos.x;
    prev.z = currentPos.z;
    prev.heading = currentHeading;
    this.activeProtagonist =
      this.activeProtagonist === 'alex' ? 'maya' : 'alex';
    return this.protagonists[this.activeProtagonist];
  }

  startRace(raceId?: string): ActiveRaceState {
    const race = STREET_RACES.find((r) => r.id === raceId) ?? STREET_RACES[0];
    this.activeRace = {
      raceId: race.id,
      title: race.title,
      checkpointIndex: 0,
      totalCheckpoints: race.checkpoints.length,
      target: race.checkpoints[0],
      timeLeft: race.timeLimitSeconds,
      rewardCash: race.rewardCash,
    };
    return this.activeRace;
  }

  cancelRace() {
    this.activeRace = null;
  }

  step(
    dt: number,
    playerPos: Position2,
    driving: boolean,
    speedMps: number,
  ): {
    stuntTriggered?: { label: string; reward: number; launchVelY: number };
    raceCheckpoint?: number;
    raceWon?: { title: string; reward: number };
    raceFailed?: string;
  } {
    const result: {
      stuntTriggered?: { label: string; reward: number; launchVelY: number };
      raceCheckpoint?: number;
      raceWon?: { title: string; reward: number };
      raceFailed?: string;
    } = {};

    this.rampCooldown = Math.max(0, this.rampCooldown - dt);
    if (driving && Math.abs(speedMps) > 12 && this.rampCooldown <= 0) {
      for (const ramp of STUNT_RAMPS) {
        if (Math.hypot(playerPos.x - ramp.x, playerPos.z - ramp.z) < 3.4) {
          this.rampCooldown = 3.2;
          this.stuntsCompleted++;
          const bonus = 75 + Math.round(Math.abs(speedMps) * 3);
          this.addCash(bonus);
          result.stuntTriggered = {
            label: ramp.label,
            reward: bonus,
            launchVelY: Math.min(11.5, Math.abs(speedMps) * 0.42),
          };
          break;
        }
      }
    }

    if (this.activeRace) {
      this.activeRace.timeLeft = Math.max(0, this.activeRace.timeLeft - dt);
      if (this.activeRace.timeLeft <= 0) {
        result.raceFailed = this.activeRace.title;
        this.activeRace = null;
      } else if (
        Math.hypot(
          playerPos.x - this.activeRace.target.x,
          playerPos.z - this.activeRace.target.z,
        ) < 9.5
      ) {
        const race = STREET_RACES.find(
          (r) => r.id === this.activeRace?.raceId,
        )!;
        const nextIdx = this.activeRace.checkpointIndex + 1;
        if (nextIdx >= race.checkpoints.length) {
          const reward = race.rewardCash;
          this.racesWon++;
          this.addCash(reward);
          result.raceWon = { title: race.title, reward };
          this.activeRace = null;
        } else {
          this.activeRace = {
            ...this.activeRace,
            checkpointIndex: nextIdx,
            target: race.checkpoints[nextIdx],
          };
          result.raceCheckpoint = nextIdx;
        }
      }
    }

    return result;
  }
}
