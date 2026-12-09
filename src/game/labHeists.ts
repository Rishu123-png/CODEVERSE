import type { CodingChallenge } from './codingChallenges';
import type { GuardRole } from './combatSystem';
import type { Position2 } from './movement';

export type LabKind = 'secret-lab' | 'army-lab';

export interface LabFacility {
  id: string;
  name: string;
  kind: LabKind;
  x: number;
  z: number;
  terminalPos: Position2;
  wantedStarsOnBreach: number;
  rewardCash: number;
  guards: { id: string; role: GuardRole; x: number; z: number; hp: number }[];
  challenge: CodingChallenge;
}

export const CODEVERSE_HQ_POS = { x: 65, z: 4.5 } as const;
export const PLAZA_ACADEMY_PORTAL = { x: -14, z: 12.5 } as const;

export const LAB_FACILITIES: readonly LabFacility[] = [
  {
    id: 'lab-meridian',
    name: 'Meridian Secret Bio-Lab',
    kind: 'secret-lab',
    x: 62,
    z: -48,
    terminalPos: { x: 62, z: -48 },
    wantedStarsOnBreach: 2,
    rewardCash: 800,
    guards: [
      { id: 'guard-meridian-1', role: 'lab-guard', x: 58, z: -46, hp: 70 },
      { id: 'guard-meridian-2', role: 'lab-guard', x: 66, z: -46, hp: 70 },
    ],
    challenge: {
      id: 'hack-lab-meridian',
      title: 'Breach Meridian Door Lock',
      district: 'Meridian Campus',
      landmark: 'Meridian Secret Bio-Lab',
      difficulty: 'Beginner',
      xp: 240,
      x: 62,
      z: -48,
      yaw: 0,
      prompt:
        'Hack the Meridian Secret Lab gate! Return true if the security clearance level is at least 2 AND the system is not locked.',
      hint: 'Return level >= 2 && !locked.',
      functionName: 'unlockLabDoor',
      starterCode: `function unlockLabDoor(level, locked) {
  // Return true if level >= 2 and locked is false
  return false;
}`,
      tests: [
        { label: 'Valid keycard', args: [3, false], expected: true },
        { label: 'Too low clearance', args: [1, false], expected: false },
        { label: 'Lockdown active', args: [4, true], expected: false },
      ],
    },
  },
  {
    id: 'lab-photon',
    name: 'Photon Quantum Secret Lab',
    kind: 'secret-lab',
    x: 137,
    z: 10,
    terminalPos: { x: 137, z: 10 },
    wantedStarsOnBreach: 3,
    rewardCash: 1150,
    guards: [
      { id: 'guard-photon-1', role: 'lab-guard', x: 133, z: 12, hp: 85 },
      { id: 'guard-photon-2', role: 'lab-guard', x: 141, z: 12, hp: 85 },
    ],
    challenge: {
      id: 'hack-lab-photon',
      title: 'Bypass Photon Laser Relay',
      district: 'Meridian Campus',
      landmark: 'Photon Quantum Secret Lab',
      difficulty: 'Intermediate',
      xp: 320,
      x: 137,
      z: 10,
      yaw: 0,
      prompt:
        'Disable Photon Lab lasers by returning the highest frequency value from an array of frequencies.',
      hint: 'Return Math.max(...freqs) or loop through the array tracking the max.',
      functionName: 'peakFrequency',
      starterCode: `function peakFrequency(freqs) {
  // Return the largest number in freqs (or 0 if empty)
  return 0;
}`,
      tests: [
        { label: 'Laser sweep', args: [[12, 48, 29, 64, 15]], expected: 64 },
        { label: 'Single beam', args: [[9]], expected: 9 },
        { label: 'Empty array', args: [[]], expected: 0 },
      ],
    },
  },
  {
    id: 'lab-army-omega',
    name: 'Fort Leonida Army Lab',
    kind: 'army-lab',
    x: -101,
    z: -144,
    terminalPos: { x: -101, z: -136 },
    wantedStarsOnBreach: 4,
    rewardCash: 2800,
    guards: [
      { id: 'guard-army-1', role: 'army-heavy', x: -105, z: -135, hp: 110 },
      { id: 'guard-army-2', role: 'army-heavy', x: -97, z: -135, hp: 110 },
      { id: 'guard-army-3', role: 'army-heavy', x: -101, z: -130, hp: 120 },
    ],
    challenge: {
      id: 'hack-lab-army',
      title: 'Army Mainframe APC Override',
      district: 'Northgate Centre',
      landmark: 'Fort Leonida Army Lab',
      difficulty: 'Systems',
      xp: 600,
      x: -101,
      z: -136,
      yaw: 0,
      prompt:
        'Crack the Army Lab mainframe! Given an array of numeric firewall PIN tokens, return only the even tokens multiplied by 2.',
      hint: 'Use .filter(n => n % 2 === 0).map(n => n * 2).',
      functionName: 'crackArmyCore',
      starterCode: `function crackArmyCore(tokens) {
  // Keep even numbers (n % 2 === 0) and double them
  return [];
}`,
      tests: [
        { label: 'Mixed tokens', args: [[3, 4, 7, 10]], expected: [8, 20] },
        { label: 'No even keys', args: [[1, 5, 9]], expected: [] },
      ],
    },
  },
];

export const RADAR_JAMMERS: readonly {
  id: string;
  x: number;
  z: number;
  challenge: CodingChallenge;
}[] = [
  {
    id: 'jammer-plaza',
    x: -24,
    z: 24,
    challenge: {
      id: 'jam-police-radar-1',
      title: 'Scramble Police Dispatch Radar',
      district: 'Central Plaza',
      landmark: 'Plaza Relay Box',
      difficulty: 'Beginner',
      xp: 180,
      x: -24,
      z: 24,
      yaw: 0,
      prompt:
        'Jam police cruisers! Return the count of positive signal pulses (> 0) to overload dispatch.',
      hint: 'Loop or filter `pulses` for `p > 0` and return `.length`.',
      functionName: 'scramblePulseCount',
      starterCode: `function scramblePulseCount(pulses) {
  // Count how many numbers in pulses are > 0
  return 0;
}`,
      tests: [
        { label: 'Active burst', args: [[4, -1, 9, 0, 2]], expected: 3 },
        { label: 'Dead signal', args: [[-5, 0]], expected: 0 },
      ],
    },
  },
];
