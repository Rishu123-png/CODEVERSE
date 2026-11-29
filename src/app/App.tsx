import { CharacterHome } from './CharacterHome';
import { characterCommand, hasSavedAppearance } from '../game/characterCatalog';
import { MiniMap } from './MiniMap';
import { cityRoute, roadAnchor } from '../game/navigation';
import type { Position2 } from '../game/movement';
import { CityMap } from './CityMap';
import { useCallback, useEffect, useState } from 'react';
import {
  GraphicsViewport,
  type GraphicsStatus,
} from '../graphics/GraphicsViewport';
import {
  INITIAL_GAME_STATE,
  canShowInteraction,
  type GameState,
} from '../game/state';
const emit = (name: string) =>
  window.dispatchEvent(new Event('codeverse:' + name));
export function App() {
  const [status, setStatus] = useState<GraphicsStatus>({ phase: 'loading' });
  const [destination, setDestination] = useState<Position2 | null>(null);
  const [opening, setOpening] = useState<'intro' | 'menu' | 'playing' | 'exit'>(
    () => {
      try {
        return localStorage.getItem('codeverse:visited') ? 'playing' : 'intro';
      } catch {
        return 'intro';
      }
    },
  );
  const [hasPlayed, setHasPlayed] = useState(() => {
    try {
      return !!localStorage.getItem('codeverse:visited');
    } catch {
      return false;
    }
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exposure, setExposure] = useState(() => {
    try {
      return Number(localStorage.getItem('codeverse:exposure')) || 1.05;
    } catch {
      return 1.05;
    }
  });
  const [mapOpen, setMapOpen] = useState(false);
  const [homeOpen, setHomeOpen] = useState(false);
  const closeHome = useCallback(
    (confirmed = false) => {
      const resume =
        opening === 'playing' && (confirmed || hasSavedAppearance());
      // Restore the gameplay camera/input in this event, not a later passive effect.
      characterCommand({ kind: 'close', requestId: 0 });
      window.dispatchEvent(
        new CustomEvent('codeverse:overlay', { detail: !resume }),
      );
      if (resume) emit('resume');
      setHomeOpen(false);
      if (!confirmed && !hasSavedAppearance()) setOpening('menu');
    },
    [opening],
  );
  const openHome = () => {
    window.dispatchEvent(
      new CustomEvent('codeverse:overlay', { detail: true }),
    );
    setMapOpen(false);
    setHelpOpen(false);
    setHomeOpen(true);
  };
  const openMap = () => {
    window.dispatchEvent(
      new CustomEvent('codeverse:overlay', { detail: true }),
    );
    setMapOpen(true);
  };
  const closeMap = () => {
    window.dispatchEvent(
      new CustomEvent('codeverse:overlay', { detail: false }),
    );
    emit('resume');
    setMapOpen(false);
  };
  const [helpOpen, setHelpOpen] = useState(false);
  const diagnostics = new URLSearchParams(window.location.search).has(
    'diagnostics',
  );
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey
      )
        return;
      const k = e.key.toLowerCase();
      if (homeOpen) return;
      if (opening !== 'playing') {
        if (k === 'escape' && opening === 'intro') setOpening('menu');
        return;
      }
      if (k === 'escape' && !mapOpen && !helpOpen) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setOpening('menu');
        return;
      }
      if (k === 'm' || k === 'h' || (k === 'escape' && (mapOpen || helpOpen))) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (k === 'm') {
          window.dispatchEvent(
            new CustomEvent('codeverse:overlay', { detail: !mapOpen }),
          );
          if (mapOpen) emit('resume');
          setMapOpen((v) => !v);
          setHelpOpen(false);
        } else if (k === 'h') {
          window.dispatchEvent(
            new CustomEvent('codeverse:overlay', { detail: !helpOpen }),
          );
          if (helpOpen) emit('resume');
          setHelpOpen((v) => !v);
          setMapOpen(false);
        } else {
          window.dispatchEvent(
            new CustomEvent('codeverse:overlay', { detail: false }),
          );
          emit('resume');
          setMapOpen(false);
          setHelpOpen(false);
        }
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [mapOpen, helpOpen, opening, homeOpen]);
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('codeverse:overlay', {
        detail: homeOpen || mapOpen || helpOpen || opening !== 'playing',
      }),
    );
  }, [mapOpen, helpOpen, opening, homeOpen, status.phase]);
  useEffect(() => {
    if (status.phase !== 'ready') return;
    window.dispatchEvent(
      new CustomEvent('codeverse:opening', { detail: opening }),
    );
    if (opening !== 'intro') return;
    const timer = window.setTimeout(() => setOpening('menu'), 11000);
    return () => clearTimeout(timer);
  }, [opening, status.phase]);
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('codeverse:exposure', { detail: exposure }),
    );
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
    emit('resume');
  };
  const [game, setGame] = useState<GameState>(INITIAL_GAME_STATE);
  useEffect(() => {
    const update = (e: Event) => setGame((e as CustomEvent<GameState>).detail);
    window.addEventListener('codeverse:state', update);
    return () => window.removeEventListener('codeverse:state', update);
  }, []);
  const route = destination
    ? cityRoute({ x: game.x, z: game.z }, destination)
    : [];
  const chooseDestination = (p: Position2 | null) =>
    setDestination(p ? roadAnchor(p) : null);
  return (
    <main className="application" data-phase={status.phase}>
      <GraphicsViewport onStatus={setStatus} />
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
          <p>Preparing the world, character and graphics backend.</p>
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
          <button onClick={() => window.location.reload()}>
            Retry initialization ↗
          </button>
          <small>
            Forced renderer modes never fall back to another backend.
          </small>
        </section>
      )}
      {status.phase === 'ready' && opening !== 'playing' && !homeOpen && (
        <section
          className={`opening opening-${opening}`}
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
                    emit('reset');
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
            <span>DAYLIGHT</span>
            {status.diagnostics.fallbackReason && (
              <p data-testid="fallback-reason">
                Fallback: {status.diagnostics.fallbackReason}
              </p>
            )}
          </aside>
          {canShowInteraction(game) && !mapOpen && !helpOpen && (
            <div className="interaction-prompt" data-testid="interact-prompt">
              <kbd>E</kbd>
              <div>
                <strong>
                  {game.driving
                    ? 'Exit vehicle'
                    : game.interactionDisabled || game.interactionLabel
                      ? game.interactionDisabled || game.interactionLabel
                      : game.nearVehicle
                        ? 'Enter vehicle'
                        : 'Discover CodeVerse'}
                </strong>
                <span>
                  {game.seated
                    ? 'E to stand when ready'
                    : game.interactionLabel === 'Sit'
                      ? 'Take a seat'
                      : game.driving
                        ? 'Leave the driver seat'
                        : game.nearVehicle
                          ? 'Driver seat'
                          : 'Central Plaza information'}
                </span>
              </div>
            </div>
          )}
          {!mapOpen && !helpOpen && !game.paused && game.health > 0 && (
            <nav className="game-actions" aria-label="Game menu">
              <button onClick={() => setMapOpen(true)}>
                <kbd>M</kbd> Map
              </button>
              <button onClick={() => setHelpOpen(true)}>
                <kbd>H</kbd> Controls
              </button>
              {game.driving && (
                <output aria-label="Vehicle speed">
                  {Math.round(game.speed * 3.6)}{' '}
                  <small>km/h · V {game.cameraView}</small>
                </output>
              )}
            </nav>
          )}
          {helpOpen && (
            <div className="modal-scrim">
              <section
                className="info-panel"
                role="dialog"
                aria-modal="true"
                aria-label="Controls and accessibility"
              >
                <span className="eyebrow">CODEVERSE</span>
                <h2>Make yourself at home.</h2>
                <dl className="control-list">
                  <dt>Walk / steer</dt>
                  <dd>WASD or arrow keys</dd>
                  <dt>Health</dt>
                  <dd>
                    Vehicle impacts cause injury. Rest safely to recover; R
                    returns to the plaza.
                  </dd>
                  <dt>Run</dt>
                  <dd>Shift + move</dd>
                  <dt>Look / zoom</dt>
                  <dd>Drag mouse / mouse wheel</dd>
                  <dt>Interact / enter / exit</dt>
                  <dd>E (stop vehicle to exit)</dd>
                  <dt>Accelerate / reverse / brake</dt>
                  <dd>W / S / Space</dd>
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
                <button autoFocus onClick={() => setHelpOpen(false)}>
                  Back to the city
                </button>
                <button
                  className="secondary"
                  onClick={() => {
                    emit('reset');
                    setHelpOpen(false);
                  }}
                >
                  Return to Central Plaza
                </button>
              </section>
            </div>
          )}
          {game.interacting && !mapOpen && !helpOpen && (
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
                  Welcome to Central Plaza, the heart of CodeVerse. Explore the
                  original landmark, planted courtyard and pedestrian
                  connection.
                </p>
                <div className="info-line">
                  <strong>CodeVerse Learning City</strong>
                  <span>Original environment · first playable iteration</span>
                </div>
                <p className="muted">
                  Academy activities and explorable building interiors are not
                  implemented in this build. The connected city, initial
                  pedestrians and concept-car driving are works in progress.
                  This marker provides location information; it does not start a
                  quest.
                </p>
                <button autoFocus onClick={() => emit('dismiss')}>
                  Back to the plaza <span>↗</span>
                </button>
                <small>Press E or Escape to close</small>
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
                <button autoFocus onClick={() => emit('resume')}>
                  Continue exploring ↗
                </button>
                <button
                  className="secondary"
                  onClick={() => {
                    emit('reset');
                    emit('resume');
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
