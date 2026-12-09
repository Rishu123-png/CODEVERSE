import { useState } from 'react';
import {
  ACADEMY_LESSONS,
  GARAGE_UPGRADES,
  evaluateAcademySnippet,
  type AcademyLessonId,
  type AcademySaveState,
  type GarageUpgradeId,
} from '../game/beginnerAcademy';
import { gameBridge } from '../game/gameBridge';

export function AcademyModal({
  cash,
  academyState,
  onCompleteLesson,
  onBuyUpgrade,
  onSelectPod,
  onClose,
}: {
  cash: number;
  academyState: AcademySaveState;
  onCompleteLesson: (id: AcademyLessonId, reward: number) => void;
  onBuyUpgrade: (id: GarageUpgradeId, cost: number) => void;
  onSelectPod: (podIdx: number) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'learn' | 'garage'>('learn');
  const [lessonIdx, setLessonIdx] = useState(0);
  const [selectedChip, setSelectedChip] = useState<string>('');
  const [freeCode, setFreeCode] = useState(false);
  const [customCode, setCustomCode] = useState(ACADEMY_LESSONS[0].starterCode);
  const [feedback, setFeedback] = useState<{
    passed: boolean;
    trace: string;
  } | null>(null);

  const lesson = ACADEMY_LESSONS[lessonIdx];
  const isSolved = academyState.completedLessons.includes(lesson.id);

  const switchLesson = (idx: number) => {
    setLessonIdx(idx);
    setSelectedChip('');
    setCustomCode(ACADEMY_LESSONS[idx].starterCode);
    setFeedback(null);
    onSelectPod(idx);
  };

  const assembledCode = freeCode
    ? customCode
    : `${lesson.codeTemplateBefore}${selectedChip || '/* click a block below */'}${lesson.codeTemplateAfter}`;

  const runLessonCheck = () => {
    const res = evaluateAcademySnippet(lesson, assembledCode);
    setFeedback(res);
    if (res.passed && !isSolved) {
      onCompleteLesson(lesson.id, lesson.rewardCash);
    }
  };

  return (
    <div
      className="academy-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="CodeVerse HQ Academy & Garage"
    >
      <section className="academy-panel">
        <header className="academy-head">
          <div>
            <span className="eyebrow">
              CODEVERSE HQ · BEGINNER SCHOOL & GARAGE
            </span>
            <h2>Learn Coding Zero-to-Heist</h2>
          </div>
          <div className="academy-head-right">
            <span className="vice-cash-badge">${cash}</span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Exit CodeVerse HQ"
            >
              Exit HQ <kbd>Esc</kbd>
            </button>
          </div>
        </header>

        <nav className="academy-tabs" aria-label="HQ Sections">
          <button
            type="button"
            data-active={tab === 'learn'}
            onClick={() => setTab('learn')}
          >
            Beginner Academy ({academyState.completedLessons.length}/
            {ACADEMY_LESSONS.length})
          </button>
          <button
            type="button"
            data-active={tab === 'garage'}
            onClick={() => {
              setTab('garage');
              onSelectPod(3);
            }}
          >
            Safe-House Garage ({academyState.upgrades.length}/
            {GARAGE_UPGRADES.length})
          </button>
        </nav>

        {tab === 'learn' ? (
          <div className="academy-body">
            <div className="academy-pods">
              {ACADEMY_LESSONS.map((item, i) => {
                const done = academyState.completedLessons.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-active={i === lessonIdx}
                    data-done={done}
                    onClick={() => switchLesson(i)}
                  >
                    <small>POD {item.podNumber}</small>
                    <strong>{item.title.split(':')[0]}</strong>
                    <span>{done ? 'Mastered' : `+$${item.rewardCash}`}</span>
                  </button>
                );
              })}
            </div>

            <div className="academy-coach">
              <strong>{lesson.title}</strong>
              <p>{lesson.concept}</p>
              <small>Analogy: {lesson.analogy}</small>
            </div>

            <div className="academy-mode-row">
              <span>{lesson.prompt}</span>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setFreeCode((v) => !v);
                  setCustomCode(assembledCode);
                }}
              >
                {freeCode ? 'Guided Block Mode' : 'Pro Free-Code Mode'}
              </button>
            </div>

            {!freeCode ? (
              <>
                <pre className="academy-code-preview">{assembledCode}</pre>
                <div className="academy-chips">
                  <span>Click a block to fill the blank:</span>
                  <div>
                    {lesson.chips.map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        data-selected={selectedChip === chip.snippet}
                        onClick={() => setSelectedChip(chip.snippet)}
                      >
                        <code>{chip.label}</code>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <textarea
                className="terminal-editor"
                spellCheck={false}
                rows={7}
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value)}
              />
            )}

            <div className="academy-actions">
              <button
                type="button"
                className="terminal-run"
                onClick={runLessonCheck}
              >
                {isSolved
                  ? 'Re-test Code'
                  : `Test & Earn +$${lesson.rewardCash}`}
              </button>
              {feedback && (
                <span
                  className="terminal-summary"
                  data-passed={feedback.passed}
                  role="status"
                >
                  {feedback.passed ? 'PASS: ' : 'TRY AGAIN: '}
                  {feedback.trace}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="academy-body">
            <div className="academy-garage-list">
              {GARAGE_UPGRADES.map((u) => {
                const owned = academyState.upgrades.includes(u.id);
                const canAfford = cash >= u.cost;
                return (
                  <div key={u.id} className="academy-upgrade-card">
                    <div>
                      <strong>{u.title}</strong>
                      <p>{u.description}</p>
                    </div>
                    {owned ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (u.id === 'vice-apc-spawn') {
                            gameBridge.sendCommand({ type: 'spawn-apc' });
                            onClose();
                          }
                        }}
                      >
                        {u.id === 'vice-apc-spawn'
                          ? 'Deploy APC Outside'
                          : 'Installed'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyUpgrade(u.id, u.cost)}
                      >
                        Install · ${u.cost}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
