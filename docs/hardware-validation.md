# Repeatable owner-hardware validation

No owner-GPU FPS result is available from Arena. The sandbox has no `/dev/dri` device; its previous SwiftShader observation is not a hardware benchmark. Never compare Node versions as if they changed Babylon GPU speed.

## 1. Record the environment

- Device model; CPU; RAM; GPU(s), dedicated VRAM; OS and driver version; plugged-in/battery and power mode.
- Browser version, hardware acceleration enabled, extensions disabled. On Chromium save `chrome://gpu` / `edge://gpu`, particularly **Graphics Feature Status** and **GL_RENDERER**. If it says SwiftShader, llvmpipe, software-only or remote-desktop fallback, label software rendering and do not submit it as owner-hardware acceptance.
- Branch/commit and uncommitted diff identity (`git rev-parse HEAD`, `git diff --stat`), Node/npm versions, launch URL and renderer backend.
- Display 1920×1080, browser 100% zoom, device pixel ratio, actual canvas render width/height, exposure, outfit/equipment, resolution/settings and any OS/browser scaling. Do not mix 960×640 screenshots with a 1080p FPS claim.

## 2. Install and check

```sh
nvm install
nvm use
node --version
npm --version
npm ci
npm run check
npx playwright install chromium
npm run test:e2e
```

`.nvmrc` pins Node 26.13.1; package engine is `>=22.12.0 <27`. Repeat with Node 22.22.3 if comparing toolchain compatibility. Use the same lockfile and unchanged game/settings. Save the logs and actual exit codes.

## 3. Run the production build on actual hardware

```sh
npm run build
npm run preview -- --port 4173
```

Open `http://localhost:4173/?renderer=webgl2&performance=1` in the **local hardware browser**, not remote software Chromium. Localhost here means the owner's own PC. Arena preview users should open the provided preview URL, not browser-facing localhost. The probe also works with automatic renderer or `renderer=webgpu`; test those separately, don't force WebGPU if unavailable. Record fallback explicitly.

The opt-in `performance` probe does not change resolution, timing, simulation, NPCs, water, shadows or quality. It installs Babylon CPU counters only for this session. Normal launches without that parameter do not instantiate instrumentation or retain frame samples. It is intended for bounded measurement, not a permanent HUD.

Wait for loading, Play and 30 seconds of visible warm-up. Keep the tab visible and browser focused. No DevTools recording or screen capture in the clean FPS run. First use DevTools Console to start, close DevTools, run the scenario, then reopen and stop. Return copies of JSON:

```js
window.__CODEVERSE_PERF__.start('Central Plaza, on foot, WebGL2, 1080p');
// Close DevTools. Play this scenario for 120 seconds without hiding the tab.
const report = window.__CODEVERSE_PERF__.stop();
copy(JSON.stringify(report, null, 2));
```

`copy` is a Chromium DevTools console helper, not part of the game. Alternatively download without that helper:

```js
const url = URL.createObjectURL(
  new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
);
const a = document.createElement('a');
a.href = url;
a.download = 'codeverse-hardware.json';
a.click();
setTimeout(() => URL.revokeObjectURL(url), 1000);
```

The first rendered frame establishes the timestamp; subsequent rendered-frame intervals are measured by `performance.now()`. Average FPS is total measured frames divided by their elapsed render intervals. **1% low** is 1000 divided by the mean slowest `ceil(1%)` frame times. Median/p95/p99/worst frame times and raw intervals are included. It is not the engine's smoothed FPS. The report flags hidden-tab runs and a 120,000-frame storage cap; discard flagged runs for acceptance. It includes CPU draw/active-mesh/animation/render-target scopes sampled every 60 frames; these overlap and are **not GPU timers**. Values gathered while manually advancing/stopping the render loop are correctness diagnostics, not native performance evidence.

Production intentionally has no development `__CODEVERSE__` game-state inspector. Its population/driving/paused sample fields may be absent. Record vehicle mode and approximate visible residents in scenario notes; for exact resident/vehicle state, repeat with `npm run dev` at the same resolution/settings and append `&renderAudit=1&performance=1`. The dev report includes current resident count and vehicle/pause state; label it **development**, not production. Do not merge its timings with the production run. Heap is Chromium's nonstandard JS heap where exposed, not renderer RSS or VRAM.

## 4. Scenarios (three repeats each)

1. **Plaza idle:** normal on-foot camera; slowly orbit once, hold the same view after settling. Record visible population/wardrobe.
2. **Native walk/run:** Plaza → market avenue → return; use ordinary WASD/Shift, not teleports, capped manual ticks or an accelerated automation loop. Pause only between runs, not within the timed traversal.
3. **Drive:** start the real orientation objective if available; enter the marked real parked car, follow streets to River Gardens, brake and stop inside the marker. Record car model and Chase/Close chase/Cockpit separately. Use a fresh browser profile or clear only `codeverse:drive-orientation:v1` before a fresh objective test, never edit metres/stage to simulate travel.
4. **Coast:** walk/drive to Bayfront using connected streets; compare ground-level and elevated normal orbit views. Include the retaining boundary, don't crop it out. No fog/blur changes.
5. **Streaming route:** Plaza → Bayfront → east districts → Plaza using actual roads; record asset failures, loading stalls and district counts in the development repeat.
6. **20–30 minute native session:** continuous mix of walking, driving, NPC talks, waypoint/search, Controls, menu/Continue, checkpoint/restart. Report **both** wall duration and actual simulation progress. A largely stalled tab is not a soak pass.

Do one additional profiling run per problem case: Chrome Performance trace (CPU stacks, long tasks, GC), memory snapshots at equal warm-up checkpoints, GPU process/RSS/VRAM from OS tools if available. Report profiler overhead separately from the clean FPS run. No fixed-clock screenshot stepping in hardware timing runs.

## 5. Diagnose before changing quality

- High active-mesh evaluation/submission time: identify actual visible/submitted meshes and material/shadow passes; consider district-local batching/instancing/LOD only on measured offenders.
- High animation CPU: compare full/coarse/dormant resident frequencies and independent rig counts; don't freeze close characters to claim a gain.
- High GPU render time from actual GPU tooling: separate shadows, SSAO, water and transparencies in controlled A/B profiles, changing one setting at a time. Keep default-quality screenshots and restoration evidence. Babylon CPU timing is not GPU duration.
- Long first-use stalls: record shader/texture compilation and asset decoding, warm/cold separately. Don't report a warm-cache result as first entry.
- Growth: compare equal resident/district/wardrobe states after repeated return loops, not first-load versus populated scene. Collect JS heap, renderer RSS and estimated texture/geometry residency independently. A single falling heap reading does not establish leak freedom.
- Collision/camera jitter: compare camera target/end telemetry and native footage, simulation deltas and raster/shadow edges; separate actual transform oscillation from antialias/shadow shimmer. No shake is added by default. Owner approval of camera feel remains necessary.

## 6. Acceptance form

| Field                                                         | Record |
| ------------------------------------------------------------- | ------ |
| Hardware / driver / power mode                                |        |
| Browser / GPU renderer / backend                              |        |
| Production or development / source identity                   |        |
| CSS viewport / DPR / actual render resolution                 |        |
| Settings / exposure / outfit                                  |        |
| Scenario / NPC count (exact dev or estimated production)      |        |
| Vehicle model / camera / stopped or driving                   |        |
| Warm-up / measured wall duration / actual simulation progress |        |
| Average FPS / 1% low / p95 / p99 / worst frame time           |        |
| JS heap / process RSS / VRAM (state unavailable explicitly)   |        |
| Hidden tab / cap / errors / profiler or recording overhead    |        |
| Controls/map latency / camera/clipping / owner judgement      |        |

Attach original JSON/logs and actual uncropped captures. Owner visually approves both protagonists, vehicle views/steering/contact, coast, map readability and motion. Automated passes alone cannot grant those approvals.

## Vercel check (owner account)

Initially the Vercel connector was disconnected. After the owner enabled it, a **read-only** inspection confirmed project `codeverse` (Edusphere-AI), framework `vite`, Node **26.x**, repository `Rishu123-png/CODEVERSE`, production branch `main`, root directory unset (repository root), and no custom build/install/output overrides. Existing production deployment `dpl_4n8U45Eyz3ABUgE44rQB3JHTmWqt` is **READY**, from main commit `0d3d5e9`, not this working branch. Its metadata records Node 26.x; build logs confirm the 22.x→26.x cache reset, installation of 187 packages and `npm run build` → `tsc --noEmit && vite build`, producing `dist/`. No remote project settings, secrets or deployments were modified. This checkout still has no `.vercel` link or `vercel.json`. The existing deployment is not validation or deployment of the uncommitted M2/M3 refinement.

In Project → Settings → Build and Deployment, verify the actual Node 26 selection, correct root directory, locked `npm ci`, Build Command `npm run build`, Output Directory `dist`, and no stale command/environment Node override. Create a preview only when authorized; inspect its installation/build logs for the actual Node version and runtime errors. A local engine range permitting Node 26 is not proof of the remote build version. This task does not deploy or change Vercel settings.
