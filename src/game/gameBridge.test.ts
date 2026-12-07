import { describe, expect, it, vi } from 'vitest';
import { GameBridge } from './gameBridge';
import { INITIAL_GAME_STATE } from './state';

describe('typed React-Babylon game bridge', () => {
  it('delivers typed state and commands without DOM event serialization', () => {
    const bridge = new GameBridge();
    const seenStates: string[] = [];
    const seenCommands: string[] = [];

    const offState = bridge.onState((s) => seenStates.push(s.district));
    const offCmd = bridge.onCommand((c) => seenCommands.push(c.type));

    bridge.publishState({ ...INITIAL_GAME_STATE, district: 'Meridian Campus' });
    bridge.sendCommand({ type: 'action', id: 'terminal-plaza-bootstrap' });
    bridge.sendCommand({ type: 'resume' });

    expect(seenStates).toEqual(['Meridian Campus']);
    expect(seenCommands).toEqual(['action', 'resume']);

    offState();
    offCmd();
    bridge.publishState({ ...INITIAL_GAME_STATE, district: 'River Gardens' });
    expect(seenStates).toEqual(['Meridian Campus']);
  });

  it('relays legacy window CustomEvents for external test runners and cleans up', () => {
    const bridge = new GameBridge();
    const target = new EventTarget();
    const received = vi.fn();
    bridge.onCommand(received);

    const detach = bridge.installWindowCommandRelay(target);
    target.dispatchEvent(
      new CustomEvent('codeverse:action', { detail: 'vehicle-0' }),
    );
    target.dispatchEvent(new Event('codeverse:resume'));

    expect(received).toHaveBeenNthCalledWith(1, {
      type: 'action',
      id: 'vehicle-0',
    });
    expect(received).toHaveBeenNthCalledWith(2, { type: 'resume' });

    detach();
    target.dispatchEvent(new Event('codeverse:reset'));
    expect(received).toHaveBeenCalledTimes(2);
  });
});
