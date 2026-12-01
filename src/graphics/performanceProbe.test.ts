import { expect, it } from 'vitest';
import { frameSummary } from './performanceProbe';
it('computes rendered FPS and percentile frame time without using smoothed engine FPS', () => {
  const s = frameSummary([...Array<number>(99).fill(10), 100])!;
  expect(s.frames).toBe(100);
  expect(s.averageFps).toBeCloseTo(1000 / 10.9);
  expect(s.onePercentLowFps).toBe(10);
  expect(s.p99Ms).toBe(10);
  expect(s.worstMs).toBe(100);
});
it('rejects absent, nonpositive and nonfinite samples', () => {
  expect(frameSummary([])).toBeNull();
  expect(frameSummary([0, -1, NaN, Infinity])).toBeNull();
  expect(frameSummary([20, 0, NaN])?.averageFps).toBe(50);
});

it('is opt-in and retires its session-owned observer, visibility listener and API', async () => {
  const { vi } = await import('vitest');
  const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine');
  const { Scene } = await import('@babylonjs/core/scene');
  const { installPerformanceProbe } = await import('./performanceProbe');
  const e = new NullEngine(),
    s = new Scene(e);
  const listeners = new Set<unknown>();
  vi.stubGlobal('window', { removeEventListener() {} });
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('document', {
    hidden: false,
    addEventListener: (_: string, fn: unknown) => listeners.add(fn),
    removeEventListener: (_: string, fn: unknown) => listeners.delete(fn),
  });
  try {
    const before = s.onAfterRenderObservable.observers.length;
    installPerformanceProbe(s)();
    expect(window.__CODEVERSE_PERF__).toBeUndefined();
    expect(s.onAfterRenderObservable.observers.length).toBe(before);
    vi.stubGlobal('location', { search: '?performance=1' });
    const retire = installPerformanceProbe(s);
    const api = window.__CODEVERSE_PERF__!;
    api.start('unit lifecycle, not an FPS test');
    s.onAfterRenderObservable.notifyObservers(s);
    expect(api.stop()).toMatchObject({
      label: 'unit lifecycle, not an FPS test',
      invalidHiddenTab: false,
    });
    retire();
    expect(window.__CODEVERSE_PERF__).toBeUndefined();
    expect(listeners.size).toBe(0);
    // Babylon removes observable entries lazily; no live callback remains.
    expect(
      s.onAfterRenderObservable.observers.filter((o) => !o._willBeUnregistered)
        .length,
    ).toBe(before);
  } finally {
    vi.unstubAllGlobals();
    s.dispose();
    e.dispose();
  }
});
