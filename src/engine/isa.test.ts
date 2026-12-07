import { describe, expect, it } from 'vitest';
import { ambientState, isaAtmosphere, isaPressure, isaTemperature, ISA, P_TROPOPAUSE } from './isa';

/** Relative-error assertion. */
function expectRel(actual: number, expected: number, tol: number) {
  expect(Math.abs(actual - expected) / Math.abs(expected)).toBeLessThan(tol);
}

/**
 * Reference values: U.S. Standard Atmosphere 1976 / ICAO standard atmosphere tables
 * (geopotential altitude). Tables are published to 4–5 significant figures.
 */
const TABLE = [
  { h: 0, T: 288.15, P: 101_325, rho: 1.225, a: 340.29 },
  { h: 1_000, T: 281.65, P: 89_874.6, rho: 1.111_64, a: 336.43 },
  { h: 5_000, T: 255.65, P: 54_019.9, rho: 0.736_12, a: 320.53 },
  { h: 10_000, T: 223.15, P: 26_436.3, rho: 0.412_70, a: 299.46 },
  { h: 11_000, T: 216.65, P: 22_632.1, rho: 0.363_92, a: 295.07 },
  { h: 15_000, T: 216.65, P: 12_044.6, rho: 0.193_67, a: 295.07 },
  { h: 20_000, T: 216.65, P: 5_474.89, rho: 0.088_035, a: 295.07 },
];

describe('ISA standard atmosphere', () => {
  it.each(TABLE)('matches standard tables at h = $h m', ({ h, T, P, rho, a }) => {
    const atm = isaAtmosphere(h);
    expectRel(atm.T, T, 1e-6);
    expectRel(atm.P, P, 2e-5);
    expectRel(atm.rho, rho, 2e-4);
    expectRel(atm.a, a, 1e-4);
  });

  it('identifies troposphere vs lower stratosphere', () => {
    expect(isaAtmosphere(10_999).layer).toBe('troposphere');
    expect(isaAtmosphere(11_000).layer).toBe('troposphere');
    expect(isaAtmosphere(11_001).layer).toBe('stratosphere');
  });

  it('is continuous across the tropopause', () => {
    expect(isaTemperature(11_000)).toBeCloseTo(ISA.T11, 10);
    expect(isaPressure(11_000 - 1e-6)).toBeCloseTo(isaPressure(11_000 + 1e-6), 3);
    expectRel(P_TROPOPAUSE, 22_632.06, 1e-6);
  });

  it('is isothermal in the lower stratosphere and pressure decays exponentially', () => {
    const p12 = isaPressure(12_000);
    const p13 = isaPressure(13_000);
    const p14 = isaPressure(14_000);
    expect(isaTemperature(19_000)).toBe(ISA.T11);
    expect(p13 / p12).toBeCloseTo(p14 / p13, 12);
  });

  it('pressure and density decrease monotonically with altitude', () => {
    let prev = isaAtmosphere(0);
    for (let h = 250; h <= 20_000; h += 250) {
      const cur = isaAtmosphere(h);
      expect(cur.P).toBeLessThan(prev.P);
      expect(cur.rho).toBeLessThan(prev.rho);
      prev = cur;
    }
  });

  it('applies a hot-day ISA deviation to temperature only', () => {
    const std = isaAtmosphere(5_000);
    const hot = isaAtmosphere(5_000, 15);
    expect(hot.T).toBeCloseTo(std.T + 15, 10);
    expect(hot.P).toBe(std.P);
    expect(hot.rho).toBeLessThan(std.rho);
    expect(hot.a).toBeGreaterThan(std.a);
  });

  it('supports manual Ta / Pa overrides even with extreme deltaT (VAL-07)', () => {
    const amb = ambientState(10_000, 0, 223.3, 26_500);
    expect(amb.overridden).toBe(true);
    expect(amb.T).toBe(223.3);
    expect(amb.P).toBe(26_500);
    expectRel(amb.rho, 26_500 / (ISA.R * 223.3), 1e-12);
    const partial = ambientState(10_000, 0, null, 30_000);
    expect(partial.T).toBeCloseTo(223.15, 10);
    expect(partial.P).toBe(30_000);
    // Valid TaOverride succeeds even when T_std + deltaT would be non-positive
    const extremeDelta = ambientState(11_000, -250, 288.15, 101_325);
    expect(extremeDelta.overridden).toBe(true);
    expect(extremeDelta.T).toBe(288.15);
    expect(extremeDelta.P).toBe(101_325);
  });

  it('rejects altitudes outside 0 – 20 km and non-finite inputs (VAL-07)', () => {
    expect(() => isaAtmosphere(-0.001)).toThrow(RangeError);
    expect(() => isaAtmosphere(20_000.001)).toThrow(RangeError);
    expect(() => isaAtmosphere(Number.NaN)).toThrow(RangeError);
    expect(() => isaAtmosphere(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => isaAtmosphere(5_000, Number.NaN)).toThrow(RangeError);
    expect(() => ambientState(5_000, 0, Number.POSITIVE_INFINITY, null)).toThrow(RangeError);
  });
});
