# Milestone 3 — integrated living-world increment

**Latest pass:** [M3 final refinement / Node 26 validation](m3-final-validation.md). The historical results below are retained; the latest ledger supersedes the old terrain budget and Node configuration. [Owner hardware procedure](hardware-validation.md) · [Next living-city proposal](living-city-roadmap.md).

## Scope and acceptance

This extends the existing React/TypeScript/Babylon game on `arena/b6943769-codeverse`, including the unpushed Milestone 2 wardrobe work. It does not replace the renderer, controller, city, traffic system or asset pipeline. Implementation and bounded correctness checks are not owner visual acceptance, a hardware FPS result, or certification of an extended real-device session. No push/PR/merge is authorized.

## Inspection that informed implementation

Reviewed the React entry/overlays/settings/map, renderer selection and lifetime, scene/game initialization, movement/collision/locomotion/camera ownership, streamed asset cancellation/retries/pooling, character sources and wardrobe ownership, existing animations, population planning/admission, sidewalks, signals/traffic/vehicle physics, commuter journey, seating/interaction registry, health, persistence and browser/unit tests. Existing source/art scripts and licence/provenance records were retained.

A local metadata inventory inspected 122 GLB/GLB.gz containers (about 98.6 MB stored): meshes, materials, skins, animation names, extensions and embedded copyright where present. This is structural inventory, **not** individual rendered approval of every asset. Existing compatible character clips are Idle/Walk/Run and, on selected Rocketbox rigs, Sit/SitUrban/SitBench. Some older residents have only Idle/Walk/Run plus the existing authored phone activity. No recorded audio files were found. No uninspected external model, animation pack or expensive service was introduced.

The audit found valuable existing systems: location/time-based population plans, full/coarse/dormant simulation, bounded admission, collision-tested sidewalk graphs, traffic signals and crossing rules, seat claims, actual seated rigs and a shared interaction registry. These remain the foundation rather than being replaced by another NPC demo.

## Implemented / repaired

### Lifecycle and recovery

- Resident/vehicle source loads use the existing late-completion/cancellation guard. All successfully loaded source containers are tracked and retired on cancellation or partial initialization failure. Optional library residents can fail or present an incompatible rig without preventing city entry: the existing compatible resident pool remains in use and diagnostics report the unavailable outfit. Required-source failures still enter the recoverable error path.
- A reported graphics failure disposes and aborts the session immediately. Retry and Settings → Restart graphics session remount the existing renderer with a fresh lifecycle key rather than reloading the page.
- Hidden tabs stop the renderer's loop; returning does not restart a disposed/lost session. Existing gameplay focus/pause policy remains in force.
- Runtime render exceptions stop the loop and enter the recoverable error path instead of repeatedly throwing each frame. Disposed sessions retire only their own development scene/game references; an older cleanup cannot delete newer diagnostics.
- Loading reports real stages and completed resident/vehicle bundles out of the known eleven-bundle phase. It does not invent a whole-game download percentage.

### Entry, settings and exploration checkpoints

- Returning launches now show the main menu. Play/Continue, Character/Home, Settings, Controls and browser-safe Exit remain integrated with the actual 3D scene.
- Initial menu camera movement is subtle; returning to a paused menu retains the gameplay camera instead of moving the player. The menu/button-panel CSS class collision found in actual captures is repaired.
- A versioned, validated **on-foot location/heading checkpoint** is saved periodically and on entering the menu/page hide. A blocked/corrupt/nonfinite point or newly occupied point falls back safely to Central Plaza. Storage failure does not prevent play.
- Continue can restore exploration position; this is **not** full world persistence. Health, traffic positions, NPC transient activities and world clock are not serialized.
- Corrupt/nonfinite exposure settings are rejected and finite values clamped to the actual UI range. Restart refreshes checkpoint availability.
- Original procedural UI/footstep cues are gesture-unlocked, muted through a persisted setting, suspended in hidden tabs and session-owned. Footsteps follow real travelled distance, not held keys. These are not recorded footsteps, dialogue, vehicle audio or an ambient soundscape.

### Resident architecture and interaction

`residentMind.ts` introduces explicit, testable intention arbitration: dormant, travelling, waiting, resting, seated, socializing, observing, conversing and evading. The priority resolver consumes navigation/occupancy/traffic/activity facts; it does not choose random animations. Danger suppresses ordinary walking before the existing evasive movement runs. Existing destination dwells, social pairing, seat claims, commuter ownership, profiles, schedules and admission caps remain responsible for their activities.

Residents expose stable identities/roles, state, destination and simulation tier in development diagnostics. A resident interaction provider joins the **existing InteractionRegistry** alongside seats, vehicles and the plaza. It checks range, facing, visibility and a clear collision-tested approach, excluding the commuter's boarding lifecycle and seated/evading residents.

A conversation is one explicit session: begin → identified greeting → ask about the neighbourhood → directions to an actual nearby parcel → mark its real street approach → end. Cancellation is supported with Goodbye/Escape/E. Locomotion is suspended, the resident faces the player using Idle, the prior route/dwell is retained, and exploration resumes afterwards. This is a functional local-directions interaction, **not** generative conversation, voiced dialogue, a quest or a service economy. Conversations intentionally pause exploration; asynchronous social simulation during dialogue is not implemented.

### Navigation and animation integration

- Walkers handle empty routes, invalid goals and invalid deltas safely. A bounded five-candidate steering fan uses actual swept static collision and hard dynamic occupancy to get around temporary obstructions; stuck recovery does not teleport actors.
- Existing traffic crossing checks, vehicle forecasting, pedestrian evasion and shared occupancy remain integrated.
- Existing player gait crossfades/phase preservation and compatible resident Idle/Walk/Run/SitBench/Phone activities are preserved. Conversation uses the resident's actual Idle rig. Unsupported jump/fall/landing, start/stop/turn mocap, talking gestures, natural vehicle entry/exit and foot IK have **not** been fabricated.

### Geography, map and atmosphere

- `worldGeography.ts` is a shared geographical contract for actual coastal land/sea context and both maps. The irregular surrounding coast encloses the existing city; the traversable bounds and connected roads are unchanged.
- The initial `coastalLandscape.ts` added two bounded meshes and a 64×64 ripple-normal texture; the refinement below supersedes that visual implementation. It uses the existing lighting/reflection pipeline, no recurring planar reflection pass or transparent ocean stack. The context is not advertised as traversable islands or another city.
- The real coastline, exploration bounds and the existing River Gardens/Arts garden water basins are represented on the map. Clicking outside city bounds does not create fictitious routes. Existing zoom/pan/player/waypoint functionality remains.
- The same simulation hour that drives resident schedules now changes sunlight/ambient intensity, warm horizon response, sky brightness and fog colour. Water movement follows simulation time and stops with exploration pause. This is a day/night **foundation**: no moving astronomical sun, full night street-light illumination or authored nocturnal environment is claimed.

## Ownership and performance

No additional population or traffic spawn loop was introduced. Existing population capacity, district budgets, out-of-view admission, cached dormant identities, hysteretic retirement and simulation tiers are preserved. Far-dormant actor time accumulation is reset instead of accumulating a later catch-up burst. Shared character textures/materials and independent live rigs remain intact. Interaction resolution is reused within each game update. Coastal resources have explicit disposal and a repeated allocation/retirement test. Hidden rendering is stopped rather than benchmarking an inactive tab as gameplay.

Large existing renderer chunks, high scene submission counts and the Milestone 2 roughly 109k-triangle fully equipped garments remain performance risks. No HP Victus/hardware GPU FPS, VRAM budget, native WebGPU success or overnight soak result is asserted.

## Verification and evidence

- Full `npm run check`: passed formatting, ESLint, TypeScript, **147 tests in 30 files**, and production build. Existing large-chunk warning remains. Final check passed again after the coastal-occlusion fix. A redundant earlier check was stopped during lint under combined software-browser memory pressure; it is not counted as a pass.
- Asset validator: **133 runtime files, zero GLB errors**. This checks structure/provenance contracts, not visual fit approval of all assets.
- `livingWorldMilestone3.spec.ts`: **1 passed, 23.9 minutes**. Real menu entry, walking/running, live resident interaction/directions/resumption, map pause, checkpoint/restart, WebGL context-loss recovery and third-session Retry entry. Environmental/NPC test positions are explicitly staged, not represented as native journeys.
- Additional four-spec regression run: **2 passed / 2 failed, 36.3 minutes**. `playable.spec.ts` passed in 9.9 minutes: native walking, sitting/standing, vehicle entry, Chase/Close chase/Cockpit, seated steering hand response, acceleration/braking, pause/continue and exit. `rendererRecovery.spec.ts` passed in 1.2 minutes: unsupported-WebGPU fallback, transient district HTTP 503 retry and optional resident HTTP 503 fallback. This is not successful native WebGPU operation.
- The initial `livingCity` failure was a now-invalid assertion that facing away from a bench must offer **no interaction at all**. A legitimate nearby resident prompt now exists; the test was corrected to reject the specific backwards-facing seat instead. The corrected test **passed on rerun in 9.5 minutes**, including occupied-seat identity, facing, safe sit/stand and the accelerated commuter ownership trip.
- **The extended driving/resource soak did not pass:** the 20-minute software-browser deadline expired after two completed return trips. Logged distance was 2,441.88 units / 12,084 bounded simulation steps. Static-resource samples were identical for meshes/materials/geometries/skeletons/animations across those two returns; textures rose 320→327 as admitted identities rose 40→47. This does not prove a leak or prove leak freedom. The third return, warm-final assertions and terminal collision/recovery assertions were **not reached**. Concurrent lint briefly aggravated memory pressure on this 4 GB host and was terminated. No timeout was relaxed to manufacture a pass.

Actual inspected browser frames are in `artifacts/milestone3/`: `01-main-menu.png`, `02-initial-gameplay.png`, `03-resident-interaction.png`, `04-live-world-map.png`, `05-coastal-city-edge.png`. These are not mockups. The final fixed-viewport interaction/map run passed with no page errors, including rejecting the map shortcut during conversation. The refreshed map capture shows the styled controls and larger stroke-backed labels (still small at fit-city scale; zoom is functional).

Visual inspection, not a test count, exposed coastal occlusion: the inherited 1800m distant-land mesh sat 1cm above the new sea. Only that obsolete **non-traversable backdrop** is disabled while the replacement coastline exists; traversable substrate, walls and colliders remain unchanged. A new visibility/retirement unit test and a separate real-browser capture passed. The replacement edge capture was inspected: the player and distant sea are now visible, but the grassy margin, retaining wall and thin water horizon are **plain and not production coastal art**. No claim of convincing authored beaches, coastal access or visual acceptance is made.

`06-resident-and-map-4x.webm` is a **107.67-second, silent, 4× accelerated** excerpt from the fixed-960×640 browser run, encoded at 640×426. The full exported video was decoded successfully; frames at 20/65/100/106 seconds were inspected, including the map at the end. Positions are explicitly staged using the real controller; this is integration evidence, not a native journey or FPS/camera-smoothness demonstration. It predates the coastal-occlusion fix and deliberately does not serve as coastal proof. The earlier viewport-resize-clipped export was rejected and is not included in the deliverable folder. The corrected coastal image is separate.

Final asset validation rerun: **133 runtime files, zero GLB errors**. `git diff --check` is clean. No push, commit, PR or merge was performed for this increment. The working tree contains the cumulative uncommitted M2/M3 changes on the authorized branch.

## Genuinely unfinished

This is a substantial integrated foundation, **not completion of every item in the broad Milestone 3 brief**. New traversable coastlines/islands, bays/rivers/bridges, airports/railways/highways, new towns and a full geography reconstruction are unfinished. So are high-fidelity replacement protagonist/vehicle art, rich dialogue/shops/doors/services, broad location-specific authored activities, natural vehicle entry/exit, new contextual mocap/IK, full night lighting/audio and a production navigation mesh. Local steering cannot guarantee resolution of every dense crowd/traffic deadlock. Camera-shake acceptance remains with the owner. Long native-device sessions, hardware performance/visual approval and exhaustive clipping at every pose remain outstanding.

## Sources and licensing

No new third-party runtime assets were adopted for M3. Coast geometry, ripple normal generation, geography data, UI and synthesized cues are original project code. Existing Microsoft Rocketbox MIT, Vinish individually attributed CC BY 4.0 models and other retained source notices remain in `public/assets/{characters,city}/ATTRIBUTION.md`, provenance JSON and `public/assets/licenses/`. The local video encoder is a development tool, not a bundled game asset.

## Milestone 3 refinement — action discoverability, orientation drive and atlas

### Review and observed defects

The existing M3 implementation, working-tree changes, running game and initial fixed-960×640 browser frame were reviewed before changing the integrated systems. Existing loading/recovery/checkpoints, resident identity/conversation/directions/resumption, schedules/tiers/occupancy, wardrobe, vehicles, scene streaming and unit tests were retained. This is not another game or interaction engine.

The review found concrete gaps:

- `InteractionRegistry.nearest` exposed only the highest-priority choice. There was no player-facing way to choose another nearby valid action; unavailable seats could dominate usable targets. Vehicle actions used a generic `nearby-car` at **the player's** position, and entry selected the first matching car rather than an identified nearest target.
- No source objective named **Drive to the City**, objective state machine or completion detector existed. The city already contains the starting point; claiming an outside-city start would be false.
- The clickable minimap and separate Map button duplicated map access. Controls were already conditional, not a permanently open panel, but the help modal was large and the controls/map button row occupied the gameplay screen.
- The full map had a vertically stacked toolbar, small labels, a long native select and little hierarchy. Coast art was a plain margin/wall/horizon; the inherited groundcover and new coastal colours needed actual render review.

### Direct corrections

**Contextual actions:** the existing registry now exposes a deterministic list of nearby actions, orders usable targets ahead of unavailable ones, and revalidates ID/range/facing/availability at dispatch time. E uses the selected target, Q cycles valid nearby targets, and contextual buttons invoke the same registry—not a separate hardcoded screen action. Departed/invalid targets cannot be activated through a stale UI button. Target changes publish immediately rather than waiting for the simulation-clock notification interval. Seats, residents, identified parked cars and the plaza remain providers in this registry; stand/vehicle exit are providers too. Front approach, seat occupancy, stand clearance, car approach clearance, stop-to-exit and safe exit are respected. Interacting, overlays, death and non-gameplay modes block action input. Disabled actions expose a reason and are not enabled buttons.

**Drive to the City:** an optional, clearly described **cross-city orientation drive to River Gardens** extends the existing driving/navigation system. Start → find a real parked car → enter → drive ≥65 m → approach the real west-side River Gardens street arrival at **(31,169)** → stop within 8 m → confirmed arrival. A world-space guidance ring and the atlas use the same destination constant. The target is past the junction, not on its crossing. Continuous movement must be physically consistent with speed/delta; a teleport does not count as driving or arm arrival, even after driving elsewhere. There is no debug completion command. A versioned progress record preserves active/completed orientation state across graphics restart; it is not a full traffic/world save. On-foot checkpoint semantics remain unchanged. The original plaza information marker still does not start a quest.

**World-first UI and map:** the minimap/M is the single gameplay map access point. A compact Controls button/H opens a readable, closable side drawer; it is absent by default and does not darken/cover the whole world. Shared focus ownership traps keyboard focus in map/help/conversation dialogs and removes listeners/input shielding on close. The atlas has a destination search/list sidebar, selected-route feedback, a current objective card, actual vehicle/arrival/waypoint/player markers, street casing hierarchy, scalable labels, ocean/beach/land layers, wheel/button zoom, drag/arrow panning and Home/player location. Clicking non-traversable coastal context rejects route creation with feedback. Manual waypoints can override guidance without falsely completing the objective. Resident-supplied waypoint handling remains integrated.

**Coastal rendering:** the shared coastline is now a 768-sample irregular narrow margin rather than a ~100 m flat strip. The renderer and map use the same boundary/profile. Six terrain rings model low bluff/grass/sand/submerged slope, with a single opaque shoreline-shallows ribbon, 96 shore stones and 320 revetment stones **batched into one shadow-casting mesh**, and opaque normal-mapped sea. The obsolete distant land remains retired; city colliders and the retaining wall remain intact. Groundcover/retaining-wall presentation is overridden with owned materials and restored on disposal. Initial captures exposed pale linear-colour response and label overlap, corrected before the final evidence rerun. New coastal geometry totals four meshes, 24,641 vertices / 39,424 triangles, plus two 128×128 original textures, with no planar reflection render pass or transparent ocean stack. No third-party runtime asset or licence dependency was added. This is bounded coastal context, not newly walkable beaches, an authored natural coastline or a finished world expansion.

**Pause/work ownership:** world streaming updates, planting visibility work and traffic-signal updates now skip paused/modal/menu/studio simulation instead of repeatedly doing unnecessary world work. Renderer recovery, hidden rendering policy, source guards, optional resident fallback, district retry and existing disposal mechanisms remain in place.

### Refinement file inventory

Gameplay: `interactions.ts`, `state.ts`, `createGame.ts`, `cityLife.ts`, `worldStreaming.ts`; new `driveObjective.ts` and tests. Geography/art: `worldGeography.ts`, `coastalLandscape.ts`, its cleanup/visibility tests and the existing geography-contract test. UI: `App.tsx`, `CityMap.tsx`, `MapLayers.tsx`, new `refinement.css`, `useOverlayFocus.ts`, and its stylesheet import in `main.tsx`. Tests: new `refinementPass.spec.ts` / `refinementExtended.spec.ts` / `refinementFocusCoast.spec.ts`, added registry cases in `livingCity.test.ts`; home/wardrobe browser selectors updated only for the renamed Character / Home map action. Prior tests are not deleted. This inventory is refinement-specific; the branch also retains uncommitted earlier M2/M3 files listed above/in Git status.

### Refinement verification — actual outcomes

- Final full `npm run check`: **154 unit tests / 31 files passed**, formatting/lint/TypeScript/build passed. Existing large renderer-chunk warning remains. Final asset validator: **133 runtime files; zero GLB errors**. `git diff --check` clean.
- An early unit check failed the old >50 m coast-margin assertion after the intentional narrowing. The geometry contract was updated to its new >12 m minimum while retaining the non-traversable/outside-bounds checks; subsequent full checks passed.
- Initial integrated fixed-viewport browser run: **passed in 16.7 minutes**. This verified the first orientation destination and exposed palette/label/arrival-position refinements. Not claimed as final visual evidence.
- Revised full flow: **passed in 14.7 minutes**. Real UI entry, Controls open/close and movement restoration, exactly one gameplay map access button, player location, manual waypoint, start objective, identified-car context action, continuous drive, completion, map arrival, NPC conversation/cancellation/resumption, checkpoint/restart and real WebGL context-loss Retry. The drive covered **152.652 m**, 756 bounded 50 ms controller updates; final car position **(30.917,163.967)**, speed **0**, health **100**, objective **complete**. The controller—not a completion command—drove continuously from entry to the actual arrival. Initial player staging beside the car isolates entry, not native on-foot traversal of that approach.
- Native-input `playable.spec.ts`: **passed in 8.9 minutes**, including walking, bench sit/stand, car entry, Chase/Close chase/Cockpit, seated steering-hand response, acceleration/braking, menu pause/continue and exit. This ran before the last isolated coastal/input/retry corrections; camera quality/feel is not accepted by numerical checks.
- The three-spec regression run had **2 passed / 1 failed (21.2 minutes)**. The failure was real: stopping routine streaming updates during menu pause also stranded a transient failed district because retries previously depended on those updates. This was repaired in the **existing** streaming owner with one bounded backoff timer for currently required failed chunks; it does not advance world simulation, change population or repeatedly stream a new region during pause. Disposal/abort cancels it. A new unit test recovers with no render/simulation updates and verifies no retry after disposal.
- The **unchanged failure-injection browser regression passed on rerun**: 1 passed / 2.4 minutes suite time (1.9-minute case). Unsupported-WebGPU fallback, district HTTP 503 retry **while the menu is open**, optional-resident HTTP 503 fallback, one canvas and expected-error filtering passed. No timeout was relaxed to manufacture success.
- Final focused browser check: search-field Escape closes the map and restores movement, map→Controls→close leaves no modal, starting the drive clears a prior unrelated waypoint, resident local directions still create a real map waypoint, conversation resumes, and both final coastal captures render without page/console errors. It passed before and after the last coastal retessellation; the latest run passed in **1.3 minutes**. This isolates the last presentation/input/recovery changes rather than pretending the earlier broad flow was rerun after every cosmetic change.

**The native wall-time observation is NOT a long-session stability pass.** `refinementExtended.spec.ts` completed its assertions in 9.8 minutes, observing **506.883 seconds after entry** with repeated map/controls cycles and zero page errors. However, software SwiftShader reported **0.092–0.336 FPS** at a fixed 320×240 viewport; the capped simulation advanced only **2.2 seconds**. Drawing was far below playable cadence even though UI cycles completed. This host is unsuitable for validating ordinary-PC gameplay performance, responsiveness quality, camera smoothness, sustained driving or a real long-session simulation soak. The prior timed-out 20-minute driving soak remains incomplete. No hardware FPS/VRAM or long-session approval is asserted.

Measured observations from `artifacts/milestone3-refinement/extended-session.json`:

| Metric                              | Observed                                             |
| ----------------------------------- | ---------------------------------------------------- |
| CDP JS heap used                    | 356.91–404.28 MiB; first 404.28, last 384.64 MiB     |
| Residents / visible residents       | 16→33 / 10–23 visible; below existing capacity bound |
| Scene meshes                        | 8,536→8,799                                          |
| Materials / textures                | 780→807 / 307→324                                    |
| Skeletons / animation groups        | 35→52 / 198→282                                      |
| Asset-stream failures / page errors | none / none                                          |

Resource growth coincided with initial resident admission and texture warming; it is **not proof of leak freedom**. JS heap is not renderer-process RSS or GPU memory, and scene resource counts are not active draw calls or rendered triangles. High-density multi-district and hardware sessions remain required.

### Inspected fixed-viewport evidence

All images are **actual 960×640 browser frames**, no crops, composites, viewport resizing or generated mockups. No video was recorded for this refinement. The broad-flow pictures use the real controller/renderer; movement through the drive is bounded accelerated simulation with sparse rendering, not a native-time/FPS demonstration. NPC/coast positions are staged and disclosed. `verification.json` records the drive and this limitation. Pictures 01–10/12–13 came from the broad flow; 11/14 were refreshed by the last isolated coastal/input check. All fourteen were opened and inspected.

| File in `artifacts/milestone3-refinement/` | What it shows                                           |
| ------------------------------------------ | ------------------------------------------------------- |
| `01-main-menu.png`                         | Actual main menu                                        |
| `02-clean-gameplay-controls-hidden.png`    | Clean HUD, Controls hidden, one minimap access          |
| `03-controls-open.png`                     | Readable on-demand Controls drawer                      |
| `04-map-player-location.png`               | Locate player / real geography                          |
| `05-destination-waypoint.png`              | Real street route and arrival waypoint                  |
| `06-vehicle-context-action.png`            | Actual identified vehicle entry option                  |
| `07-vehicle-gameplay-objective.png`        | Driver/chase gameplay and active objective              |
| `08-objective-arrival-complete.png`        | Stopped vehicle, real River Gardens ring and completion |
| `09-objective-map-arrival.png`             | Completed arrival matches player/map location           |
| `10-resident-interaction.png`              | Identified live resident conversation                   |
| `11-coastline-water.png`                   | Final head-on coastal context                           |
| `12-return-menu.png`                       | Return/Continue with retained position                  |
| `13-recovered-city-world.png`              | Playable world after actual context-loss Retry          |
| `14-oblique-coastal-context.png`           | Final oblique street/coast relationship                 |

**Visual limitations observed, not concealed:** the water is now visibly blue with shared shoreline/beach/shallows and rocks rather than hidden behind a distant ground square. However, the retaining wall/corner still reads as a hard urban boundary, slope striping remains visible, coastal stones are procedural, and scenery is sparse. The extra tessellation did not make this authored natural coastline quality. These aspects remain **partial**, not final world-art acceptance. Existing character/vehicle fidelity, foot contact/clipping in every pose, camera shake and richer environmental detailing also remain owner-review items. Unsupported interiors, door/service actions, natural vehicle entry/exit and recorded ambience were not fabricated. The entire legacy wardrobe/home/clipping browser suite was not rerun in this refinement; its map-action selector was updated for the new Character / Home label, with existing assertions retained.

No push, PR, merge, commit or branch switch was performed. Current working tree remains the cumulative reviewable M2/M3 work on `arena/b6943769-codeverse`.

### Next geography milestone — bounded expansion plan

1. Owner review of the current edge and a shared master coastline/road/height specification before adding land. Choose one small Bayfront promenade access pilot, connecting only existing streets, pedestrian routes and vehicle parking.
2. Bake a varied retaining-edge/promenade/shore mesh from that specification, with physical access rules and precise collider, sidewalk, navigation and map updates together. Preserve non-traversable water until swimming/boats are explicitly scoped.
3. Add one authored natural inlet/lookout and a small linked countryside route only after the pilot passes traversal, vehicle turn/parking, NPC pathfinding, streaming and map correspondence tests. No decorative bridge, town or route should be advertised as reachable before its connection exists.
4. Establish hardware GPU/frame-time/VRAM budgets and streamed detail tiers using the pilot. Review roughness/terrain/water/vegetation at native camera distances and in day/night lighting before district-scale replication. Full beaches/islands/towns, natural traffic entry/exit and richer NPC services remain future scope, not disguised as completed here.
