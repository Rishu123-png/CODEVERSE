import type { RendererDiagnostics } from '../graphics/createRenderer';

export function ControlsModal({
  diagnostics,
  onClose,
}: {
  diagnostics: RendererDiagnostics;
  onClose: () => void;
}) {
  return (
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
          onClick={onClose}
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
            Vehicle impacts cause injury. Rest safely to recover; R returns to
            the plaza.
          </dd>
          <dt>Jump / Run</dt>
          <dd>Space / Shift + move</dd>
          <dt>Fight Guards (On Foot)</dt>
          <dd>F (Punch) / G (Heavy Kick) near Secret or Army Lab guards</dd>
          <dt>CodeVerse HQ & Lab Hacks</dt>
          <dd>
            E at glowing Academy portals or Lab terminals (P has quick GPS)
          </dd>
          <dt>Swap Protagonist / Phone</dt>
          <dd>C / P (races, radio, garage, quality)</dd>
          <dt>Look / zoom</dt>
          <dd>Drag mouse / mouse wheel</dd>
          <dt>Interact / enter / exit</dt>
          <dd>
            E · Q cycles nearby targets; buttons select directly. Stop in a
            clear space to exit a vehicle.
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
          reduced-motion preferences are respected by the interface. Mouse orbit
          is drag-based; no pointer lock is required.
        </p>
        <details>
          <summary>Asset credits & graphics</summary>
          <p>
            Rocketbox characters © Microsoft, MIT. Original CodeVerse touring
            SUV and compact coachwork. Concept car © Eric Chadwick / Darmstadt
            Graphics Group, CC BY4.0. Selected buildings, street props and older
            residents © vinish.dev, CC BY4.0.{' '}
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
            {diagnostics.backend === 'webgpu' ? 'WebGPU' : 'WebGL2'}
            {diagnostics.fallbackReason
              ? ` — ${diagnostics.fallbackReason}`
              : ''}
          </p>
        </details>
        <button onClick={onClose}>Back to the city</button>
      </section>
    </div>
  );
}
