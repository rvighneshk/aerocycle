import { useState, type CSSProperties } from 'react';
import { Atom, ChevronDown, ChevronRight, Gauge, Sliders, Wind } from 'lucide-react';
import { DEFAULT_INPUTS, makeGas, type AmbientState, type EngineInputs, type FlightSpeedMode, type NozzleType } from '../engine';
import {
  fmtAltitude,
  fmtHeatingValue,
  fmtPressure,
  fmtTemp,
  fmtVelocity,
  type DisplayMode,
  type UnitSystem,
} from '../utils/units';

interface ControlSidebarProps {
  inputs: EngineInputs;
  ambient: AmbientState;
  displayMode: DisplayMode;
  unitSystem: UnitSystem;
  onChange: (patch: Partial<EngineInputs>) => void;
}

interface SliderControlProps {
  label: string;
  symbol?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  unit?: string;
  accent?: string;
  onChange: (value: number) => void;
}

function SliderControl({
  label,
  symbol,
  value,
  min,
  max,
  step,
  displayValue,
  unit,
  accent = '#38BDF8',
  onChange,
}: SliderControlProps) {
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  const style = {
    '--slider-accent': accent,
    background: `linear-gradient(to right, ${accent} 0%, ${accent} ${pct}%, #1f2937 ${pct}%, #1f2937 100%)`,
  } as CSSProperties;

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label className="text-xs font-medium text-ink-muted">
          {label}
          {symbol && <span className="ml-1.5 font-mono text-[11px] text-ink/70">{symbol}</span>}
        </label>
        <div className="tabular-telemetry flex items-baseline gap-1 text-xs font-semibold text-ink">
          <span>{displayValue}</span>
          {unit && <span className="text-[10px] font-normal text-ink-muted">{unit}</span>}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          style={style}
          className="aero-slider w-full"
        />
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={Number(value.toFixed(4))}
          onChange={(e) => {
            const parsed = parseFloat(e.target.value);
            if (Number.isFinite(parsed)) {
              onChange(Math.min(max, Math.max(min, parsed)));
            }
          }}
          aria-label={label}
          className="tabular-telemetry w-16 shrink-0 rounded border border-panel-border bg-obsidian px-1.5 py-0.5 text-right text-[11px] text-ink outline-none focus:border-cold"
        />
      </div>
    </div>
  );
}

function NozzleSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: NozzleType;
  onChange: (v: NozzleType) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-ink-muted">{label}</span>
      <div className="inline-flex rounded border border-panel-border bg-obsidian p-0.5 text-[11px]">
        {(
          [
            { id: 'convergent', label: 'Convergent' },
            { id: 'adapted', label: 'Adapted C-D' },
          ] as const
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`rounded px-2 py-0.5 transition-colors ${
              value === opt.id ? 'bg-panel-elevated text-ink' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ControlSidebar({
  inputs,
  ambient,
  displayMode,
  unitSystem,
  onChange,
}: ControlSidebarProps) {
  const [showEfficiencies, setShowEfficiencies] = useState(false);
  const [showGasProps, setShowGasProps] = useState(false);
  const [showManualAmb, setShowManualAmb] = useState(
    inputs.ambientTemperatureOverride !== null || inputs.ambientPressureOverride !== null,
  );

  const realActive = displayMode !== 'ideal';
  const coldGas = makeGas(inputs.gammaC, inputs.cpC);
  const a0Local = Math.sqrt(coldGas.gamma * coldGas.R * ambient.T);
  const liveU0 = inputs.flightSpeedMode === 'velocity' ? inputs.velocity0 : inputs.mach0 * a0Local;
  const liveM0 = inputs.flightSpeedMode === 'velocity' ? inputs.velocity0 / a0Local : inputs.mach0;

  const altFmt = fmtAltitude(inputs.altitude, unitSystem);
  const taFmt = fmtTemp(ambient.T, unitSystem, 1);
  const paFmt = fmtPressure(ambient.P, unitSystem, 2);
  const a0Fmt = fmtVelocity(a0Local, unitSystem, 1);
  const u0Fmt = fmtVelocity(liveU0, unitSystem, 1);
  const tt4Fmt = fmtTemp(inputs.Tt4, unitSystem, 0);
  const tt6Fmt = fmtTemp(inputs.Tt6, unitSystem, 0);
  const qrFmt = fmtHeatingValue(inputs.QR, unitSystem);

  const poly = inputs.efficiencyModel === 'polytropic';

  const handleSpeedModeChange = (mode: FlightSpeedMode) => {
    if (mode === inputs.flightSpeedMode) return;
    if (mode === 'velocity') {
      onChange({ flightSpeedMode: 'velocity', velocity0: Number((inputs.mach0 * a0Local).toFixed(1)) });
    } else {
      onChange({ flightSpeedMode: 'mach', mach0: Number(Math.min(3, inputs.velocity0 / a0Local).toFixed(3)) });
    }
  };

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-panel-border bg-panel lg:h-[calc(100vh-53px)] lg:w-[320px] lg:overflow-y-auto lg:border-r lg:border-b-0">
      {/* Section 1: Flight Conditions */}
      <section className="space-y-4 border-b border-panel-border p-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cold">
            <Wind className="h-3.5 w-3.5" />
            Flight Conditions
          </h2>
          <span className="rounded border border-panel-border bg-obsidian px-1.5 py-0.5 font-mono text-[10px] uppercase text-ink-muted">
            {ambient.overridden ? 'Manual' : ambient.layer === 'troposphere' ? 'ISA Tropo' : 'ISA Strato'}
          </span>
        </div>

        <SliderControl
          label="Altitude"
          symbol="h"
          value={inputs.altitude}
          min={0}
          max={20000}
          step={250}
          displayValue={altFmt.value}
          unit={altFmt.unit}
          accent="#38BDF8"
          onChange={(altitude) => onChange({ altitude })}
        />

        {/* Flight Speed Mode: Mach vs Custom Velocity */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-ink-muted">Speed Input</span>
            <div className="inline-flex rounded border border-panel-border bg-obsidian p-0.5 text-[11px]">
              {(
                [
                  { id: 'mach', label: 'Mach (M₀)' },
                  { id: 'velocity', label: 'Velocity (u₀)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSpeedModeChange(opt.id)}
                  className={`rounded px-2 py-0.5 transition-colors ${
                    inputs.flightSpeedMode === opt.id
                      ? 'bg-cold/15 text-cold ring-1 ring-cold/40'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {inputs.flightSpeedMode === 'mach' ? (
            <SliderControl
              label="Flight Mach"
              symbol="M₀"
              value={inputs.mach0}
              min={0}
              max={3}
              step={0.05}
              displayValue={inputs.mach0.toFixed(2)}
              unit={`(${u0Fmt.value} ${u0Fmt.unit})`}
              accent="#38BDF8"
              onChange={(mach0) => onChange({ mach0 })}
            />
          ) : (
            <SliderControl
              label="Flight Velocity"
              symbol="u₀"
              value={inputs.velocity0}
              min={0}
              max={1000}
              step={5}
              displayValue={u0Fmt.value}
              unit={`${u0Fmt.unit} (M₀ ${liveM0.toFixed(2)})`}
              accent="#38BDF8"
              onChange={(velocity0) => onChange({ velocity0 })}
            />
          )}
        </div>

        <SliderControl
          label="ISA Deviation"
          symbol="ΔT"
          value={inputs.deltaTIsa}
          min={-30}
          max={30}
          step={1}
          displayValue={`${inputs.deltaTIsa >= 0 ? '+' : ''}${inputs.deltaTIsa}`}
          unit="K"
          accent="#38BDF8"
          onChange={(deltaTIsa) => onChange({ deltaTIsa })}
        />

        {/* Live ISA ambient readout strip */}
        <div className="grid grid-cols-3 gap-1.5 rounded-md border border-panel-border bg-obsidian p-2 text-center">
          <div>
            <div className="text-[10px] text-ink-muted">Tₐ</div>
            <div className="tabular-telemetry text-xs font-semibold text-cold">
              {taFmt.value}
              <span className="ml-0.5 text-[10px] font-normal text-ink-muted">{taFmt.unit}</span>
            </div>
          </div>
          <div className="border-x border-panel-border">
            <div className="text-[10px] text-ink-muted">Pₐ</div>
            <div className="tabular-telemetry text-xs font-semibold text-cold">
              {paFmt.value}
              <span className="ml-0.5 text-[10px] font-normal text-ink-muted">{paFmt.unit}</span>
            </div>
          </div>
          <div>
            <div className="text-[10px] text-ink-muted">a₀</div>
            <div className="tabular-telemetry text-xs font-semibold text-cold">
              {a0Fmt.value}
              <span className="ml-0.5 text-[10px] font-normal text-ink-muted">{a0Fmt.unit}</span>
            </div>
          </div>
        </div>

        {/* Manual Ta / Pa override */}
        <div>
          <button
            type="button"
            onClick={() => setShowManualAmb((s) => !s)}
            className="flex w-full items-center justify-between text-[11px] font-medium text-ink-muted transition-colors hover:text-ink"
          >
            <span>Manual Ambient Override (Tₐ, Pₐ)</span>
            {showManualAmb ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
          {showManualAmb && (
            <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-md border border-panel-border bg-obsidian p-2.5">
              <label className="space-y-1">
                <span className="block text-[10px] text-ink-muted">Tₐ Override [K]</span>
                <input
                  type="number"
                  placeholder={ambient.T.toFixed(1)}
                  value={inputs.ambientTemperatureOverride ?? ''}
                  onChange={(e) => {
                    const v = e.target.value.trim();
                    onChange({ ambientTemperatureOverride: v === '' ? null : parseFloat(v) });
                  }}
                  className="tabular-telemetry w-full rounded border border-panel-border bg-panel px-2 py-1 text-xs text-ink outline-none focus:border-cold"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[10px] text-ink-muted">Pₐ Override [kPa]</span>
                <input
                  type="number"
                  placeholder={(ambient.P / 1000).toFixed(2)}
                  value={
                    inputs.ambientPressureOverride !== null
                      ? Number((inputs.ambientPressureOverride / 1000).toFixed(3))
                      : ''
                  }
                  onChange={(e) => {
                    const v = e.target.value.trim();
                    onChange({ ambientPressureOverride: v === '' ? null : parseFloat(v) * 1000 });
                  }}
                  className="tabular-telemetry w-full rounded border border-panel-border bg-panel px-2 py-1 text-xs text-ink outline-none focus:border-cold"
                />
              </label>
              {(inputs.ambientTemperatureOverride !== null || inputs.ambientPressureOverride !== null) && (
                <button
                  type="button"
                  onClick={() => onChange({ ambientTemperatureOverride: null, ambientPressureOverride: null })}
                  className="col-span-2 text-right text-[10px] font-medium text-cold hover:underline"
                >
                  Clear overrides (use ISA)
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Cycle Design Parameters */}
      <section className="space-y-4 border-b border-panel-border p-4">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-compression">
          <Gauge className="h-3.5 w-3.5" />
          Design Parameters
        </h2>

        <SliderControl
          label="Compressor Ratio"
          symbol="πc"
          value={inputs.piC}
          min={2}
          max={45}
          step={0.5}
          displayValue={inputs.piC.toFixed(1)}
          accent="#F59E0B"
          onChange={(piC) => onChange({ piC, piF: Math.min(inputs.piF, piC) })}
        />

        {inputs.engineType === 'turbofan' && (
          <>
            <SliderControl
              label="Fan Pressure Ratio"
              symbol="πf"
              value={inputs.piF}
              min={1.1}
              max={Math.min(4.5, inputs.piC)}
              step={0.05}
              displayValue={inputs.piF.toFixed(2)}
              accent="#F59E0B"
              onChange={(piF) => onChange({ piF })}
            />
            <SliderControl
              label="Bypass Ratio"
              symbol="B"
              value={inputs.bypassRatio}
              min={0.2}
              max={12}
              step={0.1}
              displayValue={inputs.bypassRatio.toFixed(1)}
              accent="#38BDF8"
              onChange={(bypassRatio) => onChange({ bypassRatio })}
            />
          </>
        )}

        <SliderControl
          label="Turbine Inlet Temp"
          symbol="T₀₄"
          value={inputs.Tt4}
          min={900}
          max={2100}
          step={10}
          displayValue={tt4Fmt.value}
          unit={tt4Fmt.unit}
          accent="#F97316"
          onChange={(Tt4) => onChange({ Tt4 })}
        />

        {inputs.afterburner && (
          <SliderControl
            label="Afterburner Temp"
            symbol="T₀₆"
            value={inputs.Tt6}
            min={1200}
            max={2500}
            step={10}
            displayValue={tt6Fmt.value}
            unit={tt6Fmt.unit}
            accent="#EF4444"
            onChange={(Tt6) => onChange({ Tt6 })}
          />
        )}

        <SliderControl
          label="Fuel Heating Value"
          symbol="Q_R"
          value={inputs.QR / 1e6}
          min={38}
          max={50}
          step={0.1}
          displayValue={qrFmt.value}
          unit={qrFmt.unit}
          accent="#F97316"
          onChange={(mj) => onChange({ QR: mj * 1e6 })}
        />

        {realActive && (
          <div className="space-y-2 pt-1">
            <NozzleSelect
              label="Core Nozzle"
              value={inputs.coreNozzle}
              onChange={(coreNozzle) => onChange({ coreNozzle })}
            />
            {inputs.engineType === 'turbofan' && (
              <NozzleSelect
                label="Fan Nozzle"
                value={inputs.fanNozzle}
                onChange={(fanNozzle) => onChange({ fanNozzle })}
              />
            )}
          </div>
        )}
      </section>

      {/* Section 3: Collapsible Real-Cycle Component Efficiencies */}
      <section className="border-b border-panel-border p-4">
        <button
          type="button"
          onClick={() => setShowEfficiencies((s) => !s)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-combustion">
            <Sliders className="h-3.5 w-3.5" />
            Component Efficiencies
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-ink-muted">
            {!realActive && <span className="font-mono text-[10px]">Ideal = 1.0</span>}
            {showEfficiencies ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </span>
        </button>

        {showEfficiencies && (
          <div className={`mt-4 space-y-3.5 ${!realActive ? 'pointer-events-none opacity-45' : ''}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-ink-muted">Turbomachinery Model</span>
              <div className="inline-flex rounded border border-panel-border bg-obsidian p-0.5 text-[11px]">
                {(['isentropic', 'polytropic'] as const).map((model) => (
                  <button
                    key={model}
                    type="button"
                    onClick={() => onChange({ efficiencyModel: model })}
                    className={`rounded px-2 py-0.5 capitalize transition-colors ${
                      inputs.efficiencyModel === model
                        ? 'bg-panel-elevated text-ink'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {model}
                  </button>
                ))}
              </div>
            </div>

            <SliderControl label="Diffuser" symbol="ηd" value={inputs.etaD} min={0.75} max={1} step={0.01} displayValue={inputs.etaD.toFixed(2)} accent="#38BDF8" onChange={(etaD) => onChange({ etaD })} />

            {poly ? (
              <SliderControl label="Compressor Polytropic" symbol="ec" value={inputs.eC} min={0.75} max={1} step={0.01} displayValue={inputs.eC.toFixed(2)} accent="#F59E0B" onChange={(eC) => onChange({ eC })} />
            ) : (
              <SliderControl label="Compressor" symbol="ηc" value={inputs.etaC} min={0.7} max={1} step={0.01} displayValue={inputs.etaC.toFixed(2)} accent="#F59E0B" onChange={(etaC) => onChange({ etaC })} />
            )}

            {inputs.engineType === 'turbofan' &&
              (poly ? (
                <SliderControl label="Fan Polytropic" symbol="ef" value={inputs.eF} min={0.75} max={1} step={0.01} displayValue={inputs.eF.toFixed(2)} accent="#F59E0B" onChange={(eF) => onChange({ eF })} />
              ) : (
                <SliderControl label="Fan" symbol="ηf" value={inputs.etaF} min={0.75} max={1} step={0.01} displayValue={inputs.etaF.toFixed(2)} accent="#F59E0B" onChange={(etaF) => onChange({ etaF })} />
              ))}

            <SliderControl label="Combustor Efficiency" symbol="ηb" value={inputs.etaB} min={0.85} max={1} step={0.01} displayValue={inputs.etaB.toFixed(2)} accent="#F97316" onChange={(etaB) => onChange({ etaB })} />
            <SliderControl label="Combustor Pressure Ratio" symbol="πb" value={inputs.piB} min={0.88} max={1} step={0.01} displayValue={inputs.piB.toFixed(2)} accent="#F97316" onChange={(piB) => onChange({ piB })} />

            {poly ? (
              <SliderControl label="Turbine Polytropic" symbol="et" value={inputs.eT} min={0.75} max={1} step={0.01} displayValue={inputs.eT.toFixed(2)} accent="#F97316" onChange={(eT) => onChange({ eT })} />
            ) : (
              <SliderControl label="Turbine" symbol="ηt" value={inputs.etaT} min={0.75} max={1} step={0.01} displayValue={inputs.etaT.toFixed(2)} accent="#F97316" onChange={(etaT) => onChange({ etaT })} />
            )}

            <SliderControl label="Mechanical Shaft" symbol="ηm" value={inputs.etaM} min={0.95} max={1} step={0.005} displayValue={inputs.etaM.toFixed(3)} accent="#10B981" onChange={(etaM) => onChange({ etaM })} />
            <SliderControl label="Core Nozzle" symbol="ηn" value={inputs.etaN} min={0.85} max={1} step={0.01} displayValue={inputs.etaN.toFixed(2)} accent="#EF4444" onChange={(etaN) => onChange({ etaN })} />

            {inputs.engineType === 'turbofan' && (
              <SliderControl label="Fan Nozzle" symbol="ηfn" value={inputs.etaFN} min={0.85} max={1} step={0.01} displayValue={inputs.etaFN.toFixed(2)} accent="#38BDF8" onChange={(etaFN) => onChange({ etaFN })} />
            )}

            {inputs.afterburner && (
              <>
                <SliderControl label="Afterburner Efficiency" symbol="ηab" value={inputs.etaAB} min={0.85} max={1} step={0.01} displayValue={inputs.etaAB.toFixed(2)} accent="#EF4444" onChange={(etaAB) => onChange({ etaAB })} />
                <SliderControl label="Afterburner Pressure Ratio" symbol="πab" value={inputs.piAB} min={0.9} max={1} step={0.01} displayValue={inputs.piAB.toFixed(2)} accent="#EF4444" onChange={(piAB) => onChange({ piAB })} />
              </>
            )}
          </div>
        )}
      </section>

      {/* Section 4: Collapsible Gas Properties (Specific Heat Capacities & Ratios) */}
      <section className="p-4">
        <button
          type="button"
          onClick={() => setShowGasProps((s) => !s)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-nominal">
            <Atom className="h-3.5 w-3.5" />
            Gas Properties (cₚ, γ)
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-ink-muted">
            <span className="font-mono text-[10px]">
              {realActive ? 'Cold / Hot' : 'Uniform'}
            </span>
            {showGasProps ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </span>
        </button>

        {showGasProps && (
          <div className="mt-4 space-y-3.5">
            <div className="flex items-center justify-between text-[10px] text-ink-muted">
              <span className="tabular-telemetry">R_c = {coldGas.R.toFixed(2)} J/(kg·K)</span>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    cpC: DEFAULT_INPUTS.cpC,
                    gammaC: DEFAULT_INPUTS.gammaC,
                    cpT: DEFAULT_INPUTS.cpT,
                    gammaT: DEFAULT_INPUTS.gammaT,
                    cpAB: DEFAULT_INPUTS.cpAB,
                    gammaAB: DEFAULT_INPUTS.gammaAB,
                  })
                }
                className="font-medium text-cold hover:underline"
              >
                Reset Defaults
              </button>
            </div>

            <div className="space-y-3 rounded-md border border-panel-border bg-obsidian/60 p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-cold">
                {realActive ? 'Cold Section (Inlet / Fan / Comp)' : 'Working Fluid (Constant)'}
              </div>
              <SliderControl label="Specific Heat" symbol={realActive ? 'cₚ,c' : 'cₚ'} value={inputs.cpC} min={500} max={2500} step={0.5} displayValue={inputs.cpC.toFixed(1)} unit="J/(kg·K)" accent="#38BDF8" onChange={(cpC) => onChange({ cpC })} />
              <SliderControl label="Heat Ratio" symbol={realActive ? 'γc' : 'γ'} value={inputs.gammaC} min={1.1} max={1.67} step={0.005} displayValue={inputs.gammaC.toFixed(3)} accent="#38BDF8" onChange={(gammaC) => onChange({ gammaC })} />
            </div>

            {realActive && (
              <div className="space-y-3 rounded-md border border-panel-border bg-obsidian/60 p-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-combustion">
                  Hot Section (Combustor / Turbine / Nozzle)
                </div>
                <SliderControl label="Specific Heat" symbol="cₚ,t" value={inputs.cpT} min={500} max={2500} step={0.5} displayValue={inputs.cpT.toFixed(1)} unit="J/(kg·K)" accent="#F97316" onChange={(cpT) => onChange({ cpT })} />
                <SliderControl label="Heat Ratio" symbol="γt" value={inputs.gammaT} min={1.1} max={1.67} step={0.005} displayValue={inputs.gammaT.toFixed(3)} accent="#F97316" onChange={(gammaT) => onChange({ gammaT })} />
              </div>
            )}

            {realActive && inputs.afterburner && (
              <div className="space-y-3 rounded-md border border-panel-border bg-obsidian/60 p-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-afterburner">
                  Afterburner Section (Reheat / Exhaust)
                </div>
                <SliderControl label="Specific Heat" symbol="cₚ,ab" value={inputs.cpAB} min={500} max={2500} step={0.5} displayValue={inputs.cpAB.toFixed(1)} unit="J/(kg·K)" accent="#EF4444" onChange={(cpAB) => onChange({ cpAB })} />
                <SliderControl label="Heat Ratio" symbol="γab" value={inputs.gammaAB} min={1.1} max={1.67} step={0.005} displayValue={inputs.gammaAB.toFixed(3)} accent="#EF4444" onChange={(gammaAB) => onChange({ gammaAB })} />
              </div>
            )}
          </div>
        )}
      </section>
    </aside>
  );
}
