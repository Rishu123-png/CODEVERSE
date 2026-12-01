/** Optional storage must never place invalid numbers in renderer/UI settings. */
export function exposureSetting(raw: unknown) {
  if (
    raw === null ||
    raw === '' ||
    (typeof raw !== 'string' && typeof raw !== 'number')
  )
    return 1.05;
  const value = Number(raw);
  return Number.isFinite(value) ? Math.max(0.75, Math.min(1.3, value)) : 1.05;
}
