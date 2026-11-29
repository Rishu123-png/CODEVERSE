# Optional asset authoring

**Not needed to run, build or test the game.** Runtime assets and the decoder are already packaged. Run from the repository root with Node22/Python3. Never install these tools into runtime dependencies, commit raw downloads or overwrite GLBs during a browser test.

## Isolated tools

```sh
mkdir -p .cache/art
cp scripts/art/package.json .cache/art/package.json
cp scripts/art/package-lock.json .cache/art/package-lock.json
npm ci --prefix .cache/art
```

One lockfile covers glTF Transform, meshoptimizer, sharp, Assimp, glTF Validator and optional vegetation tooling. Python restoration scripts use already-configured `gh` to retrieve pinned public sources; no credentials belong in chat or this repository.

## Environment and original vehicles

```sh
node scripts/art/build-city.mjs
node scripts/art/build-vehicles.mjs
node scripts/art/validate-assets.mjs
```

City is the default mode. `CITY_BUILD=0` is retained only for inspecting the smaller old district recipe in ignored cache, not for publishing it over the city. Shared geometry/collision coordinates are in `src/game/cityLayout.ts` and `districtLayout.ts`. Architecture families, towers, streets and public realm are adjacent modules. Current district/detail and LOD manifests are written together; do not copy only one chunk from another layout revision. Selected Drive originals and SHA-256/author/licence records live in `public/assets/library/`; `library-assets.mjs` verifies them before producing placed derivatives. `externalize-city.mjs` stores byte-identical images by content hash and losslessly gzip-wraps the meshopt GLBs as `.glb.gz`. Publish the manifest, chunks and `city/textures/` together. The runtime handles both server Content-Encoding decoding and untouched gzip bodies; never gzip-decode an already decoded GLB twice.

`build-surfaces.mjs` regenerates original surface/sky inputs. `build-daylight.mjs` bakes the optional pinned HDR source restored by `restore-hero.py`. These are offline authoring operations, not runtime downloads. Build outputs are validated; current validation inventory and logs belong in `.cache/art/`, never `docs/evidence/`. `measure-area.mjs` samples controller reachability, not visual coverage or graphical acceptance.

## Characters

`restore-hero.py`, `restore-pedestrian.py`, `restore-adults.py` restore pinned MIT Rocketbox inputs into ignored `.cache/g2/rocketbox`, `.cache/g3/rocketbox`, `.cache/pr2/rocketbox`, respectively. These cache names are input compatibility conventions, not separate SDKs. Provenance remains under `public/assets/provenance/` and `public/assets/city/`.

Example hero conversion (the same process works for other source models using the corresponding root/output/model/destination variables):

```sh
python scripts/art/restore-hero.py
ASSIMP_TOOLS=.cache/art/node_modules node scripts/art/convert-fbx.cjs Male_Adult_04.fbx m_idle_breathe_01.max.fbx m_walk_neutral_01.max.fbx m_run_neutral_01.max.fbx
node scripts/art/build-character.mjs
node scripts/art/pose-character.mjs
node scripts/art/pack-characters.mjs
```

`build-character.mjs` supports `ART_TOOLS`, `ROCKETBOX_SOURCE_ROOT`, `ROCKETBOX_OUTPUT_ROOT`, `ROCKETBOX_MODEL`, `ROCKETBOX_DESTINATION`, `CHARACTER_VALIDATION`, and `NPC_TEXTURES=1` (1024px). Copy/convert shared motion inputs into that output root first. Male Adult08 genuinely uses upstream `m014_*` textures; do not rename them to guess a uniform numbering scheme.

`pack-normals.mjs` JPEG94-packs only actual normal slots of the two added adults, not filename guesses. MASK colour textures must retain alpha. `pack-characters.mjs` uses WebP `lossless:true, exact:true` and asserts exact decoded RGBA equality, including transparent colour/hair alpha. Its required EXT_texture_webp must be supported by the actual browser. Run `pose-character.mjs` after regenerating the hero to restore `Sit`, `SitUrban`, `SitBench`; the two driving clips contain nine constrained hand-placement samples across steering lock, while the bench pose is static. These are authored analytic poses, not new motion capture or runtime foot IK. `build-vehicles.mjs` authors curved-panel bodies with open wheel apertures, moulded cabin parts, instruments and a named `SteeringWheel` pivot.

To add the constrained bench clip to the three additional adult assets after conversion:

```sh
for n in 02 04 08; do
  ROCKETBOX_DESTINATION=public/assets/city/pedestrian-adult-$n.glb SEAT_ONLY=1 node scripts/art/pose-character.mjs
done
```

## Vegetation / licensed concept car

For optional vegetation regeneration, first run `python scripts/art/restore-vegetation.py`, then `node scripts/art/build-vegetation.mjs`. The script bundles the pinned MIT tree source for Node and consumes the locked npm ash leaf image. Keep preset seeds and source notices; no ambientCG bark is used.

`prepare-car.mjs` expects the pinned CarConcept GLB at `.cache/CarConcept.download` and its source commit at `.cache/car-ref.txt`, restored from the source in `public/assets/city/car-provenance.json`. It verifies the Git blob before conversion. Never fetch an arbitrary newer model into this recipe. Keep the derivative's CC-BY-4.0 attribution and upstream mark restrictions.

Vehicle asset research: the existing Khronos CarConcept source retains explicit CC-BY4.0 rights and its required attribution. Khronos ToyCar has an explicit CC0 grant, but its toy proportions do not meet this project's vehicle direction and it was not adopted. A model being hosted in an engine example is not proof of redistribution rights. For the next art milestone, prefer licensed detailed hatchback/SUV/sedan assets with interiors, separate wheel/steering pivots and source licences, or consistent multi-view reference photographs for original modelling. No new third-party vehicle was imported in this foundation pass.

## Debugging

Use ordinary tests and local `.cache/` files. Browser tests default to text-only reporting and no screenshot/trace captures; `CAPTURE_DEBUG=1` explicitly enables temporary screenshots under ignored test output. There is no screenshot-gallery, evidence archive or gameplay-video production pipeline in the repository. Visual acceptance comes from the owner's gameplay review.

`high-street.mjs` authors the shared-layout mixed-use rows. Storefront identity textures are original text/graphic SVG inputs baked offline, not third-party brand images. Facade/apron furniture footprints must agree with `PUBLIC_OBSTACLES`. `DRIVEWAYS` cuts curb units for the supported owned-car trip; keep crossing geometry and route connectors in agreement.

`restore-residents.py` restores pinned/verified Rocketbox Female Adult07 and Male Adult01 (the latter genuinely uses upstream m002 textures). Convert with the existing Assimp recipe, use `.cache/residents/` as output root with shared converted motions, then build each model with `NPC_TEXTURES=1`, add `SEAT_ONLY=1` poses and run normal/lossless packaging. Their exact source files/hashes are in `resident-outfits-provenance.json`. Retargeting preserves each target's local limb-length translation offsets instead of copying another adult's absolute local positions.

Vehicle replacement review: the current hatch is roughly 3.39m long and the SUV 4.27m after runtime scaling; both still use coarse coachwork/cabin construction and need a replacement surface model, not decorative attachments. A proper replacement must supply matching side/front/rear proportions, curved panel topology and real glazing apertures, interior/seat/steering hardpoints, separate wheel pivots, material slots and redistribution rights. Calibrate physical profiles/cockpit/driver poses together; never replace a GLB behind unchanged hardpoints and call it complete. No replacement vehicle was adopted in this pass. The explicit-CC-BY sedan candidate by 3DHA is at https://sketchfab.com/3d-models/sedan-glb-format-with-interior-fe0d953112044d6893d04dbbec75ac82 ; redistribution/source delivery and actual model quality must be checked before adoption. The Ferrari source page used by an engine example is now disabled, so example mirroring was not treated as sufficient provenance. Babylon's CC-BY sample car was inspected but its five-mesh demonstration geometry is unsuitable. Do not copy it into runtime as a premium replacement.

Vehicle source review (2026-11-27): Vinish's realistic-cars, supercars and pickups-and-suvs pages publish CC BY 4.0 terms (commercial modification/redistribution with attribution and change notices). They claim full interiors, four separate named wheels and steering nodes, but explicitly fuse doors/bonnet/boot into Body. Their 115–176k-triangle hero cars need independently checked surface quality and authored LODs, not fleet-wide direct adoption. Updated inspection-only pilot after the owner's image references: Hot Hatchback, Luxury Limousine (the 5.49m flagship sedan, not a stretch), Luxury SUV, Mid-Engine Supercar. Executive Sedan remains an earlier reserve, not the selected flagship pilot. Super SUV remains a later candidate; it shares published dimensions with Luxury SUV and must not automatically count as a distinct silhouette. The supplied model hosts were not downloadable into this workspace; none of these binaries, interiors, pivots, materials or runtime performance have been verified and no replacements were imported. Mint's inspected CC0 vehicles are static single-mesh assets: parked/distant candidates only until geometry is repaired/rigged; Kenney's CC0 hatchback is too stylized for the requested primary vehicle. The 18.2k-triangle 3DHA sedan is a potentially efficient alternative, but interior annotations are not proof of separate wheel/steering geometry. MMC Works' CC-BY sedan has a rough interior and author/user disagreement about delivery of its Rigacar rig; retain its NoAI restriction and do not feed it to generative tools.

For a legitimately obtained local file, run `node scripts/art/inspect-vehicle.mjs <local.glb>` (write scratch JSON under `.cache/vehicle-research/`). This offline inspector reports SHA-256, bytes, scene/unique mesh triangle counts, named wheel/steering descendants with mesh-local bounds/transforms, material/image metadata, external dependencies, animations and LOD hints. It does not download, modify or import assets. Names are only hints: merged interior geometry, wheel pivots/caliper independence, doors, topology, real proportions and usable LODs require manual geometry and in-game inspection. Test it with `node --test scripts/art/inspect-vehicle.test.mjs`. The existing shipped concept GLB was successfully parsed as a smoke check; that is not evidence about the new candidates. Before importing any pilot, verify its delivered licence against the primary page, retain source/version/hash and attribution, assess exterior/interior surfaces, separate and hinge doors in Blender if needed, calibrate vehicle/seat/eye/collision hardpoints and test steering plus signed wheel roll on both sides. Preserve close quality when making traffic LODs; test chase/bonnet/cockpit, visible seated driver, entry/exit, collisions, materials and streaming on WebGL2/WebGPU. Expansion still requires owner gameplay acceptance.

## Vinish library audit and acquisition gate

`asset-candidates.json` is the internal research inventory, **not a runtime manifest or approval list**. The complete 18-part category index was read; its advertised 653 categories / 7,788 models are catalogue claims, not verified unique assets. Eight city-relevant groups separate selected pack-page reviews from index-only leads. The 33 named candidates retain source names/URLs, priority, advertised figures, licence evidence, required work and measured facts only where files actually exist. P0 is the four-car pilot above. P1 is a small coffee-kiosk/shelter/sign/meter/bin composition plus two tree inspection samples, not an instruction to import all candidates.

Important source limits: apartment blocks explicitly have no interiors and painted facade windows. Shop buildings have shallow lit display boxes inside closed shells, not walkable rooms. Whole office/apartment plots include their own ground/landscaping and sometimes cars; adapt them to existing parcels instead of overlaying new plots or roads. The modular wall kit has real openings on a 4m / 3.2m-floor grid, which is not the existing high-street grid. The 17-bone casual/workers rig and the 65-bone/36-clip animation mannequin rig are different; neither is a drop-in replacement for Rocketbox. Work clips, seating/driver poses and natural motion remain unverified. Detailed cafe props can be unexpectedly expensive (published espresso machine 56k triangles, counter 72k), so do not blindly copy an entire pack.

The primary GLB hosts are outside this workspace's permitted binary-download hosts; a text-page fetch does not deliver inspectable GLB bytes. Practical alternatives checked: a public, already-existing credited GitHub tree redistribution is accessible; another car-game repository has no committed model binaries; an earlier targeted connected-Drive filename search found no pilot files. That historical search is superseded by the later uploaded collection: nine individually verified environment/character sources are now packaged under `public/assets/library/`; the four detailed player-car candidates remain unintegrated. Do not use GitHub or a third-party relay as a proxy to bypass the host restriction. If original pilot files are supplied, attach one ZIP with `hot-hatchback.glb`, `luxury-limousine.glb`, `luxury-suv.glb`, `mid-engine-supercar.glb` and any supplied credits. A small optional street transfer is `coffee-kiosk.glb`, `bus-stop.glb`, `parking-meter.glb`; the kiosk uses its page viewer's Download action. These are requests for inspection inputs, not blind import approval.

Only Oak Tree and Birch Tree were obtained, using the pinned credited redistribution in `Iruwae/best-flight-game-entry-r5` at `74f65496065eaf91fa3eba2dfd2a2fd9030cb5f5`. Source-page licence and embedded title/author/CC-BY-4.0 notices agree; primary-host byte identity and any mirror modifications are not independently established. SHA-256/Git-blob identities are recorded. Actual measurements: Oak 718,888 bytes / 13,064 triangles / 2 materials / 3 embedded 512px images; Birch 679,740 bytes / 9,052 triangles / 3 materials / 5 embedded 512px images. Both have root + Trunk + Leaves nodes, identity transforms, ground at y=0, alpha-mask foliage, no animation/skins/LOD evidence, and zero validator errors/warnings. Their files omit an explicit default-scene index but have one scene; first-scene loading was tested. These are candidates, not a claim of superior art.

Both samples also passed a limited **existing-game WebGL2** software-Chromium loader check: images ready, one rendered frame, then disposal with none of their owned mesh/material/texture/geometry/transform-node objects retained in scene arrays. Birch's three primitives become three geometry meshes in Babylon. No captures were made. This is not a long-session leak test, WebGPU coverage, device FPS measurement, visual approval or gameplay acceptance. No Vinish files were added to public assets or the game manifest. Raw samples, credits and detailed check output stay under ignored `.cache/library-audit/`.

```sh
python scripts/art/restore-library-samples.py
node scripts/art/inspect-vehicle.mjs .cache/library-audit/oak-tree.glb
node --test scripts/art/inspect-vehicle.test.mjs scripts/art/asset-candidates.test.mjs
```

Restoration is deliberately restricted to the two pinned tree samples and verifies size, SHA-256, Git blob and embedded credit before writing cache. It never installs runtime assets. The inspector also exposes general node hierarchy, scene selection, skin joints, animation targets/input ranges and texture/sampler metadata; it is still not a substitute for glTF Validator, geometric inspection or gameplay. Before adopting any sample, preserve the existing consolidated `public/assets/city/ATTRIBUTION.md` and licence/provenance conventions, record modifications, generate appropriate LODs and bind ownership to the current district streamer. Do not extend `CityTexturePool` to share unrelated third-party textures by generic image/material names. Use compatible static instancing, trunk-only tree collisions and calibrated visible seat ownership; retain close quality and check unload/reload disposal. Proposed later locations are the existing Linden Local Shops frontage and one Linden Bakery Row ground-floor bay; both need exact footprint/reachability review before placement. No new roads or interior framework were introduced.
