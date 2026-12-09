import { MapLayers, MapPlayer } from './MapLayers';
import {
  CODEVERSE_HQ_POS,
  LAB_FACILITIES,
  RADAR_JAMMERS,
} from '../game/labHeists';
import { STUNT_RAMPS } from '../game/leonidaEvents';
import type { PoliceRadarBlip } from '../game/life/policePursuit';
import type { Position2 } from '../game/movement';

export function MiniMap({
  x,
  z,
  heading,
  health,
  route,
  onOpen,
  policeBlips = [],
  wantedStars = 0,
  wantedEvading = false,
  raceTarget = null,
}: {
  x: number;
  z: number;
  heading: number;
  health: number;
  route: Position2[];
  onOpen: () => void;
  policeBlips?: PoliceRadarBlip[];
  wantedStars?: number;
  wantedEvading?: boolean;
  raceTarget?: Position2 | null;
}) {
  return (
    <button
      className="minimap"
      aria-label={`Open city map. Health ${Math.ceil(health)} percent`}
      onClick={onOpen}
      data-low={health < 30}
      data-wanted={wantedStars > 0 && !wantedEvading}
    >
      <svg
        className="health-ring"
        viewBox="0 0 100 100"
        role="meter"
        aria-label="Player health"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(health)}
      >
        <circle className="health-track" cx="50" cy="50" r="48" />
        <circle
          className="health-value"
          cx="50"
          cy="50"
          r="48"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - Math.max(0, Math.min(100, health))}
        />
      </svg>
      <svg
        className="minimap-geography"
        viewBox={`${x - 73} ${z - 73} 146 146`}
        aria-hidden="true"
      >
        <MapLayers route={route} />
        <rect
          x={CODEVERSE_HQ_POS.x - 2.6}
          y={CODEVERSE_HQ_POS.z - 2.6}
          width="5.2"
          height="5.2"
          rx="1"
          fill="#ff4fd8"
          stroke="#ffffff"
          strokeWidth="0.7"
        />
        {LAB_FACILITIES.map((lab) => (
          <circle
            key={lab.id}
            cx={lab.terminalPos.x}
            cy={lab.terminalPos.z}
            r={lab.kind === 'army-lab' ? '3.4' : '2.6'}
            fill={lab.kind === 'army-lab' ? '#ff2a4d' : '#ffbe3b'}
            stroke="#08141e"
            strokeWidth="0.7"
          />
        ))}
        {RADAR_JAMMERS.map((j) => (
          <circle
            key={j.id}
            cx={j.x}
            cy={j.z}
            r="2"
            fill="#56f0b0"
            stroke="#08141e"
            strokeWidth="0.6"
          />
        ))}
        {STUNT_RAMPS.map((ramp) => (
          <polygon
            key={ramp.id}
            points={`${ramp.x},${ramp.z - 2.6} ${ramp.x + 2.4},${ramp.z + 2} ${ramp.x - 2.4},${ramp.z + 2}`}
            fill="#00e5ff"
            stroke="#08141e"
            strokeWidth="0.7"
          />
        ))}
        {raceTarget && (
          <circle
            cx={raceTarget.x}
            cy={raceTarget.z}
            r="3.8"
            fill="rgba(255, 79, 154, 0.35)"
            stroke="#ff4f9a"
            strokeWidth="1.2"
          />
        )}
        {policeBlips.map((cop, idx) => (
          <g
            key={idx}
            transform={`translate(${cop.x}, ${cop.z}) rotate(${(cop.yaw * 180) / Math.PI})`}
          >
            {wantedStars > 0 && (
              <polygon
                points="0,0 -9,-18 9,-18"
                fill="rgba(46, 144, 255, 0.25)"
              />
            )}
            <circle
              r="2.4"
              fill={wantedStars > 0 ? '#ff3355' : '#2e90ff'}
              stroke="#e8f6ff"
              strokeWidth="0.8"
            />
          </g>
        ))}
        <MapPlayer x={x} z={z} heading={heading} />
      </svg>
      <span className="map-north">N</span>
    </button>
  );
}
