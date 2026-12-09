import { DEFAULT_PLAYER_IDENTITY, type PlayerIdentity } from './playerIdentity';
import type { DriveProgress } from './driveObjective';
import { SPAWN } from './movement';
import { formatClock, dayPhaseLabel, INITIAL_GAME_HOUR } from './dayCycle';
import type { WantedSnapshot } from './wantedSystem';
import type {
  QualityPreset,
  ResolvedQualityTier,
} from '../graphics/graphicsSettings';
import type { WeatherState } from './weatherSystem';
import type { AcademySaveState } from './beginnerAcademy';
import type { ActiveRaceState, ProtagonistId } from './leonidaEvents';
import type { PoliceRadarBlip } from './life/policePursuit';

export type NeonThemeId = 'cyan' | 'coral' | 'violet' | 'gold' | 'emerald';

export const NEON_THEMES: readonly {
  id: NeonThemeId;
  label: string;
  hex: string;
}[] = [
  { id: 'cyan', label: 'Vice Cyan', hex: '#00e5ff' },
  { id: 'coral', label: 'Sunset Coral', hex: '#ff4f9a' },
  { id: 'violet', label: 'Midnight Violet', hex: '#a955ff' },
  { id: 'gold', label: 'Leonida Gold', hex: '#ffbe3b' },
  { id: 'emerald', label: 'Key Lime', hex: '#3cf2a6' },
];

export type RadioStationId =
  'off' | 'vice-wave' | 'leonida-nights' | 'code-lofi';

export const RADIO_STATIONS: readonly {
  id: RadioStationId;
  label: string;
  freq: string;
}[] = [
  { id: 'off', label: 'Radio Off', freq: '—' },
  { id: 'vice-wave', label: 'VICE WAVE', freq: '104.5 FM' },
  { id: 'leonida-nights', label: 'LEONIDA NIGHTS', freq: '98.8 FM' },
  { id: 'code-lofi', label: 'CODE LO-FI', freq: '88.3 FM' },
];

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
  wanted: WantedSnapshot;
  weather: WeatherState;
  hour: number;
  timeLabel: string;
  dayPhase: string;
  nitro: number;
  boosting: boolean;
  drifting: boolean;
  headlights: boolean;
  radioStation: RadioStationId;
  gear: string;
  impactFlash: number;
  fps: number;
  qualityPreset: QualityPreset;
  qualityTier: ResolvedQualityTier;
  neonTheme: NeonThemeId;
  vehicleHealth: number;
  cash: number;
  protagonistId: ProtagonistId;
  protagonistName: string;
  activeRace: ActiveRaceState | null;
  stuntsCompleted: number;
  racesWon: number;
  policeBlips: PoliceRadarBlip[];
  stamina: number;
  academyOpen: boolean;
  academy: AcademySaveState;
  labsHacked: string[];
  alarmActive: boolean;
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
  wanted: {
    stars: 0,
    heat: 0,
    evading: false,
    cooldownSeconds: 0,
    evidence: [],
    bustedCount: 0,
    escapedCount: 0,
  },
  weather: {
    kind: 'clear',
    label: 'Clear Skies',
    rainIntensity: 0,
    wetness: 0,
    roadGrip: 1,
    fogDensity: 0.0011,
    lightningFlash: 0,
    windStrength: 0.15,
  },
  hour: INITIAL_GAME_HOUR,
  timeLabel: formatClock(INITIAL_GAME_HOUR),
  dayPhase: dayPhaseLabel(INITIAL_GAME_HOUR),
  nitro: 100,
  boosting: false,
  drifting: false,
  headlights: true,
  radioStation: 'off',
  gear: 'N',
  impactFlash: 0,
  fps: 60,
  qualityPreset: 'auto',
  qualityTier: 'balanced',
  neonTheme: 'cyan',
  vehicleHealth: 100,
  cash: 500,
  protagonistId: 'alex',
  protagonistName: 'Alex',
  activeRace: null,
  stuntsCompleted: 0,
  racesWon: 0,
  policeBlips: [],
  stamina: 100,
  academyOpen: false,
  academy: { completedLessons: [], upgrades: [] },
  labsHacked: [],
  alarmActive: false,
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
