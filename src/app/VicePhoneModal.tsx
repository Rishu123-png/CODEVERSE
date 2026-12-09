import { gameBridge } from '../game/gameBridge';
import { CODEVERSE_HQ_POS, LAB_FACILITIES } from '../game/labHeists';
import { STREET_RACES } from '../game/leonidaEvents';
import { NEON_THEMES, RADIO_STATIONS, type GameState } from '../game/state';
import type { QualityPreset } from '../graphics/graphicsSettings';

export function VicePhoneModal({
  game,
  quality,
  onSetQuality,
  onClose,
}: {
  game: GameState;
  quality: QualityPreset;
  onSetQuality: (q: QualityPreset) => void;
  onClose: () => void;
}) {
  const currentStation =
    RADIO_STATIONS.find((s) => s.id === game.radioStation) ?? RADIO_STATIONS[0];
  const currentNeon =
    NEON_THEMES.find((n) => n.id === game.neonTheme) ?? NEON_THEMES[0];

  return (
    <aside className="vice-phone" aria-label="Vice Smartphone">
      <header>
        <div>
          <small>LEONIDA OS</small>
          <strong>
            {game.protagonistName} · ${game.cash}
          </strong>
        </div>
        <button type="button" onClick={onClose} aria-label="Close phone">
          ×
        </button>
      </header>
      <div className="vice-phone-grid">
        <button
          type="button"
          onClick={() => {
            gameBridge.sendCommand({ type: 'swap-protagonist' });
            onClose();
          }}
        >
          Swap Duo [C]
        </button>
        <button
          type="button"
          onClick={() => gameBridge.sendCommand({ type: 'cycle-radio' })}
        >
          {currentStation.id === 'off' ? 'Vice FM [N]' : currentStation.label}
        </button>
        <button
          type="button"
          onClick={() => gameBridge.sendCommand({ type: 'cycle-time' })}
        >
          Time: {game.timeLabel}
        </button>
        <button
          type="button"
          onClick={() => gameBridge.sendCommand({ type: 'cycle-weather' })}
        >
          {game.weather.label}
        </button>
        <button
          type="button"
          onClick={() => {
            gameBridge.sendCommand({ type: 'open-academy' });
            onClose();
          }}
        >
          CodeVerse HQ School
        </button>
        <button
          type="button"
          onClick={() => {
            gameBridge.publishWaypoint(CODEVERSE_HQ_POS);
            onClose();
          }}
        >
          GPS: Academy HQ
        </button>
        {game.driving && (
          <>
            <button
              type="button"
              onClick={() => gameBridge.sendCommand({ type: 'cycle-neon' })}
            >
              Neon: {currentNeon.label}
            </button>
            <button
              type="button"
              onClick={() => gameBridge.sendCommand({ type: 'repair-vehicle' })}
            >
              Repair $50 [G]
            </button>
          </>
        )}
      </div>
      <div className="vice-phone-section">
        <small>
          SECRET & ARMY LAB HEISTS ({game.labsHacked.length}/
          {LAB_FACILITIES.length})
        </small>
        {LAB_FACILITIES.map((lab) => (
          <button
            key={lab.id}
            type="button"
            onClick={() => {
              gameBridge.publishWaypoint(lab.terminalPos);
              onClose();
            }}
          >
            {lab.kind === 'army-lab' ? '★ ARMY: ' : 'LAB: '}
            {lab.name.split(' ')[0]} · ${lab.rewardCash} (
            {lab.wantedStarsOnBreach}★)
          </button>
        ))}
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
              onClose();
            }}
          >
            {r.title} · ${r.rewardCash}
          </button>
        ))}
      </div>
      <div className="vice-phone-section">
        <small>GRAPHICS ({quality.toUpperCase()})</small>
        <div className="vice-phone-quality">
          {(['auto', 'performance', 'balanced', 'high'] as const).map((q) => (
            <button
              key={q}
              type="button"
              data-active={quality === q}
              onClick={() => onSetQuality(q)}
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
