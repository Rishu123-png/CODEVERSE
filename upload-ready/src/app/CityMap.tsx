import { useRef, useState } from 'react';
import { WORLD_BOUNDS as b, WORLD_PARCELS } from '../game/cityLayout';
import { CODING_CHALLENGES } from '../game/codingChallenges';
import type { Position2 } from '../game/movement';
import {
  CITY_ARRIVAL,
  driveInstruction,
  type DriveProgress,
} from '../game/driveObjective';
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
  objective,
  onStartObjective,
  vehicle,
  onControls,
  completedChallenges = [],
}: {
  x: number;
  z: number;
  heading: number;
  onClose: () => void;
  onHome: () => void;
  onDestination: (p: Position2 | null) => void;
  destination: Position2 | null;
  route: Position2[];
  objective: DriveProgress;
  onStartObjective: () => void;
  vehicle: Position2 | null;
  onControls: () => void;
  completedChallenges?: string[];
}) {
  const [zoom, setZoom] = useState(1),
    [center, setCenter] = useState({ x: 0, z: 52 }),
    [search, setSearch] = useState(''),
    [selected, setSelected] = useState('');
  const [feedback, setFeedback] = useState(
    'Select a place or click a street to plan a route.',
  );
  const drag = useRef<{
    x: number;
    y: number;
    cx: number;
    cz: number;
    scale: number;
    moved: boolean;
  } | null>(null);
  const width = (b.maxX - b.minX + 180) / zoom,
    height = (b.maxZ - b.minZ + 180) / zoom,
    markerScale = width / 650;
  const active = !['available', 'complete'].includes(objective.stage);
  const completedSet = new Set(completedChallenges);
  const terminals = CODING_CHALLENGES.filter(
    (c) =>
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.district.toLowerCase().includes(search.toLowerCase()),
  );
  const places = WORLD_PARCELS.filter((p) =>
    p.id.toLowerCase().includes(search.toLowerCase()),
  );
  const distance = route.reduce(
    (sum, p, i) =>
      i ? sum + Math.hypot(p.x - route[i - 1].x, p.z - route[i - 1].z) : 0,
    0,
  );
  const choose = (p: Position2, label: string) => {
    onDestination(p);
    setSelected(label);
    setFeedback(
      'Street approach selected. Follow the highlighted road route; the final approach may be on foot.',
    );
  };
  const clamp = (p: Position2) => ({
    x: Math.max(b.minX - 60, Math.min(b.maxX + 60, p.x)),
    z: Math.max(b.minZ - 60, Math.min(b.maxZ + 60, p.z)),
  });
  return (
    <section
      className="city-map atlas"
      role="dialog"
      aria-modal="true"
      aria-label="City street map"
    >
      <header>
        <div>
          <small>CODEVERSE / EXPLORE</small>
          <h2>The city, connected.</h2>
        </div>
        <button autoFocus onClick={onClose}>
          Resume <kbd>M / Esc</kbd>
        </button>
      </header>
      <div className="atlas-body">
        <aside className="atlas-sidebar">
          <section className="atlas-objective">
            <small>ORIENTATION DRIVE</small>
            <h3>Drive to the City</h3>
            <p>{driveInstruction(objective)}</p>
            <span>River Gardens · {Math.floor(objective.metres)} m driven</span>
            {objective.stage === 'available' ? (
              <button onClick={onStartObjective}>Start drive</button>
            ) : (
              <button
                onClick={() => {
                  setCenter(CITY_ARRIVAL);
                  setZoom(2.2);
                }}
              >
                Locate arrival
              </button>
            )}
          </section>
          <label className="destination-picker">
            Find a place
            <input
              aria-label="Find a city location"
              placeholder="Search locations…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <div className="atlas-places" aria-label="City destinations">
            <button onClick={() => choose(CITY_ARRIVAL, CITY_ARRIVAL.label)}>
              ◈ River Gardens arrival
              <small>Driving orientation destination</small>
            </button>
            <button onClick={() => choose({ x: 0, z: 28 }, 'Central Plaza')}>
              ◎ Central Plaza<small>Your starting district</small>
            </button>
            {terminals.map((c) => {
              const done = completedSet.has(c.id);
              return (
                <button
                  key={c.id}
                  onClick={() => choose({ x: c.x, z: c.z }, c.title)}
                >
                  {'</>'} {c.title}
                  <small>
                    {done ? 'Solved terminal' : `${c.difficulty} · +${c.xp} XP`}
                  </small>
                </button>
              );
            })}
            {places.map((p) => (
              <button
                key={p.id}
                onClick={() => choose({ x: p.x, z: p.z + p.d / 2 + 2 }, p.id)}
              >
                {p.id}
                <small>Street approach</small>
              </button>
            ))}
            {!places.length && (
              <p>No matching parcel. Click a street instead.</p>
            )}
          </div>
          <div className="atlas-selection" role="status">
            <strong>
              {destination
                ? selected || 'Selected waypoint'
                : active
                  ? 'Objective guidance'
                  : 'Free exploration'}
            </strong>
            <p>
              {destination || active
                ? route.length
                  ? `${Math.round(distance)} m road guidance`
                  : 'No clear road approach here. Move to a street to connect the route.'
                : feedback}
            </p>
            {destination && (
              <button
                onClick={() => {
                  onDestination(null);
                  setSelected('');
                  setFeedback(
                    'Waypoint cleared. Active objective guidance is retained.',
                  );
                }}
              >
                Clear waypoint
              </button>
            )}
          </div>
          <footer>
            <button onClick={onHome}>Character / Home</button>
            <button onClick={onControls}>Controls</button>
          </footer>
        </aside>
        <div className="atlas-canvas">
          <div className="map-controls">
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
            <button
              onClick={() => {
                setCenter({ x, z });
                setZoom(3);
              }}
            >
              Locate player
            </button>
            <button
              onClick={() => {
                setCenter({ x: 0, z: 52 });
                setZoom(1);
              }}
            >
              Fit city
            </button>
            <span>{zoom.toFixed(1)}× · N ↑</span>
          </div>
          <div className="map-viewport">
            <svg
              tabIndex={0}
              viewBox={`${center.x - width / 2} ${center.z - height / 2} ${width} ${height}`}
              role="img"
              aria-label="Actual city streets, buildings, player, objective and waypoint; click a street to set destination"
              onWheel={(e) =>
                setZoom((v) =>
                  Math.max(1, Math.min(5, v * Math.exp(-e.deltaY * 0.001))),
                )
              }
              onKeyDown={(e) => {
                const delta = 50 / zoom;
                if (
                  [
                    'ArrowUp',
                    'ArrowDown',
                    'ArrowLeft',
                    'ArrowRight',
                    '+',
                    '=',
                    '-',
                    'Home',
                  ].includes(e.key)
                )
                  e.preventDefault();
                if (e.key === '+' || e.key === '=')
                  setZoom((v) => Math.min(5, v * 1.4));
                else if (e.key === '-') setZoom((v) => Math.max(1, v / 1.4));
                else if (e.key === 'Home') {
                  setCenter({ x, z });
                  setZoom(3);
                } else if (e.key.startsWith('Arrow'))
                  setCenter((c) =>
                    clamp({
                      x:
                        c.x +
                        (e.key === 'ArrowRight'
                          ? delta
                          : e.key === 'ArrowLeft'
                            ? -delta
                            : 0),
                      z:
                        c.z +
                        (e.key === 'ArrowDown'
                          ? delta
                          : e.key === 'ArrowUp'
                            ? -delta
                            : 0),
                    }),
                  );
              }}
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
                if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5)
                  d.moved = true;
                if (d.moved)
                  setCenter(
                    clamp({
                      x: d.cx - (e.clientX - d.x) / d.scale,
                      z: d.cz - (e.clientY - d.y) / d.scale,
                    }),
                  );
              }}
              onPointerCancel={() => {
                drag.current = null;
              }}
              onPointerUp={(e) => {
                const d = drag.current;
                drag.current = null;
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                  e.currentTarget.releasePointerCapture(e.pointerId);
                if (!d || d.moved) return;
                const m = e.currentTarget.getScreenCTM();
                if (!m) return;
                const p = e.currentTarget.createSVGPoint();
                p.x = e.clientX;
                p.y = e.clientY;
                const w = p.matrixTransform(m.inverse());
                if (
                  w.x < b.minX ||
                  w.x > b.maxX ||
                  w.y < b.minZ ||
                  w.y > b.maxZ
                ) {
                  setFeedback(
                    'The coast is scenery beyond the current exploration boundary. Choose a city street.',
                  );
                  return;
                }
                choose({ x: w.x, z: w.y }, 'Custom street waypoint');
              }}
            >
              <MapLayers route={route} />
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
              ]
                .filter(([, , t]) => zoom > 1.5 || t !== 'WESTBANK')
                .map(([px, pz, t]) => (
                  <text
                    key={t}
                    x={px}
                    y={pz}
                    fill="#d3e3df"
                    fontSize={11 * markerScale}
                    fontWeight="600"
                    textAnchor="middle"
                    stroke="#152c32"
                    strokeWidth={3 * markerScale}
                    paintOrder="stroke"
                  >
                    {t}
                  </text>
                ))}
              <g
                transform={`translate(${CITY_ARRIVAL.x} ${CITY_ARRIVAL.z}) scale(${markerScale})`}
              >
                <path
                  d="M0,-10L10,0L0,10L-10,0Z"
                  fill={objective.stage === 'complete' ? '#8cd7b3' : '#edbf70'}
                  stroke="#112a33"
                  strokeWidth="2"
                />
                <text
                  x="18"
                  y="3"
                  textAnchor="start"
                  fill="#ffe3ac"
                  fontSize="11"
                  stroke="#142a30"
                  strokeWidth="3"
                  paintOrder="stroke"
                >
                  RIVER GARDENS ARRIVAL
                </text>
              </g>
              {CODING_CHALLENGES.map((c) => {
                const done = completedSet.has(c.id);
                return (
                  <g
                    key={c.id}
                    transform={`translate(${c.x} ${c.z}) scale(${markerScale})`}
                  >
                    <rect
                      x="-6"
                      y="-6"
                      width="12"
                      height="12"
                      rx="2"
                      fill={done ? '#5ce0a0' : '#48cfff'}
                      stroke="#112a33"
                      strokeWidth="2"
                    />
                  </g>
                );
              })}
              {vehicle && objective.stage === 'vehicle' && (
                <g
                  transform={`translate(${vehicle.x} ${vehicle.z}) scale(${markerScale})`}
                >
                  <rect
                    x="-6"
                    y="-9"
                    width="12"
                    height="18"
                    rx="3"
                    fill="#9bd9ec"
                    stroke="#142a30"
                    strokeWidth="2"
                  />
                  <text
                    y="-15"
                    textAnchor="middle"
                    fill="#c3e9f1"
                    fontSize="10"
                  >
                    PARKED CAR
                  </text>
                </g>
              )}
              {destination && (
                <g
                  transform={`translate(${destination.x} ${destination.z}) scale(${markerScale})`}
                >
                  <path
                    d="M0,0V-22L16,-16L0,-10"
                    stroke="#f1d39a"
                    strokeWidth="2.3"
                    fill="#f1d39a"
                  />
                  <circle r="4" fill="#fff4d6" />
                </g>
              )}
              <MapPlayer
                x={x}
                z={z}
                heading={heading}
                scale={markerScale * 1.3}
              />
            </svg>
          </div>
          <div className="map-legend">
            <span>▲ You</span>
            <span>◈ Arrival</span>
            <span>■ Coding terminal</span>
            <span>⚑ Waypoint</span>
            <span>Dashed line: exploration boundary</span>
          </div>
          <p className="map-feedback" role="status">
            {feedback} Drag / arrows to pan · Wheel / + − to zoom
          </p>
        </div>
      </div>
    </section>
  );
}
