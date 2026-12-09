import { useState, type KeyboardEvent } from 'react';
import {
  evaluateChallenge,
  type ChallengeEvaluation,
  type CodingChallenge,
} from '../game/codingChallenges';
import { gameBridge } from '../game/gameBridge';
import { readChallengeDraft } from '../game/progression';

function TerminalEditor({
  challenge,
  solved,
  onClose,
}: {
  challenge: CodingChallenge;
  solved: boolean;
  onClose: () => void;
}) {
  const [code, setCode] = useState(() =>
    readChallengeDraft(challenge.id, challenge.starterCode),
  );
  const [showHint, setShowHint] = useState(false);
  const [coachOpen, setCoachOpen] = useState(!solved);
  const [evaluation, setEvaluation] = useState<ChallengeEvaluation | null>(
    null,
  );

  const insertSnippet = (snippet: string) => {
    setCode((prev) => {
      const idx = prev.lastIndexOf('return ');
      if (idx > 0) {
        return `${prev.slice(0, idx)}  ${snippet}\n  ${prev.slice(idx)}`;
      }
      return `${prev}\n${snippet}`;
    });
  };

  const runTests = () => {
    gameBridge.sendCommand({
      type: 'terminal-draft',
      challengeId: challenge.id,
      code,
    });
    const result = evaluateChallenge(challenge, code);
    setEvaluation(result);
    if (result.passed) {
      gameBridge.sendCommand({
        type: 'terminal-complete',
        challengeId: challenge.id,
        code,
      });
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      runTests();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = code.slice(0, start) + '  ' + code.slice(end);
      setCode(next);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 2;
      });
    }
  };

  return (
    <div className="modal-scrim">
      <section
        className="terminal-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Coding terminal: ${challenge.title}`}
      >
        <header className="terminal-header">
          <div>
            <span className="eyebrow">
              {challenge.district.toUpperCase()} · {challenge.landmark}
            </span>
            <h2>{challenge.title}</h2>
          </div>
          <div className="terminal-badges">
            <span className="terminal-badge" data-tier={challenge.difficulty}>
              {challenge.difficulty}
            </span>
            <span className="terminal-xp">
              {solved ? 'Solved' : `+${challenge.xp} XP`}
            </span>
            <button
              type="button"
              className="terminal-close"
              onClick={onClose}
              aria-label="Close terminal"
            >
              Close <kbd>Esc</kbd>
            </button>
          </div>
        </header>

        <p className="terminal-prompt">{challenge.prompt}</p>

        <div className="terminal-toolbar">
          <span>
            Function: <code>{challenge.functionName}</code>
          </span>
          <div className="terminal-toolbar-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => setCoachOpen((v) => !v)}
            >
              {coachOpen ? 'Hide Coach' : 'Beginner Coach'}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setShowHint((v) => !v)}
            >
              {showHint ? 'Hide hint' : 'Hint'}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setCode(challenge.starterCode);
                setEvaluation(null);
                gameBridge.sendCommand({
                  type: 'terminal-draft',
                  challengeId: challenge.id,
                  code: challenge.starterCode,
                });
              }}
            >
              Reset code
            </button>
          </div>
        </div>

        {showHint && <p className="terminal-hint">{challenge.hint}</p>}

        {coachOpen && (
          <div className="terminal-coach-bar">
            <small>
              <strong>Beginner Coach:</strong> {challenge.hint} Click a helper
              building block to insert inside{' '}
              <code>{challenge.functionName}</code>:
            </small>
            <div className="terminal-coach-chips">
              {[
                {
                  label: 'loop list',
                  snippet: 'for (const item of items) { }',
                },
                {
                  label: 'if > 0',
                  snippet: 'if (item > 0) { total += item; }',
                },
                { label: 'unique Set', snippet: 'const seen = new Set();' },
                { label: 'return total', snippet: 'return total;' },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => insertSnippet(chip.snippet)}
                >
                  + {chip.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <textarea
          className="terminal-editor"
          aria-label="Solution code editor"
          spellCheck={false}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={10}
        />

        <div className="terminal-footer">
          <button
            type="button"
            className="terminal-run"
            autoFocus
            onClick={runTests}
          >
            Run tests <kbd>Ctrl+Enter</kbd>
          </button>
          {evaluation && (
            <span
              className="terminal-summary"
              data-passed={evaluation.passed}
              role="status"
            >
              {evaluation.passed
                ? `All ${evaluation.results.length} tests passed (${evaluation.durationMs.toFixed(1)} ms)`
                : evaluation.error
                  ? `Error: ${evaluation.error}`
                  : `${evaluation.results.filter((r) => r.passed).length}/${evaluation.results.length} tests passed`}
            </span>
          )}
        </div>

        {evaluation && evaluation.results.length > 0 && (
          <ul className="terminal-results">
            {evaluation.results.map((r) => (
              <li key={r.label} data-passed={r.passed}>
                <strong>{r.passed ? 'PASS' : 'FAIL'}</strong>
                <span>{r.label}</span>
                {!r.passed && (
                  <small>
                    {r.error
                      ? r.error
                      : `expected ${r.expected}, got ${r.actual}`}
                  </small>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function TerminalModal({
  challenge,
  solved,
  onClose,
}: {
  challenge: CodingChallenge;
  solved: boolean;
  onClose: () => void;
}) {
  return (
    <TerminalEditor
      key={challenge.id}
      challenge={challenge}
      solved={solved}
      onClose={onClose}
    />
  );
}
