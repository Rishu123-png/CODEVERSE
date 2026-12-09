import { gameBridge } from './gameBridge';
import type { RadioStationId } from './state';

/** Procedural UI, footstep, vehicle powertrain, police siren, weather, and Vice FM radio cues.
 * Context is created only after a gesture, respects mute, and is session-owned. */
export function createGameAudio() {
  let context: AudioContext | undefined;
  let muted = false;
  let disposed = false;

  let engineOsc: OscillatorNode | undefined;
  let engineGain: GainNode | undefined;
  let engineFilter: BiquadFilterNode | undefined;

  let sirenOsc: OscillatorNode | undefined;
  let sirenGain: GainNode | undefined;

  let rainSource: AudioBufferSourceNode | undefined;
  let rainGain: GainNode | undefined;
  let rainFilter: BiquadFilterNode | undefined;

  let radioStation: RadioStationId = 'off';
  let radioTimer: ReturnType<typeof setInterval> | undefined;
  let radioStep = 0;

  try {
    muted = localStorage.getItem('codeverse:muted') === '1';
  } catch {
    /* optional storage */
  }

  const silenceNode = (gain?: GainNode) => {
    if (!context || !gain) return;
    try {
      gain.gain.setTargetAtTime(0.0001, context.currentTime, 0.05);
    } catch {
      /* ignore teardown race */
    }
  };

  const stopEngineNodes = () => {
    try {
      engineOsc?.stop();
    } catch {
      /* ignore */
    }
    engineOsc?.disconnect();
    engineFilter?.disconnect();
    engineGain?.disconnect();
    engineOsc = undefined;
    engineFilter = undefined;
    engineGain = undefined;
  };

  const stopSirenNodes = () => {
    try {
      sirenOsc?.stop();
    } catch {
      /* ignore */
    }
    sirenOsc?.disconnect();
    sirenGain?.disconnect();
    sirenOsc = undefined;
    sirenGain = undefined;
  };

  const stopRainNodes = () => {
    try {
      rainSource?.stop();
    } catch {
      /* ignore */
    }
    rainSource?.disconnect();
    rainFilter?.disconnect();
    rainGain?.disconnect();
    rainSource = undefined;
    rainFilter = undefined;
    rainGain = undefined;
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

  const ensureSirenNodes = () => {
    if (!context || sirenOsc) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, context.currentTime);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start();
    sirenOsc = osc;
    sirenGain = gain;
  };

  const ensureRainNodes = () => {
    if (
      !context ||
      rainSource ||
      typeof context.createBuffer !== 'function' ||
      typeof context.createBufferSource !== 'function'
    ) {
      return;
    }
    const len = context.sampleRate * 2;
    const buffer = context.createBuffer(1, len, context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 1.4;
    }
    const src = context.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    if (typeof context.createBiquadFilter === 'function') {
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1250, context.currentTime);
      src.connect(filter);
      filter.connect(gain);
      rainFilter = filter;
    } else {
      src.connect(gain);
    }
    gain.connect(context.destination);
    src.start();
    rainSource = src;
    rainGain = gain;
  };

  const playRadioTick = () => {
    if (!canPlay() || radioStation === 'off') return;
    const step = radioStep++;
    if (radioStation === 'vice-wave') {
      // 80s Vice Synthwave driving bass + bright arpeggio
      const bassNotes = [110, 110, 146.83, 130.81, 98, 98, 123.47, 130.81];
      const arpNotes = [
        440, 523.25, 659.25, 523.25, 493.88, 587.33, 783.99, 659.25,
      ];
      const bass = bassNotes[Math.floor(step / 2) % bassNotes.length];
      tone(bass, 0.016, 0.22, bass * 0.98, 'sawtooth', 0);
      if (step % 2 === 0) {
        const arp = arpNotes[step % arpNotes.length];
        tone(arp, 0.011, 0.19, arp, 'triangle', 0.02);
      }
      if (step % 4 === 2) {
        tone(180, 0.014, 0.07, 55, 'triangle', 0);
      }
    } else if (radioStation === 'leonida-nights') {
      // Warm atmospheric Vice sunset chillwave chords
      const roots = [130.81, 164.81, 196.0, 146.83];
      const chords = [
        [261.63, 329.63, 392.0, 493.88],
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 349.23],
        [196.0, 246.94, 293.66, 392.0],
      ];
      if (step % 4 === 0) {
        const idx = Math.floor(step / 4) % chords.length;
        tone(roots[idx], 0.013, 0.65, roots[idx], 'sine', 0);
        for (const note of chords[idx]) {
          tone(note, 0.007, 0.68, note, 'triangle', 0.03);
        }
      }
    } else if (radioStation === 'code-lofi') {
      // Mellow lo-fi Rhodes for terminal exploration
      const keys = [
        293.66, 349.23, 440.0, 523.25, 329.63, 392.0, 493.88, 587.33,
      ];
      if (step % 2 === 0) {
        const note = keys[(step / 2) % keys.length];
        tone(note, 0.011, 0.38, note * 0.995, 'sine', 0);
      }
      if (step % 4 === 0) {
        tone(73.42, 0.013, 0.35, 65, 'sine', 0);
      }
    }
  };

  const syncRadioTimer = () => {
    if (radioTimer !== undefined) {
      clearInterval(radioTimer);
      radioTimer = undefined;
    }
    if (radioStation !== 'off' && !disposed) {
      const intervalMs =
        radioStation === 'vice-wave'
          ? 240
          : radioStation === 'leonida-nights'
            ? 320
            : 360;
      radioTimer = setInterval(playRadioTick, intervalMs);
    }
  };

  const click = (e: Event) => {
    if ((e.target as HTMLElement)?.closest?.('button')) {
      tone(540, 0.025, 0.065);
    }
  };

  const applyMute = (nextMuted: boolean) => {
    muted = nextMuted;
    if (muted) {
      silenceNode(engineGain);
      silenceNode(sirenGain);
      silenceNode(rainGain);
      void context?.suspend().catch(() => {});
    }
  };

  const onWindowMute = (e: Event) => {
    applyMute((e as CustomEvent<boolean>).detail);
  };

  const visibility = () => {
    if (document.hidden) {
      silenceNode(engineGain);
      silenceNode(sirenGain);
      silenceNode(rainGain);
      void context?.suspend().catch(() => {});
    }
  };

  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  window.addEventListener('click', click);
  window.addEventListener('codeverse:mute', onWindowMute);
  document.addEventListener('visibilitychange', visibility);
  const unsubMute = gameBridge.onMute(applyMute);

  const sampleCache = new Map<string, AudioBuffer>();
  const sampleLoading = new Set<string>();
  const playSample = (url: string, volume: number, fallback: () => void) => {
    if (!canPlay() || !context) return;
    const cached = sampleCache.get(url);
    if (cached && typeof context.createBufferSource === 'function') {
      const src = context.createBufferSource();
      const gain = context.createGain();
      src.buffer = cached;
      gain.gain.value = volume;
      src.connect(gain);
      gain.connect(context.destination);
      src.start();
      src.onended = () => {
        src.disconnect();
        gain.disconnect();
      };
      return;
    }
    fallback();
    if (
      !sampleLoading.has(url) &&
      typeof fetch === 'function' &&
      typeof context.decodeAudioData === 'function'
    ) {
      sampleLoading.add(url);
      void fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
        .then((buf) => context!.decodeAudioData(buf))
        .then((decoded) => {
          if (!disposed) sampleCache.set(url, decoded);
        })
        .catch(() => {})
        .finally(() => sampleLoading.delete(url));
    }
  };

  let driftCooldown = 0;

  return {
    step: () => tone(125, 0.035, 0.085),
    punch: () =>
      playSample('/assets/leonida/sfx/hit-heavy.mp3', 0.35, () =>
        tone(145, 0.05, 0.11, 55, 'triangle'),
      ),
    kick: () =>
      playSample('/assets/leonida/sfx/kick.mp3', 0.38, () =>
        tone(110, 0.06, 0.14, 38, 'sawtooth'),
      ),
    criticalHit: () =>
      playSample('/assets/leonida/sfx/critical-hit.mp3', 0.42, () =>
        tone(220, 0.065, 0.18, 48, 'square'),
      ),
    hurt: () =>
      playSample('/assets/leonida/sfx/hurt-male.mp3', 0.34, () =>
        tone(190, 0.05, 0.16, 95, 'sawtooth'),
      ),
    door: () =>
      playSample('/assets/leonida/sfx/door-open.mp3', 0.32, () =>
        tone(260, 0.03, 0.12, 340, 'sine'),
      ),
    alarm: () => {
      tone(780, 0.04, 0.14, 520, 'square', 0);
      tone(780, 0.04, 0.14, 520, 'square', 0.22);
    },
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
    thunder: () => {
      tone(72, 0.06, 0.9, 28, 'sawtooth', 0.08);
    },
    impact: (speed: number) => {
      const intensity = Math.min(1, Math.max(0.15, speed / 18));
      tone(110, 0.06 * intensity, 0.16, 36, 'sawtooth');
    },
    horn: () => {
      tone(392, 0.028, 0.18, 388, 'sawtooth', 0);
      tone(493.88, 0.024, 0.18, 490, 'sawtooth', 0);
    },
    setRadio(station: RadioStationId) {
      radioStation = station;
      radioStep = 0;
      syncRadioTimer();
      if (station !== 'off') tone(880, 0.02, 0.06, 660, 'sine');
    },
    updateWeather(rainIntensity: number) {
      if (!canPlay() || !context || rainIntensity <= 0.05) {
        silenceNode(rainGain);
        return;
      }
      ensureRainNodes();
      if (!rainGain) return;
      rainGain.gain.setTargetAtTime(
        Math.min(0.03, rainIntensity * 0.028),
        context.currentTime,
        0.2,
      );
    },
    updateSiren(active: boolean, nearestPoliceDist: number, time: number) {
      if (!active || !canPlay() || !context || nearestPoliceDist > 85) {
        silenceNode(sirenGain);
        return;
      }
      ensureSirenNodes();
      if (!sirenOsc || !sirenGain) return;
      const now = context.currentTime;
      const proximity = Math.max(0.08, 1 - nearestPoliceDist / 85);
      const wail = 640 + Math.sin(time * 5.2) * 230;
      sirenOsc.frequency.setTargetAtTime(wail, now, 0.04);
      sirenGain.gain.setTargetAtTime(0.018 * proximity, now, 0.08);
    },
    updateVehicle: (
      active: boolean,
      speed: number,
      throttle: boolean,
      braking: boolean,
      boosting = false,
      drifting = false,
    ) => {
      if (!active || !canPlay() || !context) {
        silenceNode(engineGain);
        return;
      }
      ensureEngineNodes();
      if (!engineOsc || !engineGain) return;
      const now = context.currentTime;
      const absSpeed = Math.abs(speed);
      const baseHz =
        44 +
        Math.min(125, absSpeed * 3.1) +
        (throttle ? 12 : 0) +
        (boosting ? 28 : 0);
      const targetVol = braking
        ? 0.012
        : throttle
          ? (boosting ? 0.028 : 0.022) + Math.min(0.018, absSpeed * 0.0008)
          : 0.011 + Math.min(0.01, absSpeed * 0.0004);
      engineOsc.frequency.setTargetAtTime(baseHz, now, 0.06);
      engineGain.gain.setTargetAtTime(targetVol, now, 0.08);
      if (engineFilter) {
        engineFilter.frequency.setTargetAtTime(
          160 + absSpeed * 16 + (throttle ? 80 : 0) + (boosting ? 260 : 0),
          now,
          0.08,
        );
      }
      if (drifting && driftCooldown <= 0) {
        driftCooldown = 0.22;
        tone(940, 0.014, 0.14, 720, 'triangle');
      }
      driftCooldown = Math.max(0, driftCooldown - 0.016);
    },
    dispose() {
      disposed = true;
      if (radioTimer !== undefined) {
        clearInterval(radioTimer);
        radioTimer = undefined;
      }
      unsubMute();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('click', click);
      window.removeEventListener('codeverse:mute', onWindowMute);
      document.removeEventListener('visibilitychange', visibility);
      stopEngineNodes();
      stopSirenNodes();
      stopRainNodes();
      void context?.close().catch(() => {});
    },
  };
}
