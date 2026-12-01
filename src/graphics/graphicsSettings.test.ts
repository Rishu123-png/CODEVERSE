import { expect, it } from 'vitest';
import { exposureSetting } from './graphicsSettings';
it('rejects broken saved settings and clamps finite exposure consistently', () => {
  for (const bad of [null, '', 'bad', 'Infinity', NaN, Infinity, {}])
    expect(exposureSetting(bad)).toBe(1.05);
  expect(exposureSetting('1.15')).toBe(1.15);
  expect(exposureSetting(999)).toBe(1.3);
  expect(exposureSetting('-4')).toBe(0.75);
});
