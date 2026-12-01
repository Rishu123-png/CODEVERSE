import { AVENUES_X, AVENUES_Z, WORLD_BOUNDS } from './cityLayout';
import { isBlocked, type Position2 } from './movement';
const distance = (a: Position2, b: Position2) =>
  Math.hypot(a.x - b.x, a.z - b.z);
const sameAvenue = (a: Position2, b: Position2) =>
  (a.x === b.x && AVENUES_X.includes(a.x)) ||
  (a.z === b.z && AVENUES_Z.includes(a.z));
function clearSegment(a: Position2, b: Position2) {
  const n = Math.max(1, Math.ceil(distance(a, b) / 0.4));
  for (let i = 0; i <= n; i++)
    if (isBlocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n))
      return false;
  return true;
}
/** Project onto a real, unobstructed avenue, never a decorative line or building. */
export function roadAnchor(p: Position2): Position2 {
  const b = WORLD_BOUNDS,
    x = Math.max(b.minX + 1, Math.min(b.maxX - 1, p.x)),
    z = Math.max(b.minZ + 1, Math.min(b.maxZ - 1, p.z));
  return [
    ...AVENUES_X.map((x) => ({ x, z })),
    ...AVENUES_Z.map((z) => ({ x, z })),
  ]
    .filter((p) => !isBlocked(p.x, p.z))
    .sort((a, b) => distance(a, p) - distance(b, p))[0];
}
const junctions = AVENUES_X.flatMap((x) => AVENUES_Z.map((z) => ({ x, z })));
let sharedLinks: number[][] | undefined;
/** Cache static connectivity only. Dynamic start/end coordinates never accumulate
 * in a process-wide cache. Adjacent junctions cannot jump over an obstruction. */
function streetLinks() {
  if (sharedLinks) return sharedLinks;
  sharedLinks = junctions.map(() => []);
  for (let a = 0; a < junctions.length; a++)
    for (let b = a + 1; b < junctions.length; b++) {
      const p = junctions[a],
        q = junctions[b];
      const adjacent =
        (p.x === q.x && b - a === 1) ||
        (p.z === q.z && b - a === AVENUES_Z.length);
      if (adjacent && clearSegment(p, q)) {
        sharedLinks[a].push(b);
        sharedLinks[b].push(a);
      }
    }
  return sharedLinks;
}
export function cityRoute(
  start: Position2,
  destination: Position2,
): Position2[] {
  if (![start.x, start.z, destination.x, destination.z].every(Number.isFinite))
    return [];
  const end = roadAnchor(destination);
  const anchors = [
    ...AVENUES_X.map((x) => ({ x, z: start.z })),
    ...AVENUES_Z.map((z) => ({ x: start.x, z })),
  ]
    .filter((p) => clearSegment(start, p))
    .sort((a, b) => distance(a, start) - distance(b, start));
  if (!anchors.length || !end) return [];
  const origin = anchors[0],
    nodes = [origin, end, ...junctions],
    links = [
      [],
      [],
      ...streetLinks().map((neighbours) => neighbours.map((i) => i + 2)),
    ] as number[][];
  for (let a = 0; a < 2; a++)
    for (let b = a + 1; b < nodes.length; b++) {
      if (sameAvenue(nodes[a], nodes[b]) && clearSegment(nodes[a], nodes[b])) {
        links[a].push(b);
        links[b].push(a);
      }
    }
  const cost = nodes.map(() => Infinity),
    prev = nodes.map(() => -1),
    visited = new Set<number>();
  cost[0] = 0;
  for (let k = 0; k < nodes.length; k++) {
    let u = -1;
    for (let i = 0; i < nodes.length; i++)
      if (!visited.has(i) && (u < 0 || cost[i] < cost[u])) u = i;
    if (u < 0 || !Number.isFinite(cost[u])) return [];
    if (u === 1) break;
    visited.add(u);
    for (const v of links[u]) {
      if (visited.has(v)) continue;
      const next = cost[u] + distance(nodes[u], nodes[v]);
      if (next < cost[v]) {
        cost[v] = next;
        prev[v] = u;
      }
    }
  }
  const route: Position2[] = [];
  for (let i = 1; i >= 0; i = prev[i]) {
    route.unshift(nodes[i]);
    if (i === 0) break;
  }
  return [start, ...route];
}
