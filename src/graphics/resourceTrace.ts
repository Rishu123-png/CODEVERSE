import type { Scene } from '@babylonjs/core/scene';
import type { AssetContainer } from '@babylonjs/core/assetContainer';

// Investigation only: no strong references to traced resources, no changes to
// quality/timing/ownership. Registration/removal is NOT synonymous with GPU
// allocation/disposal. Constructor stacks and explicit dispose events separate
// new objects, container re-registration, and actual retirement.
const groups = {
  meshes: 'Mesh',
  textures: 'Texture',
  materials: 'Material',
  multiMaterials: 'MultiMaterial',
  geometries: 'Geometry',
  transformNodes: 'TransformNode',
  skeletons: 'Skeleton',
  animationGroups: 'AnimationGroup',
  particleSystems: 'ParticleSystem',
  lights: 'Light',
  cameras: 'Camera',
} as const;
type Kind = keyof typeof groups;
type Resource = {
  name?: string;
  id?: string;
  uniqueId?: number;
  getClassName?: () => string;
  dispose?(...args: unknown[]): unknown;
  onDisposeObservable?: { addOnce: (fn: () => void) => unknown };
};
const traces = new WeakMap<Scene, ReturnType<typeof buildTrace>>();
export function traceAssetContainer(
  scene: Scene,
  c: AssetContainer,
  url: string,
) {
  traces.get(scene)?.container(c, url);
}
function buildTrace(scene: Scene) {
  const started = performance.now();
  let stage = 'scene-create',
    next = 0,
    sequence = 0;
  const ids = new WeakMap<object, number>();
  const owners = new WeakMap<object, string>();
  const stacks = new Map<string, number>();
  const totals: Record<
    string,
    {
      firstSeen: number;
      add: number;
      remove: number;
      dispose: number;
      peakRegistered: number;
    }
  > = {};
  let events: unknown[] = [];
  const restores: (() => void)[] = [];
  const arrays = () => scene as unknown as Record<Kind, Resource[]>;
  const emit = (event: object) =>
    events.push({
      seq: ++sequence,
      ms: performance.now() - started,
      stage,
      ...event,
    });
  const stackId = () => {
    const stack = new Error().stack?.split('\n').slice(3, 12).join('\n') ?? '';
    let id = stacks.get(stack);
    if (id === undefined) {
      id = stacks.size + 1;
      stacks.set(stack, id);
      emit({ op: 'stack', id, stack });
    }
    return id;
  };
  const seen = (r: Resource, kind: string) => {
    let id = ids.get(r);
    if (id !== undefined) return id;
    id = ++next;
    ids.set(r, id);
    const counter = (totals[kind] ??= {
      firstSeen: 0,
      add: 0,
      remove: 0,
      dispose: 0,
      peakRegistered: 0,
    });
    counter.firstSeen++;
    emit({
      op: 'firstSeen',
      id,
      kind,
      name: r.name,
      class: r.getClassName?.(),
      stack: stackId(),
    });
    const retired = () => {
      counter.dispose++;
      emit({ op: 'dispose', id, kind });
    };
    if (r.onDisposeObservable) r.onDisposeObservable.addOnce(retired);
    else if (r.dispose) {
      const original = r.dispose;
      let done = false;
      r.dispose = function (...args: unknown[]) {
        const result = original.apply(this, args);
        if (!done) {
          done = true;
          retired();
        }
        return result;
      };
    }
    return id;
  };
  for (const [kind, suffix] of Object.entries(groups) as [Kind, string][]) {
    totals[kind] = {
      firstSeen: 0,
      add: 0,
      remove: 0,
      dispose: 0,
      peakRegistered: 0,
    };
    const methods = scene as unknown as Record<
      string,
      (...args: unknown[]) => unknown
    >;
    for (const op of ['add', 'remove'] as const) {
      const name =
          kind === 'geometries' && op === 'add' ? 'pushGeometry' : op + suffix,
        original = methods[name];
      if (!original) continue;
      const replacement = function (this: Scene, ...args: unknown[]) {
        const r = args[0] as Resource;
        const id = r && seen(r, kind);
        const result = original.apply(this, args);
        if (id) {
          totals[kind][op]++;
          totals[kind].peakRegistered = Math.max(
            totals[kind].peakRegistered,
            arrays()[kind].length,
          );
          emit({ op, id, kind, registered: arrays()[kind].includes(r) });
        }
        return result;
      };
      methods[name] = replacement;
      restores.push(() => {
        if (methods[name] === replacement) methods[name] = original;
      });
    }
    for (const r of arrays()[kind]) seen(r, kind);
  }
  const describe = (r: Resource, kind: Kind) => {
    const obj = r as Resource & {
      parent?: Resource;
      sourceMesh?: Resource;
      material?: Resource;
      skeleton?: Resource;
      geometry?: Resource;
      url?: string;
      isRenderTarget?: boolean;
      getActiveTextures?: () => Resource[];
      getInternalTexture?: () => {
        uniqueId?: number;
        label?: string;
        _references?: number;
      } | null;
      getDescendants?: () => Resource[];
    };
    const parents: string[] = [];
    let p = obj.parent;
    while (p && parents.length < 12) {
      parents.push(p.name ?? '');
      p = (p as typeof obj).parent;
    }
    const internal = obj.getInternalTexture?.();
    return {
      id: seen(r, kind),
      name: r.name,
      class: r.getClassName?.(),
      owner: owners.get(r),
      sourceOwner: obj.sourceMesh && owners.get(obj.sourceMesh),
      geometryOwner: obj.geometry && owners.get(obj.geometry),
      parents,
      parentId: obj.parent && ids.get(obj.parent),
      sourceMesh: obj.sourceMesh && seen(obj.sourceMesh, 'meshes'),
      material: obj.material && seen(obj.material, 'materials'),
      skeleton: obj.skeleton && seen(obj.skeleton, 'skeletons'),
      geometry: obj.geometry && seen(obj.geometry, 'geometries'),
      url: obj.url,
      renderTarget: obj.isRenderTarget,
      internal: internal && {
        id: internal.uniqueId,
        label: internal.label,
        references: internal._references,
      },
      activeTextures: obj.getActiveTextures?.().map((t) => seen(t, 'textures')),
      npcDescendant: parents.some((n) => /^pedestrian-controller-\d+$/.test(n)),
    };
  };
  const api = {
    stage(label: string) {
      stage = label;
      emit({ op: 'stage', label });
    },
    container(c: AssetContainer, url: string) {
      for (const kind of Object.keys(groups) as Kind[])
        for (const r of (c as unknown as Record<Kind, Resource[]>)[kind] ??
          []) {
          const id = seen(r, kind);
          owners.set(r, url);
          emit({ op: 'owner', id, owner: url });
        }
    },
    snapshot(label: string) {
      return {
        label,
        stage,
        ms: performance.now() - started,
        resources: Object.fromEntries(
          (Object.keys(groups) as Kind[]).map((k) => [
            k,
            arrays()[k].map((r) => describe(r, k)),
          ]),
        ),
        totals: structuredClone(totals),
        game: window.__CODEVERSE__
          ? {
              x: window.__CODEVERSE__.x,
              z: window.__CODEVERSE__.z,
              clock: window.__CODEVERSE__.city.clock,
              population: window.__CODEVERSE__.city.pedestrians.length,
            }
          : undefined,
        boneTextures: scene.meshes.flatMap((m) => {
          const t = m.skeleton?.getTransformMatrixTexture(m);
          return t
            ? [
                {
                  texture: seen(t, 'textures'),
                  mesh: seen(m, 'meshes'),
                  skeleton: seen(m.skeleton!, 'skeletons'),
                  skeletonName: m.skeleton!.name,
                },
              ]
            : [];
        }),
        renderLists: [
          ...new Set([
            ...scene.customRenderTargets,
            ...(scene.reflectionProbes ?? []).map((p) => p.cubeTexture),
          ]),
        ].map((t) => ({
          texture: seen(t, 'textures'),
          name: t.name,
          members: (t.renderList ?? []).map((m) => ({
            id: seen(m, 'meshes'),
            name: m.name,
            disposed: m.isDisposed(),
          })),
        })),
        observers: {
          beforeAnimations: scene.onBeforeAnimationsObservable.observers.length,
          beforeRender: scene.onBeforeRenderObservable.observers.length,
          afterRender: scene.onAfterRenderObservable.observers.length,
          dispose: scene.onDisposeObservable.observers.length,
        },
        engine: {
          internalTextures: scene
            .getEngine()
            .getLoadedTexturesCache()
            .map((t) => ({
              id: t.uniqueId,
              label: t.label,
              references: t._references,
            })),
        },
      };
    },
    drain() {
      const out = events;
      events = [];
      return out;
    },
    stop() {
      restores.splice(0).forEach((f) => f());
      traces.delete(scene);
    },
  };
  return api;
}
export function installResourceTrace(scene: Scene) {
  const trace = buildTrace(scene);
  traces.set(scene, trace);
  window.__RESOURCE_TRACE__ = trace;
  scene.onDisposeObservable.addOnce(() => {
    trace.stage('scene-disposed');
    trace.stop();
    if (window.__RESOURCE_TRACE__ === trace) delete window.__RESOURCE_TRACE__;
  });
  return trace;
}
declare global {
  interface Window {
    __RESOURCE_TRACE__?: ReturnType<typeof buildTrace>;
    __resourceTraceFlush?: (entry: unknown) => Promise<void>;
  }
}
