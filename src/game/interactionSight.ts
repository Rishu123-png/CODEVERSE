import type { Scene } from '@babylonjs/core/scene';
import { Ray } from '@babylonjs/core/Culling/ray';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
/** Shared world occlusion adapter. Mesh eligibility is evaluated live; removed,
 * disabled, invisible or non-pickable actor/source meshes cannot block a target.
 * Author interaction anchors above their own solid surfaces. Doors/objects that
 * need surface interaction can provide an explicit surface anchor. */
export function clearInteractionRay(
  scene: Scene,
  from: Vector3,
  to: Vector3,
): boolean {
  const delta = to.subtract(from),
    distance = delta.length();
  if (distance < 0.02) return true;
  const hit = scene.pickWithRay(
    new Ray(from, delta.scale(1 / distance), distance),
    (m) =>
      m.isPickable &&
      m.isVisible &&
      m.isEnabled() &&
      !m.isDisposed() &&
      m.getTotalVertices() > 0,
  );
  return !hit?.hit || hit.distance >= distance - 0.04;
}
