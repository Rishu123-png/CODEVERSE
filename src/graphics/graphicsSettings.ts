export type QualityPreset = 'auto' | 'performance' | 'balanced' | 'high';
export type ResolvedQualityTier = 'performance' | 'balanced' | 'high';

export interface QualityProfile {
  tier: ResolvedQualityTier;
  hardwareScalingLevel: number;
  ssao: 'off' | 'low' | 'medium';
  shadows: boolean;
  glow: boolean;
  spotLights: boolean;
  rainCap: number;
  npcCap: number;
}

export const QUALITY_PROFILES: Record<ResolvedQualityTier, QualityProfile> = {
  performance: {
    tier: 'performance',
    hardwareScalingLevel: 1.35,
    ssao: 'off',
    shadows: false,
    glow: false,
    spotLights: false,
    rainCap: 160,
    npcCap: 14,
  },
  balanced: {
    tier: 'balanced',
    hardwareScalingLevel: 1.0,
    ssao: 'off',
    shadows: true,
    glow: false,
    spotLights: true,
    rainCap: 260,
    npcCap: 22,
  },
  high: {
    tier: 'high',
    hardwareScalingLevel: 1.0,
    ssao: 'medium',
    shadows: true,
    glow: true,
    spotLights: true,
    rainCap: 420,
    npcCap: 32,
  },
};

export function qualitySetting(raw: unknown): QualityPreset {
  if (
    raw === 'auto' ||
    raw === 'performance' ||
    raw === 'balanced' ||
    raw === 'high'
  ) {
    return raw;
  }
  return 'auto';
}

export function resolveQualityProfile(
  preset: QualityPreset,
  autoTier: ResolvedQualityTier = 'balanced',
): QualityProfile {
  return QUALITY_PROFILES[preset === 'auto' ? autoTier : preset];
}

/** Optional storage must never place invalid numbers in renderer/UI settings. */
export function exposureSetting(raw: unknown) {
  if (
    raw === null ||
    raw === '' ||
    (typeof raw !== 'string' && typeof raw !== 'number')
  )
    return 1.05;
  const value = Number(raw);
  return Number.isFinite(value) ? Math.max(0.75, Math.min(1.3, value)) : 1.05;
}
