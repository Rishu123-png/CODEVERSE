import type { InteractionContext, InteractionMode } from './targeting';
import { STREET_BENCHES } from './districtLayout';
import { PUBLIC_SEATS } from './cityLayout';
import { groundHeight, isBlocked, type Position2 } from './movement';
export interface Seat extends Position2 {
  id: string;
  yaw: number;
  height: number;
}
export const CITY_SEATS: Seat[] = [
  ...[[-8, 5], [8, 5], [-8, 9], ...STREET_BENCHES].map(([x, z], i) => ({
    id: `bench-${i}`,
    x,
    z,
    yaw: 0,
    height: 0.55,
  })),
  ...[43, 90].flatMap((x) =>
    [154, 169, 186, 202].map((z) => ({
      id: `park-${x}-${z}`,
      x,
      z,
      yaw: Math.PI,
      height: 0.53,
    })),
  ),
  ...PUBLIC_SEATS.map((p, i) => ({
    id: `promenade-${i}`,
    x: p.x,
    z: p.z,
    yaw: p.z === 301 ? Math.PI : 0,
    height: 0.54,
  })),
];
/** Shared claims prevent a seated player and an NPC taking the same seat. */
export class SeatReservations {
  private owners = new Map<string, string>();
  owner(id: string) {
    return this.owners.get(id);
  }
  claim(id: string, who: string) {
    if (this.owners.has(id) && this.owners.get(id) !== who) return false;
    this.owners.set(id, who);
    return true;
  }
  release(id: string, who: string) {
    if (this.owners.get(id) === who) this.owners.delete(id);
  }
  releaseAll(who: string) {
    for (const [id, owner] of this.owners)
      if (owner === who) this.owners.delete(id);
  }
}
export interface Interaction {
  id: string;
  position: Position2;
  radius: number;
  priority: number;
  label: string;
  disabled?: string;
  hint?: string;
  kind?: 'resident' | 'seat' | 'vehicle' | 'location' | 'door' | 'object';
  mode?: InteractionMode | 'any';
  eligible?: () => boolean;
  targetHeight?: number;
  targetRadius?: number;
  /** Seats require intent; doors/cars can retain their existing radial selection. */
  directional?: boolean;
  perform: () => void;
}
/** Providers can supply seats, cars, doors or shops; resolution is deterministic. */
export class InteractionRegistry {
  private providers = new Set<() => Interaction[]>();
  register(provider: () => Interaction[]) {
    this.providers.add(provider);
    return () => this.providers.delete(provider);
  }
  available(p: Position2, forward?: Position2, context?: InteractionContext) {
    const ids = new Set<string>();
    return [...this.providers]
      .flatMap((fn) => fn())
      .filter((i) => {
        if (ids.has(i.id)) return false;
        ids.add(i.id);
        return (
          (!context ||
            i.mode === 'any' ||
            (i.mode ?? 'on-foot') === context.mode) &&
          (!i.eligible || i.eligible())
        );
      })
      .filter(
        (i) =>
          [i.position.x, i.position.z, i.radius].every(Number.isFinite) &&
          i.radius > 0 &&
          Math.hypot(p.x - i.position.x, p.z - i.position.z) <= i.radius,
      )
      .filter((i) => {
        if (!i.directional || !forward) return true;
        const dx = i.position.x - p.x,
          dz = i.position.z - p.z,
          d = Math.hypot(dx, dz);
        return (
          d < 0.55 ||
          (dx * forward.x + dz * forward.z) / Math.max(0.001, d) > 0.55
        );
      })
      .filter((i) => !context?.visible || context.visible(i))
      .sort(
        (a, b) =>
          Number(!!a.disabled) - Number(!!b.disabled) ||
          b.priority - a.priority ||
          Math.hypot(p.x - a.position.x, p.z - a.position.z) -
            Math.hypot(p.x - b.position.x, p.z - b.position.z) ||
          a.id.localeCompare(b.id),
      );
  }
  nearest(p: Position2, forward?: Position2) {
    return this.available(p, forward)[0];
  }
  /** Re-resolve at dispatch time: a stale React prompt cannot operate a departed target. */
  trigger(
    id: string,
    p: Position2,
    forward?: Position2,
    context?: InteractionContext,
  ) {
    const action = this.available(p, forward, context).find((i) => i.id === id);
    if (!action || action.disabled) return false;
    action.perform();
    return true;
  }
}
export class PlayerSeating {
  seat?: Seat;
  phase: 'standing' | 'sitting-down' | 'seated' | 'standing-up' = 'standing';
  private elapsed = 0;
  private from = { x: 0, y: 0, z: 0, yaw: 0 };
  private target = { x: 0, y: 0, z: 0, yaw: 0 };
  constructor(private claims: SeatReservations) {}
  get active() {
    return this.phase !== 'standing';
  }
  get pose() {
    return this.phase === 'sitting-down' || this.phase === 'seated'
      ? 'SitBench'
      : 'Idle';
  }
  enter(seat: Seat, p: { x: number; y: number; z: number }, yaw: number) {
    if (this.active || !this.claims.claim(seat.id, 'player')) return false;
    this.seat = seat;
    this.phase = 'sitting-down';
    this.elapsed = 0;
    this.from = { x: p.x, y: p.y, z: p.z, yaw };
    this.target = {
      x: seat.x,
      y: groundHeight(seat.z, seat.x) + seat.height - 0.55,
      z: seat.z,
      yaw: seat.yaw,
    };
    return true;
  }
  standTarget(blocked: (p: Position2) => boolean = () => false) {
    if (this.phase !== 'seated' || !this.seat) return undefined;
    const s = this.seat;
    for (const side of [0, -0.7, 0.7]) {
      const p = {
        x: s.x + Math.sin(s.yaw) * 1.25 + Math.cos(s.yaw) * side,
        z: s.z + Math.cos(s.yaw) * 1.25 - Math.sin(s.yaw) * side,
      };
      if (!isBlocked(p.x, p.z) && !blocked(p)) return p;
    }
    return undefined;
  }
  stand(blocked: (p: Position2) => boolean = () => false) {
    const p = this.standTarget(blocked);
    if (!p || !this.seat) return false;
    this.from = { ...this.target };
    this.target = { ...p, y: groundHeight(p.z, p.x), yaw: this.seat.yaw };
    this.phase = 'standing-up';
    this.elapsed = 0;
    return true;
  }
  update(dt: number) {
    if (!this.active) return;
    this.elapsed += dt;
    const t = Math.min(1, this.elapsed / 0.7),
      u = t * t * (3 - 2 * t);
    const turn = Math.atan2(
      Math.sin(this.target.yaw - this.from.yaw),
      Math.cos(this.target.yaw - this.from.yaw),
    );
    const pose = {
      x: this.from.x + (this.target.x - this.from.x) * u,
      y: this.from.y + (this.target.y - this.from.y) * u,
      z: this.from.z + (this.target.z - this.from.z) * u,
      yaw: this.from.yaw + turn * u,
    };
    if (t === 1 && this.phase === 'sitting-down') this.phase = 'seated';
    if (t === 1 && this.phase === 'standing-up') {
      this.reset();
    }
    return pose;
  }
  reset() {
    if (this.seat) this.claims.release(this.seat.id, 'player');
    this.seat = undefined;
    this.phase = 'standing';
  }
}
