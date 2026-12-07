import { describe, expect, it } from 'vitest';
import {
  SPECIFIC_THRUST_SI_TO_IMPERIAL,
  TSFC_SI_TO_IMPERIAL,
  solveCycle,
} from '../engine';
import {
  altitudeFromDisplay,
  altitudeToDisplay,
  buildCycleReportMarkdown,
  fmtAltitude,
  fmtEntropy,
  fmtHeatingValue,
  fmtPressure,
  fmtSpecificHeat,
  fmtSpecificThrust,
  fmtTemp,
  fmtTempDelta,
  fmtTsfc,
  fmtVelocity,
  G0_EXACT,
  heatingValueFromDisplay,
  heatingValueToDisplay,
  pressureFromDisplay,
  pressureToDisplay,
  specificHeatFromDisplay,
  specificHeatToDisplay,
  tempDeltaFromDisplay,
  tempDeltaToDisplay,
  tempFromDisplay,
  tempToDisplay,
  velocityFromDisplay,
  velocityToDisplay,
} from './units';

function expectRel(actual: number, expected: number, tol = 1e-12) {
  const err = Math.abs(actual - expected) / Math.max(Math.abs(expected), 1e-15);
  expect(err).toBeLessThan(tol);
}

describe('SI ↔ Imperial unit conversions (VAL-08)', () => {
  it('uses exact standard gravity definitions for specific thrust and TSFC', () => {
    expectRel(SPECIFIC_THRUST_SI_TO_IMPERIAL, 1 / G0_EXACT, 1e-15);
    expectRel(TSFC_SI_TO_IMPERIAL, 3600 * G0_EXACT, 1e-15);
  });

  it('satisfies < 1e-12 round-trip precision for every physical quantity', () => {
    for (const unit of ['SI', 'Imperial'] as const) {
      expectRel(altitudeFromDisplay(altitudeToDisplay(11_000, unit), unit), 11_000);
      expectRel(tempFromDisplay(tempToDisplay(1500, unit), unit), 1500);
      expectRel(tempDeltaFromDisplay(tempDeltaToDisplay(15, unit), unit), 15);
      expectRel(pressureFromDisplay(pressureToDisplay(101_325, unit), unit), 101_325);
      expectRel(velocityFromDisplay(velocityToDisplay(295.07, unit), unit), 295.07);
      expectRel(heatingValueFromDisplay(heatingValueToDisplay(43.0e6, unit), unit), 43.0e6);
      expectRel(specificHeatFromDisplay(specificHeatToDisplay(1004.5, unit), unit), 1004.5);
    }
  });

  it('matches known standard-day reference unit conversions', () => {
    expect(fmtTemp(288.15, 'Imperial', 2)).toEqual({ value: '518.67', unit: '°R' });
    expect(fmtTempDelta(15, 'Imperial', 0)).toEqual({ value: '+27', unit: '°R' });
    expect(fmtPressure(101_325, 'Imperial', 3)).toEqual({ value: '14.696', unit: 'psia' });
    expect(fmtAltitude(10_668, 'Imperial')).toEqual({ value: '35,000', unit: 'ft' });
    expect(fmtVelocity(304.8, 'Imperial', 1)).toEqual({ value: '1000.0', unit: 'ft/s' });
    expect(fmtHeatingValue(43.0e6, 'Imperial')).toEqual({ value: '18,487', unit: 'Btu/lbm' });
    expect(fmtSpecificHeat(1004.5, 'Imperial')).toEqual({ value: '0.2399', unit: 'Btu/(lbm·°R)' });
    expect(fmtEntropy(418.68, 'Imperial', true)).toEqual({ value: '+0.1000', unit: 'Btu/(lbm·°R)' });
  });

  it('preserves dimensionless fuel-air ratio identity in Imperial units: (TSFC_imp / 3600) · (F/ṁ0)_imp = f_tot / (1 + B)', () => {
    const r = solveCycle({
      engineType: 'turbofan',
      afterburner: true,
      mode: 'real',
      altitude: 11_000,
      mach0: 0.9,
      piC: 24,
      piF: 3.0,
      bypassRatio: 0.7,
      Tt4: 1670,
      Tt7: 2000,
    });
    expect(r.valid).toBe(true);
    const p = r.performance!;
    const specThrustImp = p.specificThrust * SPECIFIC_THRUST_SI_TO_IMPERIAL;
    const tsfcImp = p.tsfc * TSFC_SI_TO_IMPERIAL;
    expectRel((tsfcImp / 3600) * specThrustImp, p.fTotal / (1 + r.inputs.bypassRatio), 1e-12);
    expect(fmtSpecificThrust(p.specificThrust, 'Imperial').unit).toBe('lbf/(lbm/s)');
    expect(fmtTsfc(p.tsfc, 'Imperial').unit).toBe('lbm/(lbf·h)');
  });

  it('generates consistent Markdown reports in SI and Imperial with no mixed-unit temperatures or entropies', () => {
    const r = solveCycle({
      engineType: 'turbofan',
      afterburner: true,
      mode: 'real',
      altitude: 11_000,
      mach0: 0.9,
      piC: 24,
      piF: 3.0,
      bypassRatio: 0.7,
      Tt4: 1670,
      Tt7: 2000,
    });
    const siReport = buildCycleReportMarkdown(r, 'SI');
    const impReport = buildCycleReportMarkdown(r, 'Imperial');

    expect(siReport).toContain('Unit System:** SI');
    expect(siReport).toContain('T_{07}');
    expect(siReport).toContain('J/(kg·K)');
    expect(siReport).toContain('nominal assumed duct Mach numbers');

    expect(impReport).toContain('Unit System:** Imperial');
    expect(impReport).toContain('°R');
    expect(impReport).toContain('psia');
    expect(impReport).toContain('Btu/(lbm·°R)');
    expect(impReport).not.toContain('J/(kg·K)');
    expect(impReport).not.toContain('\\text{ K}');
  });
});
