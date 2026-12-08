export type WeatherKind =
  'clear' | 'golden-mist' | 'tropical-storm' | 'neon-rain';

export const WEATHER_CYCLE: readonly WeatherKind[] = [
  'clear',
  'golden-mist',
  'tropical-storm',
  'neon-rain',
];

export const WEATHER_LABELS: Record<WeatherKind, string> = {
  clear: 'Clear Skies',
  'golden-mist': 'Coastal Mist',
  'tropical-storm': 'Leonida Storm',
  'neon-rain': 'Neon Rain',
};

export interface WeatherState {
  kind: WeatherKind;
  label: string;
  rainIntensity: number;
  wetness: number;
  roadGrip: number;
  fogDensity: number;
  lightningFlash: number;
  windStrength: number;
}

/** Dynamic Leonida weather controller: rain buildup, wet road grip, storm lightning & mist. */
export class WeatherSystem {
  kind: WeatherKind = 'clear';
  rainIntensity = 0;
  wetness = 0;
  lightningFlash = 0;
  private lightningTimer = 7;
  private autoTimer = 0;
  autoCycle = true;

  setKind(kind: WeatherKind, manual = false) {
    this.kind = kind;
    if (manual) this.autoCycle = false;
  }

  cycle(): WeatherKind {
    const idx = WEATHER_CYCLE.indexOf(this.kind);
    const next = WEATHER_CYCLE[(idx + 1) % WEATHER_CYCLE.length];
    this.setKind(next, true);
    return next;
  }

  step(dt: number): { thunder: boolean } {
    const elapsed = Math.max(0, Math.min(dt, 0.2));
    if (this.autoCycle) {
      this.autoTimer += elapsed;
      if (this.autoTimer > 110) {
        this.autoTimer = 0;
        const idx = WEATHER_CYCLE.indexOf(this.kind);
        this.kind = WEATHER_CYCLE[(idx + 1) % WEATHER_CYCLE.length];
      }
    }

    const targetRain =
      this.kind === 'tropical-storm' ? 1 : this.kind === 'neon-rain' ? 0.65 : 0;
    this.rainIntensity +=
      (targetRain - this.rainIntensity) * (1 - Math.exp(-elapsed * 0.8));
    if (Math.abs(targetRain - this.rainIntensity) < 0.005)
      this.rainIntensity = targetRain;

    const targetWet =
      this.rainIntensity > 0.1 ? Math.min(1, this.rainIntensity * 1.15) : 0;
    const wetRate = targetWet > this.wetness ? 0.25 : 0.05;
    this.wetness +=
      (targetWet - this.wetness) * (1 - Math.exp(-elapsed * wetRate));

    let thunder = false;
    this.lightningFlash = Math.max(0, this.lightningFlash - elapsed * 3.8);
    if (this.kind === 'tropical-storm' && this.rainIntensity > 0.5) {
      this.lightningTimer -= elapsed;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1;
        this.lightningTimer =
          6 + (Math.sin(performance.now() * 0.013) + 1) * 4.5;
        thunder = true;
      }
    }

    return { thunder };
  }

  snapshot(): WeatherState {
    const fogDensity =
      this.kind === 'golden-mist'
        ? 0.0022
        : this.kind === 'tropical-storm'
          ? 0.0028
          : this.kind === 'neon-rain'
            ? 0.0017
            : 0.0011;
    const windStrength =
      this.kind === 'tropical-storm'
        ? 1
        : this.kind === 'neon-rain'
          ? 0.45
          : 0.15;
    return {
      kind: this.kind,
      label: WEATHER_LABELS[this.kind],
      rainIntensity: this.rainIntensity,
      wetness: this.wetness,
      roadGrip: 1 - this.wetness * 0.18,
      fogDensity,
      lightningFlash: this.lightningFlash,
      windStrength,
    };
  }
}
