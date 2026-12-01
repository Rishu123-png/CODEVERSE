export const PLAYER_IDENTITY_KEY = 'codeverse:player-identity:v1';
export const DEFAULT_PLAYER_IDENTITY = {
  version: 1 as const,
  entityId: 'player:local' as const,
  name: 'Explorer',
};
export type PlayerIdentity = typeof DEFAULT_PLAYER_IDENTITY;
export function playerName(value: unknown): string {
  if (typeof value !== 'string') return 'Explorer';
  const name = value
    .normalize('NFKC')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return [...name].slice(0, 32).join('') || 'Explorer';
}
export function readPlayerIdentity(): PlayerIdentity {
  try {
    const value = JSON.parse(
      localStorage.getItem(PLAYER_IDENTITY_KEY) ?? 'null',
    );
    return value?.version === 1
      ? { ...DEFAULT_PLAYER_IDENTITY, name: playerName(value.name) }
      : { ...DEFAULT_PLAYER_IDENTITY };
  } catch {
    return { ...DEFAULT_PLAYER_IDENTITY };
  }
}
export function savePlayerIdentity(name: string): boolean {
  try {
    localStorage.setItem(
      PLAYER_IDENTITY_KEY,
      JSON.stringify({ ...DEFAULT_PLAYER_IDENTITY, name: playerName(name) }),
    );
    return true;
  } catch {
    return false;
  }
}
