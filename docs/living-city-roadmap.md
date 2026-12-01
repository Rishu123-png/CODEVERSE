# Next milestone proposal — a convincing living city

**Design only. Not implemented or approved for implementation by this document.** Build incrementally on M3's renderer, character/wardrobe pipeline, `InteractionRegistry`, `residentMind`, `cityLife`, sidewalk navigation, reservations, traffic, audio owner, world streaming and shared map coordinates. No separate demo, second NPC manager, per-NPC cloud agent, story campaign or automatic population increase.

## Product target and decision gates

A small place where people visibly have reasons to be there, speak naturally, react consistently and can be revisited is more valuable than hundreds of idle models. First pilot: Central Plaza → one adjoining neighbourhood → a coastal public space. The rest of the current city stays usable. Expansion/reconstruction requires the owner's map reference and approval of the spatial plan first.

Before production, owner supplies the map again plus its intended north, scale or two known distances, landmark identities, which districts are traversable, intended road classes, and any required bridges/islands/interiors. A source image by itself is not surveyed geometry. Request those facts, don't silently invent them. No proprietary map or art from another game is imported.

## Research and transferable principles

These are public-source observations and **our proposed design interpretations**, not reverse-engineering of proprietary engines, personal hands-on reviews, or claims about undisclosed GTA VI AI. Publisher descriptions/trailers cannot establish the internal simulation architecture.

| Reference                               | Public evidence reviewed                                                                                                                                                                                                                            | Design interpretation for CodeVerse                                                                                                                                                                         |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GTA series / GTA VI public presentation | Rockstar's official VI page presents people, places, regional identity and public trailers. [1](https://www.rockstargames.com/VI)                                                                                                                   | Author recognisable silhouettes, transitions and connected neighbourhoods. Let nearby activities and audio establish place; avoid procedural prop soup. No claim of replicating its technology or fidelity. |
| Gangstar Vegas                          | Gameloft describes varied urban encounters, traffic and multiple ways to traverse its open city. [1](https://www.gameloft.com/blog/players/enjoy-open-world-chaos-gangstar-vegas)                                                                   | Short, discoverable activities reached by normal walking/driving; clear entry/exit feedback. Do not import its combat, monetisation, missions or fictional excess into this no-story scope.                 |
| Free Fire                               | Official patch notes discuss minimap feedback, clearer damage/interaction cues, reduced delays and map file/performance work. [3](https://ff.garena.com/en/article/1306/)                                                                           | Responsiveness and map readability are visual quality. Measure response latency; mark actual interactables; ship bounded asset budgets and low-cost distant detail, not lower close quality.                |
| PUBG                                    | The official developer Steam post discusses sound as gameplay information, volume reduction, perspective-dependent sound and vehicle/road sound improvements. [3](https://steamcommunity.com/games/578080/announcements/detail/1595883107410499666) | Mix for information, not loudness. Engine, tyres, steps, proximity and interior/exterior acoustics should explain actual state without drowning dialogue.                                                   |

Progression proposal: optional discovery journal, remembered acquaintances and unlocked local knowledge rather than mandatory missions, grinding, loot boxes or a copied progression economy. Owner must approve any rewards beyond cosmetic/local discovery feedback.

## A. Voice dialogue: English, Hindi and Hinglish

### Practical generation options

No model, paid service or voice asset is added in this task. Each chosen voice needs a recorded source/version, per-voice terms, output redistribution rights, speaker consent where applicable, sample hash and attribution. A project's code licence is **not** a blanket licence for every downloaded voice, recording or model.

| Option                               | Benefits / limits                                                                                                                                                                                                                                                                                       | Cost and decision                                                                                                                                                                                                                                                                                                                |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Build-time Kokoro candidate          | Upstream documents an 82M model, Apache-licensed weights, selectable voices, English and Hindi language pipelines. Code and model/voice artefacts must still be individually pinned/reviewed; repository support is not proof of natural Hinglish pronunciation. [1](https://github.com/hexgrad/kokoro) | No mandatory per-request vendor fee for local generation; budget workstation compute, editing and human review. Preferred first audition candidate, not an adopted dependency.                                                                                                                                                   |
| Build-time Piper candidate           | Maintained OHF engine; selected voice/model cards and training provenance need separate review. Upstream explicitly links voice licensing/commercial-use guidance. [Piper repository](https://github.com/OHF-Voice/piper1-gpl)                                                                          | Local generation avoids per-play API bills. Review the maintained engine's GPL terms before distributing tooling and inspect **each voice**; do not assume old archived-engine licensing applies.                                                                                                                                |
| Browser `speechSynthesis` fallback   | Small application integration; installed voices/languages vary by OS/browser, may be network-backed, cannot guarantee stable identity, timing or export rights                                                                                                                                          | No application-managed API bill, but unreliable as the main cinematic/character voice path. Optional user-controlled accessibility fallback only.                                                                                                                                                                                |
| Consenting human performers          | Best control over Hindi/Hinglish phrasing, emotional timing, identity and legal releases                                                                                                                                                                                                                | Obtain written quote and usage/redistribution permissions; small edited pilot first. Never clone a real person or performer without explicit consent.                                                                                                                                                                            |
| Optional hosted TTS batch generation | Could improve a weak language/voice but adds billing, credentials, provider terms and dependency risks                                                                                                                                                                                                  | Present current regional quote and output-use terms to owner first. Example Azure F0 allowance is distinct from paid S0, not an unlimited free service. [1](https://learn.microsoft.com/en-us/answers/questions/1654938/text-to-speech-s0-standard-tier-0-5-million-charac) No integration or guaranteed price in this proposal. |

**Recommendation:** offline-authored, reusable speech packs, not runtime inference in the render thread and not one network call per NPC utterance. First listening trial: 20 lines × 3 language styles × 4 voice identities = 240 clips. At 60 characters per clip this is about 14,400 characters; a hosted quote of P currency units per million characters would cost `0.0144 × P`, plus retakes, storage, tax and editing. This is a planning formula, not an advertised vendor price. Local generation still has labour/compute cost. If Hindi quality fails human review, commission a small voice pack rather than masking mispronunciation with subtitles.

### Integration architecture

- `DialogueCatalog`: semantic intent IDs, language, context predicates, legal attribution, subtitle text, voice profile, duration, word/phoneme/gesture cues, cooldown group and variants. Keep meaning in data, not random sound selection.
- `DialogueDirector`: one owner for a conversation's participants, reservations, turn-taking, interruptibility and lifecycle. Extend existing conversation start/end/cancel semantics; never freeze an actor without an owned cancellable session.
- `VoiceAssetCache`: immutable content hash of `{text, locale, voiceVersion, style, generatorVersion}`; prefetch only likely nearby utterances; byte-bounded decoded-audio LRU, abortable loads, fallback to text, no retry storm. Reuse encoded audio across NPCs with the same profile, never duplicate buffers per resident.
- Voice packs use separate locale manifests (`en-IN`, `hi-IN`, `hi-Latn` content conventions). Hinglish is authored natural code-switching, not sentence fragments spliced with abrupt English/Hindi voices. Native-speaker review of place names and number pronunciation is required.
- Optional subtitles/text, adjustable scale, speaker name, replay-last-line and mute voice independently. Choices remain keyboard/mouse accessible. Spoken lines carry the information; reading is not required to follow greetings/directions. Voice-only still retains accessible controls; subtitles never silently disappear after a failed audio load.
- Proximity NPC–NPC conversations reserve both actors and a place; 2 speakers alternate with 150–450 ms authored response gaps and breathing space. Voice priority: player-addressed > danger/relevant response > nearby social > ambient. Do not talk over another conversation.
- Initiating residents use range, visibility, prior acquaintance and interruptibility. At most one unsolicited player greeting per 45 s and none during overlays, vehicle entry, another dialogue or a recent decline. A wave/name cue precedes speech; ignoring it safely returns to schedule.
- Variation: at least 8 semantically appropriate alternatives per frequent greeting group; shuffle-bag with recency memory, time/weather/location predicates and per-NPC/player cooldown. No line repeats within 5 minutes unless requested or essential. Emotion is deliberate profile/state metadata, not random pitch shifting.
- Pause/hidden/context loss cancels/fades utterances, releases sessions and preserves the correct conversational state. Resume must not stack stale speech. Local player preferences persist; conversations and audio handles do not.

Pilot gate: 10-minute English, Hindi and Hinglish sessions independently reviewed by speakers of each; 95% lines understandable without reading, no unintended overlap, no offensive/mispronounced identity/place lines, cancellation releases all reservations within one simulation update. These are future targets, not measured M3 results.

## B. Resident intelligence on the current tiers

Extend the existing intent arbitration, not an LLM per actor:

1. **Stable profile:** ID, occupation, home/work/recreation anchors, preferred language/voice, sociability, patience and routine variability. Occupation locations must be real accessible parcels.
2. **Needs:** bounded hunger/fatigue/social/comfort values integrated at coarse frequency; seeded daily variation. Needs adjust destination scores, not teleport actors or invent shops behind sealed facades.
3. **Schedule:** authored work/commute/recreation windows with feasible travel time and dwell. Existing commuter/traffic ownership remains authoritative. Late actors choose a fallback, not a navigation speed cheat.
4. **Perception:** spatial-grid neighbours, distance/FOV and collision-tested visibility. Event queue for actual near-miss, obstruction, horn, player greeting and environmental state. No all-pairs scene scans.
5. **Decision:** utility scores select intents at 2–5 Hz nearby; priority overrides for danger/conversation/reservation. Hysteresis/minimum dwell prevents oscillation. Locomotion and collision still update at normal simulation cadence.
6. **Memory:** bounded last encounters, declined greetings, recent route failures and social familiarity. Versioned local save keyed by stable ID, at most 16 significant entries/resident. No recording of microphone/chat content; no analytics by default.
7. **Coordination:** owner-stamped seat/meeting/shop/vehicle claims with expiry and cancellation on retirement. Shared actor↔vehicle and pet-owner ownership prevents hidden reservations and duplicate control.
8. **Crowds:** density-aware preferred velocity and shared sidewalk/crossing rules, not crowd repulsion that moves residents through walls. When access fails, wait/replan from the real point with bounded attempts.

Near full-tier actors: perception/decision budgeted round-robin; far coarse-tier: destinations/schedule at 0.5–1 Hz; dormant: only event/schedule summaries, no animation/physics, no giant catch-up on admission. Keep present capacity until hardware evidence justifies expansion. Debug inspector is opt-in, never permanent HUD.

Gate: 12 named pilot residents complete work→recreation→rest over two accelerated days, with real walking/commuting, no teleports; interrupt/release/replan each activity; 100 conversation cancellations and retirements leave no claims or frozen actors; no repeated choice flip-flop above twice/second.

## C. Natural animation and camera

- Inventory every adopted rig/clip first: licence, hierarchy, root motion, height, Sit compatibility, wardrobe deformation and upper-body mask. Reject incompatible motions; no forced clip-name compatibility claims.
- Preserve existing gait phase/crossfade pipeline. Add state-owned start/stop/turn transitions before complex gestures. Separate locomotion from additive head/gaze and upper-body gestures; use quaternion joint limits and weight fades.
- Greetings, pointing to actual waypoint bearing, hand gestures, phone use and conversational poses require authored clips or rig-verified keyframes. Idle is still the fallback and must not be relabelled as talking animation.
- Gaze: limited head/eyes toward speaker with intermittent natural look-away; do not twist the whole spine indefinitely. Phone use owns the hand attachment and stops before locomotion/entry.
- Sit transitions need approach marker, swept clearance, seat reservation, rig-specific pelvis/foot fit and safe stand point. Never warp directly to an occupied chair.
- Vehicle entry/exit pilot only after a vehicle's door hinges, cabin, steering position and clips are proven compatible. Reserve car + doorway, align approach, open animated door, seated transition, close, release. If blocked/cancelled, unwind safely. Existing instant safe entry stays until a genuinely working replacement exists.
- Foot IK optional on supported rigs: ground probes, limited leg solve, stance-weight lock; disabled when seated/in vehicle. Do not implement global IK before measuring its cost and verifying shoes/garments on both protagonists.
- No shake by default. Motion preferences must control any future additive camera effects. Current no-shake orbit/driving camera ownership and collision tests remain prerequisites.

Gate: both protagonists × supported outfits × 10 close poses, full shoes visible; no inverted knees, stretched wrists, floating phone or foot penetration >3 cm in stationary contact on supported surfaces. Owner approves actual clips at native cadence, not just skeleton counts.

## D. Pets and animals

First pilot: two licensed/original dogs with two owners, not a city-wide animal spawner. Inventory skin/animations and scale before adoption.

- Extend the shared navigation/occupancy interface with species dimensions and allowed areas; no access to roads except owner-controlled crossings. Dogs do not reuse a human standing hull or blindly copy owner coordinates.
- Behaviours: follow at variable heel offset, sniff a valid nearby point, explore within a leash radius, rest, play with a compatible clip, greet when safe, return. Independent choices are constrained by safety and owner state.
- `PetOwnerSession` joins owner intent, pet goal, leash length and crossing readiness. Owner waits if pet is behind, pet yields at furniture, both cancel cleanly on dialogue/retirement. Leash is one bounded curve with end attachments, not physical rope simulation.
- Player interaction checks owner permission, approach, animal state/range and cancellation. No petting claim until hand-to-animal contact and animation are actually fitted.
- Stream/retire pair atomically; profile memory persists, transient leash/animation/audio handles do not. Dog-only navigation failures back off and request owner wait; never teleport through benches.

Gate: 20-minute native walk/rest/play test including crossings, benches, owner conversation, blocked routes and restart; no road-running, leash overstretch, clipped owner collision or orphaned pet. Animal quantity increases only after this passes.

## E. Reconstruct a genuinely navigable owner-referenced world

1. **Reference intake and spatial plan (approval gate):** establish metres-per-pixel, north, world origin, water level, terrain elevation intent and a landmark/road gazetteer. Separate reference facts from inferred design. Owner reviews labelled greybox overlays and questions before geometry expansion.
2. **One authored world schema:** versioned world ID; spline road centrelines, lane widths/direction/speed, intersections/crosswalks, sidewalk polygons, parcel/building envelopes, terrain height/biomes, shoreline/water polygons, landmark entries, parking and transit stops. Render meshes, collision, minimap/atlas, NPC nav and traffic graph derive from this—not separate hand-drawn approximations.
3. **Pilot reconstruction:** build one connected district and transition while keeping current world accessible behind an explicit world version. Never swap collision during an active session. Validate pedestrian clearances, turning radii, safe parking and actual building entry eligibility.
4. **Terrain and water:** shore profile sampled by spatial distance, explicit beaches/rock edges/retaining structures, continuous normals/material blending. Author natural coves versus urban quay edges intentionally. Avoid square ocean land planes and screenshot-only distant dressing.
5. **Streaming:** keep current district detail/proxy owner, cancellation, retry and shared texture pool. Bake meshes/material batches by district and material; stable IDs and hashes. Preflight every source licence and measure compressed/uncompressed residency before adding it.
6. **Navigation:** lane graph for cars with intersection turn restrictions; sidewalk/navmesh connections for pedestrians; final parcel approach point distinct from building centroid. Route requests return unreachable if no legal path; never draw across inaccessible terrain for convenience.
7. **Migration:** old checkpoints/waypoints/objective destinations migrate through stable landmark IDs, otherwise fall back to a real approved spawn with a clear notice. Do not restore inside new buildings or on removed roads.
8. **Validation:** golden landmark/map pixel projections, graph reachability per entrance, swept hull drive checks, 0.5 m route samples against solids, coastal map/mesh samples, bridge height/clearance and boundary tests. Native driving and walking through every pilot connection remain mandatory beyond graph tests.

Gate: owner signs off reconstruction overlay against supplied map; zero unintended isolated road/sidewalk components; every displayed destination has a valid final approach; 10 representative native journeys match map landmarks and do not cross water/buildings. No map image masquerading as the world.

## F. State-driven vehicle audio

Extend `gameAudio`'s session ownership into one audio context/mixer with independent master, dialogue, vehicle, environment, UI and radio gains. Preserve gesture unlock, persisted mute, hidden suspension and teardown. Avoid creating a context per car.

- `VehicleAudioState` reads real throttle/brake, wheel speed, grounded contact, slip/contact events, surface ID, cabin camera and engine state. An idle vehicle does not sound like full acceleration.
- First licensed/original pilot pack: idle/low/mid/high loops, load/coast variants, braking, tyre roll/skid, surface transitions and collision samples. Seamless loops crossfade by normalised RPM/load; speed alone is not RPM. If physics has no gears, a clearly bounded audio-only RPM model must be labelled and driven from real speed/load, not presented as actual transmission simulation.
- Two distinct vehicle packs initially; no pitch-shifting one engine into all vehicle classes. Optional gear-change events only when a consistent drivetrain model exists.
- Audio emitters spatialised by actual car positions and culled beyond audibility. Occupied cockpit uses quieter exterior/high-frequency roll-off plus restrained cabin resonance, not a second simultaneous full engine.
- Tyre/braking intensity follows actual slip/braking/contact; no continuous squeal while parked. Road surface comes from shared world material regions.
- Pool reusable nodes/buffers; fades on entry/exit, despawn and restart avoid clicks. No undecoded audio fetch while handling collision.

Gate: recorded idle→accelerate→coast→brake→stop sequence matches telemetry; interior/exterior A/B, two cars audibly distinct, 20 entry/exit/restart cycles leave no nodes playing after disposal; critical dialogue remains intelligible.

## G. In-game radio

Two pilot stations with distinct identities plus Off, using original or individually licensed tracks and approved presenter speech. A streaming URL or a track being online is not permission to redistribute or perform it. Maintain rights ledger for composition, recording, attribution, regions and expiry. Never use GTA/film/popular-game music without rights.

Low default radio gain (initial target 15% independent control), station switching/on/off, saved station/volume, 250–600 ms crossfades and queue continuity. Dialogue automatically ducks radio ~12 dB with fast attack and slower release; braking/horns/relevant environment remain audible. Independent sliders and mute work without restarting the engine/context.

Stream encoded long tracks via owned media elements where appropriate; decoded one-shot speech/SFX remain bounded. At most old+new station during transition; cancel old network/buffer work. Missing tracks skip once with bounded backoff, never block gameplay. Pause/hidden/dispose owns playback. No sudden volume jump when returning to a car or enabling sound.

Gate: 30 switches, 20 car entry/exits, mute/unmute, hidden/resume, failed track and restart; only selected station audible; no leaked media requests or clipped transitions; speech understandable over radio at default mix.

## Phases, dependencies and measurable exit gates

| Phase                                        | Priority / dependency                  | Deliverable and exit gate                                                                                                                                                                                       |
| -------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 — close M3 acceptance                      | P0, before new scope                   | Owner GPU test, camera/character/vehicle visual review, existing browser regressions and failed-soak resolution. Freeze baseline metrics with actual settings/hardware. No claim that Node 26 improves GPU FPS. |
| 1 — spatial plan + voice/animation auditions | P0, map reference/rights               | Approved reconstruction schema + one district greybox; 240 voice clips/listening report; compatible rig/door/animal shortlist with source/licence/fit evidence. No mass import.                                 |
| 2 — authored district pilot                  | P0, phase 1 approval                   | Shared world/nav/collision/map bake; real 10-route traversal and screenshot comparison; migration/fallback tests. Keep old world version recoverable.                                                           |
| 3 — social pilot                             | P1, approved voice assets + stable nav | 12 identities, memory, routines, turn-taking and 3 language styles, compatible gestures. Two-day schedule test, native 20-minute observation, cancellation/failure/retirement tests.                            |
| 4 — vehicle sound and radio                  | P1, rights-cleared audio               | Two engine packs + two stations + Off; state/mix correctness, failure and cleanup checks. No paid runtime dependency by default.                                                                                |
| 5 — owner/pet pilot                          | P2, animation/navigation established   | Two owner/dog pairs; crossing/rest/play/interaction and paired streaming gates.                                                                                                                                 |
| 6 — district-by-district scale               | P2, all pilot gates + owner review     | Expand only approved geography and budgets; repeat hardware, stream/recovery and native 30-minute sessions at each density increase.                                                                            |

No delivery-date promise before assets, map scale, hardware baseline and owner acceptance are known. Each phase ends in a reviewable same-project increment, not one giant branch rewrite.

## Proposed performance budgets (targets, not current results)

Baseline target device must be named by owner (GPU/CPU/RAM/OS/browser), initially 1920×1080, fixed exposure/settings and WebGL2. Record WebGPU separately; do not mix backend numbers. Use the new opt-in performance probe plus browser CPU/GPU profiling. Suggested initial gates for discussion:

- Target 60 FPS average, 1% low ≥40 FPS in pilot; offer a separately measured stable 30 FPS profile if the owner device cannot meet that without sacrificing close art. No approval from software rendering.
- Frame budget 16.7 ms: CPU gameplay/navigation/decision target ≤3 ms p95; visibility/render submission ≤4 ms p95; remaining headroom for animation, UI and GPU overlap. These scopes overlap—don't sum browser/Babylon counters as GPU cost.
- Pilot active draw submission target ≤700 including shadows, rendered geometry ≤2 M triangles at normal camera, source/wardrobe close LOD preserved. Profile actual counters first; scene mesh totals are not draw calls. If current baseline exceeds budget, stop and profile rather than blindly admitting more content.
- Initial detailed residents ≤24 near, full decisions ≤12 concurrently; remaining existing residents stay in coarse/dormant tiers. Preserve IDs and the existing capacity rather than introducing a second cap/spawn loop.
- New social AI ≤1 ms p95 aggregate on target CPU. At most two simultaneous nearby ambient utterances, one player conversation, two pets. No speech inference in main-thread gameplay.
- Voice pilot encoded bundle target ≤12 MB/locale, first-use nearby chunk ≤2 MB, decoded SFX/voice LRU ≤24 MB; radio not decoded in full. Text/failed-audio fallback must work offline.
- Pilot texture budget target ≤512 MiB estimated resident GPU allocation (measure format/mips, not file bytes); additional district geometry/textures must retire to baseline after repeated routes. JS heap growth ≤5% after warm-up and forced-GC comparable checkpoints over 30-minute route loops; check RSS/VRAM separately. This threshold is a proposed test, not proof from one descending heap sample.
- New district loading never blocks input; amortised admissions, abortable loads and bounded retries. No allocation storms after pause/hidden tabs. Existing renderer loss/district-503/resident-fallback tests remain mandatory.

## Risk register and stop conditions

| Risk                                                         | Mitigation / stop condition                                                                                                        |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Unknown owner GPU baseline / existing high submission counts | Do phase 0 first; no density increase or FPS claims without hardware data.                                                         |
| Map reference ambiguous                                      | Request scale/landmark clarification; approve greybox before spending on detail.                                                   |
| Hindi/Hinglish voice quality or rights unclear               | Native listening + per-voice provenance; no commercial adoption until verified; text/human-performed alternative.                  |
| Conversational repetition or audio overload                  | Recency/cooldown/priority director, bounded pairs, default ducking; fail pilot if people repeat/interrupt.                         |
| Social/nav deadlocks or orphan reservations                  | Stable owner tokens, cancel/dispose paths, bounded retries; test interruptions at every state edge.                                |
| Rig/wardrobe/door/pet fit                                    | Asset-first rig inventory; close contact screenshots/motion inspection; reject incompatible clips, don't hide with distant camera. |
| Audio licensing/billing                                      | Original/cleared packs, ledger, offline caching; explicit owner approval for quoted hosted generation.                             |
| World migration corrupts saves                               | Versioned IDs, explicit migrator and safe collision-checked fallback.                                                              |
| Scope grows into copied missions/combat/economy              | Keep living-city pilot; require separate owner authorization for those systems.                                                    |

Final next-milestone approval requires playable native footage/session review, not just tests or screenshots: readable city, intelligible dialogue without reading, believable activity, correct map/traffic, natural compatible animation and stable measured owner-hardware performance.
