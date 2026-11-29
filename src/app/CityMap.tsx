import { WORLD_BOUNDS as b, WORLD_PARCELS } from '../game/cityLayout';
import type { Position2 } from '../game/movement';
import { MapLayers, MapPlayer } from './MapLayers';
export function CityMap({
  x,
  z,
  heading,
  onClose,
  onDestination,
  destination,
  route,
}: {
  x: number;
  z: number;
  heading: number;
  onClose: () => void;
  onDestination: (p: Position2 | null) => void;
  destination: Position2 | null;
  route: Position2[];
}) {
  return (
    <section
      className="city-map"
      role="dialog"
      aria-modal="true"
      aria-label="City street map"
    >
      <header>
        <div>
          <small>CODEVERSE · CITY MAP</small>
          <h2>Find your next street.</h2>
        </div>
        <button autoFocus onClick={onClose}>
          Close <kbd>M / Esc</kbd>
        </button>
      </header>
      <label className="destination-picker">
        Destination{' '}
        <select
          aria-label="Choose destination"
          defaultValue=""
          onChange={(e) => {
            const p = WORLD_PARCELS.find((p) => p.id === e.target.value);
            if (p) onDestination({ x: p.x, z: p.z + p.d / 2 + 2 });
          }}
        >
          <option value="" disabled>
            Choose a city destination
          </option>
          {WORLD_PARCELS.map((p) => (
            <option key={p.id}>{p.id}</option>
          ))}
        </select>
      </label>
      <svg
        viewBox={`${b.minX - 5} ${b.minZ - 5} ${b.maxX - b.minX + 10} ${b.maxZ - b.minZ + 10}`}
        role="img"
        aria-label="Actual city streets, buildings, player and waypoint; click a street to set destination"
        onClick={(e) => {
          const svg = e.currentTarget,
            m = svg.getScreenCTM();
          if (!m) return;
          const p = svg.createSVGPoint();
          p.x = e.clientX;
          p.y = e.clientY;
          const w = p.matrixTransform(m.inverse());
          onDestination({ x: w.x, z: w.y });
        }}
      >
        <MapLayers route={route} />
        <MapPlayer x={x} z={z} heading={heading} />
        {destination && (
          <g transform={`translate(${destination.x} ${destination.z})`}>
            <circle r="5" fill="#e5b873" stroke="#182b31" strokeWidth="1.5" />
            <circle r="1.6" fill="#172c35" />
          </g>
        )}
        {[
          [-240, -194, 'LINDEN'],
          [64, -194, 'NORTHGATE'],
          [-257, -58, 'STATION'],
          [185, -58, 'WORKS'],
          [-146, -50, 'WESTBANK'],
          [45, -52, 'MERIDIAN'],
          [45, 88, 'FOUNDRY'],
          [40, 207, 'GARDENS'],
          [-50, 298, 'SOUTHBANK'],
        ].map(([x, z, t]) => (
          <text key={t} x={x} y={z} fill="#fff" fontSize="6">
            {t}
          </text>
        ))}
      </svg>
      <footer className="map-legend">
        <span>▲ You · North up</span>
        <span>Click a street or choose a destination</span>
        {destination && (
          <button onClick={() => onDestination(null)}>Clear waypoint</button>
        )}
      </footer>
    </section>
  );
}
