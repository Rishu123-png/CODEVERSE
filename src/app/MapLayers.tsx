import { memo, useMemo } from 'react';
import {
  COASTLINE,
  MAPPED_WATER,
  coastalPoint,
  COAST_SEGMENTS,
} from '../game/worldGeography';
import {
  AVENUES_X,
  EXTENSION_PARKS,
  AVENUES_Z,
  WORLD_PARCELS,
  WORLD_BOUNDS as b,
  parcelFootprints,
} from '../game/cityLayout';
import { CITY_BLOCKS } from '../game/districtLayout';
import type { Position2 } from '../game/movement';

// Precompute immutable world geometry SVG strings once at module load so minimap
// ticks never re-run trigonometric shoreline math or parcel flattening.
const COASTLINE_POINTS = COASTLINE.map((p) => `${p.x},${p.z}`).join(' ');
const INLAND_POINTS = Array.from({ length: COAST_SEGMENTS }, (_, i) =>
  coastalPoint(i, 0.55),
)
  .map((p) => `${p.x},${p.z}`)
  .join(' ');
const ROAD_BORDERS = [
  ...AVENUES_X.map((x) => `M${x},${b.minZ}V${b.maxZ}`),
  ...AVENUES_Z.map((z) => `M${b.minX},${z}H${b.maxX}`),
];
const ALL_PARCEL_RECTS = [
  ...CITY_BLOCKS,
  ...WORLD_PARCELS.flatMap(parcelFootprints),
];

const StaticCityLayers = memo(function StaticCityLayers() {
  return (
    <>
      <rect
        x={b.minX - 300}
        y={b.minZ - 300}
        width={b.maxX - b.minX + 600}
        height={b.maxZ - b.minZ + 600}
        fill="#102f40"
      />
      <polygon
        points={COASTLINE_POINTS}
        fill="#9b9272"
        stroke="#b5ae88"
        strokeWidth="2"
      />
      <polygon points={INLAND_POINTS} fill="#536856" />
      <rect
        x={b.minX}
        y={b.minZ}
        width={b.maxX - b.minX}
        height={b.maxZ - b.minZ}
        fill="#213739"
      />
      {ROAD_BORDERS.map((d) => (
        <path key={d} d={d} stroke="#14292f" strokeWidth="13" />
      ))}
      {AVENUES_X.map((x) => (
        <path
          key={'x' + x}
          d={`M${x},${b.minZ}V${b.maxZ}`}
          stroke="#567075"
          strokeWidth="8"
        />
      ))}
      {AVENUES_Z.map((z) => (
        <path
          key={'z' + z}
          d={`M${b.minX},${z}H${b.maxX}`}
          stroke="#567075"
          strokeWidth="8"
        />
      ))}
      {ALL_PARCEL_RECTS.map((p, i) => (
        <rect
          key={i}
          x={p.x - p.w / 2}
          y={p.z - p.d / 2}
          width={p.w}
          height={p.d}
          rx="1"
          fill="#587077"
        />
      ))}
      {EXTENSION_PARKS.map((p) => (
        <rect
          key={p.id}
          x={p.x - p.w / 2}
          y={p.z - p.d / 2}
          width={p.w}
          height={p.d}
          fill="#60875d"
        />
      ))}
      <path d="M-16,-24H16V0Q0,7 -16,0Z" fill="#6ab7d4" />
      <rect x="42" y="150" width="49" height="55" fill="#60875d" />
      {MAPPED_WATER.map((p) => (
        <rect
          key={p.id}
          x={p.x - p.w / 2}
          y={p.z - p.d / 2}
          width={p.w}
          height={p.d}
          fill="#6ab7d4"
        />
      ))}
      <rect
        x={b.minX}
        y={b.minZ}
        width={b.maxX - b.minX}
        height={b.maxZ - b.minZ}
        fill="none"
        stroke="#d2c59a"
        strokeDasharray="4 5"
        strokeWidth="1"
      />
    </>
  );
});

export const MapLayers = memo(function MapLayers({
  route = [],
}: {
  route?: Position2[];
}) {
  const routePoints = useMemo(
    () => (route.length > 1 ? route.map((p) => `${p.x},${p.z}`).join(' ') : ''),
    [route],
  );
  return (
    <>
      <StaticCityLayers />
      {routePoints && (
        <polyline
          points={routePoints}
          fill="none"
          stroke="#543f23"
          strokeWidth="8"
          strokeLinejoin="round"
        />
      )}
      {routePoints && (
        <polyline
          points={routePoints}
          fill="none"
          stroke="#ffd48a"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
      )}
    </>
  );
});

export const MapPlayer = memo(function MapPlayer({
  x,
  z,
  heading,
  scale = 1,
}: Position2 & { heading: number; scale?: number }) {
  return (
    <g
      transform={`translate(${x} ${z}) rotate(${(-heading * 180) / Math.PI}) scale(${scale})`}
    >
      <circle r="5" fill="#133344" stroke="#fff" strokeWidth=".7" />
      <path d="M0,4L-3,-3L0,-1.7L3,-3Z" fill="white" />
    </g>
  );
});
