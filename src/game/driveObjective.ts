import type { Position2 } from './movement';
/** A bounded orientation drive inside the existing city, not a story mission. */
export const CITY_ARRIVAL = { x: 31, z: 169, label: 'River Gardens arrival' };
export const DRIVE_OBJECTIVE_KEY = 'codeverse:drive-orientation:v1';
export type DriveStage =
  'available' | 'vehicle' | 'driving' | 'arriving' | 'complete';
export interface DriveProgress {
  stage: DriveStage;
  metres: number;
}
export class DriveObjective {
  progress: DriveProgress = { stage: 'available', metres: 0 };
  private previous?: Position2;
  private approachArmed = false;
  constructor() {
    try {
      const v = JSON.parse(localStorage.getItem(DRIVE_OBJECTIVE_KEY) || 'null');
      if (
        v?.version === 1 &&
        ['vehicle', 'driving', 'arriving', 'complete'].includes(v.stage) &&
        Number.isFinite(v.metres) &&
        v.metres >= 0 &&
        v.metres <= 100000 &&
        (v.stage !== 'complete' || v.metres >= 65)
      ) {
        this.progress = {
          stage: v.stage === 'complete' ? 'complete' : 'vehicle',
          metres: v.metres,
        };
      }
    } catch {
      /* Optional/corrupt storage never prevents entry. */
    }
  }
  private save() {
    try {
      localStorage.setItem(
        DRIVE_OBJECTIVE_KEY,
        JSON.stringify({ version: 1, ...this.progress }),
      );
    } catch {
      /* optional */
    }
  }
  start() {
    if (this.progress.stage !== 'available') return;
    this.progress = { stage: 'vehicle', metres: 0 };
    this.previous = undefined;
    this.save();
  }
  update(
    p: Position2,
    driving: boolean,
    speed: number,
    dt: number,
    active: boolean,
  ) {
    const oldStage = this.progress.stage;
    // Pausing preserves the last trusted car position, not a blind reset. A
    // displaced car must still pass continuity on resume; a legitimate driver
    // checking the map near arrival need not leave and re-enter the area.
    if (
      !active &&
      driving &&
      [p.x, p.z, speed, dt].every(Number.isFinite) &&
      dt > 0 &&
      dt <= 0.25
    )
      return;
    if (
      !active ||
      !driving ||
      ![p.x, p.z, speed, dt].every(Number.isFinite) ||
      dt <= 0 ||
      dt > 0.25
    ) {
      this.previous = undefined;
      this.approachArmed = false;
      if (active && !driving && ['driving', 'arriving'].includes(oldStage))
        this.progress.stage = 'vehicle';
      if (this.progress.stage !== oldStage) this.save();
      return;
    }
    if (oldStage === 'available' || oldStage === 'complete') {
      this.previous = undefined;
      return;
    }
    const moved = this.previous
      ? Math.hypot(p.x - this.previous.x, p.z - this.previous.z)
      : 0;
    // Teleports/recovery/re-entry cannot substitute for an actual drive.
    const continuous = moved <= Math.max(0.15, Math.abs(speed) * dt * 1.6);
    if (continuous) this.progress.metres += moved;
    else this.approachArmed = false;
    this.previous = { x: p.x, z: p.z };
    const distance = Math.hypot(p.x - CITY_ARRIVAL.x, p.z - CITY_ARRIVAL.z);
    if (continuous && moved > 0 && distance > 24) this.approachArmed = true;
    this.progress.stage = distance < 24 ? 'arriving' : 'driving';
    if (
      this.approachArmed &&
      distance < 8 &&
      this.progress.metres >= 65 &&
      Math.abs(speed) < 0.8
    )
      this.progress.stage = 'complete';
    if (
      this.progress.stage !== oldStage ||
      Math.floor(this.progress.metres / 10) !==
        Math.floor((this.progress.metres - moved) / 10)
    )
      this.save();
  }
}
export function driveInstruction(p: DriveProgress) {
  switch (p.stage) {
    case 'available':
      return 'An optional cross-city orientation drive to River Gardens.';
    case 'vehicle':
      return 'Enter a parked vehicle. The map marks the nearest available car.';
    case 'driving':
      return 'Follow the streets to River Gardens arrival. Drive at least 65 m.';
    case 'arriving':
      return p.metres < 65
        ? 'Complete at least 65 m of driving, then return to the arrival.'
        : 'Slow to a stop inside the arrival marker.';
    case 'complete':
      return 'Arrival confirmed · River Gardens reached by vehicle.';
  }
}
