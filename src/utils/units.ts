import { SPECIFIC_THRUST_SI_TO_IMPERIAL, TSFC_SI_TO_IMPERIAL } from '../engine';
import type { CycleResult } from '../engine';

export type UnitSystem = 'SI' | 'Imperial';
export type DisplayMode = 'ideal' | 'real' | 'compare';

/** Exact international yard/pound & IT calorie unit conversion constants. */
export const G0_EXACT = 9.806_65;
export const FT_PER_M = 1 / 0.3048;
export const PSI_PER_PA = (0.0254 * 0.0254) / (0.453_592_37 * G0_EXACT);
export const R_PER_K = 1.8;
export const BTULBM_PER_JKG = 1 / 2326;
export const BTULBMR_PER_JKGK = 1 / 4186.8;

/* ── Bidirectional scalar converters (SI ↔ Display unit) ───────────────── */

export function altitudeToDisplay(meters: number, unit: UnitSystem): number {
  return unit === 'Imperial' ? meters * FT_PER_M : meters;
}
export function altitudeFromDisplay(val: number, unit: UnitSystem): number {
  return unit === 'Imperial' ? val / FT_PER_M : val;
}

export function tempToDisplay(kelvin: number, unit: UnitSystem): number {
  return unit === 'Imperial' ? kelvin * R_PER_K : kelvin;
}
export function tempFromDisplay(val: number, unit: UnitSystem): number {
  return unit === 'Imperial' ? val / R_PER_K : val;
}

export function tempDeltaToDisplay(deltaK: number, unit: UnitSystem): number {
  return unit === 'Imperial' ? deltaK * R_PER_K : deltaK;
}
export function tempDeltaFromDisplay(val: number, unit: UnitSystem): number {
  return unit === 'Imperial' ? val / R_PER_K : val;
}

/** Pressure display unit: kPa (SI) or psia (Imperial). */
export function pressureToDisplay(pascals: number, unit: UnitSystem): number {
  return unit === 'Imperial' ? pascals * PSI_PER_PA : pascals / 1000;
}
export function pressureFromDisplay(val: number, unit: UnitSystem): number {
  return unit === 'Imperial' ? val / PSI_PER_PA : val * 1000;
}

export function velocityToDisplay(ms: number, unit: UnitSystem): number {
  return unit === 'Imperial' ? ms * FT_PER_M : ms;
}
export function velocityFromDisplay(val: number, unit: UnitSystem): number {
  return unit === 'Imperial' ? val / FT_PER_M : val;
}

/** Heating value display unit: MJ/kg (SI) or Btu/lbm (Imperial). */
export function heatingValueToDisplay(jPerKg: number, unit: UnitSystem): number {
  return unit === 'Imperial' ? jPerKg * BTULBM_PER_JKG : jPerKg / 1e6;
}
export function heatingValueFromDisplay(val: number, unit: UnitSystem): number {
  return unit === 'Imperial' ? val / BTULBM_PER_JKG : val * 1e6;
}

/** Specific heat / specific entropy display unit: J/(kg·K) (SI) or Btu/(lbm·°R) (Imperial). */
export function specificHeatToDisplay(jPerKgK: number, unit: UnitSystem): number {
  return unit === 'Imperial' ? jPerKgK * BTULBMR_PER_JKGK : jPerKgK;
}
export function specificHeatFromDisplay(val: number, unit: UnitSystem): number {
  return unit === 'Imperial' ? val / BTULBMR_PER_JKGK : val;
}

/* ── Display formatters ─────────────────────────────────────────────────── */

export function fmtAltitude(meters: number, unit: UnitSystem): { value: string; unit: string } {
  if (!Number.isFinite(meters)) return { value: '—', unit: unit === 'SI' ? 'm' : 'ft' };
  if (unit === 'Imperial') {
    return { value: Math.round(altitudeToDisplay(meters, unit)).toLocaleString('en-US'), unit: 'ft' };
  }
  return { value: Math.round(meters).toLocaleString('en-US'), unit: 'm' };
}

export function fmtTemp(kelvin: number, unit: UnitSystem, decimals = 1): { value: string; unit: string } {
  if (!Number.isFinite(kelvin)) return { value: '—', unit: unit === 'SI' ? 'K' : '°R' };
  if (unit === 'Imperial') {
    return { value: tempToDisplay(kelvin, unit).toFixed(decimals), unit: '°R' };
  }
  return { value: kelvin.toFixed(decimals), unit: 'K' };
}

export function fmtTempDelta(deltaK: number, unit: UnitSystem, decimals = 0): { value: string; unit: string } {
  if (!Number.isFinite(deltaK)) return { value: '—', unit: unit === 'SI' ? 'K' : '°R' };
  const raw = tempDeltaToDisplay(deltaK, unit);
  const val = Math.abs(Number(raw.toFixed(decimals))) === 0 ? 0 : raw;
  const sign = val >= 0 ? '+' : '';
  return { value: `${sign}${val.toFixed(decimals)}`, unit: unit === 'SI' ? 'K' : '°R' };
}

export function fmtPressure(pascals: number, unit: UnitSystem, decimals = 2): { value: string; unit: string } {
  if (!Number.isFinite(pascals)) return { value: '—', unit: unit === 'SI' ? 'kPa' : 'psia' };
  if (unit === 'Imperial') {
    return { value: pressureToDisplay(pascals, unit).toFixed(decimals), unit: 'psia' };
  }
  return { value: (pascals / 1000).toFixed(decimals), unit: 'kPa' };
}

export function fmtVelocity(ms: number, unit: UnitSystem, decimals = 1): { value: string; unit: string } {
  if (!Number.isFinite(ms)) return { value: '—', unit: unit === 'SI' ? 'm/s' : 'ft/s' };
  if (unit === 'Imperial') {
    return { value: velocityToDisplay(ms, unit).toFixed(decimals), unit: 'ft/s' };
  }
  return { value: ms.toFixed(decimals), unit: 'm/s' };
}

export function fmtSpecificThrust(nsPerKg: number, unit: UnitSystem): { value: string; unit: string } {
  if (!Number.isFinite(nsPerKg)) return { value: '—', unit: unit === 'SI' ? 'N·s/kg' : 'lbf/(lbm/s)' };
  if (unit === 'Imperial') {
    return { value: (nsPerKg * SPECIFIC_THRUST_SI_TO_IMPERIAL).toFixed(2), unit: 'lbf/(lbm/s)' };
  }
  return { value: nsPerKg.toFixed(1), unit: 'N·s/kg' };
}

export function fmtTsfc(kgPerNs: number, unit: UnitSystem): { value: string; unit: string } {
  if (!Number.isFinite(kgPerNs)) return { value: '—', unit: unit === 'SI' ? 'mg/(N·s)' : 'lbm/(lbf·h)' };
  if (unit === 'Imperial') {
    return { value: (kgPerNs * TSFC_SI_TO_IMPERIAL).toFixed(3), unit: 'lbm/(lbf·h)' };
  }
  return { value: (kgPerNs * 1e6).toFixed(2), unit: 'mg/(N·s)' };
}

export function fmtHeatingValue(jPerKg: number, unit: UnitSystem): { value: string; unit: string } {
  if (!Number.isFinite(jPerKg)) return { value: '—', unit: unit === 'SI' ? 'MJ/kg' : 'Btu/lbm' };
  if (unit === 'Imperial') {
    return { value: Math.round(heatingValueToDisplay(jPerKg, unit)).toLocaleString('en-US'), unit: 'Btu/lbm' };
  }
  return { value: (jPerKg / 1e6).toFixed(2), unit: 'MJ/kg' };
}

export function fmtSpecificHeat(jPerKgK: number, unit: UnitSystem): { value: string; unit: string } {
  if (!Number.isFinite(jPerKgK)) return { value: '—', unit: unit === 'SI' ? 'J/(kg·K)' : 'Btu/(lbm·°R)' };
  if (unit === 'Imperial') {
    return { value: specificHeatToDisplay(jPerKgK, unit).toFixed(4), unit: 'Btu/(lbm·°R)' };
  }
  return { value: jPerKgK.toFixed(1), unit: 'J/(kg·K)' };
}

export function fmtEntropy(jPerKgK: number, unit: UnitSystem, signed = false): { value: string; unit: string } {
  const unitLabel = unit === 'SI' ? 'J/(kg·K)' : 'Btu/(lbm·°R)';
  if (!Number.isFinite(jPerKgK)) return { value: '—', unit: unitLabel };
  const val = specificHeatToDisplay(jPerKgK, unit);
  const decimals = unit === 'Imperial' ? 4 : 1;
  const prefix = signed && val >= 0 ? '+' : '';
  return { value: `${prefix}${val.toFixed(decimals)}`, unit: unitLabel };
}

export function fmtPercent(fraction: number, decimals = 1): string {
  if (!Number.isFinite(fraction)) return '—';
  return `${(fraction * 100).toFixed(decimals)}%`;
}

/** Pure builder for the Markdown engineering report (unit-testable in Node). */
export function buildCycleReportMarkdown(result: CycleResult, unit: UnitSystem): string {
  const { inputs, ambient, performance: p, stations } = result;
  const alt = fmtAltitude(ambient.altitude, unit);
  const ta = fmtTemp(ambient.T, unit);
  const pa = fmtPressure(ambient.P, unit);
  const tt4 = fmtTemp(inputs.Tt4, unit, 1);
  const tt7 = fmtTemp(inputs.Tt7, unit, 1);
  const cpCold = fmtSpecificHeat(result.gas.cold.cp, unit);
  const cpHot = fmtSpecificHeat(result.gas.hot.cp, unit);
  const cpAb = fmtSpecificHeat(result.gas.afterburner.cp, unit);
  const entropyUnit = unit === 'SI' ? 'J/(kg·K)' : 'Btu/(lbm·°R)';

  const m0 = result.stationMap['0']?.mach ?? inputs.mach0;
  const u0 = fmtVelocity(result.stationMap['0']?.velocity ?? inputs.velocity0, unit, 1);

  const lines: string[] = [
    `# AeroCycle Cycle Report`,
    ``,
    `- **Engine:** ${inputs.engineType === 'turbofan' ? 'Separate-Exhaust Turbofan' : 'Turbojet'} (${inputs.afterburner ? 'Afterburner ON' : 'Dry'})`,
    `- **Mode:** ${inputs.mode === 'ideal' ? 'Ideal' : 'Real'} (design-point cycle${inputs.mode === 'real' ? `, ${inputs.enthalpyDatum} LHV datum` : ''})`,
    `- **Unit System:** ${unit}`,
    `- **Flight Condition:** Altitude ${alt.value} ${alt.unit} (geopotential), $\`M_0 = ${m0.toFixed(3)}\`$, $\`u_0 = ${u0.value}\\text{ ${u0.unit}}\`$, $\`T_a = ${ta.value}\\text{ ${ta.unit}}\`$, $\`P_a = ${pa.value}\\text{ ${pa.unit}}\`$`,
    `- **Gas Properties:** Cold ($\`c_p = ${cpCold.value}\\text{ ${cpCold.unit}}\`$, $\`\\gamma = ${result.gas.cold.gamma.toFixed(3)}\`$)${inputs.mode === 'real' ? `, Hot ($\`c_p = ${cpHot.value}\\text{ ${cpHot.unit}}\`$, $\`\\gamma = ${result.gas.hot.gamma.toFixed(3)}\`$)` : ''}${inputs.mode === 'real' && inputs.afterburner ? `, Afterburner ($\`c_p = ${cpAb.value}\\text{ ${cpAb.unit}}\`$, $\`\\gamma = ${result.gas.afterburner.gamma.toFixed(3)}\`$)` : ''}`,
    `- **Design Point:** $\`\\pi_c = ${inputs.piC}\`$, $\`T_{04} = ${tt4.value}\\text{ ${tt4.unit}}\`$${inputs.engineType === 'turbofan' ? `, $\`\\pi_f = ${inputs.piF}\`$, $\`B = ${inputs.bypassRatio}\`$` : ''}${inputs.afterburner ? `, $\`T_{07} = ${tt7.value}\\text{ ${tt7.unit}}\`$` : ''}`,
    ``,
  ];

  if (p) {
    const st = fmtSpecificThrust(p.specificThrust, unit);
    const stCore = fmtSpecificThrust(p.specificThrustCore, unit);
    const fg = fmtSpecificThrust(p.grossThrust, unit);
    const tsfc = fmtTsfc(p.tsfc, unit);
    lines.push(
      `## Performance Summary`,
      `| Metric | Value |`,
      `| :--- | :--- |`,
      `| Specific Thrust ($\`F/\\dot{m}_0\`$, total inlet air) | ${st.value} ${st.unit} |`,
    );
    if (inputs.engineType === 'turbofan') {
      lines.push(`| Core Specific Thrust ($\`F/\\dot{m}_c\`$) | ${stCore.value} ${stCore.unit} |`);
    }
    lines.push(
      `| Gross Specific Thrust ($\`F_g/\\dot{m}_0\`$) | ${fg.value} ${fg.unit} |`,
      `| TSFC | ${tsfc.value} ${tsfc.unit} |`,
      `| Total Fuel-Air Ratio ($\`f_{\\text{total}}\`$, core basis) | ${p.fTotal.toFixed(5)} |`,
      `| Thermal Efficiency ($\`\\eta_{th}\`$) | ${fmtPercent(p.etaTh, 2)} |`,
      `| Propulsive Efficiency ($\`\\eta_p\`$) | ${fmtPercent(p.etaP, 2)} |`,
      `| Overall Efficiency ($\`\\eta_o\`$) | ${fmtPercent(p.etaO, 2)} |`,
      ``,
    );
  }

  const tempUnit = unit === 'SI' ? 'K' : '°R';
  const pressUnit = unit === 'SI' ? 'kPa' : 'psia';
  lines.push(
    `## Station Table (SAE AS755 Subset)`,
    `| Station | Component | $\`T_0\`$ (${tempUnit}) | $\`P_0\`$ (${pressUnit}) | $\`T\`$ (${tempUnit}) | $\`P\`$ (${pressUnit}) | Mach | Step $\`\\Delta s\`$ (${entropyUnit}) | $\`s - s_a\`$ (${entropyUnit}) |`,
    `| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |`,
  );
  for (const s of stations) {
    lines.push(
      `| **${s.id}** | ${s.component} | ${fmtTemp(s.T0, unit).value} | ${fmtPressure(s.P0, unit).value} | ${fmtTemp(s.T, unit).value} | ${fmtPressure(s.P, unit).value} | ${s.mach.toFixed(3)} | ${fmtEntropy(s.deltaS, unit, true).value} | ${fmtEntropy(s.s, unit, true).value} |`,
    );
  }
  lines.push(
    ``,
    `> *Static $\`T\`$, $\`P\`$, and velocity at internal stations use nominal assumed duct Mach numbers and do not affect cycle performance.*`,
  );

  if (result.warnings.length > 0) {
    lines.push(``, `## Warnings`, ...result.warnings.map((w) => `- ${w}`));
  }

  return lines.join('\n');
}

/** Build a clean Markdown engineering report and trigger a browser download. */
export function exportCycleReport(result: CycleResult, unit: UnitSystem): void {
  const markdown = buildCycleReportMarkdown(result, unit);
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `aerocycle-${result.inputs.engineType}-${result.inputs.mode}-${Date.now()}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
