/**
 * AeroCycle — physics kernel benchmark suite.
 *
 * Reference values come from `scripts/reference_hand_calcs.py`, an independent
 * (Python) implementation of:
 *   • Mattingly, "Elements of Gas Turbine Propulsion", Ch. 5 closed-form ideal
 *     parametric relations (τ-notation) — ideal turbojet / afterburning turbojet /
 *     separate-exhaust turbofan, using the textbook's SI example inputs
 *     (T0 = 216.7 K, Tt4 = 1666.7 K, Tt7 = 2222.2 K, h_PR = 42 800 kJ/kg).
 *   • Hill & Peterson / Saravanamuttoo station-by-station real-cycle hand procedure
 *     (η_d, η_c, η_t, η_m, η_b, π_b, convergent-nozzle choke check + pressure thrust).
 * Benchmark tolerance per spec §7 Milestone 1: < 0.5 %.
 */
import { describe, expect, it } from 'vitest';
import { solveCycle, solveIdealAndReal, criticalPressureRatio, solveNozzle } from './solver';
import { createInputs, ENGINE_PRESETS, IDEAL_GAS, makeGas } from './constants';
import { entropyChange } from './entropy';
import type { CycleResult, EngineInputs, StationId } from './types';

const TOL = 0.005; // 0.5 % (spec)

function expectRel(actual: number, expected: number, tol = TOL) {
  expect(Number.isFinite(actual)).toBe(true);
  const err = Math.abs(actual - expected) / Math.max(Math.abs(expected), 1e-12);
  if (err >= tol) {
    throw new Error(`relative error ${(err * 100).toFixed(4)} % ≥ ${(tol * 100).toFixed(2)} % (actual ${actual}, expected ${expected})`);
  }
}

function st(r: CycleResult, id: StationId) {
  const s = r.stationMap[id];
  if (!s) throw new Error(`station ${id} missing`);
  return s;
}

function perf(r: CycleResult) {
  if (!r.valid || !r.performance) throw new Error(`invalid result: ${r.errors.join('; ')}`);
  return r.performance;
}

/* ═════════════════════════════════════════════════════════════════════════
 * Benchmark inputs
 * ═════════════════════════════════════════════════════════════════════════ */

/** Mattingly ideal-cycle SI example: M0 = 2, T0 = 216.7 K, πc = 10, Tt4 = 1666.7 K. */
const MATTINGLY_IDEAL_TJ: Partial<EngineInputs> = {
  mode: 'ideal',
  engineType: 'turbojet',
  afterburner: false,
  altitude: 12_000,
  ambientTemperatureOverride: 216.7,
  ambientPressureOverride: 19_330,
  mach0: 2.0,
  piC: 10,
  Tt4: 1666.7,
  QR: 42.8e6,
};

/** Saravanamuttoo Ex. 3.1-style real turbojet cruise point (u0 = 260 m/s, Ta = 223.3 K, Pa = 0.265 bar). */
const SARAVANAMUTTOO_REAL_TJ: Partial<EngineInputs> = {
  mode: 'real',
  engineType: 'turbojet',
  afterburner: false,
  altitude: 10_000,
  ambientTemperatureOverride: 223.3,
  ambientPressureOverride: 26_500,
  mach0: 0.86779263492661, // = 260 m/s / a0
  piC: 8,
  Tt4: 1200,
  QR: 43.1e6,
  efficiencyModel: 'isentropic',
  etaD: 0.93,
  etaC: 0.87,
  etaB: 0.98,
  piB: 0.94,
  etaT: 0.9,
  etaM: 0.99,
  etaN: 0.95,
  gammaC: 1.4,
  cpC: 1005,
  gammaT: 4 / 3,
  cpT: 1148,
  coreNozzle: 'convergent',
};

const HIGH_BYPASS_REAL_TF: Partial<EngineInputs> = {
  mode: 'real',
  engineType: 'turbofan',
  afterburner: false,
  altitude: 11_000,
  mach0: 0.85,
  piC: 25,
  piF: 1.65,
  bypassRatio: 5,
  Tt4: 1450,
  QR: 43.0e6,
  efficiencyModel: 'isentropic',
  etaD: 0.97,
  etaF: 0.9,
  etaC: 0.88,
  etaB: 0.99,
  piB: 0.96,
  etaT: 0.92,
  etaM: 0.99,
  etaN: 0.98,
  etaFN: 0.98,
  gammaC: 1.4,
  cpC: 1004.5,
  gammaT: 1.333,
  cpT: 1150,
  coreNozzle: 'convergent',
  fanNozzle: 'convergent',
};

/* ═════════════════════════════════════════════════════════════════════════
 * 1. Ideal turbojet — Mattingly closed form
 * ═════════════════════════════════════════════════════════════════════════ */
describe('Benchmark 1 — Ideal turbojet (Mattingly Ch. 5, M0 = 2, πc = 10)', () => {
  const r = solveCycle(MATTINGLY_IDEAL_TJ);
  const p = perf(r);

  it('reproduces flight speed and station temperatures', () => {
    expectRel(p.u0, 590.15273);
    expectRel(st(r, '0').T0, 216.7 * 1.8);
    expectRel(st(r, '3').T0, 753.08796);
    expectRel(st(r, '5').T0, 1303.67204);
    expectRel(st(r, '5').T0 / st(r, '4').T0, 0.78218758);
  });

  it('reproduces exit velocity, fuel–air ratio, specific thrust and TSFC', () => {
    expectRel(st(r, '9').velocity, 1286.69330);
    expectRel(st(r, '9').T, 479.59058);
    expectRel(p.f, 0.021442133);
    expectRel(p.specificThrust, 696.54058);
    expectRel(p.tsfc, 3.0783753e-5);
  });

  it('reproduces efficiencies, with η_th equal to the Brayton result 1 − 1/(τr τc)', () => {
    expectRel(p.etaTh, 0.71225141);
    expectRel(p.etaP, 0.62887708);
    expectRel(p.etaO, 0.44791859);
    expect(p.etaP).toBeCloseTo(2 * p.u0 / (st(r, '9').velocity + p.u0), 10);
    expect(p.etaO).toBeCloseTo(p.etaTh * p.etaP, 12);
  });

  it('is isentropic through every compression and expansion component', () => {
    for (const id of ['0', '2', '3', '5', '9'] as StationId[]) {
      expect(Math.abs(st(r, id).deltaS)).toBeLessThan(1e-9);
      if (id !== '0') expect(st(r, id).tags).toContain('ISENTROPIC');
    }
    expect(st(r, '4').tags).toEqual(expect.arrayContaining(['HEAT ADDITION', 'ISOBARIC']));
    expect(st(r, '4').P0).toBeCloseTo(st(r, '3').P0, 8);
  });

  it('expands completely to ambient (P9 = Pa) with no pressure thrust', () => {
    expect(st(r, '9').P).toBeCloseTo(r.ambient.P, 8);
    expect(p.pressureThrust).toBeCloseTo(0, 10);
    expect(st(r, '9').tags).toContain('FULLY EXPANDED');
    expect(st(r, '9').tags).toContain('SUPERSONIC EXIT');
  });

  it('static (M0 = 0) case: thrust = u9, η_p = 0, η_th = Brayton', () => {
    const s = solveCycle({ ...MATTINGLY_IDEAL_TJ, ambientTemperatureOverride: 288.15, ambientPressureOverride: 101_325, mach0: 0 });
    const ps = perf(s);
    expectRel(ps.specificThrust, 1036.98125);
    expectRel(ps.tsfc, 2.5130595e-5);
    expectRel(ps.etaTh, 0.48205253);
    expect(ps.etaP).toBe(0);
    expect(ps.etaO).toBe(0);
  });
});

/* ═════════════════════════════════════════════════════════════════════════
 * 2. Ideal afterburning turbojet — Mattingly closed form
 * ═════════════════════════════════════════════════════════════════════════ */
describe('Benchmark 2 — Ideal afterburning turbojet (Mattingly Ch. 5, Tt7 = 2222.2 K)', () => {
  const r = solveCycle({ ...MATTINGLY_IDEAL_TJ, afterburner: true, Tt6: 2222.2 });
  const p = perf(r);

  it('reproduces jet velocity, total fuel–air ratio, thrust and TSFC', () => {
    expectRel(st(r, '9').velocity, 1679.89616);
    expectRel(st(r, '9').T, 817.49562);
    expectRel(p.fTotal, 0.042999641);
    expectRel(p.specificThrust, 1089.74343);
    expectRel(p.tsfc, 3.94585e-5);
  });

  it('reproduces efficiencies', () => {
    expectRel(p.etaTh, 0.67207985);
    expectRel(p.etaP, 0.51994715);
    expectRel(p.etaO, 0.349446);
  });

  it('afterburner raises thrust but worsens TSFC versus the dry engine', () => {
    const dry = perf(solveCycle(MATTINGLY_IDEAL_TJ));
    expect(p.specificThrust).toBeGreaterThan(dry.specificThrust);
    expect(p.tsfc).toBeGreaterThan(dry.tsfc);
    expect(p.etaTh).toBeLessThan(dry.etaTh);
  });

  it('station 6 is isobaric heat addition', () => {
    expect(st(r, '6').P0).toBeCloseTo(st(r, '5').P0, 8);
    expect(st(r, '6').tags).toEqual(expect.arrayContaining(['HEAT ADDITION', 'ISOBARIC']));
    expect(st(r, '6').deltaS).toBeGreaterThan(0);
  });
});

/* ═════════════════════════════════════════════════════════════════════════
 * 3. Ideal separate-exhaust turbofan — Mattingly closed form
 * ═════════════════════════════════════════════════════════════════════════ */
describe('Benchmark 3 — Ideal separate-exhaust turbofan (Mattingly Ch. 5, α = 8, πf = 2, πc = 24)', () => {
  const r = solveCycle({
    ...MATTINGLY_IDEAL_TJ,
    engineType: 'turbofan',
    mach0: 0.8,
    piC: 24,
    piF: 2,
    bypassRatio: 8,
  });
  const p = perf(r);

  it('reproduces turbine and fan states', () => {
    expectRel(st(r, '5').T0 / st(r, '4').T0, 0.5260685);
    expectRel(st(r, '13').T0, 297.97277);
  });

  it('reproduces core and fan exit velocities', () => {
    expectRel(st(r, '9').velocity, 751.16258);
    expectRel(st(r, '19').velocity, 404.07549);
  });

  it('reproduces specific thrust (core & total basis), TSFC and efficiencies', () => {
    expectRel(p.specificThrust, 1859.21666);
    expectRel(p.specificThrustTotal, 206.57963);
    expectRel(p.f, 0.024892875);
    expectRel(p.tsfc, 1.33889e-5);
    expectRel(p.etaTh, 0.64244337);
    expectRel(p.etaP, 0.64121066);
    expectRel(p.etaO, 0.41194154);
  });

  it('ideal turbofan η_th equals the ideal turbojet Brayton efficiency (same τr τc)', () => {
    const tauR = 1 + 0.2 * 0.8 ** 2;
    const tauC = 24 ** (0.4 / 1.4);
    expectRel(p.etaTh, 1 - 1 / (tauR * tauC), 1e-9);
  });

  it('turbofan beats the equivalent turbojet on TSFC and propulsive efficiency', () => {
    const tj = perf(solveCycle({ ...MATTINGLY_IDEAL_TJ, mach0: 0.8, piC: 24 }));
    expect(p.tsfc).toBeLessThan(tj.tsfc);
    expect(p.etaP).toBeGreaterThan(tj.etaP);
  });
});

/* ═════════════════════════════════════════════════════════════════════════
 * 4. Real turbojet — Saravanamuttoo / Hill & Peterson hand procedure
 * ═════════════════════════════════════════════════════════════════════════ */
describe('Benchmark 4 — Real turbojet with choked convergent nozzle (Saravanamuttoo Ex. 3.1-style)', () => {
  const r = solveCycle(SARAVANAMUTTOO_REAL_TJ);
  const p = perf(r);

  it('reproduces intake and compressor delivery states (T01 = 256.9 K textbook)', () => {
    expectRel(p.u0, 260.0);
    expectRel(st(r, '2').T0, 256.93184);
    expectRel(st(r, '2').P0, 41_928.186);
    expectRel(st(r, '3').T0, 496.57168);
    expectRel(st(r, '3').P0, 335_425.49);
  });

  it('reproduces burner, fuel–air ratio and turbine exit', () => {
    expectRel(st(r, '4').P0, 315_299.96);
    expectRel(p.f, 0.021501147);
    expectRel(st(r, '5').T0, 992.55206);
    expectRel(st(r, '5').P0, 134_336.58);
  });

  it('detects the choked nozzle and computes exit state + pressure thrust', () => {
    const n = r.nozzles.core!;
    expect(n.choked).toBe(true);
    expectRel(n.criticalPressureRatio, 1.91907872);
    expectRel(n.npr, 5.06930481);
    expectRel(n.exitT, 850.75891);
    expectRel(n.exitP, 70_000.556);
    expectRel(n.exitVelocity, 570.57609);
    expect(n.exitMach).toBe(1);
    expectRel(n.pressureThrust, 271.64831);
    expect(st(r, '9').tags).toEqual(expect.arrayContaining(['CHOKED FLOW', 'UNDEREXPANDED', 'NON-ISENTROPIC']));
  });

  it('reproduces specific thrust, TSFC and efficiencies', () => {
    expectRel(p.specificThrust, 594.49244);
    expectRel(p.tsfc, 3.6167234e-5);
    expectRel(p.etaTh, 0.34919011);
    expectRel(p.etaP, 0.47765997);
    expectRel(p.etaO, 0.16679414);
  });

  it('generates entropy in every irreversible component', () => {
    for (const id of ['2', '3', '5', '9'] as StationId[]) {
      expect(st(r, id).deltaS).toBeGreaterThan(0);
      expect(st(r, id).tags).toContain('NON-ISENTROPIC');
    }
    expect(st(r, '4').tags).toContain('NON-ISOBARIC');
  });

  it('real cycle underperforms the ideal cycle at the same design point', () => {
    const { ideal, real } = solveIdealAndReal(SARAVANAMUTTOO_REAL_TJ);
    expect(perf(real).specificThrust).toBeLessThan(perf(ideal).specificThrust);
    expect(perf(real).etaO).toBeLessThan(perf(ideal).etaO);
  });
});

/* ═════════════════════════════════════════════════════════════════════════
 * 5. Real afterburning turbojet
 * ═════════════════════════════════════════════════════════════════════════ */
describe('Benchmark 5 — Real afterburning turbojet (T06 = 1800 K, π_ab = 0.97, η_ab = 0.95)', () => {
  const r = solveCycle({
    ...SARAVANAMUTTOO_REAL_TJ,
    afterburner: true,
    Tt6: 1800,
    etaAB: 0.95,
    piAB: 0.97,
    gammaAB: 1.3,
    cpAB: 1244,
  });
  const p = perf(r);

  it('reproduces afterburner fuel–air ratio and exit pressure', () => {
    expectRel(p.fAB, 0.029023974);
    expectRel(st(r, '6').P0, 130_306.48);
    expectRel(p.fTotal, 0.021501147 + 0.029023974);
  });

  it('reproduces the choked reheat nozzle', () => {
    const n = r.nozzles.core!;
    expect(n.choked).toBe(true);
    expectRel(n.criticalPressureRatio, 1.89644554);
    expectRel(n.exitT, 1565.21739);
    expectRel(n.exitP, 68_710.900);
    expectRel(n.exitVelocity, 764.28995);
    expectRel(n.pressureThrust, 379.42);
    expectRel(n.massFlowRatio, 1.05052512);
  });

  it('reproduces specific thrust, TSFC and efficiencies', () => {
    expectRel(p.specificThrust, 922.32579);
    expectRel(p.tsfc, 5.4780124e-5);
    expectRel(p.etaTh, 0.29000813);
    expectRel(p.etaP, 0.37971949);
    expectRel(p.etaO, 0.11012174);
  });

  it('afterburner station uses afterburner gas properties and loses stagnation pressure', () => {
    expect(st(r, '6').gas.gamma).toBe(1.3);
    expect(st(r, '6').tags).toContain('NON-ISOBARIC');
    expect(st(r, '6').P0).toBeLessThan(st(r, '5').P0);
  });
});

/* ═════════════════════════════════════════════════════════════════════════
 * 6. Real separate-exhaust turbofan
 * ═════════════════════════════════════════════════════════════════════════ */
describe('Benchmark 6 — Real separate-exhaust high-bypass turbofan (ISA 11 km, M0 = 0.85, B = 5)', () => {
  const r = solveCycle(HIGH_BYPASS_REAL_TF);
  const p = perf(r);

  it('uses the ISA ambient state at 11 km', () => {
    expectRel(r.ambient.T, 216.65, 1e-9);
    expectRel(r.ambient.P, 22_632.04, 1e-6);
    expectRel(p.u0, 250.78597);
  });

  it('reproduces fan, compressor, burner and turbine states', () => {
    expectRel(st(r, '2').P0, 35_818.770);
    expectRel(st(r, '13').T0, 290.33450);
    expectRel(st(r, '13').P0, 59_100.971);
    expectRel(st(r, '3').T0, 672.99875);
    expectRel(st(r, '3').P0, 895_469.26);
    expectRel(p.f, 0.024239906);
    expectRel(st(r, '5').T0, 901.33052);
    expectRel(st(r, '5').P0, 103_090.23);
  });

  it('checks both convergent nozzles for choking', () => {
    const c = r.nozzles.core!;
    const f = r.nozzles.fan!;
    expect(c.choked).toBe(true);
    expect(f.choked).toBe(true);
    expectRel(c.exitVelocity, 543.96468);
    expectRel(c.pressureThrust, 245.65917);
    expectRel(f.exitT, 241.94542);
    expectRel(f.exitP, 30_778.210);
    expectRel(f.exitVelocity, 311.79106);
    expectRel(f.pressureThrust, 294.72415);
  });

  it('reproduces specific thrust, TSFC and efficiencies', () => {
    expectRel(p.specificThrust, 1151.77315);
    expectRel(p.specificThrustTotal, 1151.77315 / 6);
    expectRel(p.tsfc, 2.1045729e-5);
    expectRel(p.etaTh, 0.45049394);
    expectRel(p.etaP, 0.61515117);
    expectRel(p.etaO, 0.27712187);
  });

  it('closes the shaft power balance: η_m · w_t = w_c + w_f', () => {
    expectRel(0.99 * p.turbineWork, p.compressorWork + p.fanWork, 1e-12);
  });
});

/* ═════════════════════════════════════════════════════════════════════════
 * 7. Real turbofan with core afterburner (F100-like)
 * ═════════════════════════════════════════════════════════════════════════ */
describe('Benchmark 7 — Real low-bypass turbofan with core afterburner (F100-like)', () => {
  const r = solveCycle({
    ...HIGH_BYPASS_REAL_TF,
    afterburner: true,
    mach0: 0.9,
    piC: 24,
    piF: 3,
    bypassRatio: 0.7,
    Tt4: 1670,
    Tt6: 2000,
    etaAB: 0.95,
    piAB: 0.97,
    gammaAB: 1.3,
    cpAB: 1244,
    coreNozzle: 'adapted',
    fanNozzle: 'convergent',
  });
  const p = perf(r);

  it('reproduces fuel–air ratios and turbine exit', () => {
    expectRel(p.f, 0.03056605);
    expectRel(p.fAB, 0.028348972);
    expectRel(st(r, '5').T0, 1245.854);
    expectRel(st(r, '5').P0, 238_470.27);
  });

  it('adapted core nozzle fully expands; convergent fan nozzle chokes', () => {
    expectRel(st(r, '9').velocity, 1422.84343);
    expect(st(r, '9').P).toBeCloseTo(r.ambient.P, 6);
    expect(st(r, '9').tags).toEqual(expect.arrayContaining(['FULLY EXPANDED', 'SUPERSONIC EXIT']));
    expect(r.nozzles.fan!.choked).toBe(true);
    expectRel(r.nozzles.fan!.exitVelocity, 344.71604);
    expectRel(r.nozzles.fan!.pressureThrust, 106.16521);
  });

  it('reproduces specific thrust, TSFC and efficiencies', () => {
    expectRel(p.specificThrust, 1402.72197);
    expectRel(p.tsfc, 4.20005e-5);
    expectRel(p.etaTh, 0.43349067);
    expectRel(p.etaP, 0.33917525);
    expectRel(p.etaO, 0.14702931);
  });
});

/* ═════════════════════════════════════════════════════════════════════════
 * Gas dynamics & nozzle unit tests
 * ═════════════════════════════════════════════════════════════════════════ */
describe('Nozzle gas dynamics', () => {
  it('critical pressure ratio is 1.8929 for γ = 1.4 isentropic flow', () => {
    expect(criticalPressureRatio(1.4, 1)).toBeCloseTo(1.892929, 5);
    expect(criticalPressureRatio(4 / 3, 1)).toBeCloseTo(2401 / 1296, 5);
  });

  it('nozzle losses raise the critical pressure ratio', () => {
    expect(criticalPressureRatio(1.4, 0.95)).toBeGreaterThan(criticalPressureRatio(1.4, 1));
  });

  it('convergent nozzle is unchoked below and choked above the critical NPR', () => {
    const gas = IDEAL_GAS;
    const base = { stream: 'core' as const, type: 'convergent' as const, T0: 1000, Pa: 100_000, gas, eta: 1, massFlowRatio: 1 };
    const sub = solveNozzle({ ...base, P0: 150_000 });
    expect(sub.choked).toBe(false);
    expect(sub.exitP).toBe(100_000);
    expect(sub.exitMach).toBeLessThan(1);
    expect(sub.pressureThrust).toBe(0);
    const ch = solveNozzle({ ...base, P0: 400_000 });
    expect(ch.choked).toBe(true);
    expect(ch.exitMach).toBe(1);
    expect(ch.exitP).toBeCloseTo(400_000 / 1.892929, 0);
    expect(ch.pressureThrust).toBeGreaterThan(0);
  });

  it('at exactly the critical NPR, both branches agree (continuity)', () => {
    const gas = makeGas(1.4, 1004.5);
    const crit = criticalPressureRatio(1.4, 0.97);
    const args = { stream: 'core' as const, T0: 900, Pa: 50_000, gas, eta: 0.97, massFlowRatio: 1 };
    const conv = solveNozzle({ ...args, type: 'convergent', P0: 50_000 * crit });
    const adap = solveNozzle({ ...args, type: 'adapted', P0: 50_000 * crit });
    expectRel(conv.exitVelocity, adap.exitVelocity, 1e-9);
    expectRel(conv.exitT, adap.exitT, 1e-9);
  });

  it('adapted (C-D) nozzle out-thrusts the choked convergent nozzle at high NPR', () => {
    const conv = perf(solveCycle({ ...SARAVANAMUTTOO_REAL_TJ, coreNozzle: 'convergent' }));
    const adap = perf(solveCycle({ ...SARAVANAMUTTOO_REAL_TJ, coreNozzle: 'adapted' }));
    expect(adap.specificThrust).toBeGreaterThan(conv.specificThrust);
    expect(adap.pressureThrust).toBe(0);
  });
});

/* ═════════════════════════════════════════════════════════════════════════
 * Physics invariants, polytropic model, guards
 * ═════════════════════════════════════════════════════════════════════════ */
describe('Physics invariants', () => {
  it('energy closure: ideal turbine exit satisfies T05 = T04 − (T03 − T02)', () => {
    const r = solveCycle(MATTINGLY_IDEAL_TJ);
    expect(st(r, '5').T0).toBeCloseTo(st(r, '4').T0 - (st(r, '3').T0 - st(r, '2').T0), 9);
  });

  it('diffuser and nozzles are adiabatic (T0 conserved)', () => {
    const r = solveCycle(HIGH_BYPASS_REAL_TF);
    expect(st(r, '2').T0).toBeCloseTo(st(r, '0').T0, 9);
    expect(st(r, '9').T0).toBeCloseTo(st(r, '5').T0, 9);
    expect(st(r, '19').T0).toBeCloseTo(st(r, '13').T0, 9);
  });

  it('ideal thermal efficiency rises with π_c (Brayton trend)', () => {
    let prev = 0;
    for (const piC of [4, 8, 12, 20, 30]) {
      const eta = perf(solveCycle({ ...MATTINGLY_IDEAL_TJ, piC })).etaTh;
      expect(eta).toBeGreaterThan(prev);
      prev = eta;
    }
  });

  it('real turbojet has an optimum π_c for specific thrust (interior maximum)', () => {
    const vals = [2, 4, 6, 8, 12, 16, 20, 30].map((piC) => perf(solveCycle({ ...SARAVANAMUTTOO_REAL_TJ, piC })).specificThrust);
    const iMax = vals.indexOf(Math.max(...vals));
    expect(iMax).toBeGreaterThan(0);
    expect(iMax).toBeLessThan(vals.length - 1);
  });

  it('polytropic efficiency model equals the isentropic model with the equivalent η_c', () => {
    const piC = 8;
    const eC = 0.9;
    const k = 0.4 / 1.4;
    const etaEquiv = (piC ** k - 1) / (piC ** (k / eC) - 1);
    const polyR = solveCycle({ ...SARAVANAMUTTOO_REAL_TJ, efficiencyModel: 'polytropic', eC, eT: 1 });
    const isenR = solveCycle({ ...SARAVANAMUTTOO_REAL_TJ, efficiencyModel: 'isentropic', etaC: etaEquiv, etaT: 1 });
    expectRel(st(polyR, '3').T0, st(isenR, '3').T0, 1e-12);
    expectRel(st(polyR, '5').P0, st(isenR, '5').P0, 1e-12);
    // Polytropic compressor efficiency yields a lower isentropic efficiency (small-stage preheat effect).
    expect(etaEquiv).toBeLessThan(eC);
  });

  it('entropy helper reproduces Δs = cp ln(T2/T1) − R ln(P2/P1)', () => {
    const g = makeGas(1.4, 1004.5);
    expect(entropyChange(300, 1e5, 600, 1e5, g)).toBeCloseTo(1004.5 * Math.log(2), 10);
    expect(entropyChange(300, 1e5, 300 * 10 ** (0.4 / 1.4), 1e6, g)).toBeCloseTo(0, 9);
  });

  it('presets all solve to valid, positive-thrust design points', () => {
    for (const preset of ENGINE_PRESETS) {
      const r = solveCycle(preset.inputs);
      expect(r.valid, `${preset.name}: ${r.errors.join('; ')}`).toBe(true);
      expect(perf(r).specificThrust).toBeGreaterThan(0);
      expect(perf(r).etaO).toBeGreaterThan(0);
      expect(perf(r).etaO).toBeLessThan(1);
    }
  });
});

describe('Invalid-state guards', () => {
  it('rejects T04 below compressor exit temperature', () => {
    const r = solveCycle({ ...MATTINGLY_IDEAL_TJ, piC: 40, Tt4: 700 });
    expect(r.valid).toBe(false);
    expect(r.performance).toBeNull();
    expect(r.errors[0]).toMatch(/T04/);
  });

  it('rejects a turbine that cannot drive a huge fan', () => {
    const r = solveCycle({ ...HIGH_BYPASS_REAL_TF, bypassRatio: 40, piF: 2.5, Tt4: 1100 });
    expect(r.valid).toBe(false);
    expect(r.errors.join(' ')).toMatch(/[Tt]urbine|nozzle/);
  });

  it('rejects afterburner temperature below turbine exit', () => {
    const r = solveCycle({ ...SARAVANAMUTTOO_REAL_TJ, afterburner: true, Tt6: 800 });
    expect(r.valid).toBe(false);
    expect(r.errors[0]).toMatch(/T06/);
  });

  it('rejects out-of-range inputs', () => {
    expect(solveCycle({ altitude: 25_000 }).valid).toBe(false);
    expect(solveCycle({ piC: 0.5 }).valid).toBe(false);
    expect(solveCycle({ etaC: 1.2 }).valid).toBe(false);
    expect(solveCycle({ engineType: 'turbofan', piF: 30, piC: 10 }).valid).toBe(false);
  });

  it('warns when the fuel–air ratio exceeds stoichiometric', () => {
    const r = solveCycle({ ...SARAVANAMUTTOO_REAL_TJ, afterburner: true, Tt6: 2400 });
    expect(r.warnings.join(' ')).toMatch(/stoichiometric/);
  });

  it('rejects negative or excessive custom flight velocity', () => {
    expect(solveCycle({ flightSpeedMode: 'velocity', velocity0: -10 }).valid).toBe(false);
    expect(solveCycle({ flightSpeedMode: 'velocity', velocity0: 2500 }).valid).toBe(false);
  });

  it('rejects invalid custom specific heat capacities in both ideal and real modes', () => {
    expect(solveCycle({ mode: 'ideal', cpC: 0 }).valid).toBe(false);
    expect(solveCycle({ mode: 'ideal', gammaC: 1.0 }).valid).toBe(false);
    expect(solveCycle({ mode: 'real', cpT: -500 }).valid).toBe(false);
  });
});

describe('Custom flight velocity & specific heat capacities', () => {
  it('flightSpeedMode = velocity reproduces Benchmark 4 directly from u0 = 260 m/s', () => {
    const byMach = solveCycle(SARAVANAMUTTOO_REAL_TJ);
    const byVel = solveCycle({
      ...SARAVANAMUTTOO_REAL_TJ,
      flightSpeedMode: 'velocity',
      velocity0: 260,
      mach0: 0, // ignored in velocity mode
    });
    expect(byVel.valid).toBe(true);
    expectRel(perf(byVel).u0, 260, 1e-12);
    expectRel(st(byVel, '0').mach, st(byMach, '0').mach, 1e-9);
    expectRel(perf(byVel).specificThrust, perf(byMach).specificThrust, 1e-9);
    expect(st(byVel, '0').latexSymbolic[0]).toContain('M_0 = \\frac{u_0}');
  });

  it('respects custom cp and gamma in ideal mode', () => {
    const base = solveCycle(MATTINGLY_IDEAL_TJ);
    const custom = solveCycle({ ...MATTINGLY_IDEAL_TJ, cpC: 1100, gammaC: 1.35 });
    expect(custom.valid).toBe(true);
    expect(custom.gas.cold.cp).toBe(1100);
    expect(custom.gas.hot.cp).toBe(1100);
    expect(custom.gas.cold.gamma).toBe(1.35);
    expect(perf(custom).f).not.toBeCloseTo(perf(base).f, 3);
    expect(st(custom, '9').velocity).not.toBeCloseTo(st(base, '9').velocity, 1);
  });
});

/* ═════════════════════════════════════════════════════════════════════════
 * Structured output contract (consumed by the UI in Milestones 2–3)
 * ═════════════════════════════════════════════════════════════════════════ */
describe('Station output contract', () => {
  const cases: [string, Partial<EngineInputs>, StationId[]][] = [
    ['turbojet dry', { engineType: 'turbojet', afterburner: false }, ['0', '2', '3', '4', '5', '9']],
    ['turbojet wet', { engineType: 'turbojet', afterburner: true }, ['0', '2', '3', '4', '5', '6', '9']],
    ['turbofan dry', { engineType: 'turbofan', afterburner: false }, ['0', '2', '13', '3', '4', '5', '9', '19']],
    ['turbofan wet', { engineType: 'turbofan', afterburner: true }, ['0', '2', '13', '3', '4', '5', '6', '9', '19']],
  ];

  for (const mode of ['ideal', 'real'] as const) {
    it.each(cases)(`%s (${mode}) exposes the expected stations with full metadata`, (_name, cfg, ids) => {
      const r = solveCycle({ ...cfg, mode });
      expect(r.valid, r.errors.join('; ')).toBe(true);
      expect(r.stations.map((s) => s.id)).toEqual(ids);
      for (const s of r.stations) {
        expect(s.tags.length).toBeGreaterThan(0);
        expect(s.explanation.length).toBeGreaterThan(40);
        expect(s.latexSymbolic.length).toBeGreaterThan(0);
        expect(s.latexSubstituted.length).toBe(s.latexSymbolic.length);
        for (const tex of [...s.latexSymbolic, ...s.latexSubstituted]) {
          expect(tex).not.toMatch(/NaN|undefined|Infinity/);
          // balanced braces → KaTeX-parsable structure
          expect((tex.match(/{/g) ?? []).length).toBe((tex.match(/}/g) ?? []).length);
        }
        for (const v of [s.T0, s.P0, s.T, s.P, s.mach, s.velocity, s.s, s.ts.s, s.ts.T]) {
          expect(Number.isFinite(v)).toBe(true);
        }
        expect(s.T).toBeLessThanOrEqual(s.T0 + 1e-9);
        expect(s.P).toBeLessThanOrEqual(s.P0 * (1 + 1e-9));
      }
    });
  }

  it('substituted LaTeX contains the live numbers', () => {
    const r = solveCycle(SARAVANAMUTTOO_REAL_TJ);
    expect(st(r, '3').latexSubstituted.join(' ')).toContain('496.57');
    expect(st(r, '0').latexSubstituted.join(' ')).toContain('223.30');
    expect(st(r, '9').latexSymbolic.join(' ')).toContain('P^*');
  });
});

describe('T–s diagram generator', () => {
  it('produces a closed core cycle starting and ending at the ambient state', () => {
    const r = solveCycle(createInputs({ engineType: 'turbojet', afterburner: true }));
    const pts = r.ts!.core.points;
    expect(pts[0].station).toBe('a');
    expect(pts[0].s).toBeCloseTo(0, 9);
    expect(pts[pts.length - 1].station).toBe('a');
    expect(pts[pts.length - 1].s).toBeCloseTo(0, 9);
    expect(pts[pts.length - 1].T).toBeCloseTo(r.ambient.T, 9);
  });

  it('segment endpoints coincide with station T–s coordinates', () => {
    const r = solveCycle(HIGH_BYPASS_REAL_TF);
    for (const curve of [r.ts!.core, r.ts!.bypass!]) {
      for (const seg of curve.segments) {
        const end = seg.points[seg.points.length - 1];
        if (end.station && end.station !== 'a') {
          const s = st(r, end.station);
          expect(end.s).toBeCloseTo(s.ts.s, 9);
          expect(end.T).toBeCloseTo(s.ts.T, 9);
        }
      }
    }
  });

  it('ideal compression legs are vertical (isentropic) and real legs lean right', () => {
    const { ideal, real } = solveIdealAndReal(SARAVANAMUTTOO_REAL_TJ);
    const comp = (r: CycleResult) => r.ts!.core.segments.find((s) => s.process === 'Compressor')!;
    const ci = comp(ideal);
    const cr = comp(real);
    expect(ci.points[ci.points.length - 1].s - ci.points[0].s).toBeCloseTo(0, 9);
    expect(cr.points[cr.points.length - 1].s - cr.points[0].s).toBeGreaterThan(0);
  });

  it('provides bounds and reference isobars', () => {
    const r = solveCycle(HIGH_BYPASS_REAL_TF);
    const { bounds, isobars } = r.ts!;
    expect(bounds.sMax).toBeGreaterThan(bounds.sMin);
    expect(bounds.TMax).toBeCloseTo(1450, 6);
    expect(isobars.map((i) => i.label)).toEqual(['P_a', 'P_{03}', 'P_{04}']);
    // Isobars are monotonically increasing in T with s
    for (const iso of isobars) {
      for (let i = 1; i < iso.points.length; i++) expect(iso.points[i].T).toBeGreaterThan(iso.points[i - 1].T);
    }
  });
});
