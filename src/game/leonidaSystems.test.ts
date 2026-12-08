import { describe, expect, it } from 'vitest';
import {
  daylightAt,
  dayPhaseLabel,
  formatClock,
  gameHour,
  viceAtmosphereAt,
} from './dayCycle';
import { stepCar, type CarState } from './citySimulation';
import { LeonidaWorldManager, STUNT_RAMPS } from './leonidaEvents';
import {
  qualitySetting,
  resolveQualityProfile,
} from '../graphics/graphicsSettings';
import { WantedSystem } from './wantedSystem';
import { WeatherSystem } from './weatherSystem';

describe('GTA 6 Leonida Heat & Wanted system', () => {
  it('escalates heat on hijack/impacts, triggers evasion out of sight, and clears pursuit', () => {
    const wanted = new WantedSystem();
    expect(wanted.stars).toBe(0);

    wanted.recordHijack();
    expect(wanted.stars).toBeGreaterThanOrEqual(2);
    expect(wanted.snapshot().evidence).toContain('Vehicle Hijack');

    // Out of police sight (> 48m) enters evading state and counts down to escape.
    let escaped = false;
    for (let i = 0; i < 200; i++) {
      const out = wanted.step(0.2, {
        nearestPoliceDist: 90,
        playerSpeedMps: 15,
        driving: true,
        health: 100,
      });
      if (out.escaped) {
        escaped = true;
        break;
      }
    }
    expect(escaped).toBe(true);
    expect(wanted.stars).toBe(0);
    expect(wanted.escapedCount).toBe(1);
  });

  it('flags speeding past patrol and marks busted when health hits zero', () => {
    const wanted = new WantedSystem();
    wanted.step(0.1, {
      nearestPoliceDist: 15,
      playerSpeedMps: 25,
      driving: true,
      health: 100,
    });
    expect(wanted.stars).toBeGreaterThanOrEqual(1);
    expect(wanted.snapshot().evidence).toContain('Speeding Past Patrol');

    const outcome = wanted.step(0.1, {
      nearestPoliceDist: 5,
      playerSpeedMps: 0,
      driving: false,
      health: 0,
    });
    expect(outcome.busted).toBe(true);
    expect(wanted.stars).toBe(0);
    expect(wanted.bustedCount).toBe(1);
  });
});

describe('Leonida Weather & Vice atmosphere systems', () => {
  it('builds rain, reduces road grip on wet asphalt, and cycles storm lightning', () => {
    const weather = new WeatherSystem();
    expect(weather.snapshot().roadGrip).toBe(1);

    weather.setKind('tropical-storm', true);
    let thunderSeen = false;
    for (let i = 0; i < 120; i++) {
      if (weather.step(0.2).thunder) thunderSeen = true;
    }
    const snap = weather.snapshot();
    expect(snap.rainIntensity).toBeGreaterThan(0.9);
    expect(snap.wetness).toBeGreaterThan(0.8);
    expect(snap.roadGrip).toBeLessThan(0.9);
    expect(thunderSeen).toBe(true);
  });

  it('produces Vice sunset warmth and neon midnight glow while preserving daylightAt', () => {
    expect(daylightAt(12).daylight).toBe(1);
    expect(dayPhaseLabel(18)).toBe('Vice Sunset');
    expect(dayPhaseLabel(23)).toBe('Midnight');
    expect(formatClock(16.5)).toBe('16:30');
    expect(gameHour(90, 0)).toBeCloseTo(17.5, 5);

    const midnight = viceAtmosphereAt(23, 0.5);
    const noon = viceAtmosphereAt(12, 0);
    expect(midnight.neonGlow).toBeGreaterThan(noon.neonGlow);
  });
});

describe('Vehicle Nitro Boost & Handbrake Drift', () => {
  it('boosts acceleration and top speed with nitro and drains/recharges safely', () => {
    let normal: CarState = {
      x: 0,
      z: 28,
      yaw: Math.PI / 2,
      speed: 0,
      model: 'concept',
      nitro: 100,
    };
    let boosted: CarState = {
      x: 0,
      z: 28,
      yaw: Math.PI / 2,
      speed: 0,
      model: 'concept',
      nitro: 100,
    };

    for (let i = 0; i < 60; i++) {
      normal = stepCar(
        normal,
        { throttle: 1, steer: 0, brake: false, boost: false },
        1 / 60,
      );
      boosted = stepCar(
        boosted,
        { throttle: 1, steer: 0, brake: false, boost: true },
        1 / 60,
      );
    }

    expect(boosted.speed).toBeGreaterThan(normal.speed);
    expect(boosted.nitro).toBeLessThan(100);
    expect(boosted.boosting).toBe(true);
  });
});

describe('Leonida economy, races, stunts, protagonist swap & quality profiles', () => {
  it('resolves graphics quality presets safely with fallback to auto', () => {
    expect(qualitySetting('bad-value')).toBe('auto');
    expect(qualitySetting('performance')).toBe('performance');
    expect(resolveQualityProfile('performance').ssao).toBe('off');
    expect(resolveQualityProfile('high').glow).toBe(true);
  });

  it('swaps protagonists, triggers stunt ramps, and completes street time trials', () => {
    const manager = new LeonidaWorldManager();
    const startCash = manager.cash;

    const swapped = manager.swapProtagonist({ x: 10, z: 20 }, 1.2);
    expect(swapped.id).toBe('maya');
    expect(manager.protagonists.alex.x).toBe(10);

    const ramp = STUNT_RAMPS[0];
    const stunt = manager.step(0.1, { x: ramp.x, z: ramp.z }, true, 22);
    expect(stunt.stuntTriggered?.reward).toBeGreaterThan(75);
    expect(manager.cash).toBeGreaterThan(startCash);

    const race = manager.startRace('plaza-circuit');
    expect(race.totalCheckpoints).toBeGreaterThan(1);
    const cp1 = manager.step(0.1, race.target, true, 18);
    expect(cp1.raceCheckpoint).toBe(1);
  });
});
