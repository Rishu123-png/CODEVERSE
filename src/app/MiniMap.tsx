import { MapLayers, MapPlayer } from './MapLayers';
import type { Position2 } from '../game/movement';
export function MiniMap({
  x,
  z,
  heading,
  health,
  route,
  onOpen,
}: {
  x: number;
  z: number;
  heading: number;
  health: number;
  route: Position2[];
  onOpen: () => void;
}) {
  return (
    <button
      className="minimap"
      aria-label={`Open city map. Health ${Math.ceil(health)} percent`}
      onClick={onOpen}
      data-low={health < 30}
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
        <MapPlayer x={x} z={z} heading={heading} />
      </svg>
      <span className="map-north">N</span>
    </button>
  );
}
