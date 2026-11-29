import { AVENUES_X, AVENUES_Z } from './cityLayout';
import { isBlocked, type Position2 } from './movement';
const key = (p: Position2) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`;
export function clearWalkSegment(a: Position2, b: Position2) {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.45));
  for (let i = 0; i <= steps; i++)
    if (
      isBlocked(
        a.x + ((b.x - a.x) * i) / steps,
        a.z + ((b.z - a.z) * i) / steps,
      )
    )
      return false;
  return true;
}
let cached: ReturnType<typeof buildSidewalks> | undefined;
/** Sidewalk centre-lines, with crossings only beside real junctions. Every
 * edge is tested against the same solids/trunks/furniture as player movement. */
function buildSidewalks() {
  const xs = AVENUES_X.flatMap((x) => [x - 5.8, x + 5.8]);
  const zs = AVENUES_Z.flatMap((z) => [z - 5.8, z + 5.8]);
  const points = new Map<string, Position2>(),
    edges = new Map<string, string[]>();
  for (const x of xs)
    for (const z of zs) {
      const p = { x, z };
      if (!isBlocked(x, z)) {
        points.set(key(p), p);
        edges.set(key(p), []);
      }
    }
  function connect(a: Position2, b: Position2) {
    const A = key(a),
      B = key(b);
    if (points.has(A) && points.has(B) && clearWalkSegment(a, b)) {
      edges.get(A)!.push(B);
      edges.get(B)!.push(A);
    }
  }
  for (const x of xs)
    for (let j = 1; j < zs.length; j++)
      connect({ x, z: zs[j - 1] }, { x, z: zs[j] });
  for (const z of zs)
    for (let j = 1; j < xs.length; j++)
      connect({ x: xs[j - 1], z }, { x: xs[j], z });
  return { points, edges };
}
export function sidewalkNetwork() {
  return (cached ??= buildSidewalks());
}
export function nearbySidewalks(p: Position2) {
  return [...sidewalkNetwork().points.values()].sort(
    (a, b) =>
      Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
  );
}
export function sidewalkPath(start: Position2, end: Position2): Position2[] {
  const { points, edges } = sidewalkNetwork(),
    A = key(start),
    B = key(end);
  if (!points.has(A) || !points.has(B)) return [];
  const previous = new Map<string, string | null>([[A, null]]),
    queue = [A];
  for (let i = 0; i < queue.length && !previous.has(B); i++) {
    for (const next of edges.get(queue[i])!)
      if (!previous.has(next)) {
        previous.set(next, queue[i]);
        queue.push(next);
      }
  }
  if (!previous.has(B)) return [];
  const path: Position2[] = [];
  for (let at: string | null = B; at !== null; at = previous.get(at)!)
    path.unshift(points.get(at)!);
  return path;
}
