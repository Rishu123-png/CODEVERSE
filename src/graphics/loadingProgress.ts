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
  if (
    typeof window !== 'undefined' &&
    typeof window.dispatchEvent === 'function'
  )
    window.dispatchEvent(
      new CustomEvent<LoadingProgress>('codeverse:loading', {
        detail: { stage, completed, total },
      }),
    );
}
