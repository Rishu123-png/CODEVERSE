import { describe, it, expect } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StableCameraRig } from './stableCamera';
import { commitCameraPose } from './cameraPose';
describe('Babylon current-frame pose contract', () => {
  it('commits position and view together before camera/render consumers at variable dt', () => {
    const engine = new NullEngine(),
      scene = new Scene(engine),
      camera = new ArcRotateCamera('test', 0, 1, 7, Vector3.Zero(), scene),
      rig = new StableCameraRig();
    camera.lowerRadiusLimit = 0.35;
    camera.upperRadiusLimit = 18;
    try {
      for (let n = 0; n < 80; n++) {
        const dt = [1 / 30, 1 / 60, 1 / 144, 1 / 90][n % 4];
        rig.drag(n % 2 ? 7 : 15, 0);
        rig.rotate(dt);
        const pose = rig.resolve({ x: n * 0.02, y: 0, z: 18 }, dt, () =>
          n < 40 ? 4 : 7.4,
        );
        commitCameraPose(camera, rig, pose.target);
        expect(camera.position.x).toBeCloseTo(pose.end.x, 9);
        expect(camera.position.y).toBeCloseTo(pose.end.y, 9);
        expect(camera.position.z).toBeCloseTo(pose.end.z, 9);
        expect(Vector3.Distance(camera.position, camera.target)).toBeCloseTo(
          rig.arm.value,
          9,
        );
        camera.update(); // Detached native controls must not produce a second correction.
        camera.getViewMatrix(true);
        expect(camera.position.x).toBeCloseTo(pose.end.x, 9);
      }
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });
});
