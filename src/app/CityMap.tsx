import { useRef, useState } from 'react';
import { WORLD_BOUNDS as b, WORLD_PARCELS } from '../game/cityLayout';
import type { Position2 } from '../game/movement';
import { MapLayers, MapPlayer } from './MapLayers';
export function CityMap({
  x,
  z,
  heading,
  onClose,
  onHome,
  onDestination,
  destination,
  route,
}: {
  x: number;
  z: number;
  heading: number;
  onClose: () => void;
  onHome: () => void;
  onDestination: (p: Position2 | null) => void;
  destination: Position2 | null;
  route: Position2[];
}) {
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({
    x: (b.minX + b.maxX) / 2,
    z: (b.minZ + b.maxZ) / 2,
  });
  const drag = useRef<{
    x: number;
    y: number;
    cx: number;
    cz: number;
    scale: number;
    moved: boolean;
  } | null>(null);
  const width = (b.maxX - b.minX + 10) / zoom,
    height = (b.maxZ - b.minZ + 10) / zoom;
  return (
    <section
      className="city-map full-pause-map"
      role="dialog"
      aria-modal="true"
      aria-label="City street map"
    >
      <header>
        <div>
          <small>CODEVERSE · CITY MAP</small>
          <h2>Your city. Your next move.</h2>
        </div>
        <button autoFocus onClick={onClose}>
          Resume <kbd>M / Esc</kbd>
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
      <div className="map-controls">
        <button onClick={onHome}>Go Home ↗</button>
        <button
          aria-label="Zoom in"
          onClick={() => setZoom((v) => Math.min(5, v * 1.4))}
        >
          +
        </button>
        <button
          aria-label="Zoom out"
          onClick={() => setZoom((v) => Math.max(1, v / 1.4))}
        >
          −
        </button>
        <button onClick={() => setCenter({ x, z })}>Locate player</button>
        <button
          onClick={() => {
            setZoom(1);
            setCenter({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 });
          }}
        >
          Fit city
        </button>
        <span>
          SIMULATION PAUSED · Drag to pan · {zoom.toFixed(1)}× · Existing
          playable city only
        </span>
      </div>
      <div className="map-viewport">
        <svg
          viewBox={`${center.x - width / 2} ${center.z - height / 2} ${width} ${height}`}
          onPointerDown={(e) => {
            const m = e.currentTarget.getScreenCTM();
            if (!m) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              x: e.clientX,
              y: e.clientY,
              cx: center.x,
              cz: center.z,
              scale: m.a,
              moved: false,
            };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            const dx = (e.clientX - d.x) / d.scale,
              dz = (e.clientY - d.y) / d.scale;
            if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5)
              d.moved = true;
            if (d.moved)
              setCenter({
                x: Math.max(b.minX, Math.min(b.maxX, d.cx - dx)),
                z: Math.max(b.minZ, Math.min(b.maxZ, d.cz - dz)),
              });
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          role="img"
          aria-label="Actual city streets, buildings, player and waypoint; click a street to set destination"
          onPointerUp={(e) => {
            const d = drag.current;
            drag.current = null;
            e.currentTarget.releasePointerCapture(e.pointerId);
            if (!d || d.moved) return;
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
      </div>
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
