import { isBlocked, SPAWN } from './movement';
export const CHECKPOINT_KEY = 'codeverse:exploration:v1';
export interface ExplorationCheckpoint {
  version: 1;
  x: number;
  z: number;
  heading: number;
  savedAt: number;
}
export function validateCheckpoint(
  value: unknown,
): ExplorationCheckpoint | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (
    v.version !== 1 ||
    ![v.x, v.z, v.heading, v.savedAt].every(
      (n) => typeof n === 'number' && Number.isFinite(n),
    )
  )
    return null;
  const x = v.x as number,
    z = v.z as number;
  if (isBlocked(x, z)) return null;
  return {
    version: 1,
    x,
    z,
    heading: Math.atan2(
      Math.sin(v.heading as number),
      Math.cos(v.heading as number),
    ),
    savedAt: v.savedAt as number,
  };
}
export function readCheckpoint(): ExplorationCheckpoint | null {
  try {
    return validateCheckpoint(
      JSON.parse(localStorage.getItem(CHECKPOINT_KEY) || 'null'),
    );
  } catch {
    return null;
  }
}
export function saveCheckpoint(x: number, z: number, heading: number) {
  const value = validateCheckpoint({
    version: 1,
    x,
    z,
    heading,
    savedAt: Date.now(),
  });
  if (!value) return false;
  try {
    localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function checkpointSpawn(
  value: ExplorationCheckpoint | null,
  occupied: (p: { x: number; z: number }) => boolean,
) {
  return value && !occupied(value) ? value : { ...SPAWN, heading: Math.PI };
}
