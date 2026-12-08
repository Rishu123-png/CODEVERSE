export const INITIAL_GAME_HOUR = 16.5;
export const SECONDS_PER_GAME_HOUR = 90;

export function gameHour(clockSeconds: number, offsetHours = 0): number {
  const raw =
    INITIAL_GAME_HOUR + clockSeconds / SECONDS_PER_GAME_HOUR + offsetHours;
  return ((raw % 24) + 24) % 24;
}

export function formatClock(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function dayPhaseLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 7.5) return 'Dawn';
  if (h >= 7.5 && h < 16.5) return 'Daylight';
  if (h >= 16.5 && h < 19.75) return 'Vice Sunset';
  if (h >= 19.75 && h < 22) return 'Dusk Neon';
  return 'Midnight';
}

export function daylightAt(hour: number) {
  const h = ((hour % 24) + 24) % 24;
  const height = Math.sin(((h - 6) / 12) * Math.PI);
  const daylight = Math.max(0, Math.min(1, height * 1.5));
  const warmth = Math.max(0, 1 - Math.abs(height) * 3);
  return {
    daylight,
    warmth,
    sun: 0.04 + daylight * 1.61,
    ambient: 0.19 + daylight * 0.29,
    night: 1 - daylight,
    angle: ((h - 6) / 12) * Math.PI,
  };
}

export interface ViceAtmosphere {
  daylight: number;
  warmth: number;
  night: number;
  neonGlow: number;
  sunIntensity: number;
  ambientIntensity: number;
  environmentIntensity: number;
  skyReflectionLevel: number;
  sunColor: [number, number, number];
  fogColor: [number, number, number];
  clearColor: [number, number, number];
  skyGroundColor: [number, number, number];
}

/** GTA 6 / Vice-inspired color grading across Dawn, Tropical Noon, Magenta-Gold Sunset, and Neon Night. */
export function viceAtmosphereAt(
  hour: number,
  rainIntensity = 0,
  fogBoost = 0,
): ViceAtmosphere {
  const base = daylightAt(hour);
  const stormMute = 1 - rainIntensity * 0.45;
  const sunset = base.warmth * (1 - rainIntensity * 0.35);
  const neonGlow = Math.max(
    0,
    Math.min(1, base.night * 1.15 + rainIntensity * 0.25),
  );

  const fogR =
    (0.08 + base.daylight * 0.46 + sunset * 0.28) * (1 - rainIntensity * 0.32) +
    fogBoost * 0.08;
  const fogG =
    (0.11 + base.daylight * 0.56 + sunset * 0.09) * (1 - rainIntensity * 0.25) +
    fogBoost * 0.08;
  const fogB =
    (0.2 + base.daylight * 0.58 + sunset * 0.14) * (1 - rainIntensity * 0.12) +
    fogBoost * 0.1;

  return {
    daylight: base.daylight,
    warmth: base.warmth,
    night: base.night,
    neonGlow,
    sunIntensity: base.sun * stormMute,
    ambientIntensity:
      base.ambient * (1 - rainIntensity * 0.15) + base.night * 0.06,
    environmentIntensity:
      (0.14 + base.daylight * 0.7) * (1 - rainIntensity * 0.22),
    skyReflectionLevel:
      (0.18 + base.daylight * 0.82) * (1 - rainIntensity * 0.28),
    sunColor: [
      1,
      Math.max(0.45, 0.94 - sunset * 0.32),
      Math.max(0.32, 0.86 - sunset * 0.44),
    ],
    fogColor: [Math.min(1, fogR), Math.min(1, fogG), Math.min(1, fogB)],
    clearColor: [
      Math.min(1, fogR * 0.92),
      Math.min(1, fogG * 0.92),
      Math.min(1, fogB * 1.02),
    ],
    skyGroundColor: [
      0.14 + base.daylight * 0.09 + neonGlow * 0.06,
      0.16 + base.daylight * 0.09 + neonGlow * 0.04,
      0.22 + base.daylight * 0.06 + neonGlow * 0.1,
    ],
  };
}
