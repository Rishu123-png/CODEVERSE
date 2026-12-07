import type { DistrictName } from './cityLayout';

export type ChallengeDifficulty = 'Beginner' | 'Intermediate' | 'Systems';

export interface ChallengeTestCase {
  label: string;
  args: unknown[];
  expected: unknown;
}

export interface CodingChallenge {
  id: string;
  title: string;
  district: DistrictName;
  landmark: string;
  difficulty: ChallengeDifficulty;
  xp: number;
  x: number;
  z: number;
  yaw: number;
  prompt: string;
  hint: string;
  functionName: string;
  starterCode: string;
  tests: ChallengeTestCase[];
}

export interface ChallengeCaseResult {
  label: string;
  passed: boolean;
  actual?: string;
  expected: string;
  error?: string;
}

export interface ChallengeEvaluation {
  passed: boolean;
  results: ChallengeCaseResult[];
  error?: string;
  durationMs: number;
}

export const CODING_CHALLENGES: CodingChallenge[] = [
  {
    id: 'plaza-bootstrap',
    title: 'Plaza Grid Beacon',
    district: 'Central Plaza',
    landmark: 'Central Plaza East Kiosk',
    difficulty: 'Beginner',
    xp: 120,
    x: 14.0,
    z: 12.5,
    yaw: -Math.PI / 4,
    prompt:
      'Calibrate the Central Plaza welcome beacon. Given a list of sensor energy readings, return the sum of all positive readings (ignore zero or negative noise).',
    hint: 'Use reduce or a for...of loop and add each reading only if reading > 0.',
    functionName: 'calibrateBeacon',
    starterCode: `function calibrateBeacon(readings) {
  // Return the sum of positive numbers in readings
  let total = 0;
  return total;
}`,
    tests: [
      { label: 'Mixed readings', args: [[4, -2, 7, 0, 3]], expected: 14 },
      { label: 'All negative noise', args: [[-5, -1, 0]], expected: 0 },
      { label: 'Empty stream', args: [[]], expected: 0 },
    ],
  },
  {
    id: 'campus-arrays',
    title: 'Campus Packet Dedupe',
    district: 'Meridian Campus',
    landmark: 'Computing Faculty',
    difficulty: 'Beginner',
    xp: 160,
    x: 65.0,
    z: 4.0,
    yaw: Math.PI,
    prompt:
      'Meridian Campus relays receive duplicate student packet IDs. Return a new array preserving the first occurrence order with duplicates removed.',
    hint: 'Track seen values in a Set and push unseen IDs into a result array.',
    functionName: 'uniquePackets',
    starterCode: `function uniquePackets(ids) {
  // Return unique IDs in their original first-seen order
  return [];
}`,
    tests: [
      {
        label: 'Numeric IDs',
        args: [[101, 204, 101, 309, 204]],
        expected: [101, 204, 309],
      },
      {
        label: 'String tags',
        args: [['a', 'b', 'a', 'c']],
        expected: ['a', 'b', 'c'],
      },
      { label: 'Empty input', args: [[]], expected: [] },
    ],
  },
  {
    id: 'market-closures',
    title: 'Arcade Ledger Tally',
    district: 'Foundry Market',
    landmark: 'Foundry Arcade',
    difficulty: 'Intermediate',
    xp: 220,
    x: 73.0,
    z: 62.5,
    yaw: Math.PI,
    prompt:
      'Foundry Market stalls log transactions as { stall, amount } entries. Return an object mapping each stall name to its total amount.',
    hint: 'Accumulate into a plain object: totals[entry.stall] = (totals[entry.stall] ?? 0) + entry.amount.',
    functionName: 'tallyStalls',
    starterCode: `function tallyStalls(entries) {
  // Return { [stall]: totalAmount }
  const totals = {};
  return totals;
}`,
    tests: [
      {
        label: 'Multiple stalls',
        args: [
          [
            { stall: 'coffee', amount: 12 },
            { stall: 'books', amount: 18 },
            { stall: 'coffee', amount: 8 },
          ],
        ],
        expected: { coffee: 20, books: 18 },
      },
      { label: 'No entries', args: [[]], expected: {} },
    ],
  },
  {
    id: 'gardens-async',
    title: 'River Sensor Smoothing',
    district: 'River Gardens',
    landmark: 'Garden Conservatory',
    difficulty: 'Intermediate',
    xp: 240,
    x: 37.5,
    z: 175.0,
    yaw: -Math.PI / 2,
    prompt:
      'Smooth water-level readings along River Gardens using a sliding window of size k. Return the average of each contiguous window of length k.',
    hint: 'Maintain a running window sum as you slide across the array, or slice [i .. i + k) when i + k <= values.length.',
    functionName: 'movingAverage',
    starterCode: `function movingAverage(values, k) {
  // Return array of averages for every window of length k
  if (k <= 0 || k > values.length) return [];
  return [];
}`,
    tests: [
      { label: 'Window of 3', args: [[2, 4, 6, 8], 3], expected: [4, 6] },
      { label: 'Window of 2', args: [[10, 20, 30], 2], expected: [15, 25] },
      { label: 'Window larger than input', args: [[5, 7], 4], expected: [] },
    ],
  },
  {
    id: 'station-graphs',
    title: 'Station Shortest Hops',
    district: 'Station Quarter',
    landmark: 'Station Arcade',
    difficulty: 'Systems',
    xp: 300,
    x: -209.0,
    z: 9.0,
    yaw: Math.PI,
    prompt:
      'Given an undirected transit adjacency map { station: neighbors[] }, return the fewest hops from start to target, or -1 if unreachable.',
    hint: 'Run breadth-first search (BFS) with a queue of [node, hops] and a visited Set.',
    functionName: 'shortestHops',
    starterCode: `function shortestHops(graph, start, target) {
  // Return minimum edges between start and target, or -1
  if (start === target) return 0;
  return -1;
}`,
    tests: [
      {
        label: 'Connected line',
        args: [
          {
            plaza: ['campus', 'market'],
            campus: ['plaza', 'northgate'],
            market: ['plaza', 'gardens'],
            northgate: ['campus'],
            gardens: ['market'],
          },
          'plaza',
          'gardens',
        ],
        expected: 2,
      },
      {
        label: 'Same station',
        args: [{ plaza: ['campus'] }, 'plaza', 'plaza'],
        expected: 0,
      },
      {
        label: 'Disconnected island',
        args: [{ a: ['b'], b: ['a'], c: [] }, 'a', 'c'],
        expected: -1,
      },
    ],
  },
  {
    id: 'northgate-systems',
    title: 'Northgate Rate Limiter',
    district: 'Northgate Centre',
    landmark: 'Northgate Exchange',
    difficulty: 'Systems',
    xp: 340,
    x: 88.0,
    z: -148.0,
    yaw: Math.PI / 2,
    prompt:
      'Filter sorted request timestamps (ms): allow a request if fewer than limit requests occurred in the trailing windowMs (timestamp - prev < windowMs). Return a boolean array.',
    hint: 'Keep a queue of accepted timestamps; drop timestamps <= current - windowMs before checking queue.length < limit.',
    functionName: 'allowRequests',
    starterCode: `function allowRequests(timestamps, limit, windowMs) {
  // Return boolean[] indicating whether each timestamp is allowed
  return timestamps.map(() => false);
}`,
    tests: [
      {
        label: 'Burst control',
        args: [[100, 200, 250, 500, 1200], 2, 500],
        expected: [true, true, false, false, true],
      },
      {
        label: 'Boundary expiry',
        args: [[0, 500, 1000], 1, 500],
        expected: [true, true, true],
      },
    ],
  },
];

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a === 'number' && typeof b === 'number') {
    return Math.abs(a - b) < 1e-9;
  }
  if (
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    a === null ||
    b === null
  ) {
    return false;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((v, i) => deepEqual(v, b[i]));
  }
  const keysA = Object.keys(a as Record<string, unknown>);
  const keysB = Object.keys(b as Record<string, unknown>);
  if (keysA.length !== keysB.length) return false;
  return keysA.every(
    (k) =>
      Object.prototype.hasOwnProperty.call(b, k) &&
      deepEqual(
        (a as Record<string, unknown>)[k],
        (b as Record<string, unknown>)[k],
      ),
  );
}

function formatValue(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function cloneArgs(args: unknown[]): unknown[] {
  return args.map((item) =>
    item === undefined ? undefined : JSON.parse(JSON.stringify(item)),
  );
}

/** Runs pure JS challenge solutions with shadowed ambient globals. */
export function evaluateChallenge(
  challenge: CodingChallenge,
  sourceCode: string,
): ChallengeEvaluation {
  const started = performance.now();
  if (sourceCode.length > 16000) {
    return {
      passed: false,
      results: [],
      error: 'Solution exceeds the 16 KB terminal buffer limit.',
      durationMs: performance.now() - started,
    };
  }
  let userFn: (...args: unknown[]) => unknown;
  try {
    const factory = new Function(
      'window',
      'document',
      'globalThis',
      'localStorage',
      'fetch',
      `'use strict';\n${sourceCode}\nreturn typeof ${challenge.functionName} === 'function' ? ${challenge.functionName} : null;`,
    ) as unknown as (
      w: undefined,
      d: undefined,
      g: undefined,
      l: undefined,
      f: undefined,
    ) => ((...args: unknown[]) => unknown) | null;
    const compiled = factory(
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    );
    if (!compiled) {
      return {
        passed: false,
        results: [],
        error: `Expected a function named "${challenge.functionName}".`,
        durationMs: performance.now() - started,
      };
    }
    userFn = compiled;
  } catch (err) {
    return {
      passed: false,
      results: [],
      error: err instanceof Error ? err.message : String(err),
      durationMs: performance.now() - started,
    };
  }

  const results: ChallengeCaseResult[] = challenge.tests.map((test) => {
    try {
      const actual = userFn(...cloneArgs(test.args));
      const passed = deepEqual(actual, test.expected);
      return {
        label: test.label,
        passed,
        actual: formatValue(actual),
        expected: formatValue(test.expected),
      };
    } catch (err) {
      return {
        label: test.label,
        passed: false,
        expected: formatValue(test.expected),
        error: err instanceof Error ? err.message : String(err),
      };
    }
  });

  return {
    passed: results.length > 0 && results.every((r) => r.passed),
    results,
    durationMs: performance.now() - started,
  };
}
