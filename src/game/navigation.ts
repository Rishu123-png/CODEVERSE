import { AVENUES_X, AVENUES_Z, WORLD_BOUNDS } from './cityLayout';
import { isBlocked, type Position2 } from './movement';
const distance = (a: Position2, b: Position2) =>
  Math.hypot(a.x - b.x, a.z - b.z);
/** Project onto a real avenue, never a decorative line or inside a building. */
export function roadAnchor(p: Position2): Position2 {
  const b = WORLD_BOUNDS,
    x = Math.max(b.minX + 1, Math.min(b.maxX - 1, p.x)),
    z = Math.max(b.minZ + 1, Math.min(b.maxZ - 1, p.z));
  return [
    ...AVENUES_X.map((x) => ({ x, z })),
    ...AVENUES_Z.map((z) => ({ x, z })),
  ].sort((a, b) => distance(a, p) - distance(b, p))[0];
}
export function cityRoute(
  start: Position2,
  destination: Position2,
): Position2[] {
  const end = roadAnchor(destination);
  const clear = (to: Position2) => {
    const n = Math.ceil(distance(start, to) / 0.5);
    for (let i = 1; i <= n; i++)
      if (
        isBlocked(
          start.x + ((to.x - start.x) * i) / n,
          start.z + ((to.z - start.z) * i) / n,
        )
      )
        return false;
    return true;
  };
  const anchors = [
    ...AVENUES_X.map((x) => ({ x, z: start.z })),
    ...AVENUES_Z.map((z) => ({ x: start.x, z })),
  ]
    .filter(clear)
    .sort((a, b) => distance(a, start) - distance(b, start));
  if (!anchors.length) return [];
  const origin = anchors[0],
    nodes = [
      origin,
      end,
      ...AVENUES_X.flatMap((x) => AVENUES_Z.map((z) => ({ x, z }))),
    ],
    cost = nodes.map(() => Infinity),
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
    for (let v = 0; v < nodes.length; v++) {
      if (visited.has(v)) continue;
      const a = nodes[u],
        b = nodes[v];
      if (!(
        (a.x === b.x && AVENUES_X.includes(a.x)) ||
        (a.z === b.z && AVENUES_Z.includes(a.z))
      ))
        continue;
      const next = cost[u] + distance(a, b);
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
