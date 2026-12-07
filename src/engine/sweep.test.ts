import { describe, expect, it } from 'vitest';
import { createInputs } from './constants';
import { runParametricSweep } from './sweep';

describe('Parametric trade study sweep', () => {
  it('finds an interior optimum πc for real turbojet specific thrust', () => {
    const base = createInputs({
      engineType: 'turbojet',
      mode: 'real',
      altitude: 10_000,
      mach0: 0.85,
      Tt4: 1350,
    });
    const res = runParametricSweep(base, { parameter: 'piC', min: 2, max: 35, steps: 34 });
    expect(res.validPoints.length).toBeGreaterThan(20);
    expect(res.optMaxThrust).not.toBeNull();
    expect(res.optMaxThrust!.x).toBeGreaterThan(2);
    expect(res.optMaxThrust!.x).toBeLessThan(35);
    expect(res.optMinTsfc).not.toBeNull();
    // Min TSFC occurs at a higher compressor ratio than max specific thrust
    expect(res.optMinTsfc!.x).toBeGreaterThanOrEqual(res.optMaxThrust!.x);
  });

  it('sweeps Mach number and computes valid efficiencies', () => {
    const base = createInputs({ engineType: 'turbojet', mode: 'real', piC: 12, Tt4: 1550 });
    const res = runParametricSweep(base, { parameter: 'mach0', min: 0, max: 2.5, steps: 26 });
    expect(res.validPoints.length).toBeGreaterThan(15);
    expect(res.optMaxEtaO).not.toBeNull();
    expect(res.optMaxEtaO!.etaO).toBeGreaterThan(0.15);
    expect(res.optMaxEtaO!.etaO).toBeLessThan(0.8);
  });

  it('sweeps bypass ratio in turbofan mode: lowers TSFC and monotonically decreases total-air F/ṁ0 (VAL-06)', () => {
    const base = createInputs({
      engineType: 'turbofan',
      mode: 'real',
      altitude: 11_000,
      mach0: 0.8,
      piC: 25,
      piF: 1.6,
      Tt4: 1500,
    });
    const res = runParametricSweep(base, { parameter: 'bypassRatio', min: 0.5, max: 8, steps: 16 });
    expect(res.validPoints.length).toBeGreaterThan(10);
    expect(res.validPoints[res.validPoints.length - 1].tsfc).toBeLessThan(res.validPoints[0].tsfc);
    // Fundamental turbofan trade-off: total-inlet-air specific thrust F/ṁ0 decreases strictly with B
    for (let i = 1; i < res.validPoints.length; i++) {
      expect(res.validPoints[i].specificThrust).toBeLessThan(res.validPoints[i - 1].specificThrust);
    }
    // Maximum specific thrust sits at the lower B bound
    expect(res.optMaxThrustAtBound).toBe(true);
  });

  it('marks turbofan points with πc < πf invalid rather than silently mutating πf (DEF-11)', () => {
    const base = createInputs({
      engineType: 'turbofan',
      mode: 'real',
      altitude: 11_000,
      mach0: 0.85,
      piC: 24,
      piF: 3.0,
      bypassRatio: 0.7,
      Tt4: 1670,
    });
    const res = runParametricSweep(base, { parameter: 'piC', min: 2, max: 30, steps: 29 });
    const belowPiF = res.points.filter((pt) => pt.x < 3.0);
    expect(belowPiF.length).toBeGreaterThan(0);
    expect(belowPiF.every((pt) => !pt.valid)).toBe(true);
  });

  it('flags boundary-clamped extrema on monotonic sweeps', () => {
    const base = createInputs({ engineType: 'turbojet', mode: 'real', altitude: 11_000, mach0: 0.85, Tt4: 1500 });
    const res = runParametricSweep(base, { parameter: 'piC', min: 2, max: 45, steps: 44 });
    expect(res.optMaxThrustAtBound).toBe(false); // interior peak around πc ~ 11
    expect(res.optMinTsfcAtBound).toBe(true); // monotonically improving at πc = 45
  });

  it('gracefully marks infeasible high-πc / low-Tt4 points as invalid', () => {
    const base = createInputs({ engineType: 'turbojet', mode: 'real', mach0: 1.5, Tt4: 950 });
    const res = runParametricSweep(base, { parameter: 'piC', min: 2, max: 45, steps: 20 });
    expect(res.points.some((p) => !p.valid)).toBe(true);
    expect(res.validPoints.length).toBeGreaterThan(0);
  });
});
