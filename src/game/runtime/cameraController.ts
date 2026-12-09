import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import * as B from '../babylon';
import { canopyClearance, type CanopyVolume } from '../cameraClearance';
import { commitCameraPose } from '../cameraPose';
import { DrivingCamera } from '../drivingCamera';
import { StableCameraRig, type Vec3 } from '../stableCamera';
import type { VehicleModel } from '../vehicleProfiles';

const BASE_FOV = (68 * Math.PI) / 180;
const MAX_DRIVE_FOV = (73 * Math.PI) / 180;

export class CameraController {
  readonly rig = new StableCameraRig();
  readonly driving = new DrivingCamera();
  private wasDriving = false;
  private fov = BASE_FOV;

  // Scratch vectors & ray reused every frame to eliminate GC allocations.
  private readonly targetPoint = new B.Vector3();
  private readonly endPoint = new B.Vector3();
  private readonly delta = new B.Vector3();
  private readonly direction = new B.Vector3();
  private readonly right = new B.Vector3();
  private readonly rayOrigin = new B.Vector3();
  private readonly ray = new B.Ray(new B.Vector3(), new B.Vector3(), 1);
  private readonly tempTarget = new B.Vector3();
  private readonly tempPos = new B.Vector3();
  private readonly dynamicVolumes: CanopyVolume[] = [];

  constructor(
    readonly camera: B.ArcRotateCamera,
    private readonly scene: B.Scene,
    private readonly crowns: CanopyVolume[],
  ) {}

  private pickFilter = (m: AbstractMesh) => {
    if (!m.isPickable || !m.isEnabled() || m.getTotalVertices() === 0) {
      return false;
    }
    const sphere = m.getBoundingInfo().boundingSphere;
    const maxReach = sphere.radiusWorld + 22;
    return (
      B.Vector3.DistanceSquared(sphere.centerWorld, this.targetPoint) <=
      maxReach * maxReach
    );
  };

  update(params: {
    dt: number;
    playerPos: B.Vector3;
    isDriving: boolean;
    vehicle: {
      x: number;
      z: number;
      yaw: number;
      speed: number;
      boosting?: boolean;
    };
    vehicleModel: VehicleModel;
    vehicleGround: number;
    collectDynamicVolumes: (out: CanopyVolume[]) => void;
    opening: string;
    openingStarted: number;
    menuIsPause: boolean;
    openingEnd: Vec3;
    openingTarget: Vec3;
    gameplayBlend: number;
  }): number {
    const {
      dt,
      playerPos,
      isDriving,
      vehicle,
      vehicleModel,
      vehicleGround,
      collectDynamicVolumes,
      opening,
      openingStarted,
      menuIsPause,
      openingEnd,
      openingTarget,
    } = params;
    let gameplayBlend = params.gameplayBlend;

    this.rig.rotate(dt);

    collectDynamicVolumes(this.dynamicVolumes);

    const clearance = (origin: Vec3, end: Vec3) => {
      this.targetPoint.set(origin.x, origin.y, origin.z);
      this.endPoint.set(end.x, end.y, end.z);
      let allowed = canopyClearance(origin, end, this.crowns, 0.32);
      allowed = Math.min(
        allowed,
        canopyClearance(origin, end, this.dynamicVolumes, 0.2),
      );
      this.endPoint.subtractToRef(this.targetPoint, this.delta);
      const length = this.delta.length();
      if (length > 0.0001) {
        this.delta.scaleToRef(1 / length, this.direction);
        this.right.set(this.direction.z, 0, -this.direction.x);
        this.ray.direction.copyFrom(this.direction);
        this.ray.length = length;
        for (const side of [-1, 0, 1]) {
          this.rayOrigin.set(
            this.targetPoint.x + this.right.x * side * 0.23,
            this.targetPoint.y + (side === 0 ? 0 : 0.15),
            this.targetPoint.z + this.right.z * side * 0.23,
          );
          this.ray.origin.copyFrom(this.rayOrigin);
          const pick = this.scene.pickWithRay(this.ray, this.pickFilter);
          if (pick?.hit) {
            allowed = Math.min(
              allowed,
              Math.max(isDriving ? 0.35 : 1.05, pick.distance - 0.28),
            );
          }
        }
      }
      return allowed;
    };

    if (isDriving && !this.wasDriving) {
      this.driving.enter(this.camera.position, this.camera.target, vehicle.yaw);
    }
    if (!isDriving && this.wasDriving) {
      this.rig.adopt(this.camera.position, this.camera.target);
    }
    this.wasDriving = isDriving;

    if (isDriving) {
      const pose = this.driving.update(
        vehicle,
        vehicleModel,
        vehicleGround,
        dt,
        clearance,
      );
      this.camera.minZ = 0.035;
      this.tempTarget.set(pose.target.x, pose.target.y, pose.target.z);
      this.tempPos.set(pose.end.x, pose.end.y, pose.end.z);
      this.camera.setTarget(this.tempTarget, false, true, true);
      this.camera.setPosition(this.tempPos);
      this.camera.getViewMatrix(true);
    } else {
      this.camera.minZ = 0.18;
      const pose = this.rig.resolve(playerPos, dt, clearance);
      commitCameraPose(this.camera, this.rig, pose.target);
    }

    // Subtle speed-adaptive FOV in exterior driving views without camera shake.
    const speedRatio =
      isDriving && this.driving.mode !== 2 && opening === 'playing'
        ? Math.min(1, Math.abs(vehicle.speed) / 36)
        : 0;
    const nitroBoost =
      isDriving &&
      vehicle.boosting &&
      this.driving.mode !== 2 &&
      opening === 'playing'
        ? 0.085
        : 0;
    const goalFov =
      BASE_FOV + (MAX_DRIVE_FOV - BASE_FOV) * speedRatio + nitroBoost;
    this.fov += (goalFov - this.fov) * (1 - Math.exp(-dt * 6));
    this.camera.fov = this.fov;

    if (opening !== 'playing') {
      const now = performance.now();
      const t = Math.min(1, (now - openingStarted) / 11000);
      const u = t * t * (3 - 2 * t);
      const pos = menuIsPause
        ? openingEnd
        : {
            x: 18 * u + Math.sin(now / 15000) * 1.4,
            y: 10 - 3 * u,
            z: 39 - 9 * u + Math.cos(now / 18000) * 0.8,
          };
      const look = menuIsPause ? openingTarget : { x: 0, y: 2.4, z: -3 };
      this.camera.minZ = 0.18;
      this.tempTarget.set(look.x, look.y, look.z);
      this.tempPos.set(pos.x, pos.y, pos.z);
      this.camera.setTarget(this.tempTarget, false, true, true);
      this.camera.setPosition(this.tempPos);
      this.camera.getViewMatrix(true);
    } else if (gameplayBlend < 1) {
      gameplayBlend = Math.min(1, gameplayBlend + dt / 1.25);
      const t = gameplayBlend * gameplayBlend * (3 - 2 * gameplayBlend);
      const cx = this.camera.position.x;
      const cy = this.camera.position.y;
      const cz = this.camera.position.z;
      const lx = this.camera.target.x;
      const ly = this.camera.target.y;
      const lz = this.camera.target.z;
      this.tempTarget.set(
        openingTarget.x + (lx - openingTarget.x) * t,
        openingTarget.y + (ly - openingTarget.y) * t,
        openingTarget.z + (lz - openingTarget.z) * t,
      );
      this.tempPos.set(
        openingEnd.x + (cx - openingEnd.x) * t,
        openingEnd.y + (cy - openingEnd.y) * t,
        openingEnd.z + (cz - openingEnd.z) * t,
      );
      this.camera.setTarget(this.tempTarget, false, true, true);
      this.camera.setPosition(this.tempPos);
      this.camera.getViewMatrix(true);
    }

    return gameplayBlend;
  }
}
