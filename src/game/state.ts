import { SPAWN } from './movement';
export interface GameState {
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
  nearVehicle: boolean;
  seated: boolean;
  interactionLabel: string | null;
  interactionDisabled: string | null;
  district: string;
}
export const INITIAL_GAME_STATE: GameState = {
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
  nearVehicle: false,
  seated: false,
  interactionLabel: null,
  interactionDisabled: null,
  district: 'Central Plaza',
};

/** Context prompt must not persist through driving merely because the seated player is near its car. */
export function canShowInteraction(game: GameState): boolean {
  return (
    game.health > 0 &&
    !game.paused &&
    !game.interacting &&
    (game.driving
      ? game.speed < 0.6
      : game.near || game.nearVehicle || !!game.interactionLabel)
  );
}
