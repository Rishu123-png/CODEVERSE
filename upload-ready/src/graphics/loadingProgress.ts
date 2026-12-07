import { gameBridge } from '../game/gameBridge';

export interface LoadingProgress {
  stage: string;
  completed?: number;
  total?: number;
}
/** Stages and completed bundle counts, never a fabricated whole-game percent. */
export function loadingStage(
  stage: string,
  completed?: number,
  total?: number,
) {
  gameBridge.publishLoading({ stage, completed, total });
}
