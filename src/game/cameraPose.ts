import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import type { StableCameraRig, Vec3 } from './stableCamera';
/** Commit one rig-owned pose before camera-dependent render stages consume position/view. */
export function commitCameraPose(
  camera: ArcRotateCamera,
  rig: StableCameraRig,
  target: Vec3,
): void {
  camera.setTarget(
    new Vector3(target.x, target.y, target.z),
    false,
    true,
    true,
  );
  camera.alpha = rig.yaw.value;
  camera.beta = rig.pitch.value;
  camera.radius = rig.arm.value;
  camera.getViewMatrix(true);
}
