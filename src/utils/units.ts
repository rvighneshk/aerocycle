import { SPECIFIC_THRUST_SI_TO_IMPERIAL, TSFC_SI_TO_IMPERIAL } from '../engine';
import type { CycleResult } from '../engine';

export type UnitSystem = 'SI' | 'Imperial';
export type DisplayMode = 'ideal' | 'real' | 'compare';

const M_TO_FT = 3.280_839_895;
const PA_TO_PSI = 0.000_145_037_737_7;
const MS_TO_FTS = M_TO_FT;
const K_TO_R = 1.8;
const JKG_TO_BTULBM = 0.000_429_922_614;

export function fmtAltitude(meters: number, unit: UnitSystem): { value: string; unit: string } {
  if (unit === 'Imperial') {
    return { value: Math.round(meters * M_TO_FT).toLocaleString('en-US'), unit: 'ft' };
  }
  return { value: Math.round(meters).toLocaleString('en-US'), unit: 'm' };
}

export function fmtTemp(kelvin: number, unit: UnitSystem, decimals = 1): { value: string; unit: string } {
  if (!Number.isFinite(kelvin)) return { value: '—', unit: unit === 'SI' ? 'K' : '°R' };
  if (unit === 'Imperial') {
    return { value: (kelvin * K_TO_R).toFixed(decimals), unit: '°R' };
  }
  return { value: kelvin.toFixed(decimals), unit: 'K' };
}

export function fmtPressure(pascals: number, unit: UnitSystem, decimals = 2): { value: string; unit: string } {
  if (!Number.isFinite(pascals)) return { value: '—', unit: unit === 'SI' ? 'kPa' : 'psia' };
  if (unit === 'Imperial') {
    return { value: (pascals * PA_TO_PSI).toFixed(decimals), unit: 'psia' };
  }
  return { value: (pascals / 1000).toFixed(decimals), unit: 'kPa' };
}

export function fmtVelocity(ms: number, unit: UnitSystem, decimals = 1): { value: string; unit: string } {
  if (!Number.isFinite(ms)) return { value: '—', unit: unit === 'SI' ? 'm/s' : 'ft/s' };
  if (unit === 'Imperial') {
    return { value: (ms * MS_TO_FTS).toFixed(decimals), unit: 'ft/s' };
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
  if (unit === 'Imperial') {
    return { value: Math.round(jPerKg * JKG_TO_BTULBM).toLocaleString('en-US'), unit: 'Btu/lbm' };
  }
  return { value: (jPerKg / 1e6).toFixed(2), unit: 'MJ/kg' };
}

export function fmtPercent(fraction: number, decimals = 1): string {
  if (!Number.isFinite(fraction)) return '—';
  return `${(fraction * 100).toFixed(decimals)}%`;
}

/** Build a clean Markdown engineering report and trigger a browser download. */
export function exportCycleReport(result: CycleResult, unit: UnitSystem): void {
  const { inputs, ambient, performance: p, stations } = result;
  const alt = fmtAltitude(ambient.altitude, unit);
  const ta = fmtTemp(ambient.T, unit);
  const pa = fmtPressure(ambient.P, unit);

  const m0 = result.stationMap['0']?.mach ?? inputs.mach0;
  const u0 = fmtVelocity(result.stationMap['0']?.velocity ?? inputs.velocity0, unit, 1);

  const lines: string[] = [
    `# AeroCycle Engineering Report`,
    ``,
    `- **Configuration:** ${inputs.engineType === 'turbofan' ? 'Separate-Exhaust Turbofan' : 'Turbojet'} (${inputs.afterburner ? 'Afterburner ON' : 'Dry'})`,
    `- **Analysis Mode:** ${inputs.mode.toUpperCase()}`,
    `- **Unit System:** ${unit}`,
    `- **Flight Condition:** Altitude ${alt.value} ${alt.unit}, $M_0 = ${m0.toFixed(3)}$, $u_0 = ${u0.value}\\text{ ${u0.unit}}$, $T_a = ${ta.value}\\text{ ${ta.unit}}$, $P_a = ${pa.value}\\text{ ${pa.unit}}$`,
    `- **Gas Properties:** Cold ($c_p = ${result.gas.cold.cp.toFixed(1)}\\text{ J/(kg·K)}$, $\\gamma = ${result.gas.cold.gamma.toFixed(3)}$)${inputs.mode === 'real' ? `, Hot ($c_p = ${result.gas.hot.cp.toFixed(1)}$, $\\gamma = ${result.gas.hot.gamma.toFixed(3)}$)` : ''}`,
    `- **Design Point:** $\\pi_c = ${inputs.piC}$, $T_{04} = ${inputs.Tt4}\\text{ K}$${inputs.engineType === 'turbofan' ? `, $\\pi_f = ${inputs.piF}$, $B = ${inputs.bypassRatio}$` : ''}${inputs.afterburner ? `, $T_{06} = ${inputs.Tt6}\\text{ K}$` : ''}`,
    ``,
  ];

  if (p) {
    const st = fmtSpecificThrust(p.specificThrust, unit);
    const tsfc = fmtTsfc(p.tsfc, unit);
    lines.push(
      `## Performance Summary`,
      `| Metric | Value |`,
      `| :--- | :--- |`,
      `| Specific Thrust ($F/\\dot{m}_a$) | ${st.value} ${st.unit} |`,
      `| TSFC | ${tsfc.value} ${tsfc.unit} |`,
      `| Fuel-Air Ratio ($f_{\\text{total}}$) | ${p.fTotal.toFixed(5)} |`,
      `| Thermal Efficiency ($\\eta_{th}$) | ${fmtPercent(p.etaTh, 2)} |`,
      `| Propulsive Efficiency ($\\eta_p$) | ${fmtPercent(p.etaP, 2)} |`,
      `| Overall Efficiency ($\\eta_o$) | ${fmtPercent(p.etaO, 2)} |`,
      ``,
    );
  }

  lines.push(
    `## Station Table (ARP 755)`,
    `| Station | Component | $T_0$ (${unit === 'SI' ? 'K' : '°R'}) | $P_0$ (${unit === 'SI' ? 'kPa' : 'psia'}) | $T$ | $P$ | Mach | $\\Delta s$ [J/(kg·K)] |`,
    `| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |`,
  );
  for (const s of stations) {
    lines.push(
      `| **${s.id}** | ${s.component} | ${fmtTemp(s.T0, unit).value} | ${fmtPressure(s.P0, unit).value} | ${fmtTemp(s.T, unit).value} | ${fmtPressure(s.P, unit).value} | ${s.mach.toFixed(3)} | ${s.deltaS.toFixed(2)} |`,
    );
  }

  if (result.warnings.length > 0) {
    lines.push(``, `## Warnings`, ...result.warnings.map((w) => `- ${w}`));
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `aerocycle-${inputs.engineType}-${inputs.mode}-${Date.now()}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
