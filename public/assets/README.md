# Game assets and rights

All assets load locally; no runtime CDN, Blender or authoring SDK is required.

- `world/city.glb`: active original CodeVerse resident landmark/street environment. `city/world-manifest.json` declares seven detail chunks and seven derived far LODs. Recipe: `scripts/art/build-city.mjs`, with shared `src/game/cityLayout.ts` coordinates.
- `world/hero.glb`: MIT Microsoft Rocketbox Male Adult04 and compatible shared motions, plus original static driving/bench poses. [Exact source hashes](provenance/hero-source.json) and [MIT notice](licenses/rocketbox-MIT.txt).
- `world/{canopy,oak,blossom,underplanting}.glb` vegetation: original seeded presets from pinned MIT EZ-Tree, with its licensed ash leaf image and original generated bark. [Source details](world/VISUAL-SOURCES.md), [MIT](licenses/ez-tree-MIT.txt), [texture notice](licenses/ez-tree-texture-notice.txt).
- `world/daylight.env`: offline GGX/RGBD bake from Greg Zaal / Poly Haven's **Pedestrian Overpass**, CC0; [source details](world/VISUAL-SOURCES.md).
- `world/sky-*.rgba`: original generated sky imagery. Surface authoring inputs live outside the runtime public folder in `assets/surfaces/`; they are embedded in generated GLBs and used by the city/vegetation recipes.
- `city/`: [vehicle/character/environment attribution and provenance](city/ATTRIBUTION.md). The concept car derivative is **CC-BY-4.0**, not blanket CC0; the original SUV/compact do not use that source model.
- `characters/`: [character/home pilot credits, complete-outfit sources and individually licensed graduation cap](characters/ATTRIBUTION.md). The cap is vinish.dev **CC BY 4.0**, not part of Rocketbox's MIT licence.
- `decoders/meshopt_decoder.js`: pinned meshoptimizer 0.25.0, MIT, ©2016–2025 Arseny Kapoulkine. [Full notice](licenses/meshoptimizer-MIT.md).

Original project geometry is not assigned a nonexistent blanket repository licence. Third-party notices apply to their own assets/dependencies. No paid, proprietary game-extracted or unverified marketplace model is included. The official reference image is art direction only, not a game texture. Source tools' licences are distinct from output licences; no Poly Haven add-on or MPFB program logic is packaged in the game.

Superseded models, screenshots and generated validation inventories have been removed. Original history remains in Git. Local current runtime validation: `node scripts/art/validate-assets.mjs` after installing the optional art SDK; results go to ignored `.cache/art/`.
