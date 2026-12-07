import type { CycleResult } from '../engine';
import {
  BTULBM_PER_JKG,
  fmtPercent,
  fmtSpecificThrust,
  fmtTsfc,
  type DisplayMode,
  type UnitSystem,
} from '../utils/units';
import { MathFormula } from './MathFormula';

interface KpiStripProps {
  primary: CycleResult;
  idealRef: CycleResult | null;
  displayMode: DisplayMode;
  unitSystem: UnitSystem;
}

interface KpiCardProps {
  label: string;
  tex: string;
  value: string;
  unit?: string;
  sublabel?: string;
  accentClass: string;
  idealOverlay?: string;
}

function KpiCard({ label, tex, value, unit, sublabel, accentClass, idealOverlay }: KpiCardProps) {
  return (
    <div className="relative overflow-hidden rounded-lg border border-panel-border bg-panel px-3.5 py-3">
      <div className={`absolute inset-x-0 top-0 h-[2px] ${accentClass}`} />
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">{label}</span>
        <MathFormula tex={tex} className="text-xs text-ink-muted" />
      </div>
      <div className="tabular-telemetry mt-1.5 flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold tracking-tight text-ink">{value}</span>
        {unit && <span className="text-xs font-normal text-ink-muted">{unit}</span>}
      </div>
      <div className="tabular-telemetry mt-1 flex min-h-[16px] items-center justify-between gap-2 text-[11px] text-ink-muted">
        <span className="truncate">{sublabel ?? '\u00A0'}</span>
        {idealOverlay && (
          <span className="shrink-0 rounded bg-obsidian px-1.5 py-0.5 text-[10px] text-cold">
            Ideal: {idealOverlay}
          </span>
        )}
      </div>
    </div>
  );
}

export function KpiStrip({ primary, idealRef, displayMode, unitSystem }: KpiStripProps) {
  const p = primary.performance;
  const ip = displayMode === 'compare' ? idealRef?.performance ?? null : null;

  const thrust = p ? fmtSpecificThrust(p.specificThrust, unitSystem) : { value: '—', unit: unitSystem === 'SI' ? 'N·s/kg' : 'lbf/(lbm/s)' };
  const thrustCore =
    p && primary.engineType === 'turbofan'
      ? fmtSpecificThrust(p.specificThrustCore, unitSystem)
      : null;
  const tsfc = p ? fmtTsfc(p.tsfc, unitSystem) : { value: '—', unit: unitSystem === 'SI' ? 'mg/(N·s)' : 'lbm/(lbf·h)' };

  const idealThrust = ip ? fmtSpecificThrust(ip.specificThrust, unitSystem).value : undefined;
  const idealTsfc = ip ? fmtTsfc(ip.tsfc, unitSystem).value : undefined;

  return (
    <section
      aria-label="Key performance indicators"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5"
    >
      <KpiCard
        label="Specific Thrust"
        tex={primary.engineType === 'turbofan' ? 'F/\\dot{m}_0' : 'F/\\dot{m}_a'}
        value={thrust.value}
        unit={thrust.unit}
        sublabel={
          thrustCore
            ? `Core basis: ${thrustCore.value} ${thrustCore.unit}`
            : p && p.pressureThrust > 0
              ? `Incl. ${fmtSpecificThrust(p.pressureThrust, unitSystem).value} press.`
              : 'Total inlet air basis'
        }
        accentClass="bg-cold"
        idealOverlay={idealThrust}
      />

      <KpiCard
        label="TSFC"
        tex="S"
        value={tsfc.value}
        unit={tsfc.unit}
        sublabel={p ? `f_tot = ${p.fTotal.toFixed(4)}` : 'Fuel flow / thrust'}
        accentClass="bg-compression"
        idealOverlay={idealTsfc}
      />

      <KpiCard
        label="Thermal Eff."
        tex="\eta_{th}"
        value={p ? fmtPercent(p.etaTh) : '—'}
        sublabel={
          p
            ? unitSystem === 'Imperial'
              ? `P_jet = ${(p.propulsivePower * BTULBM_PER_JKG).toFixed(0)} Btu/lbm`
              : `P_jet = ${(p.propulsivePower / 1000).toFixed(0)} kJ/kg`
            : 'Jet power / energy in'
        }
        accentClass="bg-combustion"
        idealOverlay={ip ? fmtPercent(ip.etaTh) : undefined}
      />

      <KpiCard
        label="Propulsive Eff."
        tex="\eta_p"
        value={p ? fmtPercent(p.etaP) : '—'}
        sublabel={
          p
            ? p.u0 === 0
              ? 'Static (u₀ = 0)'
              : p.specificThrust <= 0
                ? 'Net drag (F ≤ 0)'
                : 'Thrust power / jet power'
            : 'Thrust power / jet power'
        }
        accentClass="bg-afterburner"
        idealOverlay={ip ? fmtPercent(ip.etaP) : undefined}
      />

      <KpiCard
        label="Overall Eff."
        tex="\eta_o"
        value={p ? fmtPercent(p.etaO) : '—'}
        sublabel={displayMode === 'compare' ? 'Ideal: P₉=Pₐ & uniform c_p' : 'η_th × η_p'}
        accentClass="bg-nominal"
        idealOverlay={ip ? fmtPercent(ip.etaO) : undefined}
      />
    </section>
  );
}
