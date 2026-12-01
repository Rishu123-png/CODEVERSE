import type { Scene } from '@babylonjs/core/scene';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';

/** Real rendered-frame intervals, not the engine's smoothed FPS estimate.
 * 1% low is the reciprocal mean of the slowest ceil(1%) frame times. */
export function frameSummary(intervals: number[]) {
  const sorted = intervals
    .filter((v) => Number.isFinite(v) && v > 0)
    .sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mean = (values: number[]) =>
    values.reduce((a, b) => a + b, 0) / values.length;
  return {
    frames: sorted.length,
    averageFps: 1000 / mean(sorted),
    onePercentLowFps:
      1000 / mean(sorted.slice(-Math.max(1, Math.ceil(sorted.length * 0.01)))),
    medianMs: sorted[Math.floor((sorted.length - 1) * 0.5)],
    p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1],
    p99Ms: sorted[Math.ceil(sorted.length * 0.99) - 1],
    worstMs: sorted.at(-1),
  };
}

/** Explicit diagnostic opt-in only. Never changes rendering, timing, resolution,
 * simulation or NPC count. No GPU timing is inferred from these CPU counters. */
export function installPerformanceProbe(scene: Scene) {
  if (!new URLSearchParams(location.search).has('performance')) return () => {};
  const instrument = new SceneInstrumentation(scene);
  instrument.captureActiveMeshesEvaluationTime = true;
  instrument.captureRenderTime = true;
  instrument.captureAnimationsTime = true;
  instrument.captureRenderTargetsRenderTime = true;
  let active = false,
    label = '',
    started = 0,
    last: number | undefined;
  let hidden = false;
  const intervals: number[] = [],
    samples: object[] = [];
  let frame = 0;
  const observer = scene.onAfterRenderObservable.add(() => {
    if (!active) return;
    const now = performance.now();
    if (last !== undefined && intervals.length < 120000)
      intervals.push(now - last);
    last = now;
    if (++frame % 60 === 0 && samples.length < 2000) {
      const game = window.__CODEVERSE__;
      samples.push({
        seconds: (now - started) / 1000,
        activeMeshEvaluationCpuMs:
          instrument.activeMeshesEvaluationTimeCounter.current,
        renderCpuMs: instrument.renderTimeCounter.current,
        animationCpuMs: instrument.animationsTimeCounter.current,
        renderTargetsCpuMs: instrument.renderTargetsRenderTimeCounter.current,
        drawCalls: instrument.drawCallsCounter.current,
        activeMeshes: scene.getActiveMeshes().length,
        meshes: scene.meshes.length,
        materials: scene.materials.length,
        textures: scene.textures.length,
        skeletons: scene.skeletons.length,
        population: game?.city.pedestrians.length,
        driving: game?.driving,
        paused: game?.paused,
        heap: (
          performance as Performance & { memory?: { usedJSHeapSize: number } }
        ).memory?.usedJSHeapSize,
      });
    }
  });
  const visibility = () => {
    if (active && document.hidden) hidden = true;
  };
  document.addEventListener('visibilitychange', visibility);
  const api = {
    start(sceneLabel: string) {
      label = sceneLabel;
      started = performance.now();
      last = undefined;
      frame = 0;
      intervals.length = samples.length = 0;
      hidden = document.hidden;
      active = true;
    },
    stop() {
      active = false;
      const engine = scene.getEngine();
      return {
        label,
        userAgent: navigator.userAgent,
        engine: engine.getClassName(),
        gpu:
          (engine as unknown as { getGlInfo?: () => unknown }).getGlInfo?.() ??
          'WebGPU: record adapter from browser diagnostics',
        resolution: {
          width: engine.getRenderWidth(),
          height: engine.getRenderHeight(),
        },
        wallSeconds: (performance.now() - started) / 1000,
        invalidHiddenTab: hidden,
        capped: intervals.length >= 120000,
        summary: frameSummary(intervals),
        frameIntervalsMs: [...intervals],
        samples: [...samples],
        limitations:
          'CPU counters overlap; they are not GPU timers. Heap is Chromium JS heap, not VRAM. Hidden-tab runs are invalid. Software renderers are not hardware performance results.',
      };
    },
  };
  window.__CODEVERSE_PERF__ = api;
  return () => {
    active = false;
    scene.onAfterRenderObservable.remove(observer);
    instrument.dispose();
    document.removeEventListener('visibilitychange', visibility);
    if (window.__CODEVERSE_PERF__ === api) delete window.__CODEVERSE_PERF__;
  };
}
declare global {
  interface Window {
    __CODEVERSE_PERF__?: {
      start(label: string): void;
      stop(): object;
    };
  }
}
