export type AcademyLessonId =
  | 'academy-variables'
  | 'academy-if-else'
  | 'academy-loops'
  | 'academy-functions';

export type GarageUpgradeId = 'turbo-nitro' | 'armored-hull' | 'vice-apc-spawn';

export interface AcademyLesson {
  id: AcademyLessonId;
  podNumber: string;
  title: string;
  concept: string;
  analogy: string;
  rewardCash: number;
  prompt: string;
  codeTemplateBefore: string;
  codeTemplateAfter: string;
  chips: { label: string; snippet: string }[];
  expectedSnippet: string;
  starterCode: string;
  verify: (fn: (...args: unknown[]) => unknown) => {
    passed: boolean;
    trace: string;
  };
  functionName: string;
}

export interface GarageUpgrade {
  id: GarageUpgradeId;
  title: string;
  description: string;
  cost: number;
}

export const GARAGE_UPGRADES: readonly GarageUpgrade[] = [
  {
    id: 'turbo-nitro',
    title: 'Twin-Stage Nitro Tank',
    description: 'Recharges nitro faster and extends highway boost duration.',
    cost: 200,
  },
  {
    id: 'armored-hull',
    title: 'Reinforced Street Armor',
    description: 'Cuts collision and guard/patrol impact damage by 35%.',
    cost: 350,
  },
  {
    id: 'vice-apc-spawn',
    title: 'Armored APC 8x8 Access',
    description:
      'Deploy the stolen 8x8 Armored Personnel Carrier right outside HQ (free if you heist the Army Lab).',
    cost: 1200,
  },
];

export const ACADEMY_LESSONS: readonly AcademyLesson[] = [
  {
    id: 'academy-variables',
    podNumber: '01',
    title: 'Variables: Labeled Memory Boxes',
    concept: 'A variable stores a number, word, or flag under a clean name.',
    analogy:
      'Think of `let speed = 180` like sticking a speed label on your car dashboard.',
    rewardCash: 200,
    functionName: 'setBoostPower',
    prompt:
      'Pick the right line so `boost` doubles `baseSpeed` (`baseSpeed * 2`) and returns it.',
    codeTemplateBefore: 'function setBoostPower(baseSpeed) {\n  let boost = ',
    codeTemplateAfter: ';\n  return boost;\n}',
    chips: [
      { label: 'baseSpeed * 2', snippet: 'baseSpeed * 2' },
      { label: 'baseSpeed + 0', snippet: 'baseSpeed + 0' },
      { label: '0', snippet: '0' },
    ],
    expectedSnippet: 'baseSpeed * 2',
    starterCode: `function setBoostPower(baseSpeed) {
  let boost = baseSpeed * 2;
  return boost;
}`,
    verify(fn) {
      const a = fn(40);
      const b = fn(75);
      return {
        passed: a === 80 && b === 150,
        trace: `setBoostPower(40) -> ${String(a)} (expected 80) | setBoostPower(75) -> ${String(b)}`,
      };
    },
  },
  {
    id: 'academy-if-else',
    podNumber: '02',
    title: 'If / Else: Security Decisions',
    concept:
      '`if (condition)` runs one action when true, and `else` handles the fallback.',
    analogy:
      'Just like a Secret Lab door: IF you hold the keycard, unlock it; ELSE trigger alarms!',
    rewardCash: 250,
    functionName: 'checkSecurityGate',
    prompt:
      'Return `"OPEN"` when `hasKeycard` is true, otherwise return `"ALARM"`.',
    codeTemplateBefore: 'function checkSecurityGate(hasKeycard) {\n  if (',
    codeTemplateAfter:
      ') {\n    return "OPEN";\n  } else {\n    return "ALARM";\n  }\n}',
    chips: [
      { label: 'hasKeycard === true', snippet: 'hasKeycard === true' },
      { label: 'false', snippet: 'false' },
      { label: '1 > 9', snippet: '1 > 9' },
    ],
    expectedSnippet: 'hasKeycard === true',
    starterCode: `function checkSecurityGate(hasKeycard) {
  if (hasKeycard === true) {
    return "OPEN";
  } else {
    return "ALARM";
  }
}`,
    verify(fn) {
      const a = fn(true);
      const b = fn(false);
      return {
        passed: a === 'OPEN' && b === 'ALARM',
        trace: `keycard(true) -> "${String(a)}" | keycard(false) -> "${String(b)}"`,
      };
    },
  },
  {
    id: 'academy-loops',
    podNumber: '03',
    title: 'Loops: Scanning Lists',
    concept:
      'A `for...of` loop inspects every item in an array automatically without copy-pasting.',
    analogy:
      'Count all cash chips dropped in a vault crate, no matter whether there are 3 or 300.',
    rewardCash: 350,
    functionName: 'sumVaultLoot',
    prompt:
      'Add every chip value inside `chips` into `total` using `total += chip`.',
    codeTemplateBefore:
      'function sumVaultLoot(chips) {\n  let total = 0;\n  for (const chip of chips) {\n    ',
    codeTemplateAfter: '\n  }\n  return total;\n}',
    chips: [
      { label: 'total += chip;', snippet: 'total += chip;' },
      { label: 'total = 0;', snippet: 'total = 0;' },
      { label: 'break;', snippet: 'break;' },
    ],
    expectedSnippet: 'total += chip;',
    starterCode: `function sumVaultLoot(chips) {
  let total = 0;
  for (const chip of chips) {
    total += chip;
  }
  return total;
}`,
    verify(fn) {
      const a = fn([100, 250, 150]);
      const b = fn([]);
      return {
        passed: a === 500 && b === 0,
        trace: `[100, 250, 150] -> $${String(a)} | [] -> $${String(b)}`,
      };
    },
  },
  {
    id: 'academy-functions',
    podNumber: '04',
    title: 'Functions: Jammer Tool',
    concept:
      'Functions wrap reusable logic into one named gadget you can fire anytime.',
    analogy:
      'Your Street Radar Jammer filters out weak noise (`<= 0`) and counts valid patrol frequencies!',
    rewardCash: 450,
    functionName: 'countActiveSignals',
    prompt:
      'Complete the condition `signal > 0` so only active positive frequencies are counted.',
    codeTemplateBefore:
      'function countActiveSignals(signals) {\n  let hits = 0;\n  for (const signal of signals) {\n    if (',
    codeTemplateAfter: ') hits++;\n  }\n  return hits;\n}',
    chips: [
      { label: 'signal > 0', snippet: 'signal > 0' },
      { label: 'signal < 0', snippet: 'signal < 0' },
      { label: 'signal === 999', snippet: 'signal === 999' },
    ],
    expectedSnippet: 'signal > 0',
    starterCode: `function countActiveSignals(signals) {
  let hits = 0;
  for (const signal of signals) {
    if (signal > 0) hits++;
  }
  return hits;
}`,
    verify(fn) {
      const a = fn([5, -2, 8, 0, 3]);
      const b = fn([-1, 0]);
      return {
        passed: a === 3 && b === 0,
        trace: `[5, -2, 8, 0, 3] -> ${String(a)} signals | [-1, 0] -> ${String(b)}`,
      };
    },
  },
];

export function evaluateAcademySnippet(
  lesson: AcademyLesson,
  code: string,
): { passed: boolean; trace: string } {
  try {
    const factory = new Function(
      `${code}\nreturn typeof ${lesson.functionName} === 'function' ? ${lesson.functionName} : null;`,
    );
    const fn = factory() as ((...args: unknown[]) => unknown) | null;
    if (!fn) {
      return {
        passed: false,
        trace: `Function \`${lesson.functionName}\` was not defined.`,
      };
    }
    return lesson.verify(fn);
  } catch (err) {
    return {
      passed: false,
      trace: err instanceof Error ? err.message : 'Syntax error in snippet',
    };
  }
}

export const ACADEMY_SAVE_KEY = 'codeverse:academy:v1';

export interface AcademySaveState {
  completedLessons: AcademyLessonId[];
  upgrades: GarageUpgradeId[];
}

export function loadAcademyState(): AcademySaveState {
  try {
    const raw = localStorage.getItem(ACADEMY_SAVE_KEY);
    if (!raw) return { completedLessons: [], upgrades: [] };
    const parsed = JSON.parse(raw) as Partial<AcademySaveState>;
    return {
      completedLessons: Array.isArray(parsed.completedLessons)
        ? parsed.completedLessons
        : [],
      upgrades: Array.isArray(parsed.upgrades) ? parsed.upgrades : [],
    };
  } catch {
    return { completedLessons: [], upgrades: [] };
  }
}

export function saveAcademyState(state: AcademySaveState) {
  try {
    localStorage.setItem(ACADEMY_SAVE_KEY, JSON.stringify(state));
  } catch {
    /* optional storage */
  }
}
