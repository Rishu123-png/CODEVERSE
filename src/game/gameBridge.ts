import type { LoadingProgress } from '../graphics/loadingProgress';
import type { CodingChallenge } from './codingChallenges';
import type { Position2 } from './movement';
import type { ProgressionSnapshot } from './progression';
import type { ResidentConversation } from './residentMind';
import { INITIAL_GAME_STATE, type GameState } from './state';

export type OpeningPhase = 'intro' | 'menu' | 'playing' | 'exit';

export interface GameToast {
  id: number;
  title: string;
  detail: string;
  xp?: number;
}

import type { QualityPreset } from '../graphics/graphicsSettings';

export type BridgeCommand =
  | { type: 'action'; id?: string }
  | { type: 'conversation-action'; action: string }
  | { type: 'objective-start' }
  | { type: 'opening'; phase: OpeningPhase }
  | { type: 'overlay'; open: boolean }
  | { type: 'exposure'; value: number }
  | { type: 'quality'; preset: QualityPreset }
  | { type: 'mute'; muted: boolean }
  | { type: 'resume' }
  | { type: 'reset' }
  | { type: 'dismiss' }
  | { type: 'player-identity' }
  | { type: 'terminal-close' }
  | { type: 'terminal-complete'; challengeId: string; code: string }
  | { type: 'terminal-draft'; challengeId: string; code: string }
  | { type: 'cycle-weather' }
  | { type: 'cycle-time' }
  | { type: 'toggle-headlights' }
  | { type: 'cycle-radio' }
  | { type: 'cycle-neon' }
  | { type: 'repair-vehicle' }
  | { type: 'swap-protagonist' }
  | { type: 'start-race'; raceId?: string }
  | { type: 'cancel-race' }
  | { type: 'honk-horn' }
  | { type: 'open-academy' }
  | { type: 'close-academy' }
  | { type: 'focus-academy-pod'; index: number }
  | { type: 'academy-complete'; lessonId: string; reward: number }
  | { type: 'buy-upgrade'; upgradeId: string; cost: number }
  | { type: 'spawn-apc' }
  | { type: 'combat-punch' }
  | { type: 'combat-kick' }
  | { type: 'combat-dodge' };

type Listener<T> = (value: T) => void;

export class GameBridge {
  private stateListeners = new Set<Listener<GameState>>();
  private loadingListeners = new Set<Listener<LoadingProgress>>();
  private conversationListeners = new Set<
    Listener<ResidentConversation | null>
  >();
  private waypointListeners = new Set<Listener<Position2>>();
  private progressionListeners = new Set<Listener<ProgressionSnapshot>>();
  private terminalListeners = new Set<Listener<CodingChallenge | null>>();
  private toastListeners = new Set<Listener<GameToast | null>>();
  private commandListeners = new Set<Listener<BridgeCommand>>();
  private muteListeners = new Set<Listener<boolean>>();

  private latestState: GameState = { ...INITIAL_GAME_STATE };
  private latestProgression: ProgressionSnapshot | null = null;
  private latestTerminal: CodingChallenge | null = null;
  private toastSeq = 0;

  getState(): GameState {
    return this.latestState;
  }

  getProgression(): ProgressionSnapshot | null {
    return this.latestProgression;
  }

  getTerminal(): CodingChallenge | null {
    return this.latestTerminal;
  }

  publishState(state: GameState) {
    const snapshot = { ...state };
    this.latestState = snapshot;
    for (const fn of this.stateListeners) fn(snapshot);
    // External E2E verification inspects `codeverse:state` directly.
    if (
      typeof window !== 'undefined' &&
      typeof window.dispatchEvent === 'function'
    ) {
      window.dispatchEvent(
        new CustomEvent<GameState>('codeverse:state', { detail: snapshot }),
      );
    }
  }

  publishLoading(progress: LoadingProgress) {
    for (const fn of this.loadingListeners) fn(progress);
  }

  publishConversation(conversation: ResidentConversation | null) {
    for (const fn of this.conversationListeners) fn(conversation);
  }

  publishWaypoint(point: Position2) {
    for (const fn of this.waypointListeners) fn(point);
  }

  publishProgression(snapshot: ProgressionSnapshot) {
    this.latestProgression = snapshot;
    for (const fn of this.progressionListeners) fn(snapshot);
  }

  publishTerminal(challenge: CodingChallenge | null) {
    this.latestTerminal = challenge;
    for (const fn of this.terminalListeners) fn(challenge);
  }

  publishToast(title: string, detail: string, xp?: number) {
    const toast: GameToast = { id: ++this.toastSeq, title, detail, xp };
    for (const fn of this.toastListeners) fn(toast);
  }

  clearToast() {
    for (const fn of this.toastListeners) fn(null);
  }

  sendCommand(command: BridgeCommand) {
    if (command.type === 'mute') {
      for (const fn of this.muteListeners) fn(command.muted);
    }
    for (const fn of this.commandListeners) fn(command);
  }

  onState(fn: Listener<GameState>): () => void {
    this.stateListeners.add(fn);
    return () => this.stateListeners.delete(fn);
  }

  onLoading(fn: Listener<LoadingProgress>): () => void {
    this.loadingListeners.add(fn);
    return () => this.loadingListeners.delete(fn);
  }

  onConversation(fn: Listener<ResidentConversation | null>): () => void {
    this.conversationListeners.add(fn);
    return () => this.conversationListeners.delete(fn);
  }

  onWaypoint(fn: Listener<Position2>): () => void {
    this.waypointListeners.add(fn);
    return () => this.waypointListeners.delete(fn);
  }

  onProgression(fn: Listener<ProgressionSnapshot>): () => void {
    this.progressionListeners.add(fn);
    if (this.latestProgression) fn(this.latestProgression);
    return () => this.progressionListeners.delete(fn);
  }

  onTerminal(fn: Listener<CodingChallenge | null>): () => void {
    this.terminalListeners.add(fn);
    return () => this.terminalListeners.delete(fn);
  }

  onToast(fn: Listener<GameToast | null>): () => void {
    this.toastListeners.add(fn);
    return () => this.toastListeners.delete(fn);
  }

  onCommand(fn: Listener<BridgeCommand>): () => void {
    this.commandListeners.add(fn);
    return () => this.commandListeners.delete(fn);
  }

  onMute(fn: Listener<boolean>): () => void {
    this.muteListeners.add(fn);
    return () => this.muteListeners.delete(fn);
  }

  /** Relays legacy `window` custom events (e.g. from E2E tests) into the typed bridge. */
  installWindowCommandRelay(target: EventTarget): () => void {
    const bindings: Array<[string, EventListener]> = [
      [
        'codeverse:action',
        (e: Event) =>
          this.sendCommand({
            type: 'action',
            id: (e as CustomEvent<string>).detail,
          }),
      ],
      [
        'codeverse:conversation-action',
        (e: Event) =>
          this.sendCommand({
            type: 'conversation-action',
            action: (e as CustomEvent<string>).detail,
          }),
      ],
      [
        'codeverse:objective-start',
        () => this.sendCommand({ type: 'objective-start' }),
      ],
      [
        'codeverse:opening',
        (e: Event) =>
          this.sendCommand({
            type: 'opening',
            phase: (e as CustomEvent<OpeningPhase>).detail,
          }),
      ],
      [
        'codeverse:overlay',
        (e: Event) =>
          this.sendCommand({
            type: 'overlay',
            open: (e as CustomEvent<boolean>).detail,
          }),
      ],
      [
        'codeverse:exposure',
        (e: Event) =>
          this.sendCommand({
            type: 'exposure',
            value: (e as CustomEvent<number>).detail,
          }),
      ],
      ['codeverse:resume', () => this.sendCommand({ type: 'resume' })],
      ['codeverse:reset', () => this.sendCommand({ type: 'reset' })],
      ['codeverse:dismiss', () => this.sendCommand({ type: 'dismiss' })],
      [
        'codeverse:player-identity',
        () => this.sendCommand({ type: 'player-identity' }),
      ],
    ];
    for (const [name, fn] of bindings) target.addEventListener(name, fn);
    return () => {
      for (const [name, fn] of bindings) target.removeEventListener(name, fn);
    };
  }
}

export const gameBridge = new GameBridge();
