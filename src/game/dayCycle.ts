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
