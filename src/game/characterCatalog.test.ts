import { afterEach, expect, it, vi } from 'vitest';
import {
  APPEARANCE_KEY,
  CHARACTER_OUTFITS,
  DEFAULT_APPEARANCE,
  readAppearance,
  saveAppearance,
  validateAppearance,
} from './characterCatalog';
afterEach(() => vi.unstubAllGlobals());
it('only admits catalog outfits and strict accessory flags', () => {
  for (const value of [
    null,
    {},
    'female',
    { outfit: 'unverified-drive-model', cap: 'true' },
  ])
    expect(validateAppearance(value)).toEqual(DEFAULT_APPEARANCE);
  expect(
    validateAppearance({ outfit: 'female-default', cap: true, unknown: 123 }),
  ).toEqual({ outfit: 'female-default', cap: true });
  expect(new Set(CHARACTER_OUTFITS.map((o) => o.id)).size).toBe(
    CHARACTER_OUTFITS.length,
  );
  expect(new Set(CHARACTER_OUTFITS.map((o) => o.character))).toEqual(
    new Set(['male', 'female']),
  );
});
it('round-trips outfits and survives malformed/blocked storage', () => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k),
    setItem: (k: string, v: string) => data.set(k, v),
  });
  expect(saveAppearance({ outfit: 'female-office', cap: true })).toBe(true);
  expect(readAppearance()).toEqual({ outfit: 'female-office', cap: true });
  data.set(APPEARANCE_KEY, 'broken json');
  expect(readAppearance()).toEqual(DEFAULT_APPEARANCE);
  vi.stubGlobal('localStorage', {
    getItem: () => {
      throw Error('Blocked');
    },
    setItem: () => {
      throw Error('Blocked');
    },
  });
  expect(readAppearance()).toEqual(DEFAULT_APPEARANCE);
  expect(saveAppearance(DEFAULT_APPEARANCE)).toBe(false);
});

it('only preserves body-specific fitted combinations, including female shoe coverage', () => {
  const fitted = {
    outfit: 'female-default',
    cap: true,
    upper: 'utility-vest',
    lower: 'cargo',
    shoes: 'chelsea',
    glasses: true,
  };
  expect(validateAppearance(fitted)).toEqual(fitted);
  expect(validateAppearance({ ...fitted, outfit: 'female-office' })).toEqual({
    outfit: 'female-office',
    cap: true,
  });
  expect(
    validateAppearance({ ...fitted, lower: undefined }).shoes,
  ).toBeUndefined();
  expect(
    validateAppearance({ ...fitted, outfit: 'male-default', lower: undefined })
      .shoes,
  ).toBe('chelsea');
  expect(
    validateAppearance({ ...fitted, upper: 'unrigged-shirt' }).upper,
  ).toBeUndefined();
});
