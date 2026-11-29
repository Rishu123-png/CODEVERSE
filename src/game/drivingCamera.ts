import { dampSpring, type Vec3 } from './stableCamera';
import {
  vehiclePoint,
  VEHICLE_PROFILES,
  type VehicleModel,
} from './vehicleProfiles';
export const DRIVING_VIEWS = ['Chase', 'Close chase', 'Cockpit'] as const;
export class DrivingCamera {
  mode = 0;
  private position = [0, 0, 0].map((value) => ({ value, velocity: 0 }));
  private look = [0, 0, 0].map((value) => ({ value, velocity: 0 }));
  private yaw = { value: 0, velocity: 0 };
  private eyeBlend = 0;
  enter(position: Vec3, target: Vec3, yaw: number) {
    this.mode = 0;
    this.eyeBlend = 0;
    this.yaw = { value: yaw, velocity: 0 };
    [position.x, position.y, position.z].forEach(
      (v, i) => (this.position[i] = { value: v, velocity: 0 }),
    );
    [target.x, target.y, target.z].forEach(
      (v, i) => (this.look[i] = { value: v, velocity: 0 }),
    );
  }
  cycle() {
    this.mode = (this.mode + 1) % 3;
  }
  update(
    car: { x: number; z: number; yaw: number },
    model: VehicleModel,
    ground: number,
    dt: number,
    clearance: (a: Vec3, b: Vec3) => number,
  ) {
    const p = VEHICLE_PROFILES[model];
    const angle =
      this.yaw.value +
      Math.atan2(
        Math.sin(car.yaw - this.yaw.value),
        Math.cos(car.yaw - this.yaw.value),
      );
    dampSpring(this.yaw, angle, 10, dt);
    const cockpit = this.mode === 2,
      close = this.mode === 1;
    this.eyeBlend = Math.max(
      0,
      Math.min(1, this.eyeBlend + (cockpit ? dt : -dt) * 2.5),
    );
    const orient = { ...car, yaw: cockpit ? car.yaw : this.yaw.value };
    const goal = vehiclePoint(
      orient,
      cockpit
        ? p.eye
        : {
            x: 0,
            y: close ? p.roof + 0.75 : p.roof + 2.6,
            z: close ? -4.4 : -7.8,
          },
      ground,
    );
    const target = vehiclePoint(
      orient,
      cockpit
        ? { ...p.eye, z: p.eye.z + 12 }
        : { x: 0, y: p.roof * 0.65, z: close ? 4 : 3 },
      ground,
    );
    // Sweep a three-ray camera volume against scenery and other cars. In a
    // cockpit the eye is a rigid cabin hardpoint, never a trailing spring.
    if (!cockpit) {
      const pivot = vehiclePoint(car, { x: 0, y: p.roof * 0.75, z: 0 }, ground),
        len = Math.hypot(goal.x - pivot.x, goal.y - pivot.y, goal.z - pivot.z);
      const safe = Math.min(1, clearance(pivot, goal) / Math.max(0.001, len));
      for (const k of ['x', 'y', 'z'] as const)
        goal[k] = pivot[k] + (goal[k] - pivot[k]) * safe;
    }
    [goal.x, goal.y, goal.z].forEach((v, i) =>
      dampSpring(this.position[i], v, 18, dt),
    );
    [target.x, target.y, target.z].forEach((v, i) =>
      dampSpring(this.look[i], v, 18, dt),
    );
    const end = {
      x: this.position[0].value,
      y: this.position[1].value,
      z: this.position[2].value,
    };
    const look = {
      x: this.look[0].value,
      y: this.look[1].value,
      z: this.look[2].value,
    };
    if (cockpit) {
      const t = this.eyeBlend * this.eyeBlend * (3 - 2 * this.eyeBlend);
      for (const k of ['x', 'y', 'z'] as const) {
        end[k] += (goal[k] - end[k]) * t;
        look[k] += (target[k] - look[k]) * t;
      }
    } else {
      // Retraction is immediate even while following/mode blending; extension
      // remains damped. A smoothed endpoint may never live behind an obstacle.
      const pivot = vehiclePoint(car, { x: 0, y: p.roof * 0.75, z: 0 }, ground),
        len = Math.hypot(end.x - pivot.x, end.y - pivot.y, end.z - pivot.z);
      const t = Math.min(1, clearance(pivot, end) / Math.max(0.001, len));
      for (const k of ['x', 'y', 'z'] as const)
        end[k] = pivot[k] + (end[k] - pivot[k]) * t;
    }
    return { end, target: look, cockpit: cockpit && this.eyeBlend > 0.96 };
  }
}
