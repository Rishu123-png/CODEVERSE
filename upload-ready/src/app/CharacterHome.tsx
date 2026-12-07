import {
  readPlayerIdentity,
  savePlayerIdentity,
  playerName,
} from '../game/playerIdentity';
import { gameBridge } from '../game/gameBridge';
import { useEffect, useRef, useState } from 'react';
import {
  CHARACTER_OUTFITS,
  characterCommand,
  readAppearance,
  validateAppearance,
  type CharacterAppearance,
  type CharacterId,
  type CharacterReply,
} from '../game/characterCatalog';
import './characterHome.css';
export function CharacterHome({
  onClose,
  firstVisit,
}: {
  onClose: (confirmed?: boolean) => void;
  firstVisit: boolean;
}) {
  const [name, setName] = useState(() => readPlayerIdentity().name);
  const [appearance, setAppearance] =
    useState<CharacterAppearance>(readAppearance);
  const [busy, setBusy] = useState(true),
    [error, setError] = useState(''),
    [message, setMessage] = useState('Preparing your fitting room…');
  const [category, setCategory] = useState<
    'outfits' | 'headwear' | 'upper' | 'lower' | 'shoes' | 'accessories'
  >('outfits');
  const id = useRef(0),
    closeAfter = useRef(false),
    dialog = useRef<HTMLElement>(null);
  const appearanceRef = useRef(appearance);
  useEffect(() => {
    const result = (e: Event) => {
      const r = (e as CustomEvent<CharacterReply>).detail;
      if (r.requestId !== id.current) return;
      setBusy(false);
      setError(r.ok ? '' : (r.message ?? 'Could not load this outfit.'));
      setMessage(r.message ?? 'Live 3D preview · drag to rotate');
      if (r.ok && closeAfter.current) onClose(true);
      else if (!dialog.current?.contains(document.activeElement))
        dialog.current
          ?.querySelector<HTMLButtonElement>('button:not(:disabled)')
          ?.focus();
      closeAfter.current = false;
    };
    window.addEventListener('codeverse:character-result', result);
    characterCommand({
      kind: 'open',
      appearance: appearanceRef.current,
      requestId: ++id.current,
    });
    dialog.current?.querySelector<HTMLButtonElement>('button')?.focus();
    return () => {
      window.removeEventListener('codeverse:character-result', result);
      characterCommand({ kind: 'close', requestId: 0 });
    };
  }, [onClose]);
  useEffect(() => {
    const keyboard = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!busy) onClose(false);
      }
      if (e.key === 'Tab') {
        const controls = [
          ...(dialog.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input:not(:disabled)',
          ) ?? []),
        ];
        const index = controls.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && index <= 0) {
          e.preventDefault();
          controls.at(-1)?.focus();
        } else if (
          !e.shiftKey &&
          (index < 0 || index === controls.length - 1)
        ) {
          e.preventDefault();
          controls[0]?.focus();
        }
      }
    };
    window.addEventListener('keydown', keyboard, true);
    return () => window.removeEventListener('keydown', keyboard, true);
  }, [busy, onClose]);
  const preview = (value: CharacterAppearance) => {
    const next = validateAppearance(value);
    setAppearance(next);
    setBusy(true);
    setError('');
    setMessage('Fitting outfit…');
    characterCommand({
      kind: 'preview',
      appearance: next,
      requestId: ++id.current,
    });
  };
  const save = (exit: boolean) => {
    if (!savePlayerIdentity(name)) {
      setError(
        'Your profile could not be saved. Check browser storage and retry.',
      );
      return;
    }
    setName(playerName(name));
    gameBridge.sendCommand({ type: 'player-identity' });
    setBusy(true);
    setError('');
    closeAfter.current = exit;
    characterCommand({ kind: 'apply', appearance, requestId: ++id.current });
  };
  const character = CHARACTER_OUTFITS.find(
    (o) => o.id === appearance.outfit,
  )!.character;
  const selectCharacter = (next: CharacterId) =>
    preview({
      ...appearance,
      outfit: next === 'male' ? 'male-default' : 'female-default',
    });
  return (
    <section
      ref={dialog}
      className="character-home-ui"
      role="dialog"
      aria-modal="true"
      aria-label="Character home"
    >
      <header className="home-heading">
        <div>
          <small>CODEVERSE / YOUR PRIVATE STUDIO</small>
          <h1>
            Make it yours<span>.</span>
          </h1>
        </div>
        <button disabled={busy} onClick={() => onClose(false)}>
          {firstVisit ? 'Back to menu' : 'Cancel / return'}
        </button>
      </header>
      <div
        className="home-preview-zone"
        aria-label="Live character preview. Drag the character to rotate; scroll to zoom."
      />
      <aside className="wardrobe-panel">
        <label className="player-name-field">
          <small>PLAYER / LOCAL PROFILE</small>
          <span>Player name</span>
          <input
            aria-label="Player name"
            maxLength={64}
            value={name}
            disabled={busy}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
          />
          <small>Saved with this browser · distinct from city residents</small>
        </label>
        <small>01 / CHARACTER</small>
        <div className="character-options">
          {(['male', 'female'] as const).map((c) => (
            <button
              key={c}
              disabled={busy}
              aria-pressed={character === c}
              onClick={() => selectCharacter(c)}
            >
              {c === 'male' ? 'Male' : 'Female'}
              <span>{c === 'male' ? 'City resident' : 'City resident'}</span>
            </button>
          ))}
        </div>
        <small>02 / WARDROBE</small>
        <nav aria-label="Wardrobe categories">
          <button
            aria-pressed={category === 'outfits'}
            onClick={() => setCategory('outfits')}
          >
            Outfit presets
          </button>
          <button
            aria-pressed={category === 'headwear'}
            onClick={() => setCategory('headwear')}
          >
            Headwear
          </button>
        </nav>
        <nav className="wardrobe-tabs" aria-label="Fitted garment categories">
          {(['upper', 'lower', 'shoes', 'accessories'] as const).map((k) => (
            <button
              key={k}
              aria-pressed={category === k}
              onClick={() => setCategory(k)}
            >
              {
                {
                  upper: 'Upper body',
                  lower: 'Lower body',
                  shoes: 'Shoes',
                  accessories: 'Accessories',
                }[k]
              }
            </button>
          ))}
        </nav>
        <div className="outfit-grid">
          {category === 'outfits' ? (
            CHARACTER_OUTFITS.filter((o) => o.character === character).map(
              (o) => (
                <button
                  key={o.id}
                  disabled={busy}
                  aria-pressed={appearance.outfit === o.id}
                  onClick={() => preview({ ...appearance, outfit: o.id })}
                >
                  <span className="catalog-kicker">
                    {appearance.outfit === o.id ? '● SELECTED' : 'VIEW IN 3D'}
                  </span>
                  <strong>{o.name}</strong>
                  <span>{o.detail}</span>
                </button>
              ),
            )
          ) : category === 'headwear' ? (
            <>
              <button
                disabled={busy}
                aria-pressed={!appearance.cap}
                onClick={() => preview({ ...appearance, cap: false })}
              >
                <strong>No headwear</strong>
                <span>Original hairstyle</span>
              </button>
              <button
                disabled={busy}
                aria-pressed={appearance.cap}
                onClick={() => preview({ ...appearance, cap: true })}
              >
                <span className="catalog-kicker">RIGID HEAD ATTACHMENT</span>
                <strong>Graduation cap</strong>
                <span>vinish.dev · CC BY 4.0</span>
              </button>
            </>
          ) : appearance.outfit !== 'male-default' &&
            appearance.outfit !== 'female-default' ? (
            <p>
              Fitted separates are currently verified for City casual and Belted
              city jacket only. Choose one of those bodies first.
            </p>
          ) : (
            <>
              <button
                disabled={busy}
                aria-pressed={
                  !{
                    upper: appearance.upper,
                    lower: appearance.lower,
                    shoes: appearance.shoes,
                    accessories: appearance.glasses,
                  }[category]
                }
                onClick={() =>
                  preview({
                    ...appearance,
                    ...{
                      upper: { upper: undefined },
                      lower: {
                        lower: undefined,
                        ...(appearance.outfit === 'female-default'
                          ? { shoes: undefined }
                          : {}),
                      },
                      shoes: { shoes: undefined },
                      accessories: { glasses: undefined },
                    }[category],
                  })
                }
              >
                <strong>
                  {category === 'accessories'
                    ? 'No glasses'
                    : 'Original ' +
                      { upper: 'jacket', lower: 'trousers', shoes: 'footwear' }[
                        category
                      ]}
                </strong>
                <span>Unequip this fitted layer</span>
              </button>
              <button
                disabled={busy}
                aria-pressed={
                  !!{
                    upper: appearance.upper,
                    lower: appearance.lower,
                    shoes: appearance.shoes,
                    accessories: appearance.glasses,
                  }[category]
                }
                onClick={() =>
                  preview({
                    ...appearance,
                    ...(
                      {
                        upper: { upper: 'utility-vest' },
                        lower: { lower: 'cargo' },
                        shoes: {
                          shoes: 'chelsea',
                          ...(appearance.outfit === 'female-default'
                            ? { lower: 'cargo' as const }
                            : {}),
                        },
                        accessories: { glasses: true },
                      } as const
                    )[category],
                  })
                }
              >
                <strong>
                  {
                    {
                      upper: 'Utility gilet',
                      lower: 'Fitted cargo trousers',
                      shoes: 'Chelsea boots',
                      accessories: 'Smart glasses',
                    }[category]
                  }
                </strong>
                <span>
                  {category === 'upper'
                    ? 'Original CodeVerse · skinned outer layer'
                    : category === 'shoes' &&
                        appearance.outfit === 'female-default'
                      ? 'vinish.dev · pairs with cargo trousers to cover original boot shaft'
                      : 'vinish.dev · CC BY 4.0 · body-specific fit'}
                </span>
              </button>
            </>
          )}
        </div>
        <p className="wardrobe-limit">
          Separates are fitted to the two default bodies, not universally
          interchangeable. Unequipping returns the original clothed body. Hair
          swaps and swimwear remain unavailable.
        </p>
        <button
          disabled={busy}
          onClick={() =>
            preview({
              outfit: character === 'male' ? 'male-default' : 'female-default',
              cap: false,
            })
          }
        >
          Restore default outfit
        </button>
        <p
          role={error ? 'alert' : 'status'}
          className={error ? 'home-error' : 'home-status'}
        >
          {error || message}
        </p>
        {error && (
          <button onClick={() => preview(appearance)}>Retry preview</button>
        )}
        <div className="home-actions">
          <button disabled={busy || !!error} onClick={() => save(false)}>
            Save outfit
          </button>
          <button
            className="primary-home"
            disabled={busy || !!error}
            onClick={() => save(true)}
          >
            {firstVisit ? 'Enter city' : 'Save & return'}
          </button>
        </div>
      </aside>
      <footer className="home-preview-tools">
        <label>
          Rotate character
          <input
            aria-label="Rotate character"
            type="range"
            disabled={busy}
            min="-1.57"
            max="4.71"
            step=".03"
            defaultValue={Math.PI / 2}
            onChange={(e) =>
              characterCommand({
                kind: 'rotate',
                rotation: Number(e.target.value),
                requestId: ++id.current,
              })
            }
          />
        </label>
        <span>
          Drag to orbit · scroll to zoom
          <br />
          World simulation paused
        </span>
      </footer>
    </section>
  );
}
