import { expect, it, vi } from 'vitest';
import { createGameAudio } from './gameAudio';
it('creates audio only on a user gesture, obeys mute, and removes session listeners on shutdown', () => {
  const win = new EventTarget(),
    doc = Object.assign(new EventTarget(), { hidden: false });
  let created = 0,
    tones = 0,
    closed = 0;
  class Context {
    state = 'running';
    currentTime = 0;
    destination = {};
    constructor() {
      created++;
    }
    resume() {
      this.state = 'running';
      return Promise.resolve();
    }
    suspend() {
      this.state = 'suspended';
      return Promise.resolve();
    }
    close() {
      closed++;
      return Promise.resolve();
    }
    createOscillator() {
      tones++;
      return {
        type: '',
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        disconnect() {},
        start() {},
        stop() {},
        onended: null,
      };
    }
    createGain() {
      return {
        gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        disconnect() {},
      };
    }
  }
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('AudioContext', Context);
  vi.stubGlobal('localStorage', { getItem: () => null });
  try {
    const audio = createGameAudio();
    audio.step();
    expect(created).toBe(0);
    win.dispatchEvent(new Event('pointerdown'));
    audio.step();
    expect(created).toBe(1);
    expect(tones).toBe(1);
    win.dispatchEvent(new CustomEvent('codeverse:mute', { detail: true }));
    audio.step();
    expect(tones).toBe(1);
    audio.dispose();
    win.dispatchEvent(new Event('pointerdown'));
    expect(created).toBe(1);
    expect(closed).toBe(1);
  } finally {
    vi.unstubAllGlobals();
  }
});
