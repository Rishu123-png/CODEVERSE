import { gameBridge } from '../game/gameBridge';
import { NEON_THEMES, RADIO_STATIONS, type GameState } from '../game/state';

export function TopStatusCluster({
  game,
  showFps,
  onTogglePhone,
}: {
  game: GameState;
  showFps: boolean;
  onTogglePhone: () => void;
}) {
  return (
    <aside className="vice-status-cluster" aria-label="Leonida world status">
      <div className="vice-env-bar">
        <span className="vice-cash-badge" title="Leonida Cash & Protagonist">
          ${game.cash} · {game.protagonistName}
        </span>
        <button
          type="button"
          className="vice-pill-btn"
          title="Advance time (+3h) [T]"
          onClick={() => gameBridge.sendCommand({ type: 'cycle-time' })}
        >
          <span>{game.timeLabel}</span>
          <small>{game.dayPhase}</small>
        </button>
        <button
          type="button"
          className="vice-pill-btn"
          title="Cycle weather [J]"
          onClick={() => gameBridge.sendCommand({ type: 'cycle-weather' })}
        >
          <span>{game.weather.label}</span>
        </button>
        <button
          type="button"
          className="vice-pill-btn"
          title="Open Vice Phone [P]"
          onClick={onTogglePhone}
        >
          <span>Phone [P]</span>
        </button>
        {showFps && (
          <span className="vice-fps-badge" aria-label="Frame rate">
            {game.fps} FPS · {game.qualityTier}
          </span>
        )}
      </div>
      {game.activeRace && (
        <div className="vice-race-card" role="status">
          <strong>{game.activeRace.title}</strong>
          <span>
            CP {game.activeRace.checkpointIndex + 1}/
            {game.activeRace.totalCheckpoints} ·{' '}
            {Math.ceil(game.activeRace.timeLeft)}s
          </span>
          <button
            type="button"
            onClick={() => gameBridge.sendCommand({ type: 'cancel-race' })}
          >
            Abort
          </button>
        </div>
      )}
      {game.wanted.stars > 0 && (
        <div
          className="vice-wanted-card"
          data-evading={game.wanted.evading}
          role="status"
          aria-label={`Wanted level ${game.wanted.stars} stars`}
        >
          <div className="vice-stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <span
                key={n}
                className="vice-star"
                data-lit={n <= game.wanted.stars}
              >
                ★
              </span>
            ))}
          </div>
          <span className="vice-wanted-meta">
            {game.wanted.evading
              ? `Evading · ${game.wanted.cooldownSeconds}s`
              : (game.wanted.evidence[0] ?? 'Patrol Pursuit')}
          </span>
        </div>
      )}
    </aside>
  );
}

export function VehicleHud({ game }: { game: GameState }) {
  const currentStation =
    RADIO_STATIONS.find((s) => s.id === game.radioStation) ?? RADIO_STATIONS[0];
  const currentNeon =
    NEON_THEMES.find((n) => n.id === game.neonTheme) ?? NEON_THEMES[0];

  return (
    <aside className="vice-vehicle-hud" aria-label="Vehicle telemetry">
      <div className="vice-speed-row">
        <output aria-label="Vehicle speed">
          <span className="vice-speed-num">{Math.round(game.speed * 3.6)}</span>
          <span className="vice-speed-unit">KM/H</span>
        </output>
        <span className="vice-gear-badge">{game.gear}</span>
      </div>
      <div className="vice-nitro-wrap">
        <div className="vice-nitro-label">
          <span>
            {game.boosting
              ? 'NITRO ACTIVE'
              : game.drifting
                ? 'DRIFT'
                : 'NITRO [SHIFT]'}
          </span>
          <span>{game.nitro}%</span>
        </div>
        <div className="vice-nitro-bar">
          <span style={{ width: `${game.nitro}%` }} />
        </div>
      </div>
      <div className="vice-car-controls">
        <button
          type="button"
          data-active={game.headlights}
          onClick={() => gameBridge.sendCommand({ type: 'toggle-headlights' })}
        >
          Lights [L]
        </button>
        <button
          type="button"
          data-active={currentStation.id !== 'off'}
          onClick={() => gameBridge.sendCommand({ type: 'cycle-radio' })}
        >
          {currentStation.id === 'off' ? 'Radio [N]' : currentStation.freq}
        </button>
        <button
          type="button"
          title="Cycle Underglow [K]"
          onClick={() => gameBridge.sendCommand({ type: 'cycle-neon' })}
        >
          {currentNeon.label.split(' ')[1] ?? 'Neon'} [K]
        </button>
      </div>
      <div className="vice-car-meta">
        <span>
          Hull {game.vehicleHealth}% · {game.cameraView} [V]
        </span>
        <span>Horn [F] · Repair [G]</span>
      </div>
    </aside>
  );
}
