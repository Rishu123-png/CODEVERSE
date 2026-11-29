# City asset attribution

## Detailed concept car

**Car Concept**, model and textures by **Eric Chadwick**, © 2024 **Darmstadt Graphics Group GmbH**, licensed under **Creative Commons Attribution 4.0 International**.

- Pinned distribution: https://github.com/KhronosGroup/glTF-Sample-Assets/tree/e124e8d8d7330a5372bc2b4d00d39a4a9d7997ea/Models/CarConcept
- License: [CC-BY-4.0 legal text](../licenses/car-concept-CC-BY-4.0.txt)
- [Upstream description and full legal notices](../licenses/car-concept-source.md)
- Based on Unity Fan's original CC0 concept car; **the distributed derivative is CC-BY-4.0, not blanket CC0**.
- CodeVerse modifications: textures resized to at most 512px, deduplication and geometry quantization, plus replacement of screen-space transmission by transparent reflective dielectric PBR glazing for renderer compatibility; runtime placement, wheel poses, driving and traffic code are original CodeVerse work.
- [Upstream mark-usage notice](../licenses/car-concept-Khronos-marks.txt): permission applies within this model only, not other uses of the marks.
- Upstream Khronos / 3D Commerce marks are not claims of affiliation, certification or endorsement. No endorsement by the creators is implied.
- Integrity, source commit and source hashes: [car-provenance.json](car-provenance.json).

## Additional pedestrian

**Microsoft Rocketbox Female Adult 02**, compatible shared adult idle/walk/run motions, © Microsoft Corporation, **MIT**. See [complete MIT notice](../licenses/rocketbox-MIT.txt).

- Source: https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9
- CodeVerse modifications: FBX → glTF conversion, metre-scale and in-place motion extraction, bone-name retargeting, PBR/tangent preparation and 1024px textures. Not a newly modelled original avatar.
- [Pinned files, Git blob checks and SHA-256 provenance](pedestrian-provenance.json).

The existing Male Adult 04 player is retained under its existing Rocketbox MIT notice. The PR1 population reused these two adult assets. PR2 adds the two actual upstream appearances below; sixteen instances are **four appearances**, not sixteen unique characters or a finished diverse population.

## Environment

The expanded fictional city geometry, massing, landscape layouts and generated surface studies are original CodeVerse authored/procedural-assisted assets. Existing vegetation and daylight assets retain their notices in `../world/VISUAL-SOURCES.md` and `../licenses/`. The user's official reference image is not used as a texture or distributed model source.

## Streamed environment and decoder

The district/detail and derived LOD GLBs are original CodeVerse-authored geometry and material studies, not extracted from the supporting game/vehicle references. They use EXT_meshopt_compression with the local `../decoders/meshopt_decoder.js`, meshoptimizer0.25.0 ©2016–2025 Arseny Kapoulkine, MIT; [full license](../licenses/meshoptimizer-MIT.md). Its upstream distribution is copied verbatim from the pinned optional authoring dependency; no CDN is required. Compression reduces packaged transfer bytes, not decoded geometry/texture memory or guaranteed render time.

## PR2 character and original vehicle work

- **Microsoft Rocketbox Female Adult04 and Male Adult08**, © Microsoft Corporation, MIT, same pinned commit and complete MIT notice above. Source git blobs and SHA-256 are verified in [adult-additions-provenance.json](adult-additions-provenance.json). The Male Adult08 upstream package genuinely references `m014_*` textures; that naming is not evidence that the model was renamed from a clone.
- CodeVerse modifications: conversion, original shared-motion retarget preparation,1024px textures, tangents/PBR adaptation. Only normal-map slots are JPEG94 4:4:4 packed; opacity masks must retain alpha. No third-party clothing or new mocap library is implied.
- Additional adult derivatives also receive a constrained `SitBench` pose on their own skeleton; this does not add new captured motion.
- The original hero receives authored constrained `Sit`/`SitUrban` steering samples and a static `SitBench` clip, aligned on its actual skeleton; same model remains rendered during driving. This is not mocap entry/exit or live IK.
- **Touring SUV** and **Metro compact** are new, original unbranded CodeVerse coachwork geometry authored by `scripts/art/build-vehicles.mjs`. They are not recolours or stretched copies of the licensed concept car, and do not use proprietary vehicle branding/model extraction. Their independent hardpoints, body/cabin profiles, wheels, tyre profiles/treads, lamps, mirrors and cabin parts are original work for this repository. No nonexistent blanket repository MIT licence is asserted for these original assets.
- Lossless character PNG→WebP packaging, when applied, is verified by decoded RGBA equality including hair alpha; see the decoded-pixel equality assertion in `scripts/art/pack-characters.mjs`. It is a storage change, not new character art or a texture-resolution reduction.

The original reference image remains art direction only. No reference screenshot or generated picture is substituted for rendered game geometry.

## Additional resident outfits

Microsoft Rocketbox **Female Adult07** (belted jacket/boots) and **Male Adult01** (polo/shorts/trainers), © Microsoft Corporation, MIT at the same pinned commit above. Verified source blob IDs and SHA-256 hashes are in [resident-outfits-provenance.json](resident-outfits-provenance.json); complete notice remains in `../licenses/rocketbox-MIT.txt`. Male Adult01 genuinely uses upstream `m002_*` textures. CodeVerse modifications include conversion, in-place motion retargeting preserving target limb lengths, PBR adaptation, 1024px texture packaging and an authored constrained bench pose. These are separate source meshes/outfits, not recoloured copies; shared motion is not new captured animation.

Mixed-use storefronts, awnings, shelving, cafe furniture and fictional shop identities are original CodeVerse authored geometry/graphics. No real business branding or third-party reference image is used as a game texture.

## Connected-city library assets

Selected vinish.dev models, **CC BY 4.0**: Art Deco Cinema, Boutique Hotel, Country Farmhouse, Coffee Kiosk, Corner Newsstand, Glass Bus Shelter, Older Man in Overcoat, Grandmother in Knitted Shawl, Retired Gardener. Original author/source: https://vinish.dev/free-3d-models/ . Licence: https://creativecommons.org/licenses/by/4.0/ ; complete licence text is in `../licenses/car-concept-CC-BY-4.0.txt`. Original embedded credits and exact Drive IDs/SHA-256 hashes are retained in `../library/provenance.json`.

Environment derivatives: original geometry/materials positioned in the authored city, merged into parcel-owned streamed chunks, quantized/meshopt-compressed, with simplified distant LODs. Character sources retain their own 17-joint rigs and supplied Idle/Walk/Run clips; no Rocketbox retargeting or sitting animation is claimed for them. CodeVerse adds a constrained right-arm phone-check pose and an original small phone prop on their own verified rig; this is not supplied/captured motion or finger IK. These third-party portions are not original CodeVerse geometry.
