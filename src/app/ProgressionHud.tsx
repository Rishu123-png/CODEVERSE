import type { GameToast } from '../game/gameBridge';
import type { ProgressionSnapshot } from '../game/progression';

export function ProgressionHud({
  progression,
  toast,
}: {
  progression: ProgressionSnapshot;
  toast: GameToast | null;
}) {
  const pct = Math.min(
    100,
    Math.round(
      (progression.levelXp / Math.max(1, progression.nextLevelXp)) * 100,
    ),
  );

  return (
    <>
      <aside className="progression-hud" aria-label="Player progression">
        <div className="progression-top">
          <span className="progression-level">LVL {progression.level}</span>
          <span className="progression-rank">{progression.rank}</span>
        </div>
        <div className="progression-bar" aria-hidden="true">
          <span style={{ width: `${pct}%` }} />
        </div>
        <div className="progression-meta">
          <span>
            {progression.levelXp} / {progression.nextLevelXp} XP
          </span>
          <span>
            {progression.completedChallenges.length}/
            {progression.totalChallenges} terminals ·{' '}
            {progression.discoveredDistricts.length}/18 districts
          </span>
        </div>
      </aside>

      {toast && (
        <aside className="progression-toast" role="status" aria-live="polite">
          <strong>{toast.title}</strong>
          <span>
            {toast.detail}
            {toast.xp ? ` · +${toast.xp} XP` : ''}
          </span>
        </aside>
      )}
    </>
  );
}
