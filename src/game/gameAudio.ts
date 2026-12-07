import { gameBridge } from './gameBridge';

/** Procedural UI, footstep, feedback, and subtle vehicle engine cues.
 * Context is created only after a gesture, respects mute, and is session-owned. */
export function createGameAudio() {
  let context: AudioContext | undefined;
  let muted = false;
  let disposed = false;

  let engineOsc: OscillatorNode | undefined;
  let engineGain: GainNode | undefined;
  let engineFilter: BiquadFilterNode | undefined;

  try {
    muted = localStorage.getItem('codeverse:muted') === '1';
  } catch {
    /* optional storage */
  }

  const silenceEngine = () => {
    if (!context || !engineGain) return;
    try {
      engineGain.gain.setTargetAtTime(0.0001, context.currentTime, 0.04);
    } catch {
      /* ignore teardown race */
    }
  };

  const stopEngineNodes = () => {
    try {
      engineOsc?.stop();
    } catch {
      /* ignore already stopped */
    }
    engineOsc?.disconnect();
    engineFilter?.disconnect();
    engineGain?.disconnect();
    engineOsc = undefined;
    engineFilter = undefined;
    engineGain = undefined;
  };

  const unlock = () => {
    if (muted || disposed || typeof AudioContext === 'undefined') return;
    context ??= new AudioContext();
    void context.resume().catch(() => {});
  };

  const canPlay = () =>
    !muted &&
    !disposed &&
    !!context &&
    context.state === 'running' &&
    !document.hidden;

  const tone = (
    frequency: number,
    volume: number,
    duration: number,
    endFrequency = frequency * 0.55,
    type: OscillatorType = 'sine',
    delay = 0,
  ) => {
    if (!canPlay() || !context) return;
    const startAt = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startAt);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(20, endFrequency),
      startAt + duration,
    );
    gain.gain.setValueAtTime(volume, startAt);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  };

  const ensureEngineNodes = () => {
    if (!context || engineOsc) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(48, context.currentTime);
    gain.gain.setValueAtTime(0.0001, context.currentTime);

    if (typeof context.createBiquadFilter === 'function') {
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(190, context.currentTime);
      osc.connect(filter);
      filter.connect(gain);
      engineFilter = filter;
    } else {
      osc.connect(gain);
    }
    gain.connect(context.destination);
    osc.start();
    engineOsc = osc;
    engineGain = gain;
  };

  const click = (e: Event) => {
    if ((e.target as HTMLElement)?.closest?.('button')) {
      tone(540, 0.025, 0.065);
    }
  };

  const applyMute = (nextMuted: boolean) => {
    muted = nextMuted;
    if (muted) {
      silenceEngine();
      void context?.suspend().catch(() => {});
    }
  };

  const onWindowMute = (e: Event) => {
    applyMute((e as CustomEvent<boolean>).detail);
  };

  const visibility = () => {
    if (document.hidden) {
      silenceEngine();
      void context?.suspend().catch(() => {});
    }
  };

  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  window.addEventListener('click', click);
  window.addEventListener('codeverse:mute', onWindowMute);
  document.addEventListener('visibilitychange', visibility);
  const unsubMute = gameBridge.onMute(applyMute);

  return {
    step: () => tone(125, 0.035, 0.085),
    terminalBeep: () => {
      tone(660, 0.03, 0.08, 880, 'sine', 0);
    },
    uiSuccess: () => {
      tone(523.25, 0.03, 0.11, 523.25, 'triangle', 0);
      tone(659.25, 0.032, 0.14, 659.25, 'triangle', 0.07);
    },
    uiLevelUp: () => {
      tone(523.25, 0.032, 0.12, 523.25, 'triangle', 0);
      tone(659.25, 0.032, 0.12, 659.25, 'triangle', 0.08);
      tone(783.99, 0.036, 0.22, 1046.5, 'triangle', 0.16);
    },
    impact: (speed: number) => {
      const intensity = Math.min(1, Math.max(0.15, speed / 18));
      tone(110, 0.06 * intensity, 0.16, 36, 'sawtooth');
    },
    updateVehicle: (
      active: boolean,
      speed: number,
      throttle: boolean,
      braking: boolean,
    ) => {
      if (!active || !canPlay() || !context) {
        silenceEngine();
        return;
      }
      ensureEngineNodes();
      if (!engineOsc || !engineGain) return;
      const now = context.currentTime;
      const absSpeed = Math.abs(speed);
      const baseHz = 44 + Math.min(110, absSpeed * 3.1) + (throttle ? 10 : 0);
      const targetVol = braking
        ? 0.012
        : throttle
          ? 0.022 + Math.min(0.018, absSpeed * 0.0008)
          : 0.011 + Math.min(0.01, absSpeed * 0.0004);
      engineOsc.frequency.setTargetAtTime(baseHz, now, 0.06);
      engineGain.gain.setTargetAtTime(targetVol, now, 0.08);
      if (engineFilter) {
        engineFilter.frequency.setTargetAtTime(
          160 + absSpeed * 16 + (throttle ? 80 : 0),
          now,
          0.08,
        );
      }
    },
    dispose() {
      disposed = true;
      unsubMute();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('click', click);
      window.removeEventListener('codeverse:mute', onWindowMute);
      document.removeEventListener('visibilitychange', visibility);
      stopEngineNodes();
      void context?.close().catch(() => {});
    },
  };
}
