import type { Interaction } from './interactions';
export type InteractionMode = 'on-foot' | 'vehicle' | 'seated';
export interface Point3 {
  x: number;
  y: number;
  z: number;
}
export interface TargetRay {
  origin: Point3;
  direction: Point3;
}
export interface InteractionContext {
  mode: InteractionMode;
  /** Supplied by the world adapter; checked again on dispatch. */
  visible?: (target: Interaction) => boolean;
}
/** Shared analytical ray/target-volume test. Range is player-relative (registry),
 * not camera-relative; eligibility and actual world occlusion are never bypassed.
 * No mesh, material, observer, particle or target cache is owned here. */
export function selectRayTarget(
  choices: Interaction[],
  ray: TargetRay,
  anchor: (target: Interaction) => Point3,
): Interaction | undefined {
  const length = Math.hypot(ray.direction.x, ray.direction.y, ray.direction.z);
  if (!Number.isFinite(length) || length < 0.001) return;
  const d = {
    x: ray.direction.x / length,
    y: ray.direction.y / length,
    z: ray.direction.z / length,
  };
  return choices
    .filter((t) => !t.disabled)
    .map((target) => {
      const p = anchor(target),
        v = {
          x: p.x - ray.origin.x,
          y: p.y - ray.origin.y,
          z: p.z - ray.origin.z,
        };
      const along = v.x * d.x + v.y * d.y + v.z * d.z;
      const perpendicular = Math.max(
        0,
        v.x * v.x + v.y * v.y + v.z * v.z - along * along,
      );
      const radius =
        target.targetRadius ?? (target.kind === 'vehicle' ? 1.65 : 0.65);
      return { target, along, score: perpendicular / (radius * radius) };
    })
    .filter((t) => Number.isFinite(t.score) && t.along > 0 && t.score <= 1)
    .sort(
      (a, b) =>
        a.score - b.score ||
        b.target.priority - a.target.priority ||
        a.along - b.along ||
        a.target.id.localeCompare(b.target.id),
    )[0]?.target;
}
