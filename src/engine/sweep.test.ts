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

  it('sweeps bypass ratio in turbofan mode and lowers TSFC at higher B', () => {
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
  });

  it('gracefully marks infeasible high-πc / low-Tt4 points as invalid', () => {
    const base = createInputs({ engineType: 'turbojet', mode: 'real', mach0: 1.5, Tt4: 950 });
    const res = runParametricSweep(base, { parameter: 'piC', min: 2, max: 45, steps: 20 });
    expect(res.points.some((p) => !p.valid)).toBe(true);
    expect(res.validPoints.length).toBeGreaterThan(0);
  });
});
