const NICE_MULTIPLIERS = [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10] as const;

/** 计算整洁且半档可整除的纵轴上限 */
export function niceAxisCeiling(rawMax: number): number {
  if (!Number.isFinite(rawMax) || rawMax <= 0) return 10;
  const magnitude = 10 ** Math.floor(Math.log10(rawMax));
  for (const factor of NICE_MULTIPLIERS) {
    const candidate = factor * magnitude;
    if (candidate >= rawMax) return Math.round(candidate * 100) / 100;
  }
  return Math.round(10 * magnitude * 100) / 100;
}
