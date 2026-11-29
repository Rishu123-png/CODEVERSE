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
export function MapLayers({ route = [] }: { route?: Position2[] }) {
  return (
    <>
      <rect
        x={b.minX}
        y={b.minZ}
        width={b.maxX - b.minX}
        height={b.maxZ - b.minZ}
        fill="#20352f"
      />
      {AVENUES_X.map((x) => (
        <path
          key={'x' + x}
          d={`M${x},${b.minZ}V${b.maxZ}`}
          stroke="#929c98"
          strokeWidth="7"
        />
      ))}
      {AVENUES_Z.map((z) => (
        <path
          key={'z' + z}
          d={`M${b.minX},${z}H${b.maxX}`}
          stroke="#929c98"
          strokeWidth="7"
        />
      ))}
      {[...CITY_BLOCKS, ...WORLD_PARCELS.flatMap(parcelFootprints)].map(
        (p, i) => (
          <rect
            key={i}
            x={p.x - p.w / 2}
            y={p.z - p.d / 2}
            width={p.w}
            height={p.d}
            rx="1"
            fill="#a3aa9e"
          />
        ),
      )}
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
      {route.length > 1 && (
        <polyline
          points={route.map((p) => `${p.x},${p.z}`).join(' ')}
          fill="none"
          stroke="#e5b873"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      )}
    </>
  );
}
export function MapPlayer({ x, z, heading }: Position2 & { heading: number }) {
  return (
    <g transform={`translate(${x} ${z}) rotate(${(-heading * 180) / Math.PI})`}>
      <circle r="5" fill="#133344" stroke="#fff" strokeWidth=".7" />
      <path d="M0,4L-3,-3L0,-1.7L3,-3Z" fill="white" />
    </g>
  );
}
