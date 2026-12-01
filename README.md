# CodeVerse

A PC-first, playable browser city built with React, TypeScript and Babylon.js. Continue exploring the original Central Plaza, connected districts, market arcades, gardens, the Linden neighbourhood and Northgate centre. The connected world now spans 828 × 800 metres, with 72 additional developed street blocks and six new public gardens. Local assets include eight resident appearances plus the retained player and three vehicle models. No backend, account, credentials or external asset CDN is required.

**PR2 and PR3 are merged checkpoints.** The current graphics branch adds a bounded character/home and pause-map pilot, not more geography. It is not the completed graphics overhaul. The [original CodeVerse reference](docs/reference/README.md) remains the visual benchmark. City/character/vehicle fidelity is not accepted as reference quality. **Camera/building-edge shaking and occupied-player visibility remain owner-review acceptance issues**—automated checks do not close them. The owner handles gameplay recording/review; this repository does not store capture galleries or per-update reports.

## Run

Node **>=22.12.0 <27**; `.nvmrc` pins Node 26.13.1. Node 22 and 26 checks are recorded in `docs/m3-final-validation.md`. Node changes affect the toolchain, not Babylon.js GPU performance.

```sh
npm ci
npm run dev
```

Open `http://localhost:5173`. In Arena, use the **Website live preview** rather than your laptop's localhost. Servers bind to `0.0.0.0` and accept the Arena HTTPS preview host. Do not expose the development server directly to the public internet.

Production:

```sh
npm run build
npm run preview -- --host 0.0.0.0 --port 4173
```

On Windows PowerShell use `npm.cmd` instead of `npm` if script execution policy requires it. Use current Chrome/Edge with hardware acceleration enabled. WebGPU requires HTTPS or localhost and a compatible adapter/driver.

## Controls

| Action                             | Control                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Walk / run                         | WASD or arrows / hold Shift                                                                             |
| Look / zoom                        | Mouse drag / wheel                                                                                      |
| Interact / sit / stand / enter car | E                                                                                                       |
| Drive                              | W/S accelerate/reverse, A/D steer, Space brake                                                          |
| Driving camera                     | V cycles chase → close chase → cockpit; every entry starts in chase                                     |
| Exit                               | E when stopped; requires a collision-free exit                                                          |
| Full map / controls                | M / H; Escape closes the overlay                                                                        |
| Navigate                           | Click the circular minimap; choose a destination or click a full-map street; Clear removes the waypoint |
| Pause / reset                      | Escape / R                                                                                              |

Menus and background focus loss suspend gameplay. Actual health drives the outer arc of the circular minimap: substantial vehicle impacts cause injury, safe rest slowly restores health, and R/recovery returns to the plaza. This is an exploration health system, not combat. The actual seated character remains enabled in occupied cars; the driving poses use sampled steering hand placements. Natural entry/exit and live foot IK are still unfinished.

The first visit opens with a skippable in-world plaza camera move and Play / Settings / Controls / Exit menu. Play remembers that the opening was seen; subsequent visits show the main menu. Continue restores a validated on-foot exploration checkpoint when one exists (not a serialized traffic/NPC world). Escape returns to the menu without moving the player. Settings includes a persisted daylight-exposure adjustment; Exit offers a safe tab-close screen because browsers do not permit a page to close a user-opened tab.

## Character and fitted wardrobe

First-time Play opens selection. The genuinely paused map (**click the circular minimap / M**) offers **Go Home**; the main menu also offers **Character / Home**. The studio uses the same scene, character/equipment pipeline and engine, with isolated lighting/camera/layer. World movement, NPC/traffic timelines, world lights/shadows and unnecessary streaming/planting/signal updates are suspended there. Drag to orbit, scroll to zoom, or use the rotation slider. Opaque room walls are outside the allowed orbit; the full-screen map shows only existing city geography.

Four complete MIT Rocketbox presets remain available. The **City casual male** and **Belted city jacket female** additionally support independent **Utility gilet**, **Fitted cargo trousers**, **Chelsea boots** and **Smart glasses**, alongside the graduation cap. These are body-specific skinned garments/rigid accessories, not thumbnails or a universal clothes-fitting system. Female Chelsea boots automatically pair with the fitted cargo trousers to cover the original tall-boot shaft. Unequipping restores the corresponding original clothed body region. Summer/office presets retain complete outfits but reject unfitted separates; no hair/swimwear categories are advertised as working.

**Save outfit** equips the actual player and saves browser storage; **Save & return / Enter city** confirms and leaves. **Cancel** discards unsaved preview changes. Position, health, controller and vehicles are retained; saved appearance is restored after reload. Milestone 3 separately stores a validated on-foot location/heading checkpoint; driving, seating, health, NPCs and traffic are not full-world saves. Loading errors keep the prior working character and expose Retry. Garments borrow cached geometry/materials and use the live body's skeleton; they do not add independent animation rigs per item.

The female default now uses genuine pinned 2048px source textures. Both default heads receive source-specular-derived roughness, and hair cutout/material response is tuned. Existing gait clips use phase-preserving walk/run changes and a short weighted crossfade; these are not new mocap, facial animation, foot IK or a new high-resolution protagonist mesh. Studio lighting/background/surface presentation and bounded plaza frontage/material/foliage changes are implemented, but modern-PC art quality, detailed clipping under all poses, camera shake and real-device performance still require owner review. [Actual sources, licences and fitting limitations](public/assets/characters/ATTRIBUTION.md).

## Milestone 3 living-world integration

The existing population, traffic, sidewalk graph and interaction registry are extended, not replaced. Nearby walking residents expose a facing/range/clear-approach **Talk to …** prompt. Use **E** to begin, ask for local directions, mark an actual nearby parcel's street approach on the map, or say Goodbye/**Escape**. The resident retains its route and resumes after the conversation; exploration is intentionally paused during this bounded interaction. This is not generative/voiced dialogue or a quest system.

Resident intentions now prioritize traffic danger over ordinary travel, with explicit activity/navigation/attention states and bounded local obstacle steering. The existing simulation clock also changes sun/ambient/sky/fog response. Both maps share the actual coastline context and water-basin data with the renderer: the dashed boundary remains the traversable city, not a promise of new walkable islands. A small surrounding coastal landscape is not the complete geographic reconstruction.

Loading shows measured bundle counts only for the known resident/vehicle phase and honest stages elsewhere. Graphics errors offer a clean **Retry initialization**; Settings includes **Restart graphics session** without reloading the page. Hidden tabs stop rendering and retain the existing pause-on-focus-loss policy. Settings also mutes the original gesture-unlocked procedural UI/footstep cues; recorded ambience, voices and engine sounds remain unavailable.

Run `CAPTURE_MILESTONE3=1 npx playwright test tests/livingWorldMilestone3.spec.ts` for actual browser screenshots and silent video (requires Playwright's ffmpeg tool). Without the flag, evidence recording is off. Existing browser tests use the real launch menu helper rather than a gameplay bypass. See [implementation, ownership, verification and explicit unfinished scope](docs/milestone3.md). Native hardware performance, full night lighting, new contextual animations, high-fidelity replacement art and broad world reconstruction remain open.

### Milestone 3 refinement controls and orientation

The clickable circular minimap / **M** is the single gameplay map entry. **Controls / H** opens a compact side drawer; close it with its Close button, H or Escape. Controls are hidden by default. The atlas supports searchable real parcels, objective/vehicle/waypoint markers, drag/arrow panning, wheel/+− zoom and Locate player/Home. Coastal scenery outside the dashed boundary is not a route destination.

Contextual actions now list all eligible nearby targets. **E** uses the selected one; **Q** cycles targets; contextual buttons select/trigger through the same validated registry. Occupied seats, blocked approaches and unsafe moving/obstructed vehicle exits show disabled reasons. NPC conversation/directions/cancellation remain unchanged.

**Drive to the City** is an optional cross-city orientation drive, not an outside-city spawn or story mission. Start it from the HUD or map, enter a real parked vehicle, drive at least 65 m to the actual **River Gardens arrival (31,169)**, and stop near the arrival ring (8 m detection radius). The route and world ring share this location. Orientation progress survives restart separately from the on-foot checkpoint. No teleport/debug command marks arrival complete.

`CAPTURE_M3_REFINEMENT=1 npx playwright test tests/refinementPass.spec.ts` captures the complete flow at a **fixed 960×640 viewport**. Controller driving uses normal key handlers with explicit bounded accelerated simulation; screenshots are real frames, not native-FPS proof. `tests/refinementExtended.spec.ts` separately observes eight minutes of native wall time without simulation overrides. See the [refinement results and expansion plan](docs/milestone3.md).

## Living-city foundation

The northern extension is connected to the shared road/map/streaming network and includes housing, a community hall, commercial centre, service location and marked parking. Approach a bench from its front for **E — Sit**, then E to stand; occupied seats are reserved across player/NPC users. Seating blends between authored skeleton poses, not motion-captured sit-down animation.

The three real vehicle models have separate powertrain caps (hatch 140, SUV 190, sports concept 220km/h), mass/force/braking/grip/steering/wheelbase parameters and sprung ride-height presentation. These are gameplay specifications, not manufacturer claims or a full suspension physics solver. Traffic uses road-class limits and slower corner speeds, never the vehicle's top speed as a city cruising target. Functional signal phases share one clock with lane AI and curb-crossing checks. A marked fictional police SUV patrols under those same traffic rules; there is no crime/wanted/chase system.

Population plans use district/activity density, activity time and an FPS-aware admission cap, with nearby spawning, far retirement and distance simulation tiers. Eight resident sources include distinct Rocketbox outfits and three individually verified Vinish older characters. Obstacle-tested sidewalk/crossing paths replace frontage-only pacing for streamed residents; role/time-based admission and dwell, conversation pauses, park bench approaches and a rig-specific authored phone-check pose are implemented. The 581 resident plans are logical plans, not 581 simultaneous rendered people; local admission remains performance-bounded. Full home/work schedules, natural gesture/facial animation, shops/building entry, buses and dynamic city-wide vehicle spawning remain unfinished.

One supported owned-vehicle journey runs between two real Linden parking places: approach, pose-blended boarding, lane/signal driving, low-speed parking, checked alighting and continuation on foot. It is a bounded integration case, not a general destination/parking planner or polished door/entry animation. Other traffic remains a persistent routed fleet. Marked stationary parking is distributed along northern courts and the industrial service edge, including a police parking place. Car silhouettes/interiors still require replacement-quality art.

The developed outer ring adds Alder Heights, Civic Heights, Oakridge, West Commons, Eastgate Business, Glassworks, Marina Gardens and Bayfront while retaining the central city. Housing, apartments, office/tower families, merchant arcades, workshops, six parks, 13 parking forecourts and eight additional traffic circuits share the physical road/map/collision network. Selected licensed cinema, hotel, farmhouse, kiosks and bus shelters are baked into parcel-owned chunks rather than layered over replacement buildings. This is a connected development milestone, not acceptance of whole-city composition, architectural variety, smooth streaming, visual quality or device FPS.

## Graphics

- `/` or `/?renderer=auto`: prefer WebGPU, fall back only after support/init failure.
- `/?renderer=webgpu`: require WebGPU; visible error instead of silent fallback.
- `/?renderer=webgl2`: require WebGL2, never WebGL1.
- `?diagnostics=1` enables opt-in diagnostics; normal gameplay has no developer panel. H includes backend information and credits.

No smoothness, laptop-FPS or reference-art acceptance claim follows from software-rendered tests. Traffic and pedestrian routing are limited, the world is finite, most interiors are facade depth rather than enterable rooms, and clothing/character art and original vehicles need more refinement. Multiplayer, economy and learning backend are not implemented.

## Develop and test

```sh
npm run check           # formatting, lint, TypeScript, unit tests, production build
npx playwright install --with-deps chromium  # once, on a development machine
npm run test:e2e        # separate browser/controller tests
```

Browser tests use a text reporter and do not capture screenshots/traces by default. `CAPTURE_MILESTONE2=1 npx playwright test tests/graphicsMilestone2.spec.ts` exercises fitted separates, both rigs, asset-failure rollback, repeated studio/switch cycles, movement, persistence and cockpit equipment visibility, with real temporary browser captures in ignored `artifacts/milestone2/`. No generated/mockup evidence is used. Without that flag it writes no captures. `tests/characterHome.spec.ts` covers genuine map pause, accessory-load failure/retry, switching complete outfits, repeated cap equip/unequip resource counts, player/shadow replacement, saved appearance reload and rendered-cap hiding in cockpit view. NullEngine tests additionally exercise 60 shared-source character copies and repeated home light/camera restoration. These are bounded correctness checks, not an extended real-device soak or visual-quality acceptance; run software browser tests in isolation on small-memory hosts. `tests/stability.spec.ts` exercises three continuous loaded-controller return trips plus boundary impact/reverse/exit recovery; it accelerates simulation with sparse rendering and is **not** native-time/FPS/visual acceptance. `tests/rendererRecovery.spec.ts` tests unsupported-WebGPU fallback and a transient district HTTP 503 retry, not successful hardware WebGPU operation. Keep the separate native-input `playable` regression alongside these checks. Temporary test output belongs in ignored `test-results/`. `CAPTURE_DEBUG=1` opts into temporary local screenshots; `PLAYWRIGHT_SOFTWARE_RENDERING=1` enables slow software smoke tests, not performance benchmarks. An existing Chromium may be selected with `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

## Repository

- `src/app/`: immersive HUD, minimap, full map and navigation UI.
- `src/game/`: shared city layout, rendering/streaming, movement, camera, vehicles, health and population; colocated unit tests.
- `src/graphics/`: renderer policy, lifecycle and optional diagnostics.
- `public/assets/world/`: active resident world, hero, vegetation, sky and lighting.
- `public/assets/city/`: streamed districts, derived LODs, vehicles and additional characters.
- `public/assets/licenses/`, `public/assets/provenance/`: required notices and pinned-source integrity records.
- `assets/surfaces/`: original surface inputs for offline world/vegetation authoring; not copied into browser builds.
- `scripts/art/`: reusable authoring recipes and one isolated, locked optional SDK. **Not needed to run/build the game.**
- `tests/`: browser correctness/regression tests.
- `docs/`: [technical architecture](docs/foundation.md), [original reference](docs/reference/README.md), and historical long-term plan. Current instructions supersede historical scope gates.

[Asset credits and rights](public/assets/README.md) · [Optional art tools](scripts/art/README.md)

Generated captures, logs, build output, raw downloaded FBX/TGA sources and caches do not belong in Git. Retired milestone reports and old asset versions remain recoverable from Git history rather than being shipped with the game.

### Final M3 validation and next milestone

See [the final refinement ledger](docs/m3-final-validation.md), [repeatable owner-hardware validation](docs/hardware-validation.md), and the [living-city technical proposal](docs/living-city-roadmap.md). The proposal is not implemented scope. Hardware performance and camera/art approval are separate from toolchain and correctness checks.
