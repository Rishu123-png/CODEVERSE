import { describe, expect, it, vi, afterEach } from 'vitest';
import { residentState, ResidentConversations } from './residentMind';
import {
  checkpointSpawn,
  readCheckpoint,
  saveCheckpoint,
  validateCheckpoint,
  CHECKPOINT_KEY,
} from './explorationSave';
import { daylightAt } from './dayCycle';
import {
  COASTLINE,
  coastlineSample,
  COAST_SEGMENTS,
  insideCity,
  MAPPED_WATER,
} from './worldGeography';
import { WORLD_BOUNDS } from './cityLayout';
import { stepWalker, type Walker } from './citySimulation';
import { isBlocked } from './movement';
afterEach(() => vi.unstubAllGlobals());
describe('resident priority and real conversation lifecycle', () => {
  const c = {
    distance: 5,
    moving: true,
    seated: false,
    social: false,
    signal: false,
    danger: false,
    conversation: false,
    playerNear: false,
  };
  it('arbitrates danger above conversation and seating, and signals above social intent', () => {
    expect(
      residentState({ ...c, danger: true, conversation: true, seated: true }),
    ).toBe('evading');
    expect(residentState({ ...c, conversation: true })).toBe('conversing');
    expect(residentState({ ...c, signal: true, social: true })).toBe('waiting');
    expect(residentState({ ...c, distance: 200 })).toBe('dormant');
  });
  it('creates a single identified session and directions to an actual parcel; ends cleanly', () => {
    const talks = new ResidentConversations();
    expect(talks.begin(2, 'commute', { x: 0, z: 18 })).toBe(true);
    expect(talks.begin(3, 'park', { x: 0, z: 18 })).toBe(false);
    expect(talks.current?.role).toBe('Commuter');
    talks.directions({ x: 0, z: 18 });
    expect(talks.current?.stage).toBe('directions');
    expect(talks.current?.destination?.label).toBeTruthy();
    talks.end();
    expect(talks.current).toBeNull();
    expect(talks.begin(3, 'park', { x: 0, z: 18 })).toBe(true);
  });
});
describe('safe optional exploration checkpoints', () => {
  it('rejects corruption, nonfinite positions and geometry interiors', () => {
    for (const v of [
      null,
      {},
      { version: 1, x: NaN, z: 18, heading: 0, savedAt: 1 },
      { version: 1, x: 9999, z: 18, heading: 0, savedAt: 1 },
    ])
      expect(validateCheckpoint(v)).toBeNull();
    expect(
      validateCheckpoint({ version: 1, x: 0, z: 18, heading: 99, savedAt: 1 })
        ?.heading,
    ).toBeLessThanOrEqual(Math.PI);
  });
  it('recovers to the known spawn if a restored point is newly occupied', () => {
    const v = validateCheckpoint({
      version: 1,
      x: 29,
      z: 68,
      heading: 0,
      savedAt: 1,
    });
    expect(v).not.toBeNull();
    expect(checkpointSpawn(v, () => true)).toMatchObject({ x: 0, z: 18 });
    expect(checkpointSpawn(v, () => false)).toEqual(v);
  });
  it('handles unavailable or corrupt storage without disabling gameplay', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => '{bad',
      setItem: () => {
        throw Error('quota');
      },
    });
    expect(readCheckpoint()).toBeNull();
    expect(saveCheckpoint(0, 18, 0)).toBe(false);
  });
  it('roundtrips only validated on-foot coordinates', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k),
      setItem: (k: string, v: string) => store.set(k, v),
    });
    expect(saveCheckpoint(29, 68, 0)).toBe(true);
    expect(store.has(CHECKPOINT_KEY)).toBe(true);
    expect(readCheckpoint()).toMatchObject({ x: 29, z: 68 });
  });
});
describe('connected-world lighting and geography contracts', () => {
  it('changes actual light factors with the same time used by population schedules', () => {
    expect(daylightAt(12).sun).toBeGreaterThan(daylightAt(0).sun * 10);
    expect(daylightAt(12)).toEqual(daylightAt(36));
    expect(daylightAt(18).warmth).toBeGreaterThan(daylightAt(12).warmth);
    expect(daylightAt(3).night).toBe(1);
  });
  it('keeps every coast outside the existing physical bounds and maps real water basins', () => {
    expect(COASTLINE).toHaveLength(COAST_SEGMENTS);
    for (let i = 0; i < COAST_SEGMENTS; i++) {
      const { inner, outer } = coastlineSample(i);
      expect(Math.hypot(inner.x - outer.x, inner.z - outer.z)).toBeGreaterThan(
        12,
      );
      expect(insideCity(outer)).toBe(false);
      expect(inner.x).toBeLessThanOrEqual(WORLD_BOUNDS.maxX + 0.001);
    }
    expect(MAPPED_WATER.find((p) => p.x === 67)?.z).toBe(177);
    expect(insideCity({ x: NaN, z: 0 })).toBe(false);
  });
});
describe('bounded walker recovery', () => {
  it('holds safely for missing routes or invalid delta and repairs invalid goals', () => {
    const w: Walker = {
      x: 0,
      z: 28,
      yaw: 0,
      goal: 99,
      wait: 0,
      blocked: 0,
      speed: 0,
    };
    stepWalker(w, [], 1, []);
    expect(w.x).toBe(0);
    stepWalker(w, [{ x: 10, z: 28 }], NaN, []);
    expect(w.x).toBe(0);
    stepWalker(w, [{ x: 10, z: 28 }], 0.05, []);
    expect(w.goal).toBe(0);
    expect(w.speed).toBeGreaterThan(0);
  });
  it('takes a real collision-safe lateral route around a temporary pedestrian obstruction', () => {
    const w: Walker = {
      x: 0,
      z: 28,
      yaw: 0,
      goal: 0,
      wait: 0,
      blocked: 0,
      speed: 0,
    };
    let deviated = false;
    for (let i = 0; i < 240; i++) {
      stepWalker(
        w,
        [
          { x: 8, z: 28 },
          { x: 0, z: 28 },
        ],
        0.05,
        [{ x: 2, z: 28, radius: 0.45 }],
      );
      deviated ||= Math.abs(w.z - 28) > 0.1;
      expect(isBlocked(w.x, w.z)).toBe(false);
      expect(Math.hypot(w.x - 2, w.z - 28)).toBeGreaterThanOrEqual(0.7 - 1e-6);
    }
    expect(deviated).toBe(true);
    expect(w.x).toBeGreaterThan(3);
  });
});
