import { useState, type ReactNode } from 'react';
import { BookOpen, Sigma, Table2 } from 'lucide-react';
import type { CycleMode, CycleResult, Station, StationId } from '../engine';
import {
  fmtEntropy,
  fmtPressure,
  fmtSpecificHeat,
  fmtTemp,
  fmtVelocity,
  type UnitSystem,
} from '../utils/units';
import { MathFormula } from './MathFormula';

interface StationInspectorProps {
  result: CycleResult;
  selectedStation: StationId;
  unitSystem: UnitSystem;
  onSelectStation: (id: StationId) => void;
}

function Eta({ sub }: { sub: string }) {
  return (
    <>
      <span className="font-serif italic">η</span>
      <sub>{sub}</sub>
    </>
  );
}

const STATION_DESCRIPTIONS: Record<StationId, Record<CycleMode, ReactNode>> = {
  '0': {
    ideal: (
      <>
        Ambient air approaches at flight speed u<sub>0</sub> and decelerates isentropically to T<sub>0a</sub>, P
        <sub>0a</sub>. Mach number and altitude set all available ram compression.
      </>
    ),
    real: (
      <>
        Ambient air approaches at flight speed u<sub>0</sub> and decelerates isentropically to T<sub>0a</sub>, P
        <sub>0a</sub>. Mach number and altitude set all available ram compression.
      </>
    ),
  },
  '2': {
    ideal: (
      <>
        The inlet slows the flow with no losses, conserving both T<sub>0</sub> and P<sub>0</sub> (P<sub>02</sub> = P
        <sub>0a</sub>).
      </>
    ),
    real: (
      <>
        The inlet slows the flow adiabatically (T<sub>02</sub> = T<sub>0a</sub>), recovering a fraction{' '}
        <Eta sub="d" /> of ram compression as pressure while generating entropy. At static conditions (M<sub>0</sub> =
        0), this gives π<sub>d</sub> = 1.
      </>
    ),
  },
  '13': {
    ideal: (
      <>
        The fan compresses the bypass stream isentropically by π<sub>f</sub>, producing thrust efficiently from a
        large, slower airflow.
      </>
    ),
    real: (
      <>
        The fan compresses the bypass stream by π<sub>f</sub>; blade losses (<Eta sub="f" /> &lt; 1) require extra work,
        raising T<sub>013</sub> and entropy.
      </>
    ),
  },
  '3': {
    ideal: (
      <>
        Turbine shaft work compresses core air isentropically by π<sub>c</sub>, raising ideal Brayton thermal
        efficiency <Eta sub="th" /> = 1 − 1/(τ<sub>r</sub>τ<sub>c</sub>).
      </>
    ),
    real: (
      <>
        Turbine shaft work compresses core air by π<sub>c</sub>; aerodynamic losses (<Eta sub="c" /> &lt; 1) heat the
        air above the isentropic exit temperature, raising compressor work and entropy.
      </>
    ),
  },
  '4': {
    ideal: (
      <>
        Fuel burns at constant pressure to reach turbine inlet temperature T<sub>04</sub>, with fuel mass neglected (f
        ≪ 1).
      </>
    ),
    real: (
      <>
        Fuel burns to reach T<sub>04</sub> with combustion efficiency <Eta sub="b" /> and pressure drop (π<sub>b</sub>{' '}
        &lt; 1). Hot-gas properties (c<sub>p,t</sub>, γ<sub>t</sub>) use the standard 298.15 K LHV datum.
      </>
    ),
  },
  '5': {
    ideal: (
      <>
        The turbine expands hot gas isentropically, extracting just enough work to drive the compressor (and fan).
      </>
    ),
    real: (
      <>
        The turbine supplies compressor and fan work plus mechanical losses (<Eta sub="m" />). Turbine inefficiency (
        <Eta sub="t" /> &lt; 1) increases the required pressure drop, leaving less pressure for the nozzle.
      </>
    ),
  },
  '7': {
    ideal: (
      <>
        The afterburner adds heat at constant pressure behind the turbine to reach T<sub>07</sub>, boosting thrust at a
        high fuel cost.
      </>
    ),
    real: (
      <>
        The afterburner burns extra fuel (<Eta sub="ab" />) behind the turbine to reach T<sub>07</sub> with a pressure
        drop (π<sub>ab</sub> &lt; 1). Thrust rises sharply, while TSFC worsens because heat is added at lower pressure.
      </>
    ),
  },
  '9': {
    ideal: (
      <>
        The core nozzle expands the gas isentropically to ambient pressure (P<sub>9</sub> = P<sub>a</sub>), maximizing
        momentum thrust.
      </>
    ),
    real: (
      <>
        The core nozzle accelerates the exhaust with efficiency <Eta sub="n" />. Convergent mode chokes at M
        <sub>9</sub> = 1 with pressure thrust when P<sub>9</sub> &gt; P<sub>a</sub>; adapted mode expands to P
        <sub>9</sub> = P<sub>a</sub> and reports A<sub>9</sub>/A*.
      </>
    ),
  },
  '19': {
    ideal: (
      <>
        The fan nozzle expands bypass air isentropically to ambient pressure (P<sub>19</sub> = P<sub>a</sub>) at a
        moderate jet speed for high propulsive efficiency.
      </>
    ),
    real: (
      <>
        The fan nozzle accelerates bypass air with efficiency <Eta sub="fn" /> and chokes at M<sub>19</sub> = 1 above
        critical NPR in convergent mode, adding pressure thrust when P<sub>19</sub> &gt; P<sub>a</sub>.
      </>
    ),
  },
};

function stationProcessSummary(st: Station): string {
  const tags = new Set(st.tags);
  const stream = st.stream === 'freestream' ? '' : ` (${st.stream})`;

  if (st.id === '0') {
    return tags.has('RAM COMPRESSION')
      ? 'Reference freestream, isentropic ram compression'
      : 'Reference freestream (static)';
  }
  if (st.id === '4' || st.id === '7') {
    return tags.has('NON-ISOBARIC')
      ? `Heat addition with pressure loss${stream}`
      : `Isobaric heat addition${stream}`;
  }
  if (st.id === '2') {
    return tags.has('ISENTROPIC')
      ? `Isentropic ram diffusion${stream}`
      : `Adiabatic diffusion with losses${stream}`;
  }
  if (st.id === '3' || st.id === '13') {
    return tags.has('ISENTROPIC')
      ? `Isentropic compression, work input${stream}`
      : `Adiabatic compression with losses${stream}`;
  }
  if (st.id === '5') {
    return tags.has('ISENTROPIC')
      ? `Isentropic expansion, work extraction${stream}`
      : `Adiabatic expansion with losses${stream}`;
  }
  if (st.id === '9' || st.id === '19') {
    const exitType = tags.has('SONIC EXIT')
      ? 'choked sonic exit'
      : tags.has('SUPERSONIC EXIT')
        ? 'supersonic exit'
        : 'subsonic exit';
    const expansion = tags.has('UNDEREXPANDED') ? 'underexpanded' : 'fully expanded';
    return `Adiabatic nozzle expansion, ${exitType}, ${expansion}${stream}`;
  }
  return `${st.name}${stream}`;
}

function StateCell({
  label,
  value,
  unit,
  subtext,
}: {
  label: ReactNode;
  value: string;
  unit?: string;
  subtext?: ReactNode;
}) {
  return (
    <div className="rounded-md border border-panel-border bg-obsidian px-2.5 py-2">
      <div className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">{label}</div>
      <div className="tabular-telemetry mt-0.5 text-sm font-semibold text-ink">
        {value}
        {unit && <span className="ml-1 text-[10px] font-normal text-ink-muted">{unit}</span>}
      </div>
      {subtext && <div className="tabular-telemetry mt-0.5 text-[10px] text-ink-muted">{subtext}</div>}
    </div>
  );
}

export function StationInspector({
  result,
  selectedStation,
  unitSystem,
  onSelectStation,
}: StationInspectorProps) {
  const [view, setView] = useState<'inspector' | 'table'>('inspector');
  const active: Station | null = result.stationMap[selectedStation] ?? result.stations[0] ?? null;
  const activeNozzle =
    active?.id === '9' ? result.nozzles.core : active?.id === '19' ? result.nozzles.fan : null;
  const isInternalStation = active !== null && active.id !== '0' && active.id !== '9' && active.id !== '19';
  const isChoked = Boolean(active?.tags.includes('CHOKED FLOW'));
  const entropyUnit = unitSystem === 'SI' ? 'J/(kg·K)' : 'Btu/(lbm·°R)';
  const tempUnit = unitSystem === 'SI' ? 'K' : '°R';
  const pressUnit = unitSystem === 'SI' ? 'kPa' : 'psia';
  const velUnit = unitSystem === 'SI' ? 'm/s' : 'ft/s';

  return (
    <section className="rounded-lg border border-panel-border bg-panel">
      {/* Top Bar: Station Selector + View Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-panel-border px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink">
            <Sigma className="h-4 w-4 text-ink-muted" />
            <span>Station Inspector</span>
          </div>
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Engine stations">
            {result.stations.map((st) => {
              const isSelected = active?.id === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectStation(st.id)}
                  className={`tabular-telemetry rounded border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                    isSelected
                      ? 'border-cold/50 bg-panel-elevated text-ink'
                      : 'border-panel-border bg-obsidian text-ink-muted hover:text-ink'
                  }`}
                >
                  {st.id}
                </button>
              );
            })}
          </div>
        </div>

        {/* View Toggle */}
        <div className="inline-flex rounded-md border border-panel-border bg-obsidian p-0.5 text-[11px] font-medium">
          <button
            type="button"
            onClick={() => setView('inspector')}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition-colors ${
              view === 'inspector' ? 'bg-panel-elevated text-ink' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <BookOpen className="h-3 w-3" />
            Derivations
          </button>
          <button
            type="button"
            onClick={() => setView('table')}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition-colors ${
              view === 'table' ? 'bg-panel-elevated text-ink' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Table2 className="h-3 w-3" />
            All Stations
          </button>
        </div>
      </div>

      {/* Body */}
      {view === 'inspector' ? (
        active ? (
          <div className="grid grid-cols-1 gap-4 p-4 xl:grid-cols-12">
            {/* Left column: Station info, description, state grid */}
            <div className="space-y-3.5 xl:col-span-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="tabular-telemetry rounded border border-panel-border bg-obsidian px-2 py-0.5 text-xs font-semibold text-ink">
                    St {active.id}
                  </span>
                  <h3 className="text-base font-semibold text-ink">{active.component}</h3>
                  {isChoked && (
                    <span className="rounded border border-afterburner/40 bg-afterburner/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-afterburner">
                      Choked
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  {stationProcessSummary(active)}
                  {active.from ? ` · ${active.from} → ${active.id}` : ''}
                </p>
              </div>

              {/* Station Description */}
              <p className="rounded-md border border-panel-border bg-obsidian/70 p-3 text-xs leading-relaxed text-ink/90">
                {STATION_DESCRIPTIONS[active.id][result.mode]}
              </p>

              {/* State Readout Grid */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <StateCell
                  label="Stagnation T₀"
                  value={fmtTemp(active.T0, unitSystem, 1).value}
                  unit={tempUnit}
                />
                <StateCell
                  label="Stagnation P₀"
                  value={fmtPressure(active.P0, unitSystem, 2).value}
                  unit={pressUnit}
                />
                <StateCell
                  label="Static T"
                  value={fmtTemp(active.T, unitSystem, 1).value}
                  unit={tempUnit}
                />
                <StateCell
                  label="Static P"
                  value={fmtPressure(active.P, unitSystem, 2).value}
                  unit={pressUnit}
                />
                <StateCell
                  label="Mach / Vel"
                  value={`${active.mach.toFixed(3)}`}
                  unit={`${fmtVelocity(active.velocity, unitSystem, 0).value} ${velUnit}`}
                />
                <StateCell
                  label={
                    active.from ? (
                      <>
                        Step <span className="normal-case">Δs ({active.from}→{active.id})</span>
                      </>
                    ) : (
                      <>
                        Step <span className="normal-case">Δs</span>
                      </>
                    )
                  }
                  value={fmtEntropy(active.deltaS, unitSystem, true).value}
                  unit={entropyUnit}
                  subtext={
                    <>
                      s − s<sub>a</sub>: {fmtEntropy(active.s, unitSystem, true).value}
                    </>
                  }
                />
                {activeNozzle?.areaRatio !== null && activeNozzle?.areaRatio !== undefined && (
                  <StateCell
                    label={
                      <>
                        Area Ratio <span className="normal-case">A<sub>{active.id}</sub>/A*</span>
                      </>
                    }
                    value={activeNozzle.areaRatio.toFixed(3)}
                    unit="—"
                  />
                )}
              </div>

              <div className="tabular-telemetry flex flex-wrap items-center gap-4 text-[11px] text-ink-muted">
                <span>γ = {active.gas.gamma.toFixed(3)}</span>
                <span>
                  c<sub>p</sub> = {fmtSpecificHeat(active.gas.cp, unitSystem).value}{' '}
                  {fmtSpecificHeat(active.gas.cp, unitSystem).unit}
                </span>
                <span>
                  R = {fmtSpecificHeat(active.gas.R, unitSystem).value}{' '}
                  {fmtSpecificHeat(active.gas.R, unitSystem).unit}
                </span>
              </div>

              {isInternalStation && (
                <p className="text-[11px] text-ink-muted">
                  Static T, P, and velocity at internal stations use assumed duct Mach numbers and do not affect cycle performance.
                </p>
              )}
            </div>

            {/* Right column: Symbolic & Substituted Equations */}
            <div className="space-y-2.5 xl:col-span-7">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Equations (SI)
              </div>

              <div className="space-y-2.5">
                {active.latexSymbolic.map((sym, idx) => (
                  <div
                    key={`${active.id}-eq-${idx}`}
                    className="rounded-md border border-panel-border bg-obsidian px-3.5 py-2.5"
                  >
                    <div className="overflow-x-auto overflow-y-hidden pb-2">
                      <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                        Symbolic
                      </div>
                      <MathFormula tex={sym} displayMode={false} className="inline-block py-1 text-sm" />
                    </div>
                    <div className="overflow-x-auto overflow-y-hidden border-t border-panel-border/80 pt-2 pb-1">
                      <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                        Substituted
                      </div>
                      <MathFormula
                        tex={active.latexSubstituted[idx] ?? ''}
                        displayMode={false}
                        className="inline-block py-1 text-sm"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-ink-muted">
            No station data available for the current operating point.
          </div>
        )
      ) : (
        /* Full Station Table */
        <div className="overflow-x-auto">
          <table className="tabular-telemetry w-full text-left text-xs">
            <thead className="border-b border-panel-border bg-obsidian/60 font-sans text-[11px] uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-2.5">Station</th>
                <th className="px-3 py-2.5">Component</th>
                <th className="px-3 py-2.5 text-right">
                  T<sub>0</sub> <span className="normal-case">({tempUnit})</span>
                </th>
                <th className="px-3 py-2.5 text-right">
                  P<sub>0</sub> <span className="normal-case">({pressUnit})</span>
                </th>
                <th className="px-3 py-2.5 text-right">
                  T <span className="normal-case">({tempUnit})</span>
                </th>
                <th className="px-3 py-2.5 text-right">
                  P <span className="normal-case">({pressUnit})</span>
                </th>
                <th className="px-3 py-2.5 text-right">Mach</th>
                <th className="px-3 py-2.5 text-right">
                  V <span className="normal-case">({velUnit})</span>
                </th>
                <th className="px-3 py-2.5 text-right">
                  Step <span className="normal-case">Δs ({entropyUnit})</span>
                </th>
                <th className="px-4 py-2.5 text-right">
                  <span className="normal-case">
                    s − s<sub>a</sub> ({entropyUnit})
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-panel-border">
              {result.stations.map((s) => {
                const isSelected = active?.id === s.id;
                return (
                  <tr
                    key={s.id}
                    onClick={() => {
                      onSelectStation(s.id);
                      setView('inspector');
                    }}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-panel-elevated/90' : 'hover:bg-panel-elevated/40'
                    }`}
                  >
                    <td className="px-4 py-2 font-semibold">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[11px] ${
                          isSelected
                            ? 'border-cold/50 bg-panel-elevated text-ink'
                            : 'border-panel-border bg-obsidian text-ink-muted'
                        }`}
                      >
                        {s.id}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-sans text-ink">{s.component}</td>
                    <td className="px-3 py-2 text-right">{fmtTemp(s.T0, unitSystem, 1).value}</td>
                    <td className="px-3 py-2 text-right">{fmtPressure(s.P0, unitSystem, 2).value}</td>
                    <td className="px-3 py-2 text-right text-ink-muted">{fmtTemp(s.T, unitSystem, 1).value}</td>
                    <td className="px-3 py-2 text-right text-ink-muted">{fmtPressure(s.P, unitSystem, 2).value}</td>
                    <td className="px-3 py-2 text-right">{s.mach.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right">{fmtVelocity(s.velocity, unitSystem, 1).value}</td>
                    <td className={`px-3 py-2 text-right ${s.deltaS > 1e-3 ? 'text-combustion' : 'text-ink-muted'}`}>
                      {fmtEntropy(s.deltaS, unitSystem, true).value}
                    </td>
                    <td className="px-4 py-2 text-right text-ink-muted">
                      {fmtEntropy(s.s, unitSystem, true).value}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="border-t border-panel-border px-4 py-2 text-[11px] text-ink-muted">
            Static T, P, and velocity at internal stations use assumed duct Mach numbers and do not affect cycle performance.
          </p>
        </div>
      )}
    </section>
  );
}
