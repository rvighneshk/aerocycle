/**
 * Small LaTeX formatting helpers shared by the solver.
 * Output strings are KaTeX-compatible (no packages beyond core KaTeX).
 */

/** Format to `n` significant figures without scientific notation (for typical engineering magnitudes). */
export function sig(x: number, n = 5): string {
  if (!Number.isFinite(x)) return '\\text{NaN}';
  if (x === 0) return '0';
  const mag = Math.floor(Math.log10(Math.abs(x)));
  const decimals = Math.min(Math.max(n - 1 - mag, 0), 8);
  return x.toFixed(decimals);
}

/** Fixed decimals. */
export function fx(x: number, d = 2): string {
  if (!Number.isFinite(x)) return '\\text{NaN}';
  return x.toFixed(d);
}

/** Wrap negative numbers in parentheses for safe substitution into expressions. */
export function par(s: string): string {
  return s.startsWith('-') ? `(${s})` : s;
}

/** Pressure in kPa (4 s.f.). */
export function kPa(P: number, n = 5): string {
  return sig(P / 1000, n);
}

export const U = {
  K: '\\,\\text{K}',
  kPa: '\\,\\text{kPa}',
  ms: '\\,\\text{m/s}',
  Jkg: '\\,\\text{J/kg}',
  Jkgk: '\\,\\text{J/(kg·K)}',
  Nskg: '\\,\\text{N·s/kg}',
} as const;
