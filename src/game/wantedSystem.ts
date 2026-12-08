export type WantedEvidence =
  | 'Reckless Driving'
  | 'Vehicle Impact'
  | 'Vehicle Hijack'
  | 'Speeding Past Patrol'
  | 'Resisting Patrol';

export interface WantedSnapshot {
  stars: number;
  heat: number;
  evading: boolean;
  cooldownSeconds: number;
  evidence: WantedEvidence[];
  bustedCount: number;
  escapedCount: number;
}

const STAR_THRESHOLDS = [0, 15, 35, 58, 80, 95] as const;

export function starsFromHeat(heat: number): number {
  const h = Math.max(0, Math.min(100, heat));
  let stars = 0;
  for (let i = 1; i < STAR_THRESHOLDS.length; i++) {
    if (h >= STAR_THRESHOLDS[i]) stars = i;
  }
  return stars;
}

/** GTA 6-style Heat & Evidence tracker with patrol line-of-sight evasion and cooldown. */
export class WantedSystem {
  heat = 0;
  stars = 0;
  evading = false;
  cooldownSeconds = 0;
  bustedCount = 0;
  escapedCount = 0;
  private evidenceSet = new Set<WantedEvidence>();
  private patrolCooldown = 0;
  private impactCooldown = 0;

  reset() {
    this.heat = 0;
    this.stars = 0;
    this.evading = false;
    this.cooldownSeconds = 0;
    this.evidenceSet.clear();
    this.patrolCooldown = 0;
    this.impactCooldown = 0;
  }

  reportOffense(
    evidence: WantedEvidence,
    heatDelta: number,
    minStars = 1,
  ): boolean {
    const prevStars = this.stars;
    this.evidenceSet.add(evidence);
    const minHeat = STAR_THRESHOLDS[Math.min(5, Math.max(0, minStars))];
    this.heat = Math.min(100, Math.max(minHeat, this.heat + heatDelta));
    this.stars = starsFromHeat(this.heat);
    this.evading = false;
    this.cooldownSeconds = 12 + this.stars * 5;
    return this.stars > prevStars;
  }

  recordVehicleImpact(impactSpeed: number) {
    if (impactSpeed < 6.5 || this.impactCooldown > 0) return;
    this.impactCooldown = 1.6;
    const severity = Math.min(28, (impactSpeed - 5.5) * 3.2);
    this.reportOffense(
      impactSpeed > 13 ? 'Reckless Driving' : 'Vehicle Impact',
      severity,
      1,
    );
  }

  recordHijack() {
    this.reportOffense('Vehicle Hijack', 38, 2);
  }

  /** Step heat decay, patrol detection, and bust/escape outcomes. */
  step(
    dt: number,
    params: {
      nearestPoliceDist: number;
      playerSpeedMps: number;
      driving: boolean;
      health: number;
    },
  ): { escaped: boolean; busted: boolean } {
    if (dt <= 0) return { escaped: false, busted: false };
    const elapsed = Math.min(dt, 0.2);
    this.patrolCooldown = Math.max(0, this.patrolCooldown - elapsed);
    this.impactCooldown = Math.max(0, this.impactCooldown - elapsed);

    if (params.health <= 0 && this.stars > 0) {
      this.bustedCount++;
      this.reset();
      return { escaped: false, busted: true };
    }

    // Speeding past an active patrol SUV (> 75 km/h = 20.8 m/s) raises Heat.
    if (
      params.driving &&
      params.playerSpeedMps > 20.8 &&
      params.nearestPoliceDist < 26 &&
      this.patrolCooldown <= 0
    ) {
      this.patrolCooldown = 3.5;
      this.reportOffense('Speeding Past Patrol', 18, 1);
    }

    if (this.stars === 0) {
      this.heat = Math.max(0, this.heat - elapsed * 4);
      this.evading = false;
      this.cooldownSeconds = 0;
      if (this.heat === 0) this.evidenceSet.clear();
      return { escaped: false, busted: false };
    }

    const policeInSight = params.nearestPoliceDist < 48;
    if (policeInSight) {
      this.evading = false;
      this.cooldownSeconds = 10 + this.stars * 4;
      if (
        params.nearestPoliceDist < 9 &&
        params.playerSpeedMps < 0.75 &&
        this.stars >= 2
      ) {
        // Close-range box-in slowly builds Resisting Patrol heat.
        this.heat = Math.min(100, this.heat + elapsed * 3);
        this.stars = starsFromHeat(this.heat);
        this.evidenceSet.add('Resisting Patrol');
      }
      return { escaped: false, busted: false };
    }

    this.evading = true;
    this.cooldownSeconds = Math.max(0, this.cooldownSeconds - elapsed);
    if (this.cooldownSeconds <= 0) {
      this.escapedCount++;
      this.reset();
      return { escaped: true, busted: false };
    }
    return { escaped: false, busted: false };
  }

  snapshot(): WantedSnapshot {
    return {
      stars: this.stars,
      heat: Math.round(this.heat),
      evading: this.evading,
      cooldownSeconds: Math.ceil(this.cooldownSeconds),
      evidence: [...this.evidenceSet],
      bustedCount: this.bustedCount,
      escapedCount: this.escapedCount,
    };
  }
}
