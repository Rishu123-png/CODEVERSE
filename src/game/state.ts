import { DEFAULT_PLAYER_IDENTITY, type PlayerIdentity } from './playerIdentity';
import type { DriveProgress } from './driveObjective';
import { SPAWN } from './movement';
export interface GameState {
  playerIdentity: PlayerIdentity;
  x: number;
  z: number;
  speed: number;
  health: number;
  cameraView: string;
  heading: number;
  near: boolean;
  interacting: boolean;
  paused: boolean;
  motion: string;
  driving: boolean;
  interactionMode: 'on-foot' | 'vehicle' | 'seated';
  aimedTarget: string | null;
  nearVehicle: boolean;
  seated: boolean;
  interactionLabel: string | null;
  interactionDisabled: string | null;
  district: string;
  actions: { id: string; label: string; disabled?: string; hint?: string }[];
  selectedAction: string | null;
  objective: DriveProgress;
  availableVehicle: { x: number; z: number; label: string } | null;
}
export const INITIAL_GAME_STATE: GameState = {
  playerIdentity: { ...DEFAULT_PLAYER_IDENTITY },
  ...SPAWN,
  speed: 0,
  health: 100,
  cameraView: 'On foot',
  heading: Math.PI,
  near: false,
  interacting: false,
  paused: false,
  motion: 'Idle',
  driving: false,
  interactionMode: 'on-foot',
  aimedTarget: null,
  nearVehicle: false,
  seated: false,
  interactionLabel: null,
  interactionDisabled: null,
  district: 'Central Plaza',
  actions: [],
  selectedAction: null,
  objective: { stage: 'available', metres: 0 },
  availableVehicle: null,
};

/** Context prompt must not persist through driving merely because the seated player is near its car. */
export function canShowInteraction(game: GameState): boolean {
  return (
    game.health > 0 &&
    !game.paused &&
    !game.interacting &&
    (game.driving
      ? game.actions.length > 0 || game.speed < 0.6
      : game.seated || game.near || game.nearVehicle || !!game.interactionLabel)
  );
}
