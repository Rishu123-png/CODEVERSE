import type { Position2 } from './movement';
import { districtAt, WORLD_PARCELS } from './cityLayout';
export type ResidentState =
  | 'dormant'
  | 'travelling'
  | 'waiting'
  | 'resting'
  | 'seated'
  | 'socializing'
  | 'observing'
  | 'conversing'
  | 'evading';
export interface ResidentContext {
  distance: number;
  moving: boolean;
  seated: boolean;
  social: boolean;
  signal: boolean;
  danger: boolean;
  conversation: boolean;
  playerNear: boolean;
}
/** Priority arbitration, not random animation selection. Navigation/seat/traffic
 * systems supply facts; the winning intention owns locomotion and attention. */
export function residentState(c: ResidentContext): ResidentState {
  if (c.distance > 125) return 'dormant';
  if (c.danger) return 'evading';
  if (c.conversation) return 'conversing';
  if (c.seated) return 'seated';
  if (c.signal) return 'waiting';
  if (c.social) return 'socializing';
  if (c.playerNear && !c.moving) return 'observing';
  return c.moving ? 'travelling' : 'resting';
}
// Freeze the v1 name pools/order: changing their radix requires a world identity migration.
// Versioned, deterministic world identity. Never consume render-frame randomness
// or lease/admission order: despawning a mesh cannot rename its entity.
const givenNames = [
  'Alex',
  'Maya',
  'Robin',
  'Samira',
  'Elliot',
  'Anika',
  'Noor',
  'Theo',
  'Isha',
  'Jamie',
  'Arun',
  'Leah',
  'Mira',
  'Rowan',
  'Ravi',
  'Ada',
  'Nico',
  'Tara',
  'Sana',
  'Leo',
  'Nina',
  'Omar',
  'Zoya',
  'Dara',
];
const familyNames = [
  'Vale',
  'Shah',
  'Reed',
  'Mehta',
  'Brooks',
  'Sen',
  'Hart',
  'Kapoor',
  'Rivera',
  'Das',
  'Chen',
  'Roy',
  'Ellis',
  'Singh',
  'Park',
  'Rao',
  'Silva',
  'Patel',
  'Stone',
  'Sethi',
  'Lane',
  'Verma',
  'Flores',
  'Bose',
  'Wells',
  'Ali',
  'Gray',
  'Iyer',
  'Costa',
  'Suri',
  'Morgan',
  'Nair',
];
const professions = [
  'Teacher',
  'Designer',
  'Shopkeeper',
  'Researcher',
  'Gardener',
  'Engineer',
  'Librarian',
  'Courier',
];
export function residentIdentity(id: number, activity: string) {
  if (!Number.isSafeInteger(id) || id < 0)
    throw new RangeError('NPC identity requires a stable nonnegative integer');
  const family = Math.floor(id / givenNames.length);
  // Additional surname components extend the injective mixed-radix name space
  // instead of wrapping after the pool. Current plan/transit IDs need <=2.
  const parts: string[] = [];
  let remaining = family;
  do {
    parts.push(familyNames[remaining % familyNames.length]);
    remaining = Math.floor(remaining / familyNames.length);
  } while (remaining > 0);
  const seed = Math.imul(id + 1, 2654435761) >>> 0;
  return Object.freeze({
    entityId: `npc:world-v1:${id}`,
    name: `${givenNames[id % givenNames.length]} ${parts.join('-')}`,
    appearanceId: `npc:world-v1:${id}:appearance`,
    profession: professions[id % professions.length],
    dialogueId: `npc:world-v1:${id}:dialogue`,
    behaviourProfile: (['cautious', 'social', 'reserved', 'helpful'] as const)[
      id % 4
    ],
    personality: Object.freeze({
      sociability: (seed & 255) / 255,
      caution: ((seed >>> 8) & 255) / 255,
      patience: ((seed >>> 16) & 255) / 255,
    }),
    role:
      activity === 'commute'
        ? 'Commuter'
        : activity === 'shop'
          ? 'Local shopper'
          : activity === 'park'
            ? 'Park visitor'
            : 'Neighbour',
  });
}
export interface ResidentConversation {
  id: number;
  name: string;
  role: string;
  district: string;
  stage: 'greeting' | 'directions';
  message: string;
  destination?: Position2 & { label: string };
}
/** One explicit session; preserves the actor's existing route/seat/timers.
 * No quest or pretend dialogue AI. Context comes from actual nearby parcels. */
export class ResidentConversations {
  current: ResidentConversation | null = null;
  begin(id: number, activity: string, position: Position2) {
    if (this.current) return false;
    const identity = residentIdentity(id, activity),
      district = districtAt(position.x, position.z);
    this.current = {
      id,
      ...identity,
      district,
      stage: 'greeting',
      message: `Hello. I'm ${identity.name}. Are you finding your way around ${district}?`,
    };
    return true;
  }
  directions(position: Position2) {
    if (!this.current) return;
    const parcel = [...WORLD_PARCELS]
      .filter((p) => p.style !== 'works')
      .sort(
        (a, b) =>
          Math.hypot(a.x - position.x, a.z - position.z) -
          Math.hypot(b.x - position.x, b.z - position.z),
      )[0];
    if (!parcel) return;
    this.current = {
      ...this.current,
      stage: 'directions',
      message: `${parcel.id} is nearby in ${parcel.district}. I can mark the street approach on your map.`,
      destination: {
        x: parcel.x,
        z: parcel.z + parcel.d / 2 + 2,
        label: parcel.id,
      },
    };
  }
  end() {
    this.current = null;
  }
}
