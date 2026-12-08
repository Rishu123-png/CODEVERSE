import { useOverlayFocus } from './useOverlayFocus';
import { CITY_ARRIVAL, driveInstruction } from '../game/driveObjective';
import {
  exposureSetting,
  qualitySetting,
  type QualityPreset,
} from '../graphics/graphicsSettings';
import { insideCity } from '../game/worldGeography';
import { readCheckpoint } from '../game/explorationSave';
import type { ResidentConversation } from '../game/residentMind';
import type { LoadingProgress } from '../graphics/loadingProgress';
import { CharacterHome } from './CharacterHome';
import { characterCommand, hasSavedAppearance } from '../game/characterCatalog';
import { MiniMap } from './MiniMap';
import { cityRoute, roadAnchor } from '../game/navigation';
import type { Position2 } from '../game/movement';
import { CityMap } from './CityMap';
import { TerminalModal } from './TerminalModal';
import { ProgressionHud } from './ProgressionHud';
import type { CodingChallenge } from '../game/codingChallenges';
import type { ProgressionSnapshot } from '../game/progression';
import {
  gameBridge,
  type GameToast,
  type OpeningPhase,
} from '../game/gameBridge';
import { useCallback, useEffect, useState, useMemo } from 'react';
import {
  GraphicsViewport,
  type GraphicsStatus,
} from '../graphics/GraphicsViewport';
import {
  INITIAL_GAME_STATE,
  NEON_THEMES,
  RADIO_STATIONS,
  canShowInteraction,
  type GameState,
} from '../game/state';
import { STREET_RACES } from '../game/leonidaEvents';
import './viceHud.css';
export function App() {
  const [status, setStatus] = useState<GraphicsStatus>({ phase: 'loading' });
  const [destination, setDestination] = useState<Position2 | null>(null);
  const [sessionId, setSessionId] = useState(0);
  const [loading, setLoading] = useState<LoadingProgress>({
    stage: 'Loading graphics engine',
  });
  const [conversation, setConversation] = useState<ResidentConversation | null>(
    null,
  );
  const [terminal, setTerminal] = useState<CodingChallenge | null>(null);
  const [progression, setProgression] = useState<ProgressionSnapshot | null>(
    () => gameBridge.getProgression(),
  );
  const [toast, setToast] = useState<GameToast | null>(null);
  useEffect(() => {
    const unsubs = [
      gameBridge.onLoading(setLoading),
      gameBridge.onConversation(setConversation),
      gameBridge.onWaypoint((p) => setDestination(roadAnchor(p))),
      gameBridge.onTerminal(setTerminal),
      gameBridge.onProgression(setProgression),
      gameBridge.onToast(setToast),
    ];
    return () => {
      for (const off of unsubs) off();
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(timer);
  }, [toast]);
  const [opening, setOpening] = useState<OpeningPhase>(() => {
    try {
      return localStorage.getItem('codeverse:visited') ? 'menu' : 'intro';
    } catch {
      return 'intro';
    }
  });
  const [hasPlayed, setHasPlayed] = useState(() => {
    try {
      return !!readCheckpoint();
    } catch {
      return false;
    }
  });
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem('codeverse:muted') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    gameBridge.sendCommand({ type: 'mute', muted });
    try {
      localStorage.setItem('codeverse:muted', muted ? '1' : '0');
    } catch {
      /* optional storage */
    }
  }, [muted, status.phase]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exposure, setExposure] = useState(() => {
    try {
      return exposureSetting(localStorage.getItem('codeverse:exposure'));
    } catch {
      return 1.05;
    }
  });
  const [quality, setQuality] = useState<QualityPreset>(() => {
    try {
      return qualitySetting(localStorage.getItem('codeverse:quality'));
    } catch {
      return 'auto';
    }
  });
  const [showFps, setShowFps] = useState(() => {
    try {
      return localStorage.getItem('codeverse:show-fps') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    gameBridge.sendCommand({ type: 'quality', preset: quality });
    try {
      localStorage.setItem('codeverse:quality', quality);
    } catch {
      /* optional storage */
    }
  }, [quality, status.phase]);
  useEffect(() => {
    try {
      localStorage.setItem('codeverse:show-fps', showFps ? '1' : '0');
    } catch {
      /* optional storage */
    }
  }, [showFps]);
  const [mapOpen, setMapOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [homeOpen, setHomeOpen] = useState(false);
  const closeHome = useCallback(
    (confirmed = false) => {
      const resume =
        opening === 'playing' && (confirmed || hasSavedAppearance());
      // Restore the gameplay camera/input in this event, not a later passive effect.
      characterCommand({ kind: 'close', requestId: 0 });
      gameBridge.sendCommand({ type: 'overlay', open: !resume });
      if (resume) gameBridge.sendCommand({ type: 'resume' });
      setHomeOpen(false);
      if (!confirmed && !hasSavedAppearance()) setOpening('menu');
    },
    [opening],
  );
  const openHome = () => {
    gameBridge.sendCommand({ type: 'overlay', open: true });
    setMapOpen(false);
    setHelpOpen(false);
    setHomeOpen(true);
  };
  const openMap = () => {
    if (conversation || terminal || homeOpen || opening !== 'playing') return;
    setHelpOpen(false);
    gameBridge.sendCommand({ type: 'overlay', open: true });
    setMapOpen(true);
  };
  const closeMap = () => {
    gameBridge.sendCommand({ type: 'overlay', open: false });
    gameBridge.sendCommand({ type: 'resume' });
    setMapOpen(false);
  };
  const [helpOpen, setHelpOpen] = useState(false);
  useOverlayFocus(
    mapOpen || helpOpen || !!conversation || !!terminal,
    mapOpen
      ? 'map'
      : helpOpen
        ? 'controls'
        : terminal
          ? `terminal-${terminal.id}`
          : (conversation?.stage ?? 'none'),
  );
  const diagnostics = new URLSearchParams(window.location.search).has(
    'diagnostics',
  );
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        ((e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement) &&
          e.key !== 'Escape') ||
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey
      )
        return;
      const k = e.key.toLowerCase();
      if (homeOpen) return;
      if (terminal) {
        if (k === 'escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          gameBridge.sendCommand({ type: 'terminal-close' });
        }
        return;
      }
      if (conversation) {
        if (k === 'escape' || k === 'e') {
          e.preventDefault();
          e.stopImmediatePropagation();
          gameBridge.sendCommand({ type: 'dismiss' });
        }
        return;
      }
      if (opening !== 'playing') {
        if (k === 'escape' && opening === 'intro') setOpening('menu');
        return;
      }
      if (k === 'escape' && !mapOpen && !helpOpen) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (phoneOpen) {
          setPhoneOpen(false);
        } else if (gameBridge.getState().interacting) {
          gameBridge.sendCommand({ type: 'dismiss' });
        } else {
          setOpening('menu');
        }
        return;
      }
      if (k === 'p') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setMapOpen(false);
        setHelpOpen(false);
        setPhoneOpen((v) => !v);
        return;
      }
      if (k === 'm' || k === 'h' || (k === 'escape' && (mapOpen || helpOpen))) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (k === 'm') {
          gameBridge.sendCommand({ type: 'overlay', open: !mapOpen });
          if (mapOpen) gameBridge.sendCommand({ type: 'resume' });
          setMapOpen((v) => !v);
          setHelpOpen(false);
        } else if (k === 'h') {
          gameBridge.sendCommand({ type: 'overlay', open: !helpOpen });
          if (helpOpen) gameBridge.sendCommand({ type: 'resume' });
          setHelpOpen((v) => !v);
          setMapOpen(false);
        } else {
          gameBridge.sendCommand({ type: 'overlay', open: false });
          gameBridge.sendCommand({ type: 'resume' });
          setMapOpen(false);
          setHelpOpen(false);
        }
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [mapOpen, helpOpen, phoneOpen, opening, homeOpen, conversation, terminal]);
  useEffect(() => {
    gameBridge.sendCommand({
      type: 'overlay',
      open: homeOpen || mapOpen || helpOpen || opening !== 'playing',
    });
  }, [mapOpen, helpOpen, opening, homeOpen, status.phase]);
  useEffect(() => {
    if (status.phase !== 'ready') return;
    gameBridge.sendCommand({ type: 'opening', phase: opening });
    if (opening !== 'intro') return;
    const timer = window.setTimeout(() => setOpening('menu'), 11000);
    return () => clearTimeout(timer);
  }, [opening, status.phase]);
  useEffect(() => {
    gameBridge.sendCommand({ type: 'exposure', value: exposure });
    try {
      localStorage.setItem('codeverse:exposure', String(exposure));
    } catch {
      /* Storage is optional. */
    }
  }, [exposure, status.phase]);
  const play = () => {
    try {
      localStorage.setItem('codeverse:visited', '1');
    } catch {
      /* Storage is optional. */
    }
    setHasPlayed(true);
    setOpening('playing');
    if (!hasSavedAppearance()) openHome();
    setSettingsOpen(false);
    setHelpOpen(false);
    gameBridge.sendCommand({ type: 'resume' });
  };
  const [game, setGame] = useState<GameState>(INITIAL_GAME_STATE);
  const retry = () => {
    setStatus({ phase: 'loading' });
    setLoading({ stage: 'Starting a clean graphics session' });
    setHomeOpen(false);
    setMapOpen(false);
    setHelpOpen(false);
    setConversation(null);
    setTerminal(null);
    setOpening('menu');
    setGame({ ...INITIAL_GAME_STATE });
    setHasPlayed(!!readCheckpoint());
    setSessionId((v) => v + 1);
  };
  useEffect(() => gameBridge.onState(setGame), []);
  const objectiveActive = !['available', 'complete'].includes(
    game.objective.stage,
  );
  const guidanceTarget =
    game.activeRace?.target ??
    destination ??
    (objectiveActive
      ? game.objective.stage === 'vehicle'
        ? game.availableVehicle
        : CITY_ARRIVAL
      : null);
  const routeCellX = Math.round(game.x / 8) * 8;
  const routeCellZ = Math.round(game.z / 8) * 8;
  const route = useMemo(
    () =>
      guidanceTarget
        ? cityRoute({ x: routeCellX, z: routeCellZ }, guidanceTarget)
        : [],
    [guidanceTarget, routeCellX, routeCellZ],
  );
  const activeAction = game.actions.find((a) => a.id === game.selectedAction);
  const currentStation =
    RADIO_STATIONS.find((s) => s.id === game.radioStation) ?? RADIO_STATIONS[0];
  const currentNeon =
    NEON_THEMES.find((t) => t.id === game.neonTheme) ?? NEON_THEMES[0];
  const startDrive = () => {
    setDestination(null);
    gameBridge.sendCommand({ type: 'objective-start' });
  };
  const chooseDestination = (p: Position2 | null) => {
    if (!p || insideCity(p)) setDestination(p ? roadAnchor(p) : null);
  };
  return (
    <main className="application" data-phase={status.phase}>
      <GraphicsViewport key={sessionId} onStatus={setStatus} />
      {homeOpen && status.phase === 'ready' && (
        <CharacterHome firstVisit={!hasSavedAppearance()} onClose={closeHome} />
      )}
      {mapOpen && opening === 'playing' && (
        <CityMap
          x={game.x}
          z={game.z}
          heading={game.heading}
          destination={destination}
          route={route}
          onDestination={chooseDestination}
          onClose={closeMap}
          onHome={openHome}
          objective={game.objective}
          onStartObjective={startDrive}
          vehicle={game.availableVehicle}
          onControls={() => {
            setMapOpen(false);
            setHelpOpen(true);
          }}
          completedChallenges={progression?.completedChallenges ?? []}
        />
      )}
      <header className="brandbar" hidden={opening !== 'playing' || homeOpen}>
        <div className="brand">
          <span className="brand-symbol" aria-hidden="true">
            C<span>V</span>
          </span>
          <div>
            <strong>CODEVERSE</strong>
            <span className="brand-caption">LEARN · PLAY · GROW</span>
          </div>
        </div>
      </header>
      {status.phase === 'loading' && (
        <section className="state-card" role="status">
          <span className="eyebrow">WELCOME TO CODEVERSE</span>
          <h1>
            Opening the city<span>.</span>
          </h1>
          <p>{loading.stage}</p>
          {loading.total && (
            <label>
              {loading.completed} / {loading.total} bundles
              <progress max={loading.total} value={loading.completed} />
            </label>
          )}
          <div className="loading-track">
            <span />
          </div>
          <small>
            First visit downloads the local game assets. No account required.
          </small>
        </section>
      )}
      {status.phase === 'error' && (
        <section className="state-card error-card" role="alert">
          <span className="eyebrow">UNABLE TO ENTER THE WORLD</span>
          <h1>
            Let's get you back<span>.</span>
          </h1>
          <p>{status.message}</p>
          <p>
            Use current Chrome or Edge with hardware acceleration. WebGPU needs
            HTTPS or localhost. Check your GPU driver, network and required
            asset files.
          </p>
          <button onClick={retry}>Retry initialization ↗</button>
          <small>
            Forced renderer modes never fall back to another backend.
          </small>
        </section>
      )}
      {status.phase === 'ready' && opening !== 'playing' && !homeOpen && (
        <section
          className={`opening opening-state-${opening}`}
          aria-label="CodeVerse main menu"
        >
          <div className="cinema-top" />
          <div className="cinema-bottom" />
          <div className="opening-title">
            <span className="eyebrow">A CITY OF POSSIBILITIES</span>
            <h1>
              CODE<span>VERSE</span>
            </h1>
            <p>Find your way. Make it yours.</p>
          </div>
          {opening === 'intro' ? (
            <button className="skip-intro" onClick={() => setOpening('menu')}>
              Skip intro <kbd>Esc</kbd>
            </button>
          ) : opening === 'exit' ? (
            <div className="opening-menu">
              <h2>See you in the city.</h2>
              <p>You can safely close this tab.</p>
              <button onClick={play}>Return to CodeVerse</button>
            </div>
          ) : (
            <nav className="opening-menu" aria-label="Main menu">
              <button autoFocus onClick={play}>
                {hasPlayed ? 'Continue' : 'Play'}
              </button>
              {hasPlayed && (
                <button
                  onClick={() => {
                    gameBridge.sendCommand({ type: 'reset' });
                    play();
                  }}
                >
                  New exploration
                </button>
              )}
              <button onClick={openHome}>Character / Home</button>
              <button onClick={() => setSettingsOpen((v) => !v)}>
                Settings
              </button>
              <button
                onClick={() => {
                  setHelpOpen((v) => !v);
                  setSettingsOpen(false);
                }}
              >
                Controls
              </button>
              <button onClick={() => setOpening('exit')}>Exit</button>
              {settingsOpen && (
                <div className="opening-settings">
                  <label htmlFor="exposure">
                    Daylight exposure <output>{exposure.toFixed(2)}</output>
                  </label>
                  <input
                    id="exposure"
                    type="range"
                    min=".75"
                    max="1.3"
                    step=".05"
                    value={exposure}
                    onChange={(e) => setExposure(Number(e.target.value))}
                  />
                  <label htmlFor="quality-preset">
                    Graphics quality <output>{quality}</output>
                  </label>
                  <select
                    id="quality-preset"
                    value={quality}
                    onChange={(e) =>
                      setQuality(e.target.value as QualityPreset)
                    }
                  >
                    <option value="auto">Auto (FPS stabilized)</option>
                    <option value="performance">Performance (Max FPS)</option>
                    <option value="balanced">Balanced (Recommended)</option>
                    <option value="high">High (SSAO + Neon Glow)</option>
                  </select>
                  <label>
                    <input
                      type="checkbox"
                      checked={showFps}
                      onChange={(e) => setShowFps(e.target.checked)}
                    />{' '}
                    Show live FPS meter
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={!muted}
                      onChange={(e) => setMuted(!e.target.checked)}
                    />{' '}
                    Procedural interface & footstep sounds
                  </label>
                  <button onClick={retry}>Restart graphics session</button>
                  <button
                    onClick={() => {
                      setOpening('intro');
                      setSettingsOpen(false);
                    }}
                  >
                    Replay opening
                  </button>
                </div>
              )}
              {helpOpen && (
                <dl className="opening-controls">
                  <dt>Move / steer</dt>
                  <dd>WASD / arrows</dd>
                  <dt>Run</dt>
                  <dd>Shift</dd>
                  <dt>Enter / exit</dt>
                  <dd>E · stop to exit</dd>
                  <dt>Brake</dt>
                  <dd>Space</dd>
                  <dt>Driving view</dt>
                  <dd>V · three cameras</dd>
                  <dt>Map / controls</dt>
                  <dd>M / H</dd>
                  <dt>Look / zoom</dt>
                  <dd>Drag / wheel</dd>
                  <dt>Menu</dt>
                  <dd>Esc</dd>
                </dl>
              )}
            </nav>
          )}
          <span className="opening-location">CENTRAL PLAZA · CODEVERSE</span>
        </section>
      )}
      {status.phase === 'ready' && opening === 'playing' && !homeOpen && (
        <>
          <div
            className="vice-vignette"
            data-pursuit={
              game.wanted.stars > 0 && !game.wanted.evading && !game.paused
            }
            style={{
              boxShadow:
                game.impactFlash > 0.02
                  ? `inset 0 0 110px rgba(255, 42, 68, ${(game.impactFlash * 0.55).toFixed(2)})`
                  : undefined,
            }}
            aria-hidden="true"
          />
          {!mapOpen && !helpOpen && !game.paused && game.health > 0 && (
            <aside
              className="vice-status-cluster"
              aria-label="Leonida world status"
            >
              <div className="vice-env-bar">
                <span
                  className="vice-cash-badge"
                  title="Leonida Cash & Protagonist"
                >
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
                  onClick={() =>
                    gameBridge.sendCommand({ type: 'cycle-weather' })
                  }
                >
                  <span>{game.weather.label}</span>
                </button>
                <button
                  type="button"
                  className="vice-pill-btn"
                  title="Open Vice Phone [P]"
                  onClick={() => setPhoneOpen((v) => !v)}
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
                    onClick={() =>
                      gameBridge.sendCommand({ type: 'cancel-race' })
                    }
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
          )}
          {!mapOpen &&
            !helpOpen &&
            !game.paused &&
            !game.interacting &&
            game.health > 0 &&
            game.driving && (
              <aside
                className="vice-vehicle-hud"
                aria-label="Vehicle telemetry"
              >
                <div className="vice-speed-row">
                  <div>
                    <span className="vice-speed-num">
                      {Math.round(game.speed * 3.6)}
                    </span>
                    <span className="vice-speed-unit">KM/H</span>
                  </div>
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
                    onClick={() =>
                      gameBridge.sendCommand({ type: 'toggle-headlights' })
                    }
                  >
                    Lights [L]
                  </button>
                  <button
                    type="button"
                    data-active={currentStation.id !== 'off'}
                    onClick={() =>
                      gameBridge.sendCommand({ type: 'cycle-radio' })
                    }
                  >
                    {currentStation.id === 'off'
                      ? 'Radio [N]'
                      : currentStation.freq}
                  </button>
                  <button
                    type="button"
                    title="Cycle Underglow [K]"
                    onClick={() =>
                      gameBridge.sendCommand({ type: 'cycle-neon' })
                    }
                  >
                    {currentNeon.label.split(' ')[1] ?? 'Neon'} [K]
                  </button>
                </div>
                <div className="vice-car-meta">
                  <span>Hull {game.vehicleHealth}%</span>
                  <span>Horn [F] · Repair [G]</span>
                </div>
              </aside>
            )}
          {phoneOpen && !mapOpen && !helpOpen && !game.paused && (
            <aside className="vice-phone" aria-label="Vice Smartphone">
              <header>
                <div>
                  <small>LEONIDA OS</small>
                  <strong>
                    {game.protagonistName} · ${game.cash}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => setPhoneOpen(false)}
                  aria-label="Close phone"
                >
                  ×
                </button>
              </header>
              <div className="vice-phone-grid">
                <button
                  type="button"
                  onClick={() => {
                    gameBridge.sendCommand({ type: 'swap-protagonist' });
                    setPhoneOpen(false);
                  }}
                >
                  Swap Duo [C]
                </button>
                <button
                  type="button"
                  onClick={() =>
                    gameBridge.sendCommand({ type: 'cycle-radio' })
                  }
                >
                  {currentStation.id === 'off'
                    ? 'Vice FM [N]'
                    : currentStation.label}
                </button>
                <button
                  type="button"
                  onClick={() => gameBridge.sendCommand({ type: 'cycle-time' })}
                >
                  Time: {game.timeLabel}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    gameBridge.sendCommand({ type: 'cycle-weather' })
                  }
                >
                  {game.weather.label}
                </button>
                {game.driving && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        gameBridge.sendCommand({ type: 'cycle-neon' })
                      }
                    >
                      Neon: {currentNeon.label}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        gameBridge.sendCommand({ type: 'repair-vehicle' })
                      }
                    >
                      Repair $50 [G]
                    </button>
                  </>
                )}
              </div>
              <div className="vice-phone-section">
                <small>STREET TIME TRIALS</small>
                {STREET_RACES.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      gameBridge.sendCommand({
                        type: 'start-race',
                        raceId: r.id,
                      });
                      setPhoneOpen(false);
                    }}
                  >
                    {r.title} · ${r.rewardCash}
                  </button>
                ))}
              </div>
              <div className="vice-phone-section">
                <small>GRAPHICS ({quality.toUpperCase()})</small>
                <div className="vice-phone-quality">
                  {(['auto', 'performance', 'balanced', 'high'] as const).map(
                    (q) => (
                      <button
                        key={q}
                        type="button"
                        data-active={quality === q}
                        onClick={() => setQuality(q)}
                      >
                        {q}
                      </button>
                    ),
                  )}
                </div>
              </div>
            </aside>
          )}
          {!mapOpen && !helpOpen && (
            <MiniMap
              x={game.x}
              z={game.z}
              heading={game.heading}
              health={game.health}
              route={route}
              onOpen={openMap}
            />
          )}
          {game.health <= 0 && (
            <div className="modal-scrim">
              <section
                className="info-panel"
                role="dialog"
                aria-modal="true"
                aria-label="Player recovery"
              >
                <span className="eyebrow">TAKE A BREATHER</span>
                <h2>Back to the plaza.</h2>
                <p>
                  You were injured in a vehicle impact. Recover at Central Plaza
                  and explore again.
                </p>
                <button
                  autoFocus
                  onClick={() => {
                    setMapOpen(false);
                    setHelpOpen(false);
                    gameBridge.sendCommand({ type: 'reset' });
                  }}
                >
                  Recover at plaza <kbd>R</kbd>
                </button>
              </section>
            </div>
          )}
          <aside className="district-label" aria-label="Current district">
            {game.district}
          </aside>
          {progression &&
            !mapOpen &&
            !helpOpen &&
            !terminal &&
            !conversation &&
            !game.paused &&
            game.health > 0 && (
              <ProgressionHud progression={progression} toast={toast} />
            )}
          <aside
            className="session-info"
            aria-label="Renderer diagnostics"
            hidden={!diagnostics}
          >
            <span className="live-dot" />
            <span data-testid="active-backend">
              {status.diagnostics.backend === 'webgpu' ? 'WebGPU' : 'WebGL2'}
            </span>
            <span className="separator">/</span>
            <span>LIVING CITY</span>
            {status.diagnostics.fallbackReason && (
              <p data-testid="fallback-reason">
                Fallback: {status.diagnostics.fallbackReason}
              </p>
            )}
          </aside>
          {!mapOpen &&
            !helpOpen &&
            !game.interacting &&
            !game.paused &&
            game.health > 0 && (
              <aside
                className="drive-objective"
                aria-label="Drive to the City objective"
                data-stage={game.objective.stage}
              >
                <small>
                  {game.objective.stage === 'complete'
                    ? 'ARRIVED'
                    : 'ORIENTATION DRIVE'}
                </small>
                <strong>Drive to the City</strong>
                <p>{driveInstruction(game.objective)}</p>
                {game.objective.stage === 'available' ? (
                  <button onClick={startDrive}>Start drive</button>
                ) : (
                  <span>
                    {Math.floor(game.objective.metres)} m driven · River Gardens
                  </span>
                )}
              </aside>
            )}
          {!mapOpen &&
            !helpOpen &&
            !game.paused &&
            !game.interacting &&
            !game.driving &&
            !game.seated &&
            game.health > 0 && (
              <div
                className="interaction-reticle"
                data-testid="interaction-reticle"
                data-active={!!game.aimedTarget}
                aria-hidden="true"
              />
            )}
          {canShowInteraction(game) &&
            !mapOpen &&
            !helpOpen &&
            game.actions.length > 0 && (
              <div
                className="interaction-prompt contextual-actions"
                data-mode={game.driving ? 'vehicle' : 'on-foot'}
                data-testid="interact-prompt"
                aria-label={
                  game.driving ? 'Vehicle controls' : 'Nearby actions'
                }
              >
                <div className="action-title">
                  <kbd>E</kbd>
                  <button
                    className="action-primary"
                    disabled={!!activeAction?.disabled}
                    aria-pressed="true"
                    onClick={() =>
                      activeAction &&
                      gameBridge.sendCommand({
                        type: 'action',
                        id: activeAction.id,
                      })
                    }
                  >
                    {game.interactionLabel}
                  </button>
                  {game.actions.length > 1 && <small>Q · next target</small>}
                </div>
                <p>
                  {game.interactionDisabled ??
                    game.actions.find((a) => a.id === game.selectedAction)
                      ?.hint}
                </p>
                <div className="action-options">
                  {game.actions
                    .filter((action) => action.id !== game.selectedAction)
                    .map((action) => (
                      <button
                        key={action.id}
                        disabled={!!action.disabled}
                        aria-pressed={action.id === game.selectedAction}
                        onClick={() =>
                          gameBridge.sendCommand({
                            type: 'action',
                            id: action.id,
                          })
                        }
                      >
                        {action.label}
                        {action.disabled && <small>{action.disabled}</small>}
                      </button>
                    ))}
                </div>
              </div>
            )}
          {!mapOpen &&
            !helpOpen &&
            !game.paused &&
            !game.interacting &&
            game.health > 0 && (
              <nav className="game-actions" aria-label="Game menu">
                <button
                  aria-label="Open controls"
                  onClick={() => setHelpOpen(true)}
                >
                  <span aria-hidden="true">?</span> Controls
                </button>
                {game.driving && (
                  <output aria-label="Vehicle speed">
                    {Math.round(game.speed * 3.6)}{' '}
                    <small>km/h · {game.cameraView}</small>
                  </output>
                )}
              </nav>
            )}
          {helpOpen && (
            <div className="controls-shell">
              <section
                className="info-panel"
                role="dialog"
                aria-modal="true"
                aria-label="Controls and accessibility"
              >
                <button
                  className="controls-close"
                  autoFocus
                  aria-label="Close controls"
                  onClick={() => setHelpOpen(false)}
                >
                  Close ×
                </button>
                <span className="eyebrow">CODEVERSE</span>
                <h2>Your controls.</h2>
                <dl className="control-list">
                  <dt>Walk / steer</dt>
                  <dd>WASD or arrow keys</dd>
                  <dt>Health</dt>
                  <dd>
                    Vehicle impacts cause injury. Rest safely to recover; R
                    returns to the plaza.
                  </dd>
                  <dt>Jump / Run</dt>
                  <dd>Space / Shift + move</dd>
                  <dt>Swap Protagonist / Phone</dt>
                  <dd>C / P (races, radio, garage, quality)</dd>
                  <dt>Look / zoom</dt>
                  <dd>Drag mouse / mouse wheel</dd>
                  <dt>Interact / enter / exit</dt>
                  <dd>
                    E · Q cycles nearby targets; buttons select directly. Stop
                    in a clear space to exit a vehicle.
                  </dd>
                  <dt>Accelerate / reverse / brake</dt>
                  <dd>W / S / Space (Space + steer to drift)</dd>
                  <dt>Nitro boost / Lights / Radio</dt>
                  <dd>Shift / L / N while driving</dd>
                  <dt>Time of day / Weather</dt>
                  <dd>T / J</dd>
                  <dt>Driving camera</dt>
                  <dd>V · chase / close chase / cockpit</dd>
                  <dt>City map / controls</dt>
                  <dd>M / H</dd>
                  <dt>Pause / close overlay</dt>
                  <dd>Escape</dd>
                </dl>
                <p className="muted">
                  Keyboard alternatives are supported for movement. System
                  reduced-motion preferences are respected by the interface.
                  Mouse orbit is drag-based; no pointer lock is required.
                </p>
                <details>
                  <summary>Asset credits & graphics</summary>
                  <p>
                    Rocketbox characters © Microsoft, MIT. Original CodeVerse
                    touring SUV and compact coachwork. Concept car © Eric
                    Chadwick / Darmstadt Graphics Group, CC BY4.0. Selected
                    buildings, street props and older residents © vinish.dev, CC
                    BY4.0.{' '}
                    <a
                      href="/assets/city/ATTRIBUTION.md"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Full source and modification notices
                    </a>
                    .
                  </p>
                  <p>
                    {status.diagnostics.backend === 'webgpu'
                      ? 'WebGPU'
                      : 'WebGL2'}
                    {status.diagnostics.fallbackReason
                      ? ` — ${status.diagnostics.fallbackReason}`
                      : ''}
                  </p>
                </details>
                <button onClick={() => setHelpOpen(false)}>
                  Back to the city
                </button>
              </section>
            </div>
          )}
          {game.interacting &&
            !conversation &&
            !terminal &&
            !mapOpen &&
            !helpOpen && (
              <div className="modal-scrim">
                <section
                  className="info-panel"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Central Plaza information"
                >
                  <span className="eyebrow">01 / YOUR STARTING POINT</span>
                  <h2>
                    A place to begin<span>.</span>
                  </h2>
                  <p>
                    Welcome to Central Plaza, the heart of CodeVerse. Explore
                    the original landmark, planted courtyard and pedestrian
                    connection.
                  </p>
                  <div className="info-line">
                    <strong>CodeVerse Learning City</strong>
                    <span>Original environment · first playable iteration</span>
                  </div>
                  <p className="muted">
                    Explore interactive coding terminals across the city to earn
                    XP and level up. Building interiors remain outside this
                    milestone.
                  </p>
                  <button
                    autoFocus
                    onClick={() => gameBridge.sendCommand({ type: 'dismiss' })}
                  >
                    Back to the plaza <span>↗</span>
                  </button>
                  <small>Press E or Escape to close</small>
                </section>
              </div>
            )}
          {terminal && !mapOpen && !helpOpen && (
            <TerminalModal
              challenge={terminal}
              solved={
                progression?.completedChallenges.includes(terminal.id) ?? false
              }
              onClose={() => gameBridge.sendCommand({ type: 'terminal-close' })}
            />
          )}
          {conversation && !mapOpen && !helpOpen && (
            <div className="conversation-scrim">
              <section
                className="resident-dialogue"
                role="dialog"
                aria-modal="true"
                aria-label="Resident conversation"
              >
                <small>
                  {conversation.district} / {conversation.role}
                </small>
                <h2>{conversation.name}</h2>
                <p>{conversation.message}</p>
                {conversation.stage === 'greeting' ? (
                  <button
                    autoFocus
                    onClick={() =>
                      gameBridge.sendCommand({
                        type: 'conversation-action',
                        action: 'directions',
                      })
                    }
                  >
                    Ask about this neighbourhood
                  </button>
                ) : (
                  <button
                    autoFocus
                    onClick={() =>
                      gameBridge.sendCommand({
                        type: 'conversation-action',
                        action: 'mark',
                      })
                    }
                  >
                    Mark {conversation.destination?.label} on map
                  </button>
                )}
                <button
                  className="secondary"
                  onClick={() => gameBridge.sendCommand({ type: 'dismiss' })}
                >
                  Goodbye <kbd>Esc</kbd>
                </button>
                <small>Exploration paused · No quest started</small>
              </section>
            </div>
          )}
          {game.paused && !mapOpen && !helpOpen && (
            <div className="modal-scrim">
              <section
                className="info-panel"
                role="dialog"
                aria-modal="true"
                aria-label="Game paused"
              >
                <span className="eyebrow">TAKE A MOMENT</span>
                <h2>
                  Take a breather<span>.</span>
                </h2>
                <p>Movement is paused. Your position is preserved.</p>
                <button
                  autoFocus
                  onClick={() => gameBridge.sendCommand({ type: 'resume' })}
                >
                  Continue exploring ↗
                </button>
                <button
                  className="secondary"
                  onClick={() => {
                    gameBridge.sendCommand({ type: 'reset' });
                    gameBridge.sendCommand({ type: 'resume' });
                  }}
                >
                  Return to the starting point
                </button>
              </section>
            </div>
          )}
        </>
      )}
    </main>
  );
}
