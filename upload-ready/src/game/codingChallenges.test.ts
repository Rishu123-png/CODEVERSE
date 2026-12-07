import { describe, expect, it } from 'vitest';
import { WORLD_BOUNDS } from './cityLayout';
import { CODING_CHALLENGES, evaluateChallenge } from './codingChallenges';
import { isBlocked } from './movement';

const REFERENCE_SOLUTIONS: Record<string, string> = {
  'plaza-bootstrap': `function calibrateBeacon(readings) {
    let sum = 0;
    for (const r of readings) if (r > 0) sum += r;
    return sum;
  }`,
  'campus-arrays': `function uniquePackets(ids) {
    const seen = new Set();
    const out = [];
    for (const id of ids) {
      if (!seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
    return out;
  }`,
  'market-closures': `function tallyStalls(entries) {
    const totals = {};
    for (const e of entries) totals[e.stall] = (totals[e.stall] ?? 0) + e.amount;
    return totals;
  }`,
  'gardens-async': `function movingAverage(values, k) {
    if (k <= 0 || k > values.length) return [];
    const out = [];
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
      sum += values[i];
      if (i >= k) sum -= values[i - k];
      if (i >= k - 1) out.push(sum / k);
    }
    return out;
  }`,
  'station-graphs': `function shortestHops(graph, start, target) {
    if (start === target) return 0;
    const queue = [[start, 0]];
    const seen = new Set([start]);
    while (queue.length) {
      const [node, hops] = queue.shift();
      for (const next of graph[node] || []) {
        if (next === target) return hops + 1;
        if (!seen.has(next)) {
          seen.add(next);
          queue.push([next, hops + 1]);
        }
      }
    }
    return -1;
  }`,
  'northgate-systems': `function allowRequests(timestamps, limit, windowMs) {
    const q = [];
    return timestamps.map((t) => {
      while (q.length && q[0] <= t - windowMs) q.shift();
      if (q.length < limit) {
        q.push(t);
        return true;
      }
      return false;
    });
  }`,
};

describe('coding terminal challenges and spatial placement', () => {
  it('places every terminal inside walkable city ground without overlapping solids', () => {
    const ids = new Set<string>();
    for (const c of CODING_CHALLENGES) {
      expect(ids.has(c.id)).toBe(false);
      ids.add(c.id);
      expect(c.x).toBeGreaterThan(WORLD_BOUNDS.minX + 5);
      expect(c.x).toBeLessThan(WORLD_BOUNDS.maxX - 5);
      expect(c.z).toBeGreaterThan(WORLD_BOUNDS.minZ + 5);
      expect(c.z).toBeLessThan(WORLD_BOUNDS.maxZ - 5);
      expect(isBlocked(c.x, c.z), c.id).toBe(false);
    }
  });

  it('rejects starter stubs and accepts valid solutions for every challenge', () => {
    for (const c of CODING_CHALLENGES) {
      const starterResult = evaluateChallenge(c, c.starterCode);
      expect(starterResult.passed, `${c.id} starter should not pass`).toBe(
        false,
      );

      const solvedResult = evaluateChallenge(c, REFERENCE_SOLUTIONS[c.id]);
      expect(solvedResult.passed, `${c.id} solution should pass`).toBe(true);
    }
  });

  it('reports syntax errors and missing function declarations safely', () => {
    const first = CODING_CHALLENGES[0];
    expect(evaluateChallenge(first, 'function wrongName() {}').error).toContain(
      first.functionName,
    );
    expect(evaluateChallenge(first, 'function (').passed).toBe(false);
  });
});
