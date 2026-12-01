import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';

/** Owners of borrowed mesh references must release them when the scene removes
 * a mesh. Filtering isDisposed() at draw time alone leaves the dead object in
 * the owner's collection. Never dispose a borrowed mesh/material/geometry here.
 * In particular, a frozen reflection texture does not need its retired capture
 * inputs kept alive just because it does not render again every frame. */
export function retireRemovedMeshReferences(
  scene: Scene,
  references: Set<AbstractMesh>,
  renderLists: () => (AbstractMesh[] | null | undefined)[],
): () => void {
  let disposed = false;
  const observer = scene.onMeshRemovedObservable.add((mesh) => {
    references.delete(mesh);
    for (const list of renderLists()) {
      if (!list) continue;
      let index = list.indexOf(mesh);
      while (index !== -1) {
        list.splice(index, 1);
        index = list.indexOf(mesh);
      }
    }
  });
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.onMeshRemovedObservable.remove(observer);
    scene.onDisposeObservable.remove(shutdown);
    references.clear();
  };
  const shutdown = scene.onDisposeObservable.addOnce(dispose);
  return dispose;
}
