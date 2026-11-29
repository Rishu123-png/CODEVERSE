/** Metres, right handed, +Y up. Authored parcels; shared by art, collision and map. */
export const WORLD_BOUNDS = { minX: -414, maxX: 414, minZ: -348, maxZ: 452 };
export const AVENUES_X = [
  -389, -317, -245, -173, -101, -29, 29, 101, 173, 245, 317, 389,
];
export const AVENUES_Z = [
  -324, -252, -180, -108, -36, 28, 68, 140, 212, 284, 356, 428,
];
export type DistrictName =
  | 'Alder Heights'
  | 'Civic Heights'
  | 'Oakridge'
  | 'West Commons'
  | 'Eastgate Business'
  | 'Glassworks'
  | 'Marina Gardens'
  | 'Bayfront'
  | 'Northgate Centre'
  | 'Linden Suburbs'
  | 'Central Plaza'
  | 'Westbank Residences'
  | 'Foundry Market'
  | 'Meridian Campus'
  | 'River Gardens'
  | 'Station Quarter'
  | 'Harbour Works'
  | 'Southbank Promenade';
export interface WorldParcel {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  style:
    | 'terrace'
    | 'arcade'
    | 'library'
    | 'tower'
    | 'brick'
    | 'gable'
    | 'works'
    | 'shoprow'
    | 'park'
    | 'asset';
  family?: 'split' | 'lantern' | 'diagrid' | 'hotel';
  variant?: number;
  asset?: string;
  district: DistrictName;
}
// No random building placement. Gaps between wings form connected courtyards.
export const WORLD_PARCELS: WorldParcel[] = [
  {
    id: 'Meridian Research',
    x: 62,
    z: -76,
    w: 34,
    d: 34,
    h: 74,
    style: 'tower',
    district: 'Meridian Campus',
  },
  {
    id: 'Computing Faculty',
    x: 65,
    z: -12,
    w: 27,
    d: 24,
    h: 18,
    style: 'library',
    district: 'Meridian Campus',
  },
  {
    id: 'Robotics Workshop',
    x: 135,
    z: -76,
    w: 48,
    d: 40,
    h: 16,
    style: 'library',
    district: 'Meridian Campus',
  },
  {
    id: 'Photon Laboratories',
    x: 137,
    z: -12,
    w: 32,
    d: 32,
    h: 52,
    style: 'tower',
    district: 'Meridian Campus',
  },
  {
    id: 'Innovation House',
    x: 12,
    z: -76,
    w: 22,
    d: 24,
    h: 96,
    style: 'tower',
    district: 'Meridian Campus',
  },
  {
    id: 'North Archive',
    x: -14,
    z: -77,
    w: 20,
    d: 21,
    h: 25,
    style: 'library',
    district: 'Meridian Campus',
  },
  {
    id: 'Observatory Court',
    x: 64,
    z: -127,
    w: 32,
    d: 14,
    h: 18,
    style: 'brick',
    district: 'Meridian Campus',
  },
  {
    id: 'Canal House',
    x: -64,
    z: -76,
    w: 27,
    d: 24,
    h: 28,
    style: 'brick',
    district: 'Westbank Residences',
  },
  {
    id: 'Westbank Court',
    x: -135,
    z: -76,
    w: 42,
    d: 40,
    h: 27,
    style: 'terrace',
    district: 'Westbank Residences',
  },
  {
    id: 'Cedar Apartments',
    x: -74,
    z: -11,
    w: 36,
    d: 32,
    h: 23,
    style: 'terrace',
    district: 'Westbank Residences',
  },
  {
    id: 'Walnut Townhouses',
    x: -134,
    z: -12,
    w: 46,
    d: 38,
    h: 12,
    style: 'gable',
    district: 'Westbank Residences',
  },
  {
    id: 'Juniper Court',
    x: -74,
    z: 52,
    w: 36,
    d: 20,
    h: 20,
    style: 'brick',
    district: 'Westbank Residences',
  },
  {
    id: 'Orchard Terraces',
    x: -136,
    z: 51,
    w: 30,
    d: 20,
    h: 23,
    style: 'terrace',
    district: 'Westbank Residences',
  },
  {
    id: 'Willow Residence',
    x: -64,
    z: 105,
    w: 42,
    d: 38,
    h: 23,
    style: 'terrace',
    district: 'Westbank Residences',
  },
  {
    id: 'Courtyard Homes',
    x: -137,
    z: 100,
    w: 42,
    d: 24,
    h: 14,
    style: 'gable',
    district: 'Westbank Residences',
  },
  {
    id: 'Westbank School',
    x: -136,
    z: 122,
    w: 31,
    d: 10,
    h: 8,
    style: 'library',
    district: 'Westbank Residences',
  },
  {
    id: 'Foundry Arcade',
    x: 73,
    z: 50,
    w: 40,
    d: 20,
    h: 17,
    style: 'arcade',
    district: 'Foundry Market',
  },
  {
    id: 'Market Exchange',
    x: 136,
    z: 49,
    w: 48,
    d: 20,
    h: 26,
    style: 'brick',
    district: 'Foundry Market',
  },
  {
    id: 'The Loom',
    x: 63,
    z: 102,
    w: 44,
    d: 30,
    h: 15,
    style: 'gable',
    district: 'Foundry Market',
  },
  {
    id: 'Station Hotel',
    x: 138,
    z: 99,
    w: 43,
    d: 44,
    h: 57,
    style: 'tower',
    district: 'Foundry Market',
  },
  {
    id: 'Market Hall',
    x: 137,
    z: 124,
    w: 34,
    d: 10,
    h: 9,
    style: 'arcade',
    district: 'Foundry Market',
  },
  {
    id: 'Southbank Studios',
    x: 12,
    z: 102,
    w: 20,
    d: 26,
    h: 18,
    style: 'brick',
    district: 'Foundry Market',
  },
  {
    id: 'Garden Avenue',
    x: -13,
    z: 104,
    w: 20,
    d: 29,
    h: 23,
    style: 'terrace',
    district: 'Westbank Residences',
  },
  {
    id: 'Park Reading Room',
    x: 134,
    z: 171,
    w: 30,
    d: 28,
    h: 12,
    style: 'library',
    district: 'River Gardens',
  },
  {
    id: 'Recreation Pavilion',
    x: 136,
    z: 196,
    w: 34,
    d: 10,
    h: 8,
    style: 'gable',
    district: 'River Gardens',
  },
  {
    id: 'Garden Conservatory',
    x: 15,
    z: 179,
    w: 20,
    d: 30,
    h: 14,
    style: 'library',
    district: 'River Gardens',
  },
  {
    id: 'Linden House',
    x: -17,
    z: 178,
    w: 23,
    d: 30,
    h: 23,
    style: 'terrace',
    district: 'Westbank Residences',
  },
  {
    id: 'Chestnut Row',
    x: -65,
    z: 177,
    w: 42,
    d: 42,
    h: 20,
    style: 'brick',
    district: 'Westbank Residences',
  },
  {
    id: 'West Sports Hall',
    x: -135,
    z: 177,
    w: 46,
    d: 42,
    h: 14,
    style: 'gable',
    district: 'River Gardens',
  },
  {
    id: 'Exchange Terminal',
    x: -209,
    z: -76,
    w: 48,
    d: 44,
    h: 42,
    style: 'tower',
    district: 'Station Quarter',
  },
  {
    id: 'Station Arcade',
    x: -209,
    z: -12,
    w: 44,
    d: 34,
    h: 16,
    style: 'arcade',
    district: 'Station Quarter',
  },
  {
    id: 'Platform House',
    x: -209,
    z: 49,
    w: 44,
    d: 18,
    h: 24,
    style: 'brick',
    district: 'Station Quarter',
  },
  {
    id: 'Railway Apartments',
    x: -209,
    z: 104,
    w: 48,
    d: 44,
    h: 31,
    style: 'brick',
    district: 'Station Quarter',
  },
  {
    id: 'Westbank Assembly',
    x: -209,
    z: 177,
    w: 44,
    d: 34,
    h: 17,
    style: 'library',
    district: 'Station Quarter',
  },
  {
    id: 'Precision Works',
    x: 209,
    z: -76,
    w: 43,
    d: 33,
    h: 12,
    style: 'works',
    district: 'Harbour Works',
  },
  {
    id: 'Harbour Fabrication',
    x: 209,
    z: -12,
    w: 43,
    d: 33,
    h: 13,
    style: 'works',
    district: 'Harbour Works',
  },
  {
    id: 'Freight Exchange',
    x: 209,
    z: 49,
    w: 43,
    d: 18,
    h: 17,
    style: 'works',
    district: 'Harbour Works',
  },
  {
    id: 'Foundry Workshops',
    x: 209,
    z: 104,
    w: 48,
    d: 42,
    h: 15,
    style: 'works',
    district: 'Harbour Works',
  },
  {
    id: 'Maritime Archive',
    x: 209,
    z: 177,
    w: 43,
    d: 33,
    h: 18,
    style: 'works',
    district: 'Harbour Works',
  },
  {
    id: 'Southbank Exchange',
    x: 136,
    z: 248,
    w: 46,
    d: 42,
    h: 34,
    style: 'tower',
    district: 'Southbank Promenade',
  },
  {
    id: 'Waterside Studios',
    x: 64,
    z: 248,
    w: 44,
    d: 38,
    h: 18,
    style: 'terrace',
    district: 'Southbank Promenade',
  },
  {
    id: 'Promenade Hall',
    x: -4,
    z: 248,
    w: 43,
    d: 36,
    h: 12,
    style: 'library',
    district: 'Southbank Promenade',
  },
  {
    id: 'Linden Mews',
    x: -65,
    z: 248,
    w: 44,
    d: 42,
    h: 15,
    style: 'gable',
    district: 'Southbank Promenade',
  },
  {
    id: 'Southbank Courtyard',
    x: -136,
    z: 248,
    w: 46,
    d: 42,
    h: 23,
    style: 'terrace',
    district: 'Southbank Promenade',
  },
  {
    id: 'Founders Gallery',
    x: -209,
    z: 248,
    w: 46,
    d: 38,
    h: 16,
    style: 'library',
    district: 'Southbank Promenade',
  },
  {
    id: 'Harbour Offices',
    x: 209,
    z: 248,
    w: 44,
    d: 40,
    h: 30,
    style: 'tower',
    district: 'Southbank Promenade',
  },
  {
    id: 'Linden Village',
    x: -209,
    z: -151,
    w: 40,
    d: 30,
    h: 11,
    style: 'gable',
    district: 'Linden Suburbs',
  },
  {
    id: 'Linden Courtyard',
    x: -136,
    z: -151,
    w: 44,
    d: 29,
    h: 15,
    style: 'terrace',
    district: 'Linden Suburbs',
  },
  {
    id: 'Northside Community Hall',
    x: -65,
    z: -151,
    w: 38,
    d: 27,
    h: 12,
    style: 'library',
    district: 'Linden Suburbs',
  },
  {
    id: 'Northgate Exchange',
    x: 64,
    z: -151,
    w: 40,
    d: 30,
    h: 63,
    style: 'tower',
    district: 'Northgate Centre',
  },
  {
    id: 'Northgate Galleria',
    x: 136,
    z: -151,
    w: 42,
    d: 30,
    h: 19,
    style: 'arcade',
    district: 'Northgate Centre',
  },
  {
    id: 'Northgate Police & Services',
    x: 209,
    z: -151,
    w: 38,
    d: 28,
    h: 14,
    style: 'works',
    district: 'Northgate Centre',
  },
  {
    id: 'Linden Local Shops',
    x: -209,
    z: -121,
    w: 46,
    d: 10,
    h: 8.8,
    style: 'shoprow',
    district: 'Linden Suburbs',
  },
  {
    id: 'Linden Bakery Row',
    x: -136,
    z: -121,
    w: 44,
    d: 10,
    h: 10.5,
    style: 'shoprow',
    district: 'Linden Suburbs',
  },
  {
    id: 'Community High Street',
    x: -65,
    z: -120,
    w: 40,
    d: 10,
    h: 8.4,
    style: 'shoprow',
    district: 'Linden Suburbs',
  },
  {
    id: 'Northgate Courtyard Homes',
    x: 0,
    z: -148,
    w: 34,
    d: 40,
    h: 21,
    style: 'terrace',
    district: 'Northgate Centre',
  },
  {
    id: 'Northgate Dining Rooms',
    x: 136,
    z: -120,
    w: 44,
    d: 10,
    h: 11.5,
    style: 'shoprow',
    district: 'Northgate Centre',
  },
  {
    id: 'Services Corner',
    x: 209,
    z: -120,
    w: 42,
    d: 10,
    h: 8.5,
    style: 'shoprow',
    district: 'Northgate Centre',
  },
  {
    id: 'Canal Corner Shops',
    x: -65,
    z: -49,
    w: 42,
    d: 10,
    h: 10.4,
    style: 'shoprow',
    district: 'Westbank Residences',
  },
  {
    id: 'Westbank Grocers',
    x: -136,
    z: -49,
    w: 44,
    d: 10,
    h: 8.5,
    style: 'shoprow',
    district: 'Westbank Residences',
  },
  {
    id: 'Campus Makers Row',
    x: 136,
    z: -49,
    w: 44,
    d: 10,
    h: 9.5,
    style: 'shoprow',
    district: 'Meridian Campus',
  },
  {
    id: 'Loom Courtyard Shops',
    x: 64,
    z: 126,
    w: 42,
    d: 9,
    h: 8.5,
    style: 'shoprow',
    district: 'Foundry Market',
  },
];
/** Developed extension blocks: every outer street block has a named programme.
 * Building dimensions derive from its actual street spacing, not random scattering.
 * Existing central parcels and their coordinates are retained verbatim. */
export const EXTENSION_BLOCKS: {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  district: DistrictName;
}[] = [];
const neighbourhoodNames = [
  'Ash',
  'Birch',
  'Cedar',
  'Elm',
  'Laurel',
  'Maple',
  'Orchard',
  'Pine',
  'Rowan',
  'Sycamore',
  'Willow',
];
for (let row = 0; row < AVENUES_Z.length - 1; row++) {
  for (let col = 0; col < AVENUES_X.length - 1; col++) {
    const x = (AVENUES_X[col] + AVENUES_X[col + 1]) / 2;
    const z = (AVENUES_Z[row] + AVENUES_Z[row + 1]) / 2;
    if (x > -245 && x < 245 && z > -180 && z < 284) continue;
    const district: DistrictName =
      z < -180
        ? x < 0
          ? 'Alder Heights'
          : 'Civic Heights'
        : z > 284
          ? x < 0
            ? 'Marina Gardens'
            : 'Bayfront'
          : x < -245
            ? z < 68
              ? 'Oakridge'
              : 'West Commons'
            : z < 68
              ? 'Eastgate Business'
              : 'Glassworks';
    const w = AVENUES_X[col + 1] - AVENUES_X[col] - 20;
    const d = AVENUES_Z[row + 1] - AVENUES_Z[row] - 20;
    const id = `${district} ${neighbourhoodNames[col]} ${row + 1}`;
    EXTENSION_BLOCKS.push({ id, x, z, w, d, district });
    const park =
      (col === 1 && row === 1) ||
      (col === 3 && row === 10) ||
      (col === 9 && row === 0) ||
      (col === 10 && row === 8) ||
      (col === 0 && row === 6) ||
      (col === 7 && row === 10);
    if (park) {
      WORLD_PARCELS.push({
        id: id + ' Gardens',
        x,
        z,
        w,
        d,
        h: 2,
        style: 'park',
        district,
      });
      continue;
    }
    const business =
      district === 'Eastgate Business' || district === 'Civic Heights';
    const industrial = district === 'Glassworks';
    const commercial = !industrial && (row + col) % 3 === 0;
    const style: WorldParcel['style'] = industrial
      ? 'works'
      : commercial
        ? 'arcade'
        : business
          ? 'tower'
          : (row + col) % 3 === 1
            ? 'terrace'
            : 'gable';
    // One broad civic/business building, or two distinct residential/workshop wings.
    const count = business || commercial || d < 30 ? 1 : 2;
    for (let wing = 0; wing < count; wing++) {
      const pw = count === 1 ? w - 4 : (w - 8) / 2;
      const height = industrial
        ? 8 + (row % 3) * 2
        : commercial
          ? 10 + (col % 3) * 3
          : business
            ? 28 + ((row * 3 + col) % 5) * 12
            : style === 'terrace'
              ? 15 + (row % 3) * 3.2
              : 7 + ((col + wing) % 3) * 1.5;
      WORLD_PARCELS.push({
        id: id + (count === 1 ? ' Exchange' : wing ? ' Mews' : ' Court'),
        x: x + (count === 1 ? 0 : ((wing ? 1 : -1) * (w + 0)) / 4),
        z: z - (d > 30 ? 3 : 0),
        w: pw,
        d: Math.min(d - 8, business ? 32 : 28),
        h: height,
        style,
        district,
        variant: row + col + wing,
        family: (['split', 'lantern', 'diagrid', 'hotel'] as const)[
          (row + col) % 4
        ],
      });
    }
  }
}
// Keep the established Harbour service parking strip clear of the new east blocks.
for (const p of WORLD_PARCELS)
  if (p.x > 245 && p.x < 300 && p.z > -180 && p.z < 284) {
    p.x += 6;
    p.w -= 12;
  }
// Individually selected licensed buildings replace, rather than overlap, authored plots.
const librarySites = [
  {
    match: 'Civic Heights Pine 1 Exchange',
    asset: 'art-deco-cinema.glb',
    w: 28,
    d: 32,
    h: 19.55,
  },
  {
    match: 'Civic Heights Sycamore 2 Exchange',
    asset: 'boutique-hotel.glb',
    w: 28,
    d: 24,
    h: 20,
  },
  {
    match: 'Alder Heights Cedar 1 Court',
    asset: 'country-farmhouse.glb',
    w: 9.8,
    d: 11.05,
    h: 9.1,
  },
];
for (const site of librarySites) {
  const p = WORLD_PARCELS.find((p) => p.id === site.match);
  if (p)
    Object.assign(p, {
      style: 'asset',
      asset: site.asset,
      w: site.w,
      d: site.d,
      h: site.h,
    });
}
export const EXTENSION_PARKS = WORLD_PARCELS.filter((p) => p.style === 'park');
export const LIBRARY_PROPS = [
  {
    id: 'Civic Heights Pine 1 Exchange coffee',
    file: 'coffee-kiosk.glb',
    x: 132,
    z: -267,
    w: 2.1,
    d: 2.26,
    yaw: 0,
  },
  {
    id: 'Civic Heights Sycamore 2 Exchange news',
    file: 'corner-newsstand.glb',
    x: 286,
    z: -195,
    w: 2.64,
    d: 2.22,
    yaw: 0,
  },
  {
    id: 'Oakridge Ash 3 Court shelter',
    file: 'glass-bus-shelter.glb',
    x: -379,
    z: -124,
    w: 4.52,
    d: 2.55,
    yaw: 0,
  },
  {
    id: 'Eastgate Business Willow 4 Exchange shelter',
    file: 'glass-bus-shelter.glb',
    x: 379,
    z: -124,
    w: 4.52,
    d: 2.55,
    yaw: 0,
  },
];
export function districtAt(x: number, z: number): DistrictName {
  if (z < -180) return x < 0 ? 'Alder Heights' : 'Civic Heights';
  if (z > 308) return x < 0 ? 'Marina Gardens' : 'Bayfront';
  if (x < -270) return z < 68 ? 'Oakridge' : 'West Commons';
  if (x > 270) return z < 68 ? 'Eastgate Business' : 'Glassworks';
  if (z < -136) return x < 0 ? 'Linden Suburbs' : 'Northgate Centre';
  if (z > 220) return 'Southbank Promenade';
  if (x > 180) return 'Harbour Works';
  if (x < -180) return 'Station Quarter';
  if (z > 145) return 'River Gardens';
  if (x < -54 || (z > 78 && x < 0)) return 'Westbank Residences';
  if (z < -58 || (x > 54 && z < 22)) return 'Meridian Campus';
  if (x > 54 || z > 78) return 'Foundry Market';
  return 'Central Plaza';
}
export function roadDistance(x: number, z: number): number {
  return Math.min(
    ...AVENUES_X.map((v) => Math.abs(x - v) - 3.5),
    ...AVENUES_Z.map((v) => Math.abs(z - v) - (v === 28 ? 4 : 3.5)),
  );
}
export const CITY_TREES: number[][] = [
  ...EXTENSION_BLOCKS.flatMap((p, i) =>
    [-1, 1].map((side) => [
      p.x + side * (p.w / 2 + 2),
      0,
      p.z + p.d / 2 + 2,
      0.85 + (i % 3) * 0.08,
      i * 1.73,
    ]),
  ),
  ...[
    -229, -189, -157, -115, -85, -45, -18, 18, 45, 85, 115, 157, 189, 229,
  ].flatMap((x, i) =>
    [-172, -114].map((z) => [x, 0, z, 0.88 + (i % 3) * 0.09, i * 1.7]),
  ),
  ...[-225, -189, -153, -117, -81, -45, 45, 81, 117, 153, 189, 225].map(
    (x, i) => [x, 0, -188, 0.9 + (i % 3) * 0.08, i * 1.9],
  ),
  ...[
    -224, -188, -152, -116, -80, -44, -8, 28, 64, 100, 136, 172, 208, 240,
  ].map((x, i) => [x, 0, 294, 1.05 + (i % 3) * 0.08, i * 1.9]),
  ...[-94, -108, 94, 108, -166, 166, -238, 238].flatMap((x) =>
    [-90, -56, -18, 10, 48, 86, 120, 157, 194, 222].map((z, i) => [
      x,
      0,
      z,
      0.86 + (i % 3) * 0.12,
      i * 1.73,
    ]),
  ),
  ...[-66, -42, -16, 12, 47, 75, 125, 150].flatMap((x, i) =>
    [
      [-102, -42, 34, 74, 134, 218].map((z) => [
        x,
        0,
        z,
        0.9 + (i % 2) * 0.15,
        i * 2.1,
      ]),
    ].flat(),
  ),
  ...[
    [47, 156],
    [82, 158],
    [48, 183],
    [86, 191],
    [67, 200],
    [53, 204],
  ].map(([x, z], i) => [x, 0, z, 1.2, i * 2.3]),
].filter((p) => Math.abs(p[0]) > 57 || p[2] < -60 || p[2] > 74.5);

export function parcelFootprints(
  p: WorldParcel,
): { x: number; z: number; w: number; d: number }[] {
  if (p.style === 'park') return [];
  if (p.style === 'arcade') return [{ x: p.x, z: p.z, w: p.w, d: p.d - 9 }];
  if (p.style !== 'terrace') return [p];
  const variant =
    p.variant ??
    [
      'Cedar Apartments',
      'Willow Residence',
      'Orchard Terraces',
      'Westbank Court',
      'Garden Avenue',
      'Linden House',
      'Waterside Studios',
      'Southbank Courtyard',
    ].indexOf(p.id);
  return [
    {
      x: variant % 2 === 0 ? p.x - p.w * 0.16 : p.x,
      z: variant % 2 === 0 ? p.z : p.z - p.d * 0.18,
      w: variant % 2 === 0 ? p.w * 0.64 : p.w,
      d: variant % 2 === 0 ? p.d : p.d * 0.58,
    },
    {
      x: variant % 2 === 0 ? p.x + p.w * 0.3 : p.x - p.w * 0.32,
      z: variant % 2 === 0 ? p.z - p.d * 0.3 : p.z + p.d * 0.26,
      w: p.w * 0.36,
      d: p.d * 0.44,
    },
  ];
}

export const PUBLIC_SEATS = [
  ...[-204, -132, -60, 12, 84, 156, 228].map((x) => ({
    x,
    z: 301,
    w: 2.1,
    d: 0.65,
  })),
  ...EXTENSION_PARKS.flatMap((p) =>
    [-1, 1].map((side) => ({
      x: p.x + side * (p.w / 2 - 5),
      z: p.z,
      w: 2.1,
      d: 0.65,
    })),
  ),
];

/** Physical amenity footprints match G4 public-realm authoring, not just facades. */
export const PUBLIC_OBSTACLES = [
  ...PUBLIC_SEATS,
  ...LIBRARY_PROPS,
  ...WORLD_PARCELS.filter((p) => p.style === 'arcade').flatMap((p) => {
    const bays = Math.max(3, Math.round(p.w / 5.8)),
      pitch = p.w / bays;
    return [-1, 1].flatMap((side) =>
      Array.from({ length: bays + 1 }, (_, i) => ({
        x: p.x - p.w / 2 + i * pitch,
        z: p.z + side * (p.d / 2 - 0.4),
        w: 0.66,
        d: 0.66,
      })),
    );
  }),
  ...WORLD_PARCELS.filter(
    (p) =>
      p.district !== 'Harbour Works' &&
      p.style !== 'shoprow' &&
      p.style !== 'park',
  ).flatMap((p) =>
    [-1, 1].flatMap((side) => [
      { x: p.x + side * p.w * 0.36, z: p.z + p.d / 2 + 1.3, w: 3.6, d: 0.7 },
      { x: p.x + side * p.w * 0.36, z: p.z + p.d / 2 - 0.4, w: 4, d: 1.1 },
    ]),
  ),
  ...WORLD_PARCELS.filter((p) => p.style === 'shoprow').flatMap((p) => {
    const count = Math.max(3, Math.round(p.w / 7.5)),
      pitch = p.w / count;
    return Array.from({ length: count }, (_, b) => b)
      .filter((b) => (b + Math.round(Math.abs(p.x) / 36)) % 3 === 0)
      .map((b) => ({
        x: p.x - p.w / 2 + (b + 0.5) * pitch - pitch * 0.23,
        z: p.z + p.d / 2 + 1.9,
        w: 2.3,
        d: 1.2,
      }));
  }),
  ...[44.7, 47.3, 85.7, 88.3].flatMap((x) =>
    [157, 197].map((z) => ({ x, z, w: 0.15, d: 0.15 })),
  ),
  ...[51, 82].flatMap((x) => [160, 195].map((z) => ({ x, z, w: 2.8, d: 7 }))),
];

/** Sidewalk/crossing loop around the retained Clay Court and Foundry Arcade;
 * never send commuters through either shop core when parcels grow denser. */
export const MARKET_WALK_ROUTE = [
  { x: 34, z: 37.6 },
  { x: 96, z: 37.6 },
  { x: 96, z: 73 },
  { x: 38.2, z: 73 },
  { x: 38.2, z: 73.8 },
  { x: 35.8, z: 73.8 },
  { x: 35.8, z: 73 },
  { x: 34, z: 73 },
  { x: 34, z: 61.2 },
  { x: 33, z: 61.2 },
  { x: 33, z: 58.8 },
  { x: 34, z: 58.8 },
];

/** Signal heads face approaching traffic; the shared stop line is 8m out. */
export const SIGNAL_POLES = AVENUES_X.flatMap((x) =>
  AVENUES_Z.flatMap((z) =>
    [-1, 1].flatMap((dir) => [
      {
        junction: `junction-${x}-${z}`,
        x: x - dir * 8,
        z: z - dir * 4.8,
        yaw: dir > 0 ? -Math.PI / 2 : Math.PI / 2,
        axis: 'ew' as const,
      },
      {
        junction: `junction-${x}-${z}`,
        x: x + dir * 4.8,
        z: z - dir * 8,
        yaw: dir > 0 ? Math.PI : 0,
        axis: 'ns' as const,
      },
    ]),
  ),
);

/** Driveway crossings retain the pedestrian route; curbs are cut only here. */
export const DRIVEWAYS = [
  { x: -207, z: -185.5, w: 8, d: 8 },
  { x: -135, z: -185.5, w: 8, d: 8 },
];
export const PARKING_SPACES = [
  ...[-226, -216, -206].map((x, i) => ({
    id: `linden-parking-${i}`,
    x,
    z: -195,
    yaw: 0,
    w: 2.8,
    d: 5.6,
  })),
  { id: 'linden-work-parking', x: -136, z: -195, yaw: Math.PI, w: 2.8, d: 5.6 },
  ...[-151, -145, 52, 59, 66, 125, 132, 139, 203, 210, 217].map((x, i) => ({
    id: `north-court-${i}`,
    x,
    z: -196,
    yaw: 0,
    w: 2.8,
    d: 5.6,
  })),
  ...[-82, -74, -6, 2, 96, 104, 170, 178].map((z, i) => ({
    id: `harbour-service-${i}`,
    x: 260,
    z,
    yaw: Math.PI / 2,
    w: 2.8,
    d: 5.6,
  })),
];

/** Small forecourts occupy the clear frontage between each selected building and
 * its street. They do not consume the walking line or masquerade as drivable AI lots. */
export const EXTENSION_PARKING = EXTENSION_BLOCKS.filter(
  (b, i) =>
    i % 4 === 2 &&
    (b.z < -252 || b.z > -180) &&
    b.d >= 50 &&
    !EXTENSION_PARKS.some((p) => p.id.startsWith(b.id)),
).map((b, i) => ({
  id: `extension-parking-${i}`,
  owner: WORLD_PARCELS.find((p) => p.id.startsWith(b.id + ' '))!.id,
  x: b.x,
  z: b.z + b.d / 2 - 5,
  yaw: 0,
  w: 2.8,
  d: 5.6,
}));
PARKING_SPACES.push(...EXTENSION_PARKING);
