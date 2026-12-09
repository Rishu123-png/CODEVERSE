import { moveWithCollision, type Position2 } from './movement';

export type GuardRole = 'lab-guard' | 'army-heavy' | 'police-foot';

export interface CombatGuard {
  id: string;
  labId: string;
  role: GuardRole;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  hitFlash: number;
  respawnTimer: number;
  alerted: boolean;
}

export interface CombatStrikeResult {
  hitGuard: CombatGuard | null;
  knockedOut: boolean;
  damage: number;
  critical: boolean;
  cashDrop: number;
  healDrop: number;
}

export class CombatManager {
  stamina = 100;
  attackCooldown = 0;
  dodgeTimer = 0;
  comboStep = 0;
  guards: CombatGuard[] = [];

  constructor(
    initialGuards: Omit<
      CombatGuard,
      'attackCooldown' | 'hitFlash' | 'respawnTimer' | 'alerted' | 'yaw'
    >[] = [],
  ) {
    this.guards = initialGuards.map((g) => ({
      ...g,
      yaw: 0,
      attackCooldown: 0,
      hitFlash: 0,
      respawnTimer: 0,
      alerted: false,
    }));
  }

  get dodging() {
    return this.dodgeTimer > 0;
  }

  triggerDodge(): boolean {
    if (this.dodgeTimer > 0 || this.stamina < 20) return false;
    this.stamina -= 20;
    this.dodgeTimer = 0.4;
    return true;
  }

  performStrike(
    playerPos: Position2,
    heavy: boolean,
  ): CombatStrikeResult | null {
    const cost = heavy ? 22 : 12;
    if (this.attackCooldown > 0 || this.stamina < cost) return null;
    this.stamina = Math.max(0, this.stamina - cost);
    this.attackCooldown = heavy ? 0.58 : 0.34;
    this.comboStep = (this.comboStep + 1) % 3;

    const range = heavy ? 3.1 : 2.6;
    let best: CombatGuard | null = null;
    let bestDist = range;
    for (const g of this.guards) {
      if (g.hp <= 0) continue;
      const d = Math.hypot(g.x - playerPos.x, g.z - playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = g;
      }
    }
    if (!best) {
      return {
        hitGuard: null,
        knockedOut: false,
        damage: 0,
        critical: false,
        cashDrop: 0,
        healDrop: 0,
      };
    }

    const critical = heavy || this.comboStep === 0;
    const damage = heavy ? 46 : critical ? 34 : 26;
    best.hp = Math.max(0, best.hp - damage);
    best.hitFlash = 0.25;
    best.alerted = true;

    // Knockback away from player
    const dx = best.x - playerPos.x;
    const dz = best.z - playerPos.z;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    const push = moveWithCollision(
      best,
      (dx / len) * (heavy ? 1.4 : 0.7),
      (dz / len) * (heavy ? 1.4 : 0.7),
    );
    best.x = push.x;
    best.z = push.z;

    const knockedOut = best.hp <= 0;
    if (knockedOut) {
      best.respawnTimer = 45;
    }

    return {
      hitGuard: best,
      knockedOut,
      damage,
      critical,
      cashDrop: knockedOut ? (best.role === 'army-heavy' ? 120 : 75) : 0,
      healDrop: knockedOut ? 15 : 0,
    };
  }

  step(
    dt: number,
    playerPos: Position2,
    playerInVehicle: boolean,
    wantedStars: number,
    damageMultiplier = 1,
  ): { playerDamage: number; spottedByGuard: boolean } {
    const elapsed = Math.min(dt, 0.1);
    this.stamina = Math.min(100, this.stamina + elapsed * 24);
    this.attackCooldown = Math.max(0, this.attackCooldown - elapsed);
    this.dodgeTimer = Math.max(0, this.dodgeTimer - elapsed);

    let playerDamage = 0;
    let spottedByGuard = false;

    for (const g of this.guards) {
      g.hitFlash = Math.max(0, g.hitFlash - elapsed);
      g.attackCooldown = Math.max(0, g.attackCooldown - elapsed);

      if (g.hp <= 0) {
        g.respawnTimer = Math.max(0, g.respawnTimer - elapsed);
        if (
          g.respawnTimer <= 0 &&
          Math.hypot(playerPos.x - g.homeX, playerPos.z - g.homeZ) > 35
        ) {
          g.hp = g.maxHp;
          g.x = g.homeX;
          g.z = g.homeZ;
          g.alerted = false;
        }
        continue;
      }

      const dist = Math.hypot(playerPos.x - g.x, playerPos.z - g.z);
      const detectRadius =
        (g.role === 'army-heavy' ? 19 : 14) + wantedStars * 2;
      if (dist < detectRadius && !playerInVehicle) {
        if (!g.alerted) spottedByGuard = true;
        g.alerted = true;
      } else if (dist > 34) {
        g.alerted = false;
      }

      if (g.alerted && dist < 32) {
        const dx = playerPos.x - g.x;
        const dz = playerPos.z - g.z;
        g.yaw = Math.atan2(dx, dz);
        if (dist > 1.75) {
          const speed = g.role === 'army-heavy' ? 3.2 : 3.5;
          const stepLen = Math.min(dist - 1.4, speed * elapsed);
          const next = moveWithCollision(
            g,
            (dx / Math.max(0.01, dist)) * stepLen,
            (dz / Math.max(0.01, dist)) * stepLen,
          );
          g.x = next.x;
          g.z = next.z;
        } else if (g.attackCooldown <= 0 && !this.dodging && !playerInVehicle) {
          g.attackCooldown = g.role === 'army-heavy' ? 1.1 : 1.3;
          const raw = g.role === 'army-heavy' ? 14 : 9;
          playerDamage += Math.round(raw * damageMultiplier);
        }
      } else {
        // Return smoothly to post
        const hx = g.homeX - g.x;
        const hz = g.homeZ - g.z;
        const hd = Math.hypot(hx, hz);
        if (hd > 0.6) {
          g.yaw = Math.atan2(hx, hz);
          const next = moveWithCollision(
            g,
            (hx / hd) * 1.8 * elapsed,
            (hz / hd) * 1.8 * elapsed,
          );
          g.x = next.x;
          g.z = next.z;
        }
      }
    }

    return { playerDamage, spottedByGuard };
  }
}
