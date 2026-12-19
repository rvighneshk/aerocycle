import type { ReactNode } from 'react';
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
  sublabel?: ReactNode;
  idealOverlay?: string;
}

function KpiCard({ label, tex, value, unit, sublabel, idealOverlay }: KpiCardProps) {
  return (
    <div className="rounded-lg border border-panel-border bg-panel px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">{label}</span>
        <MathFormula tex={tex} className="text-xs text-ink-muted" />
      </div>
      <div className="tabular-telemetry mt-1.5 flex items-baseline gap-1.5">
        <span className="text-xl font-semibold tracking-tight text-ink 2xl:text-2xl">{value}</span>
        {unit && <span className="text-[11px] font-normal text-ink-muted">{unit}</span>}
      </div>
      <div className="tabular-telemetry mt-1 flex min-h-[16px] items-center justify-between gap-2 text-[11px] text-ink-muted">
        <span className="truncate">{sublabel ?? '\u00A0'}</span>
        {idealOverlay && (
          <span className="shrink-0 text-[10px] text-cold">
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
  const isTurbofan = primary.engineType === 'turbofan';

  const thrust = p
    ? fmtSpecificThrust(p.specificThrust, unitSystem)
    : { value: '—', unit: unitSystem === 'SI' ? 'N·s/kg' : 'lbf/(lbm/s)' };
  const thrustCore =
    p && isTurbofan
      ? fmtSpecificThrust(p.specificThrustCore, unitSystem)
      : null;
  const tsfc = p
    ? fmtTsfc(p.tsfc, unitSystem)
    : { value: '—', unit: unitSystem === 'SI' ? 'mg/(N·s)' : 'lbm/(lbf·h)' };

  const idealThrust = ip ? fmtSpecificThrust(ip.specificThrust, unitSystem).value : undefined;
  const idealTsfc = ip ? fmtTsfc(ip.tsfc, unitSystem).value : undefined;

  return (
    <section
      aria-label="Key performance indicators"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5"
    >
      <KpiCard
        label="Specific Thrust"
        tex="F/\dot{m}_0"
        value={thrust.value}
        unit={thrust.unit}
        sublabel={
          thrustCore
            ? `Core: ${thrustCore.value} ${thrustCore.unit}`
            : p && p.pressureThrust > 0
              ? `+${fmtSpecificThrust(p.pressureThrust, unitSystem).value} from pressure`
              : 'Total inlet air basis'
        }
        idealOverlay={idealThrust}
      />

      <KpiCard
        label="TSFC"
        tex="S"
        value={tsfc.value}
        unit={tsfc.unit}
        sublabel={
          p ? (
            <>
              f<sub>tot</sub> = {p.fTotal.toFixed(4)}
              {isTurbofan ? ' (core)' : ''}
            </>
          ) : (
            'Fuel flow / thrust'
          )
        }
        idealOverlay={idealTsfc}
      />

      <KpiCard
        label="Thermal Eff."
        tex="\eta_{th}"
        value={p ? fmtPercent(p.etaTh) : '—'}
        sublabel={
          p ? (
            unitSystem === 'Imperial' ? (
              <>
                p<sub>jet</sub> = {(p.propulsivePower * BTULBM_PER_JKG).toFixed(0)} Btu/lbm
                {isTurbofan ? ' (core)' : ''}
              </>
            ) : (
              <>
                p<sub>jet</sub> = {(p.propulsivePower / 1000).toFixed(0)} kJ/kg
                {isTurbofan ? ' (core)' : ''}
              </>
            )
          ) : (
            'Jet power / energy in'
          )
        }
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
        idealOverlay={ip ? fmtPercent(ip.etaP) : undefined}
      />

      <KpiCard
        label="Overall Eff."
        tex="\eta_o"
        value={p ? fmtPercent(p.etaO) : '—'}
        sublabel={
          displayMode === 'compare' ? (
            <>
              Ideal: P<sub>9</sub> = P<sub>a</sub>, uniform c<sub>p</sub>
            </>
          ) : (
            <>
              η<sub>th</sub> × η<sub>p</sub>
            </>
          )
        }
        idealOverlay={ip ? fmtPercent(ip.etaO) : undefined}
      />
    </section>
  );
}
