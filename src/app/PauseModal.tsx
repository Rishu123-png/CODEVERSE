import { gameBridge } from '../game/gameBridge';

export function PauseModal() {
  return (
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
  );
}
