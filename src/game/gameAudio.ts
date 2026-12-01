/** Original procedural UI/step cues. No recorded speech, engines or ambience.
 * Context is created only after a gesture, respects mute, and is session-owned. */
export function createGameAudio() {
  let context: AudioContext | undefined,
    muted = false,
    disposed = false;
  try {
    muted = localStorage.getItem('codeverse:muted') === '1';
  } catch {
    /* optional storage */
  }
  const unlock = () => {
    if (muted || disposed || typeof AudioContext === 'undefined') return;
    context ??= new AudioContext();
    void context.resume().catch(() => {});
  };
  const tone = (frequency: number, volume: number, duration: number) => {
    if (
      muted ||
      disposed ||
      !context ||
      context.state !== 'running' ||
      document.hidden
    )
      return;
    const oscillator = context.createOscillator(),
      gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(
      frequency * 0.55,
      context.currentTime + duration,
    );
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      context.currentTime + duration,
    );
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + duration);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  };
  const click = (e: Event) => {
    if ((e.target as HTMLElement)?.closest?.('button')) tone(540, 0.025, 0.065);
  };
  const mute = (e: Event) => {
    muted = (e as CustomEvent<boolean>).detail;
    if (muted) void context?.suspend().catch(() => {});
  };
  const visibility = () => {
    if (document.hidden) void context?.suspend().catch(() => {});
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  window.addEventListener('click', click);
  window.addEventListener('codeverse:mute', mute);
  document.addEventListener('visibilitychange', visibility);
  return {
    step: () => tone(125, 0.035, 0.085),
    dispose() {
      disposed = true;
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('click', click);
      window.removeEventListener('codeverse:mute', mute);
      document.removeEventListener('visibilitychange', visibility);
      void context?.close().catch(() => {});
    },
  };
}
