/** Preserve gait phase between existing walk/run clips; no new mocap or foot IK. */
export function gaitFrame(
  frame: number,
  from: number,
  to: number,
  nextFrom: number,
  nextTo: number,
) {
  const length = to - from;
  const phase =
    Number.isFinite(frame) && length > 0
      ? ((((frame - from) % length) + length) % length) / length
      : 0;
  return nextFrom + phase * Math.max(0, nextTo - nextFrom);
}
export function fadeWeight(elapsed: number, duration = 0.16) {
  const t = Math.min(1, Math.max(0, elapsed / duration));
  return t * t * (3 - 2 * t);
}
