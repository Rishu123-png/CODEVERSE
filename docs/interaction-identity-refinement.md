# CodeVerse — interaction and identity refinement / owner review

## Scope and status

Continued the existing React/TypeScript/Babylon project on **`arena/b6943769-codeverse`**. Existing cumulative M2/M3 working-tree changes and resource-retirement fixes remain in place. No dependency/engine replacement, separate demo, asset-quality reduction, commit, push, PR, merge, branch switch, branch deletion, deployment or production change.

This is a **partial delivery of the requested milestone**, deliberately prioritizing **1–4**. The combat/NPC-health foundation, completed hospital content audit and hospital interior/navigation prototype (**5–7**) are **not implemented**. Do not interpret the identity metadata or candidate asset names as those systems being complete. Owner approval is required before beginning the next increment.

Final verification results below are updated only after completion. Earlier diagnostic passes are distinguished from final-tree results.

## What changed

### 1. Vehicle interaction state boundary

Root cause: `useAction` executes the live vehicle controller and immediately publishes contextual actions, but the old `publish` only updated action fields. The cached `driving`, `nearVehicle`, availability, motion and camera-label fields remained on-foot until another simulation update. A stopped/sluggish renderer could therefore show inconsistent walking/vehicle presentation at the boundary.

Changes:

- `publish` derives driving mode, vehicle availability/proximity, seating, camera label, motion and speed from live controller state, alongside the displayed action identity.
- Vehicle occupancy is explicit: `on-foot` / `vehicle` / `seated` interaction modes. Enter actions are on-foot; exit is vehicle-mode only; stand is seated-mode only.
- `cityLife.availableVehicles` excludes the occupied car, disposed/disabled roots and non-player-eligible traffic/commuter vehicles. `nearby` is false while occupied; `entryUnavailable` rejects an already-driving actor.
- Registry dispatch re-resolves the exact requested ID with **current mode, eligibility, range and occlusion**. A stale `vehicle-0` entry request cannot turn into exit, talk or another target's action.
- Exit restores on-foot context from the actual safe-exit location, not unconditional “Enter” availability. Range and visibility must still pass.
- One primary clickable action replaces the old repeated title-plus-selected-button label. Other distinct nearby choices remain available, preserving Q cycling and accessible mouse buttons. No duplicate action IDs are published.

No vehicle physics, swept collision, safe-exit positions, camera springs, signal residency ranges, source assets or recovery/checkpoint mechanics were replaced.

### 2. Shared targeting and minimal HUD

`InteractionRegistry` remains the shared provider/dispatch architecture, extended rather than replaced. Providers continue to supply semantic targets, not separate object-specific raycasting implementations.

- Shared `selectRayTarget` analytically tests the camera center ray against configurable target volumes, after the registry has applied player-relative range, mode and eligibility. Selection is deterministic: normalized center alignment, priority, depth, then stable ID.
- Shared `clearInteractionRay` checks actual Babylon pickable world geometry. Both player-eye→anchor and camera→anchor sight lines must be clear. Disabled, invisible or disposed occluders cannot block. Dispatch rechecks visibility.
- Existing vehicles, residents, seats and the plaza information action use this path. `door` and `object` are supported semantic categories for future providers; **no new functioning world doors/hospital doors were created in this increment**.
- The CSS-only center dot is small, non-intercepting and changes colour/ring when an eligible ray target is acquired. It owns **no Babylon mesh/material/texture**, and disappears during driving, seating, menus, overlays, conversations or incapacitation.
- Center-click uses the same live target and dispatch. Pointer movement beyond the click threshold suppresses interaction, including drags that return to their starting point. Driving clicks cannot accidentally enter/exit/interact. E and the explicit action buttons remain supported.
- A frame-bounded scalar visibility map avoids repeated identical raycasts during one update; it never caches entity/mesh objects. It is cleared on update and before action dispatch/publication. No persistent target subscription per NPC was introduced.

**Deliberate accessibility/compatibility choice:** nearby eligible, unobstructed actions remain available through the existing Q/action-button interface even when not centered. The dot represents center-ray acquisition, not every nearby action. Thus a neutral dot can coexist with an explicitly selected nearby car action. Automatic aiming prefers a newly centered target; Q retains intentional selection while its target remains available, until deliberate movement or a camera drag releases it; passive camera spring/framing does not override explicit selection. Existing directional intent rules for seats/residents are preserved.

**Authoring limits:** future providers must supply live eligibility, meaningful ranges and correct above-surface/floor-aware anchors/target volumes. World LOS uses actual **pickable** geometry; a future wall that is incorrectly authored as non-pickable requires its collision/occlusion authoring to be corrected. Analytical interaction volumes are not weapon hitboxes or a combat hit-detection system.

### 3. Persistent unique NPC identities

Root cause: the previous identity function selected only one of **12 first names using `id % 12`**, guaranteeing duplicates despite already-stable actor IDs.

- Logical IDs are namespaced/versioned: `npc:world-v1:<id>`; they do not depend on mesh unique IDs, render order or lease/admission order.
- A deterministic mixed-radix full-name assignment uses 24 given names and 32 surnames, extending with surname components rather than wrapping into duplicate full names. Current world-plan, permanent and transit IDs are covered; tests additionally check 5,000 IDs.
- Every identity has a stable appearance-identity key, profession, personality parameters, dialogue key and behaviour-profile identifier. Actual render appearance remains the actor's existing deterministic source/plan selection and is recorded separately in diagnostics.
- Existing dialogue and interaction labels consume the same identity data as diagnostics. Each active actor now owns one immutable profile created at spawn, reused by all update/interaction snapshots, instead of rebuilding profile strings/personality objects every frame. No global unbounded identity cache was added. NPCs never read the player's profile/name. No per-frame random name generation, billboard/nameplate allocation or mutable global mesh→name cache was added.
- Identity is reconstructed deterministically after reload or mesh retirement. V1 pools/order are explicitly frozen; changing their radix in a later release requires a migration/version policy.

**Limits:** profile/personality metadata is now stable, but it does not pretend to implement new combat reactions, professions' work schedules or dialogue AI. Existing resident navigation/state arbitration remains the behaviour owner. Identity persistence is not persistence of every resident's simulation position or conversation stage across reloads. Existing optional-model fallback behaviour remains intact.

### 4. Separate configurable player identity

- Reserved entity ID **`player:local`**, distinct from every NPC ID.
- Browser-local versioned profile key **`codeverse:player-identity:v1`**, separate from wardrobe `codeverse:character:v1` and exploration checkpoint storage.
- Default name **Explorer**, a generic fictional label, not inferred real-world identity. The existing Character Home now has a Player name field.
- Names are normalized, control characters removed, whitespace collapsed and length bounded to 32 Unicode code points. Stored entity IDs cannot impersonate NPCs. React renders plain text; no name HTML injection path was added.
- Save failures are surfaced. Successful save publishes the profile to the live game through a session-owned listener. The name appears in the private profile/editor context, not indiscriminately over NPCs or the player in the world.
- The existing male/female selector, garment fitting, accessories, wardrobe and appearance persistence remain owned by the existing character system. No character creator replacement or model substitution.

Profile and appearance are intentionally independent records, not a multi-key transaction: a name save can succeed even if a subsequent model/outfit apply fails; the existing character-system rollback/error UI still owns appearance application. Cloud/account sync, multiple save slots and cross-device profiles are not implemented.

## Testing and evidence

### Added unit coverage

`src/game/interactionTargeting.test.ts` covers:

1. One registry across modes, duplicate IDs, range, retired eligibility, occlusion and stale-ID dispatch.
2. Camera-ray alignment/priority, disabled candidates, behind-camera candidates and degenerate rays.
3. Actual Babylon/NullEngine wall occlusion and removal/disable retirement (CPU correctness, not GPU performance).
4. Full-name/entity uniqueness, deterministic plan/transit reconstruction, profession/name stability across activity changes and separation from player identity.
5. Player profile storage, name normalization, corrupt/blocked storage, namespace protection and no wardrobe-key modification.

### Added integrated browser regression

`tests/interactionRefinement.spec.ts` uses the existing world and ordinary E/W/brake/mouse controls. Initial/diagnostic player staging and bounded manual simulation updates are explicitly test isolation, **not native journeys or an FPS benchmark**.

Coverage includes outside-range approach, actual key-driven approach, prompt acquisition, a temporary solid Babylon wall rejecting the target and stale ID, immediate event-state publication with the engine stopped, driving with no Enter prompt/dot, braking, safe exit, range-valid prompt restoration, re-entry without duplicate action state, far-range rejection, existing female character selection, private player-name editing, save/reload, actual player geometry fingerprint persistence, NPC identity consistency, actual plan-NPC root retirement/recreation and center-click entry. The temporary wall is removed; it is not a map/hospital addition.

Initial integrated run: **PASS 9.9m**, before the final HUD de-duplication and additional root-retirement/center-click assertions. Its initial screenshots exposed the repeated selected label; that visual defect was then corrected. This pass is not substituted for final-tree verification.

**Earlier recorded integrated run: PASS 11.9m**, before the later per-actor profile-allocation refinement. The additional live-root retirement test recreated **13 plan NPCs** with identical identities/appearances and different Babylon root unique IDs. Center-click entered the vehicle through the shared resolver. Captured `errors: []`; reloaded player profile remained `{version:1, entityId:"player:local", name:"Harbour Explorer"}` with the same selected female geometry fingerprint. The saved test name is fictional test input, not inferred owner information.

**Final-source integrated run: PASS 9.7m** (`final-interactionRefinement.log`), including same-object/frozen NPC profile reuse across updates, **16 actual NPC roots recreated** with preserved identity/appearance, center-click entry and the independent player/female-geometry reload. `errors: []`. This run replaced the six screenshots, JSON and full video; the prior 11.9m values above are historical, not the new recording's duration/count.

**Node 26.13.1 and Node 22.22.3 `npm run check`: PASS, 173 tests / 37 files each**, including formatting, lint, TypeScript and production build. Asset validation: **133 runtime files, zero GLB errors**. `git diff --check` passed. Logs: `check-node26.log`, `check-node22.log`, `assets.log` in the evidence folder.

The first unchanged normal stability rerun **timed out at 20.1m during the final recovery leg**. All three laps completed, with meshes **8773/8773/8773**, materials **875/875/875**, textures **321/326/326**, geometries **1854/1854/1854**, rigs **19/19/19**, clips **114/114/114**: zero strict-interval growth, but **no completed assertion/test pass**. Log: `regression-stability-first-timeout.log`. The following lifecycle case was stopped before completion when source refinement was needed (`lifecycle-stopped-for-entry-fix.log`; historical filename, **not evidence of an entry failure**). Remaining cases in that first sequence were not run.

The code review found avoidable per-update reconstruction of full NPC profiles. They are now immutable per-actor records, reconstructed only on spawn/lease recreation and reused in diagnostics/labels. This is a confirmed redundant-allocation removal, **not proof it caused the timeout**. No timeout, assertion, allowance or quality setting was changed. Added assertions check profile object reuse/freeze across updates. The post-allocation rerun (before the later Q-intent refinement) also **timed out at 20.1m** during the controlled route before lap 3 completed (`final-stability.log`). Its two completed samples were textures **321→325**, with meshes **8773**, materials **875**, geometries **1854**, rigs **19**, clips **114** unchanged. There is no final strict lap-2→3 comparison or collision-recovery result in that run. **The allocation refinement did not resolve the timeout. Final normal strict stability acceptance remains OPEN/FAILED (timeout); historical passes are not a replacement.** No native CPU/GPU retained-heap or causal timeout diagnosis is claimed.

Isolated matrix (software Chromium, serialized, unchanged acceptance assertions/timeouts). Results through M3 below were obtained before the final Q-selection ownership refinement; they remain evidence of that tested tree, **not fresh final-tree reruns**:

The first `refinementPass` failed at Q cycling (51.3s). A latch-only rerun also failed (52.3s). Diagnostic snapshots showed the staged overlap had `bench-11` and `resident-0`, but after one update only `resident-0` remained: the actual camera/LOS changed during staged approach. It was **not proven to be aim overwrite**. The fixture now settles the real camera for 30 controlled updates per staged approach before selecting a live overlap; no actors/targets are relocated, no fake targets registered, and the Q/ID/lifecycle assertions remain. Source Q intent is also latched until deliberate movement/drag or loss of eligibility; center-click still resolves its own live ray target. New reruns are logged separately. The stopped coast invocations are **incomplete, not failed assertions or passes**.

| Browser spec                  | Result                                               | Evidence / limits                                                                                                                                                                                                                                                             |
| ----------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stability`                   | **FAIL — 20.1m timeout**                             | Final lap/recovery incomplete; strict acceptance remains open.                                                                                                                                                                                                                |
| `resourceRetirementLifecycle` | **PASS — 7.2m test / 7.7m invocation**               | Capture list 8477→7428, zero disposed refs; restart/loss scene collections, loops and cache zero; recovery completed.                                                                                                                                                         |
| `graphicsMilestone2`          | **FAIL — Target crashed, 12.8m**                     | After wardrobe reload, at map-button click (line 303); stable wardrobe counts had been recorded. Browser crash cause not proven. Full wardrobe acceptance remains open.                                                                                                       |
| `drivingPresentation`         | **PASS — 1.2m**                                      | Moving vehicle, three cameras, safe-exit handoff.                                                                                                                                                                                                                             |
| `playable`                    | **PASS — 10.2m test / 10.7m invocation**             | Native opening/walking/bench/vehicle/menu flow.                                                                                                                                                                                                                               |
| `rendererRecovery`            | **PASS — 1.9m test / 2.4m invocation**               | WebGPU fallback and transient near-district 503 recovery.                                                                                                                                                                                                                     |
| `livingWorldMilestone3`       | **PASS — 12.7m test / 13.2m invocation**             | Entry, resident directions/navigation, checkpoint, clean restart and device loss recovery.                                                                                                                                                                                    |
| `refinementPass`              | **FAIL — Target crashed, 7.3m, final source**        | Settled Q overlap, continuous orientation drive, resident conversation and checkpoint flow passed their assertions. Browser crashed waiting for Restart graphics session (line 488). Restart acceptance remains open; other lifecycle/M3 passes do not override this failure. |
| `refinementFocusCoast`        | **PASS — 1.4m, final source**                        | Search Escape, resident directions, coastal-edge render.                                                                                                                                                                                                                      |
| `refinementExtended`          | **PASS — 8.8m test / 9.3m invocation, final source** | Observational invariants only, not a performance gate.                                                                                                                                                                                                                        |
| `interactionRefinement`       | **PASS — 9.7m, final source**                        | Full vehicle/LOS/center-click/immutable-profile/recreation/name and female-model reload scenario; errors empty.                                                                                                                                                               |

Logs: `artifacts/interaction-refinement/final-<spec>.log`. **This is not a green full-regression delivery.**

### Evidence files

All runtime evidence is local/ignored under `artifacts/interaction-refinement/`, following repository conventions:

- `01-valid-vehicle-target.png`
- `02-occluded-target-rejected.png` — temporary test wall, **not final environment art**
- `03-driving-controls-no-enter-prompt.png`
- `04-safe-exit-context-restored.png`
- `05-private-player-profile.png`
- `06-reloaded-female-character.png`
- `interaction-highlights.webm` — approximately two-minute stream-copy excerpt (source start 235s, duration 120s), no speed-up or generated frames
- `interaction-review.webm` — complete actual browser recording, **9m 43.64s**, 640×426 VP9 / 25fps recording cadence, approximately 37MB; not generated imagery or measured game FPS
- `interaction-evidence.json` — controller/profile/NPC/recreation evidence
- `browser-initial.log`, `browser-final.log`, plus isolated regression logs

Captures are actual 960×640 rendered frames; browser video is 640×426. The software host uses Chromium/WebGL2/SwiftShader. Sparse manual rendering and accelerated bounded simulation are disclosed; video has long static/loading portions and is not evidence of native real-time smoothness.

Manual review of the first run's approach, driving, exit and studio screenshots confirmed the dot/mode transition and persistent female preview, and identified the repeated action-label issue corrected above. Final screenshots were opened and manually reviewed: one primary Enter/Exit label, driving controls with no on-foot dot/Enter prompt, restored on-foot context and the actual reloaded female model. Sampled decoded video frames were also inspected (final recording at 270s, 300s, 330s and 550s, plus earlier recording samples); this is **sampled frame review, not a claim of watching every second**. Some earlier samples show menus/loading/transition blanks. In the final recording, sparse manually stepped GPU rendering means a held world framebuffer can lag the independently updating DOM HUD: at 300s a wall/on-foot world image is held with driving HUD, and at 330s a car-camera image is held with a subsequent Enter prompt. These sampled recording frames **are not coherent native-time transition evidence**; the deliberately rendered screenshot boundaries and stopped-engine/live-controller assertions are the coherent mode-state evidence. The recording and excerpt are provided unaltered in speed, not dressed up as smooth gameplay. Existing city/character art and camera-feel limitations are not declared solved by this gameplay increment.

## Health/combat and hospital status — unfinished

**Combat/NPC health: not implemented.** Existing `PlayerVitals`, collision damage, cooldown, safe recovery and reset remain unchanged. There is no new NPC health state, damage-attribution service, hit/reaction animation, assistance/flee/surrender/incapacitation expansion, weapon interface, impact audio/effect or treatment system. No weapon assets were integrated. Existing NPC danger/evading behaviour is not relabelled as completed combat. Entity health-isolation tests for a new NPC system cannot pass because that system does not exist yet.

A future approved increment should use the new namespaced identities for a session/domain-owned health store and typed damage events (source/target/cause/amount), separate logical health from render leases, and integrate reactions/recovery with the existing behaviour/movement controller and checkpoint lifecycle. These are **design dependencies, not shipped code**.

**Hospital:** see [Hospital asset discovery](hospital-asset-discovery.md). Drive discovery is read-only and incomplete. Medical-labelled GLBs and generic room/prop candidates were found, but their content/scale/rig/materials/license are **uninspected**. No complete hospital environment or missing-inventory claim can be justified yet. No enterable hospital, indoor collision/navigation, staff routes, rooms, lighting, treatment interaction or interior transition is implemented. Hospital navigation/collision/indoor-outdoor tests were **not run / not applicable to implemented code**, not passed.

## Performance and preserved M3 contracts

- No art resolution, model detail, shadow/AO/reflection quality, physics/collision behaviour or residency threshold was reduced.
- Reticle is CSS; identity is scalar data. Shared targeting is provider-based and uses transient mathematical rays, not permanent meshes/effects.
- Final-source extended native observation: **481.134 wall seconds, only 2.05 simulated seconds**, with sampled renderer FPS approximately **0.083–0.275** on software rendering. **Unplayable host performance, not PC performance acceptance.** JS heap samples 413,961,976→412,010,536 bytes (not forced-GC/retained-heap proof); admitted NPCs 16→33 and textures 307→324 changed during observation. These are not strict same-location stabilized leak samples. The invariant test passing does not excuse the severe host slowness or prove absence of leaks.
- Raycasts add CPU work for nearby on-foot interactions. No measured owner-hardware FPS improvement or zero-regression performance claim is made. Strict resource and lifecycle test outcomes are recorded separately above; the timeout remains unresolved.
- The original strict lap-2→lap-3 `+4` allowance/assertion is untouched. Signal 100/145m and district/proxy thresholds, removed-mesh reference retirement, frozen reflection texture, scene abort/recovery and checkpoint/restart owners remain intact.
- Production build still emits the pre-existing large-chunk warning; no dependency or bundling overhaul was attempted.

## Exact source files changed in this increment

Existing cumulative branch changes outside this list predate this increment and were preserved, not re-attributed as new work:

**Modified**

- `src/game/createGame.ts` — shared sight/aim integration, atomic live mode publication, click dispatch, profile publication.
- `src/game/cityLife.ts` — live occupied/retired vehicle eligibility and per-actor immutable identity reuse.
- `src/game/interactions.ts` — shared mode/eligibility/visibility/ID dispatch contract.
- `src/game/residentMind.ts` — versioned deterministic full NPC identities.
- `src/game/state.ts` — interaction mode/aim/player identity snapshot fields.
- `src/app/App.tsx` — conditional reticle, vehicle/on-foot presentation, one primary action label.
- `src/app/CharacterHome.tsx` — configurable browser-local player name within the existing editor.
- `src/app/characterHome.css` — matching profile-field styling.
- `src/app/refinement.css` — minimal reticle and de-duplicated primary-action styling.

**Added**

- `src/game/targeting.ts` — shared pure ray/volume selection and context types.
- `src/game/interactionSight.ts` — actual world occlusion adapter.
- `src/game/playerIdentity.ts` — validated, namespaced player profile persistence.
- `src/game/interactionTargeting.test.ts` — five new unit cases.
- `tests/interactionRefinement.spec.ts` — integrated gameplay/identity/video regression.
- `tests/refinementPass.spec.ts` — settled-camera real-overlap fixture; original acceptance assertions preserved.
- `docs/interaction-identity-refinement.md` — this owner report.
- `docs/hospital-asset-discovery.md` — honest metadata-only discovery/dependencies.

No M3 resource assertion, lifecycle fix, streaming threshold, asset binary, source provenance, package manifest, CI configuration or deployment setting was changed in this increment.

## Owner review / remaining acceptance

No browser regressions remain running. This bounded delivery is **not accepted as a green full-game regression**: strict stability times out, and the broader wardrobe/restart scenarios crash Chromium with unresolved cause. These require follow-up diagnosis on this branch and hardware-backed verification, without weakening gates. Targeted priorities 1–4 are implemented and tested as listed, not a claim that the whole game or all requested priorities are finished. Full-game stability, native hardware performance, arbitrary-duration heap/GPU leak freedom, all character permutations and artistic/camera acceptance are not established by targeted software-host checks. Priorities 5–7 need further implementation/content audit and new tests, after approval; they are not silently closed. Stop for owner review after reporting completed results.
