/** Complete Rocketbox outfits plus bounded, body-specific fitted garment modules.
 * Unverified body combinations are normalized out, never silently cross-fitted. */
export const CHARACTER_OUTFITS = [
  {
    id: 'male-default',
    character: 'male',
    name: 'City casual',
    detail: 'Dark jacket · trousers · trainers',
    source: 'hero',
    triangles: 8684,
  },
  {
    id: 'male-summer',
    character: 'male',
    name: 'Summer layers',
    detail: 'Complete casual outfit · included footwear',
    source: 'adult01',
    triangles: 7440,
  },
  {
    id: 'female-default',
    character: 'female',
    name: 'Belted city jacket',
    detail: 'Jacket · trousers · boots',
    source: 'adult07',
    triangles: 8308,
  },
  {
    id: 'female-office',
    character: 'female',
    name: 'Office tailoring',
    detail: 'Complete tailored outfit · included footwear',
    source: 'adult04',
    triangles: 9284,
  },
] as const;
export type OutfitId = (typeof CHARACTER_OUTFITS)[number]['id'];
export type CharacterId = 'male' | 'female';
export interface CharacterAppearance {
  outfit: OutfitId;
  cap: boolean;
  upper?: 'utility-vest';
  lower?: 'cargo';
  shoes?: 'chelsea';
  glasses?: boolean;
}
export const DEFAULT_APPEARANCE: CharacterAppearance = {
  outfit: 'male-default',
  cap: false,
};
export const APPEARANCE_KEY = 'codeverse:character:v1';
export function validateAppearance(value: unknown): CharacterAppearance {
  if (!value || typeof value !== 'object') return { ...DEFAULT_APPEARANCE };
  const v = value as Record<string, unknown>;
  const fitted = v.outfit === 'male-default' || v.outfit === 'female-default';
  return {
    outfit: CHARACTER_OUTFITS.some((o) => o.id === v.outfit)
      ? (v.outfit as OutfitId)
      : DEFAULT_APPEARANCE.outfit,
    cap: v.cap === true,
    ...(fitted && v.upper === 'utility-vest'
      ? { upper: 'utility-vest' as const }
      : {}),
    ...(fitted && v.lower === 'cargo' ? { lower: 'cargo' as const } : {}),
    ...(fitted &&
    v.shoes === 'chelsea' &&
    (v.outfit === 'male-default' || v.lower === 'cargo')
      ? { shoes: 'chelsea' as const }
      : {}),
    ...(fitted && v.glasses === true ? { glasses: true } : {}),
  };
}
export function readAppearance(): CharacterAppearance {
  try {
    return validateAppearance(
      JSON.parse(localStorage.getItem(APPEARANCE_KEY) || 'null'),
    );
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}
export function saveAppearance(value: CharacterAppearance): boolean {
  try {
    localStorage.setItem(
      APPEARANCE_KEY,
      JSON.stringify(validateAppearance(value)),
    );
    return true;
  } catch {
    return false;
  }
}
export function hasSavedAppearance() {
  try {
    return !!localStorage.getItem(APPEARANCE_KEY);
  } catch {
    return false;
  }
}
export interface CharacterCommand {
  kind: 'open' | 'preview' | 'apply' | 'close' | 'rotate';
  appearance?: CharacterAppearance;
  rotation?: number;
  requestId: number;
}
export interface CharacterReply {
  requestId: number;
  ok: boolean;
  message?: string;
  appearance?: CharacterAppearance;
}
export function characterCommand(command: CharacterCommand) {
  window.dispatchEvent(
    new CustomEvent('codeverse:character', { detail: command }),
  );
}
