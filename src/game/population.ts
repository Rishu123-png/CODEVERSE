import { WORLD_PARCELS, districtAt, type DistrictName } from './cityLayout';
import type { Position2 } from './movement';
import { nearbySidewalks, sidewalkPath, clearWalkSegment } from './sidewalks';
export interface PopulationPlan {
  id: number;
  district: DistrictName;
  route: Position2[];
  appearance: number;
  pace: number;
  activity: 'shop' | 'commute' | 'park' | 'wait';
  role: 'resident' | 'worker' | 'visitor';
  startHour: number;
  endHour: number;
}
export const DISTRICT_DENSITY: Record<DistrictName, number> = {
  'Alder Heights': 12,
  'Civic Heights': 18,
  Oakridge: 12,
  'West Commons': 14,
  'Eastgate Business': 18,
  Glassworks: 10,
  'Marina Gardens': 14,
  Bayfront: 16,
  'Central Plaza': 8,
  'Foundry Market': 16,
  'Meridian Campus': 10,
  'Westbank Residences': 10,
  'River Gardens': 10,
  'Station Quarter': 12,
  'Harbour Works': 3,
  'Southbank Promenade': 6,
  'Linden Suburbs': 8,
  'Northgate Centre': 14,
};
export function populationBudget(district: DistrictName, hour: number) {
  const h = ((hour % 24) + 24) % 24;
  const business = [
    'Eastgate Business',
    'Meridian Campus',
    'Glassworks',
    'Harbour Works',
  ].includes(district);
  const residential = [
    'Alder Heights',
    'Oakridge',
    'Linden Suburbs',
    'Westbank Residences',
  ].includes(district);
  const factor =
    h < 6
      ? 0.18
      : h < 9
        ? business
          ? 0.85
          : 0.6
        : h < 17
          ? residential
            ? 0.65
            : 1
          : h < 21
            ? business
              ? 0.45
              : 1
            : 0.35;
  return Math.round(DISTRICT_DENSITY[district] * factor);
}
export function simulationTier(
  distance: number,
): 'full' | 'coarse' | 'dormant' {
  return distance < 55 ? 'full' : distance < 125 ? 'coarse' : 'dormant';
}
/** Change only admission, never delete a visible resident or downgrade a
 * close character's art because of one slow frame. FPS is engine-smoothed. */
export function populationCapacity(fps: number) {
  return fps <= 0 ? 32 : fps >= 45 ? 36 : fps >= 30 ? 32 : fps >= 20 ? 28 : 24;
}
/** Stable residents/destinations; render instances are only leased near the player. */
export function populationPlans(): PopulationPlan[] {
  let id = 16;
  const plans: PopulationPlan[] = [];
  for (const district of Object.keys(DISTRICT_DENSITY) as DistrictName[]) {
    const parcels = WORLD_PARCELS.filter((p) => p.district === district);
    if (!parcels.length) continue;
    const count = DISTRICT_DENSITY[district] * 3;
    for (let i = 0; i < count; i++) {
      const p = parcels[i % parcels.length];
      const candidates = nearbySidewalks({ x: p.x, z: p.z + p.d / 2 + 4 });
      const home = candidates[i % 4];
      const other =
        parcels[(i + 3 + Math.floor(i / parcels.length)) % parcels.length];
      const goals = nearbySidewalks({
        x: other.x,
        z: other.z + other.d / 2 + 4,
      });
      const destination = goals.find(
        (q) =>
          Math.hypot(q.x - home.x, q.z - home.z) > 35 &&
          Math.hypot(q.x - home.x, q.z - home.z) < 200,
      );
      if (!destination) continue;
      const out = sidewalkPath(home, destination);
      if (out.length < 3) continue;
      let route = [...out, ...out.slice(1, -1).reverse()];
      if (p.style === 'park') {
        const left = p.x - p.w / 2 + 5,
          right = p.x + p.w / 2 - 5;
        const parkRoute = [
          home,
          { x: home.x, z: p.z + 1.4 },
          { x: left, z: p.z + 1.4 },
          { x: left, z: p.z + p.d / 2 - 5 },
          { x: right, z: p.z + p.d / 2 - 5 },
          { x: right, z: p.z + 1.4 },
          { x: p.x, z: p.z + 1.4 },
          { x: home.x, z: p.z + 1.4 },
        ];
        if (
          parkRoute.every((a, k) =>
            clearWalkSegment(a, parkRoute[(k + 1) % parkRoute.length]),
          )
        )
          route = parkRoute;
      }
      const role = (['resident', 'worker', 'visitor'] as const)[i % 3];
      plans.push({
        id: id++,
        district,
        route,
        appearance: (id * 3 + i + Math.floor(i / 5)) % 8,
        pace: 0.78 + (i % 7) * 0.095,
        activity:
          p.style === 'park' || district.includes('Gardens')
            ? 'park'
            : p.style === 'arcade' || p.style === 'shoprow'
              ? 'shop'
              : role === 'worker'
                ? 'commute'
                : 'wait',
        role,
        startHour: role === 'worker' ? 6 : role === 'visitor' ? 9 : 5,
        endHour: role === 'worker' ? 19 : role === 'visitor' ? 23 : 24,
      });
    }
  }
  return plans;
}
export function residentActive(plan: PopulationPlan, hour: number) {
  const h = ((hour % 24) + 24) % 24;
  return h >= plan.startHour && h < plan.endHour;
}
export function residentDwell(plan: PopulationPlan, hour: number) {
  return plan.role === 'worker' && hour >= 7 && hour < 10
    ? 0.18
    : plan.activity === 'park' || hour >= 17
      ? 2.8
      : 0.75;
}
export function localDensity(x: number, z: number, hour: number) {
  return populationBudget(districtAt(x, z), hour);
}

/** Render retirement is independent of persistent physical/AI ownership. */
export function vehicleRenderWanted(
  distance: number,
  occupied: boolean,
  visible: boolean,
) {
  return occupied || distance < (visible ? 185 : 165);
}
