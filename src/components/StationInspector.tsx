import { useState } from 'react';
import { BookOpen, Sigma, Table2 } from 'lucide-react';
import type { CycleResult, Station, StationId, ThermoTag } from '../engine';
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

const STATION_PILL_ACCENT: Record<StationId, string> = {
  '0': 'border-cold/50 bg-cold/15 text-cold',
  '2': 'border-cold/50 bg-cold/15 text-cold',
  '13': 'border-compression/50 bg-compression/15 text-compression',
  '3': 'border-compression/50 bg-compression/15 text-compression',
  '4': 'border-combustion/50 bg-combustion/15 text-combustion',
  '5': 'border-combustion/50 bg-combustion/15 text-combustion',
  '7': 'border-afterburner/50 bg-afterburner/15 text-afterburner',
  '9': 'border-afterburner/50 bg-afterburner/15 text-afterburner',
  '19': 'border-cold/50 bg-cold/15 text-cold',
};

function tagStyle(tag: ThermoTag): string {
  switch (tag) {
    case 'CHOKED FLOW':
    case 'UNDEREXPANDED':
      return 'border-afterburner/40 bg-afterburner/15 text-afterburner';
    case 'SONIC EXIT':
    case 'HEAT ADDITION':
    case 'NON-ISOBARIC':
    case 'NON-ISENTROPIC':
      return 'border-combustion/40 bg-combustion/15 text-combustion';
    case 'ISENTROPIC':
    case 'ISOBARIC':
    case 'FULLY EXPANDED':
      return 'border-nominal/40 bg-nominal/15 text-nominal';
    case 'COMPRESSION':
    case 'WORK INPUT':
    case 'WORK EXTRACTION':
      return 'border-compression/40 bg-compression/15 text-compression';
    default:
      return 'border-cold/35 bg-cold/10 text-cold';
  }
}

function StateCell({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-md border border-panel-border bg-obsidian px-2.5 py-2">
      <div className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">{label}</div>
      <div className="tabular-telemetry mt-0.5 text-sm font-semibold text-ink">
        {value}
        {unit && <span className="ml-1 text-[10px] font-normal text-ink-muted">{unit}</span>}
      </div>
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

  return (
    <section className="rounded-lg border border-panel-border bg-panel">
      {/* Top Bar: Station Selector Pills + Inspector/Table View Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-panel-border px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink">
            <Sigma className="h-4 w-4 text-nominal" />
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
                      ? STATION_PILL_ACCENT[st.id]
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
            {/* Left column: Metadata, Badges, Physical Intuition, State Grid */}
            <div className="space-y-3.5 xl:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`tabular-telemetry rounded border px-2 py-0.5 text-xs font-bold ${STATION_PILL_ACCENT[active.id]}`}
                    >
                      ST {active.id}
                    </span>
                    <h3 className="text-base font-semibold text-ink">{active.component}</h3>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {active.name}
                    {active.from ? ` (Process ${active.from} → ${active.id})` : ' (Reference Free Stream)'}
                  </p>
                </div>
                <span className="rounded border border-panel-border bg-obsidian px-2 py-0.5 font-mono text-[10px] uppercase text-ink-muted">
                  {active.stream}
                </span>
              </div>

              {/* Thermodynamic State Badges */}
              <div className="flex flex-wrap gap-1.5">
                {active.tags.map((tag) => (
                  <span
                    key={tag}
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${tagStyle(tag)}`}
                  >
                    {tag}
                  </span>
                ))}
              </div>

              {/* Conceptual Explanation */}
              <p className="rounded-md border border-panel-border bg-obsidian/70 p-3 text-xs leading-relaxed text-ink/90">
                {active.explanation}
              </p>

              {/* Live State Readout Grid */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <StateCell
                  label="Stagnation T₀"
                  value={fmtTemp(active.T0, unitSystem, 1).value}
                  unit={unitSystem === 'SI' ? 'K' : '°R'}
                />
                <StateCell
                  label="Stagnation P₀"
                  value={fmtPressure(active.P0, unitSystem, 2).value}
                  unit={unitSystem === 'SI' ? 'kPa' : 'psia'}
                />
                <StateCell
                  label="Static T"
                  value={fmtTemp(active.T, unitSystem, 1).value}
                  unit={unitSystem === 'SI' ? 'K' : '°R'}
                />
                <StateCell
                  label="Static P"
                  value={fmtPressure(active.P, unitSystem, 2).value}
                  unit={unitSystem === 'SI' ? 'kPa' : 'psia'}
                />
                <StateCell
                  label="Mach / Vel"
                  value={`${active.mach.toFixed(3)}`}
                  unit={`${fmtVelocity(active.velocity, unitSystem, 0).value} ${unitSystem === 'SI' ? 'm/s' : 'ft/s'}`}
                />
                <StateCell
                  label="Entropy Δs"
                  value={fmtEntropy(active.deltaS, unitSystem, true).value}
                  unit={unitSystem === 'SI' ? 'J/kg·K' : 'Btu/lbm·°R'}
                />
                {activeNozzle?.areaRatio !== null && activeNozzle?.areaRatio !== undefined && (
                  <StateCell
                    label={`Area Ratio A${active.id}/A*`}
                    value={activeNozzle.areaRatio.toFixed(3)}
                    unit="—"
                  />
                )}
              </div>

              <div className="tabular-telemetry flex flex-wrap items-center gap-4 text-[11px] text-ink-muted">
                <span>γ = {active.gas.gamma.toFixed(3)}</span>
                <span>
                  c_p = {fmtSpecificHeat(active.gas.cp, unitSystem).value} {fmtSpecificHeat(active.gas.cp, unitSystem).unit}
                </span>
                <span>
                  R = {fmtSpecificHeat(active.gas.R, unitSystem).value} {fmtSpecificHeat(active.gas.R, unitSystem).unit}
                </span>
              </div>

              {isInternalStation && (
                <p className="text-[10px] text-ink-muted">
                  Note: Static T, P, and velocity at internal stations (2–7) use nominal assumed duct Mach numbers and do not affect stagnation cycle performance.
                </p>
              )}
            </div>

            {/* Right column: Symbolic & Live Substituted LaTeX Derivations */}
            <div className="space-y-2.5 xl:col-span-7">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <span>Governing Equations &amp; Live Substitution (SI Kernel)</span>
                <span className="font-mono text-[10px] font-normal">KaTeX</span>
              </div>

              <div className="space-y-2.5">
                {active.latexSymbolic.map((sym, idx) => (
                  <div
                    key={`${active.id}-eq-${idx}`}
                    className="rounded-md border border-panel-border bg-obsidian px-3.5 py-2.5"
                  >
                    <div className="overflow-x-auto pb-1.5">
                      <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                        Symbolic
                      </div>
                      <MathFormula tex={sym} displayMode={false} className="text-sm" />
                    </div>
                    <div className="overflow-x-auto border-t border-panel-border/80 pt-2">
                      <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-cold">
                        Substituted
                      </div>
                      <MathFormula
                        tex={active.latexSubstituted[idx] ?? ''}
                        displayMode={false}
                        className="text-sm"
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
        /* Full ARP 755 Station Table */
        <div className="overflow-x-auto">
          <table className="tabular-telemetry w-full text-left text-xs">
            <thead className="border-b border-panel-border bg-obsidian/60 font-sans text-[11px] uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-2.5">Station</th>
                <th className="px-3 py-2.5">Component</th>
                <th className="px-3 py-2.5 text-right">T₀ ({unitSystem === 'SI' ? 'K' : '°R'})</th>
                <th className="px-3 py-2.5 text-right">P₀ ({unitSystem === 'SI' ? 'kPa' : 'psia'})</th>
                <th className="px-3 py-2.5 text-right">T ({unitSystem === 'SI' ? 'K' : '°R'})</th>
                <th className="px-3 py-2.5 text-right">P ({unitSystem === 'SI' ? 'kPa' : 'psia'})</th>
                <th className="px-3 py-2.5 text-right">Mach</th>
                <th className="px-3 py-2.5 text-right">V ({unitSystem === 'SI' ? 'm/s' : 'ft/s'})</th>
                <th className="px-4 py-2.5 text-right">
                  Δs [{unitSystem === 'SI' ? 'J/(kg·K)' : 'Btu/(lbm·°R)'}]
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
                      <span className={`inline-block rounded border px-1.5 py-0.5 text-[11px] ${STATION_PILL_ACCENT[s.id]}`}>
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
                    <td className={`px-4 py-2 text-right ${s.deltaS > 1e-3 ? 'text-combustion' : 'text-nominal'}`}>
                      {fmtEntropy(s.deltaS, unitSystem, true).value}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="border-t border-panel-border px-4 py-2 text-[11px] text-ink-muted">
            Note: Static T, P, and V at internal stations (2, 13, 3, 4, 5, 7) are evaluated at nominal assumed duct Mach numbers and do not affect stagnation cycle performance.
          </p>
        </div>
      )}
    </section>
  );
}
