# Character pilot assets

This pilot reuses the existing local Microsoft Rocketbox character textures/geometry. It does not introduce a new high-fidelity face/hair source, retopology, or independently fitted shoes/clothes.

- Male default: `../world/hero.glb`, Microsoft Rocketbox Male Adult04. MIT; [pinned source](../provenance/hero-source.json), [notice](../licenses/rocketbox-MIT.txt).
- Male summer outfit: `../city/pedestrian-adult-01.glb`, Male Adult01. Female default: `../city/pedestrian-adult-07.glb`, Female Adult07. [Pinned source](../city/resident-outfits-provenance.json).
- Female office outfit: `../city/pedestrian-adult-04.glb`, Female Adult04. Existing [city credits](../city/ATTRIBUTION.md) and [MIT notice](../licenses/rocketbox-MIT.txt) apply.
- These three existing NPC GLBs additionally receive limb-length-constrained `Sit` and `SitUrban` steering samples using `scripts/art/pose-character.mjs`. Idle/Walk/Run, geometry, images and outfit materials are retained. These are authored poses, not natural entry/exit motion capture.
- `graduation-cap.glb`: **Graduation Cap**, **vinish.dev**, **CC BY 4.0**. Original file retained; runtime transform/rigid Rocketbox head attachment. Embedded individual asset licence verified. Source: https://vinish.dev/free-3d-models/ ; original supplied Drive file: https://drive.google.com/file/d/1taOR2_xZuuWjUq5ZxDa1jGQuUSGBk9r8/view . [CC BY 4.0 notice](https://creativecommons.org/licenses/by/4.0/legalcode).

The home/studio geometry and layout are original CodeVerse runtime geometry; the smoked wall panel is not a working mirror. The Milestone 1 complete outfits/cap remain supported. Milestone 2 adds only the body-specific fitted separates described below; the source bodies still contain fused footwear underneath the corresponding coverage masks. The inspected Drive Shirt Dress has no skeleton/skin or animation and is not adopted as a wearable. No unrelated model's licence is inferred from these files.

## Milestone 2 — body-specific fitted wardrobe

[Individual original-file hashes, source IDs, texture source hashes and modifications](wardrobe-provenance.json).

- **Cargo Pants**, **Chelsea Boot**, and **Smart Glasses**, by **vinish.dev**, https://vinish.dev/free-3d-models/ , each individually verified **CC BY 4.0**, https://creativecommons.org/licenses/by/4.0/legalcode . The source Drive IDs and SHA-256 hashes are in the provenance file. No blanket licence is inferred for other library files.
- `fitted-wardrobe.glb` contains body-specific Cargo Pants/Chelsea Boot derivatives: binding-space tailoring, weight transfer from the corresponding MIT Rocketbox body, and body coverage masks. Chelsea calf/lining is tinted espresso. Both default bodies have separate verified fits; the summer and office presets are **not** compatible. Female fitted shoes pair with fitted cargo trousers to replace the source's original boot shaft. These are not universal garments or newly captured animations.
- The navy **utility gilet** is a CodeVerse pattern cut/offset from each default's MIT Microsoft Rocketbox jacket surface, retaining that body's rig influence layout. It is not an unrelated garment advertised as compatible. The body masks likewise derive from those MIT source meshes.
- `smart-glasses.glb` retains the individually credited source bytes; runtime rigid head fitting and per-instance cockpit hiding are CodeVerse changes.
- The female default receives genuine pinned 2048px Rocketbox albedo/normal/opacity maps, replacing the pilot's 1024px packaging. Both defaults receive skin roughness derived from their **actual authored specular maps**. Source hashes are recorded; no AI face, texture upscaling, retopology, new hair geometry or new facial animation is claimed.
- `studio-{stone,oak}.jpg` reuse original CodeVerse `assets/surfaces/{stone,timber}-color.jpg` procedural surface recipes. Studio room layout, light seams, frontage canopies, lanterns and roof-service geometry are original project work.

Original Rocketbox MIT notices and vinish.dev CC BY 4.0 attribution remain applicable to their respective portions. The fitted bundle does not relicense the whole game or the MIT character sources under CC BY.
