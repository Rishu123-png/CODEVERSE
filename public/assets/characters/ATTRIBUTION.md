# Character pilot assets

This pilot reuses the existing local Microsoft Rocketbox character textures/geometry. It does not introduce a new high-fidelity face/hair source, retopology, or independently fitted shoes/clothes.

- Male default: `../world/hero.glb`, Microsoft Rocketbox Male Adult04. MIT; [pinned source](../provenance/hero-source.json), [notice](../licenses/rocketbox-MIT.txt).
- Male summer outfit: `../city/pedestrian-adult-01.glb`, Male Adult01. Female default: `../city/pedestrian-adult-07.glb`, Female Adult07. [Pinned source](../city/resident-outfits-provenance.json).
- Female office outfit: `../city/pedestrian-adult-04.glb`, Female Adult04. Existing [city credits](../city/ATTRIBUTION.md) and [MIT notice](../licenses/rocketbox-MIT.txt) apply.
- These three existing NPC GLBs additionally receive limb-length-constrained `Sit` and `SitUrban` steering samples using `scripts/art/pose-character.mjs`. Idle/Walk/Run, geometry, images and outfit materials are retained. These are authored poses, not natural entry/exit motion capture.
- `graduation-cap.glb`: **Graduation Cap**, **vinish.dev**, **CC BY 4.0**. Original file retained; runtime transform/rigid Rocketbox head attachment. Embedded individual asset licence verified. Source: https://vinish.dev/free-3d-models/ ; original supplied Drive file: https://drive.google.com/file/d/1taOR2_xZuuWjUq5ZxDa1jGQuUSGBk9r8/view . [CC BY 4.0 notice](https://creativecommons.org/licenses/by/4.0/legalcode).

The home/studio geometry and layout are original CodeVerse runtime geometry; the smoked wall panel is not a working mirror. Only complete fitted outfits and the tested rigid cap are catalogued. Footwear is part of each source body mesh, not independently swappable. The inspected Drive Shirt Dress has no skeleton/skin or animation and is not adopted as a wearable. No unrelated model's licence is inferred from these files.
