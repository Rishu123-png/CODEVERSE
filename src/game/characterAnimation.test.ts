import { expect, it } from 'vitest';
import { gaitFrame, fadeWeight } from './characterAnimation';
it('keeps fractional gait phase across differently sized clips and wraps loops', () => {
  expect(gaitFrame(15, 0, 60, 10, 110)).toBe(35);
  expect(gaitFrame(75, 0, 60, 10, 110)).toBe(35);
  expect(gaitFrame(-45, 0, 60, 10, 110)).toBe(35);
  expect(gaitFrame(NaN, 0, 0, 10, 110)).toBe(10);
});
it('uses bounded smooth crossfade endpoints', () => {
  expect(fadeWeight(-1)).toBe(0);
  expect(fadeWeight(0)).toBe(0);
  expect(fadeWeight(0.08)).toBeCloseTo(0.5);
  expect(fadeWeight(2)).toBe(1);
});
