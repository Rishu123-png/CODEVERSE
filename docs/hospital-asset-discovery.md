# Hospital asset discovery — incomplete content audit

## Status and boundaries

**Read-only discovery only. No hospital asset has been integrated and no hospital environment is claimed.** This increment prioritizes vehicle interaction, targeting and identity. Combat/NPC health and the hospital prototype are deferred for owner review. Original Drive files, permissions and metadata were not modified; no assets were uploaded, copied or converted in Drive.

The connected Drive was searched with its connector. An initial broad search for folders/ZIP/GLB/FBX returned a paginated first 100 results; that pagination was **not exhausted**. A separate folder/medical/hospital/room-name discovery query returned 17 matches, including four folders and the eight character candidates below. Consequently this is **not an exhaustive inventory**, and names are not evidence of model contents. Hospital assets under unrelated filenames have **not yet been ruled in or out**.

Observed collection parent: `0AHFHJwOnYytDUk9PVA`. Observed `Chracters` folder: `1yx2fBzJCkoy5IKT8aGNwHF1urDm37n38`. Other observed folders include `Animation`, `Costume ` and `sound `. These are navigation/discovery facts, not audited asset classifications.

## Metadata candidates, not verified contents

| Filename                      | Drive ID                          | Reported bytes | Type         | Actual representation / materials / rig / scale / compatibility |
| ----------------------------- | --------------------------------- | -------------: | ------------ | --------------------------------------------------------------- |
| Medical_Male_01.glb           | 1nFy5aE1GWme6B3-nxhxSu-nFIFiwq7pb |         896848 | GLB metadata | **Uninspected**; all content fields unknown                     |
| Medical_Male_02.glb           | 1xUMAWCwR01zfGq2uTy9Tu36HJkT2DgQZ |        1241840 | GLB metadata | **Uninspected**; all content fields unknown                     |
| Medical_Male_03.glb           | 1M0qzePSbNwiyXWKIfrFGcLMo2w3P_qJL |         557316 | GLB metadata | **Uninspected**; all content fields unknown                     |
| Medical_Male_04.glb           | 1n7hRhhFa7glGGtI9QkQHh_xSNZ1qTsfI |         823300 | GLB metadata | **Uninspected**; all content fields unknown                     |
| Medical_Male_05.glb           | 1lh4uKGk6hurVtc7GZZYc11KwXQFCTYxc |         835980 | GLB metadata | **Uninspected**; all content fields unknown                     |
| Medical_Female_01.glb         | 1z8or-qR4bxDFVvlDirXjZsr7d5WijzTA |         810156 | GLB metadata | **Uninspected**; all content fields unknown                     |
| Medical_Female_02.glb         | 1krmExPmTvZQ-i6SzemSZGxOf3O79-t8q |         654172 | GLB metadata | **Uninspected**; all content fields unknown                     |
| Medical_Female_03.glb         | 1iXuTi1a8ugoPvQ5HTFho3f7S24_8SwJP |         988248 | GLB metadata | **Uninspected**; all content fields unknown                     |
| medical-assistant-android.glb | 107k5o8VsLo2pqah2xRHQ3t4ju0txv0g- |         343008 | GLB metadata | **Uninspected**; filename does not establish a medical NPC      |
| room-service-cart.glb         | 1eB7zczllSz3LozkycfruRzpgxwxV4roS |         153640 | GLB metadata | **Uninspected**; filename does not establish medical equipment  |
| hotel-room-door.glb           | 1DDCqtWKc6hIKanPRuWRVc6A7QQV8IssN |         154248 | GLB metadata | **Uninspected**; not confirmed usable as a hospital door        |
| reading-room-library.glb      | 13GRBvSxpeLf9aDdUvXiQ9xhU8MWyyYnz |         331804 | GLB metadata | **Uninspected**; not a verified hospital interior               |
| fitting-room-row.glb          | 141sgM3H509iJi1MBJBzgF61kIQD7CGaN |         597236 | GLB metadata | **Uninspected**; not a verified hospital interior               |

Potential uses are **conditional**: the first eight may be staff-character candidates if their actual content, scale, rigs and licensing support that use. Others may be unrelated. No actual texture formats, material quality, animation compatibility, draw calls, triangle counts or optimization needs were measured. Do not use this list to claim a complete hospital or an optimized asset pack.

## Provenance

A read-only search for root-level names containing `license`, `LICENSE`, `attribution` or `README` returned zero matches. This narrow result does **not** prove licensing information is absent elsewhere, embedded in GLB metadata, in a ZIP, on a source webpage or in a nested folder. Licenses/provenance are **unverified**, not assumed permissive. No candidate is shipped in this increment.

## Required continuation, only after approval

1. Exhaust collection/folder pagination, including unrelated/generic filenames and archives. Preserve metadata IDs, hashes and the untouched originals.
2. Inspect actual binaries: glTF JSON/buffers, node/mesh content, transforms/bounds, units, images/texture channels, materials/extensions, skins/bone hierarchy and animation targets. Render candidates for visual classification; do not infer representation from names alone.
3. Record source/license evidence, external dependencies and rights to redistribute derived runtime assets before integration.
4. Produce the requested **content-verified** report per asset, with measured scale, topology/texture budget, rig compatibility and optimization recommendations.
5. Identify a coherent navigable shell, room/floor/door modules, reception/waiting furniture, beds/equipment, staff and animation support. **Which of these exist or are missing is still unknown**, not fabricated.
6. Choose a non-destructive city insertion/entrance consistent with existing parcels, collision, streaming and map data. Implement doors/transitions, indoor nav/collision/lighting and NPC route ownership only with verified compatible assets.
7. Integrate treatment after per-entity health/damage attribution/incapacitation/recovery exists; test indoor/outdoor navigation, furniture/wall blocking, treatment, reset/reload and resource retirement.

No hospital exterior placeholder, invented medical inventory, fake treatment button or inaccessible decorative shell was added.
