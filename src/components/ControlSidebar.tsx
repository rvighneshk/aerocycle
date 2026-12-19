import { useState, type CSSProperties, type ReactNode } from 'react';
import { Atom, ChevronDown, ChevronRight, Gauge, Sliders, Wind } from 'lucide-react';
import { DEFAULT_INPUTS, makeGas, type AmbientState, type EngineInputs, type FlightSpeedMode, type NozzleType } from '../engine';
import {
  altitudeFromDisplay,
  altitudeToDisplay,
  fmtPressure,
  fmtSpecificHeat,
  fmtTemp,
  fmtVelocity,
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
  symbol?: ReactNode;
  title?: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  accent?: string;
  inputWidthClass?: string;
  /** Optional display-unit bidirectional converters for the numeric input box. */
  toDisplay?: (si: number) => number;
  fromDisplay?: (disp: number) => number;
  inputDecimals?: number;
  onChange: (value: number) => void;
}

function SliderControl({
  label,
  symbol,
  title,
  hint,
  value,
  min,
  max,
  step,
  unit,
  accent = '#38BDF8',
  inputWidthClass = 'w-[68px]',
  toDisplay,
  fromDisplay,
  inputDecimals = 2,
  onChange,
}: SliderControlProps) {
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  const style = {
    '--slider-accent': accent,
    background: `linear-gradient(to right, ${accent} 0%, ${accent} ${pct}%, #1f2937 ${pct}%, #1f2937 100%)`,
  } as CSSProperties;

  const dispVal = toDisplay ? toDisplay(value) : value;
  const dispMin = toDisplay ? toDisplay(min) : min;
  const dispMax = toDisplay ? toDisplay(max) : max;
  const dispStep = toDisplay ? Math.abs(toDisplay(min + step) - toDisplay(min)) : step;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label title={title} className="truncate text-xs font-medium text-ink-muted">
          {label}
          {symbol && <span className="ml-1 font-mono text-[11px] text-ink/75">{symbol}</span>}
        </label>
        <div className="flex shrink-0 items-center gap-1">
          <input
            type="number"
            min={Number(dispMin.toFixed(inputDecimals))}
            max={Number(dispMax.toFixed(inputDecimals))}
            step={Number(Math.max(dispStep, 1e-4).toFixed(inputDecimals))}
            value={Number(dispVal.toFixed(inputDecimals))}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              if (Number.isFinite(parsed)) {
                const siVal = fromDisplay ? fromDisplay(parsed) : parsed;
                onChange(Math.min(max, Math.max(min, siVal)));
              }
            }}
            aria-label={label}
            className={`tabular-telemetry ${inputWidthClass} rounded border border-panel-border bg-obsidian px-1.5 py-0.5 text-right text-xs font-medium text-ink outline-none focus:border-cold`}
          />
          {unit && <span className="tabular-telemetry text-[10px] text-ink-muted">{unit}</span>}
        </div>
      </div>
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
      {hint && <div className="tabular-telemetry text-right text-[10px] text-ink-muted">{hint}</div>}
    </div>
  );
}

function NozzleSelect({
  label,
  exitStation,
  value,
  onChange,
}: {
  label: string;
  exitStation: '9' | '19';
  value: NozzleType;
  onChange: (v: NozzleType) => void;
}) {
  const adaptedLabel = exitStation === '19' ? 'Adapted (P₁₉=Pₐ)' : 'Adapted (P₉=Pₐ)';
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-ink-muted">{label}</span>
      <div className="inline-flex rounded border border-panel-border bg-obsidian p-0.5 text-[11px]">
        {(
          [
            { id: 'convergent', label: 'Convergent', title: 'Convergent nozzle with choking check and pressure thrust' },
            { id: 'adapted', label: adaptedLabel, title: 'Variable-area nozzle expanding fully to ambient pressure Pa' },
          ] as const
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            title={opt.title}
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

  const taFmt = fmtTemp(ambient.T, unitSystem, 2);
  const paFmt = fmtPressure(ambient.P, unitSystem, 2);
  const a0Fmt = fmtVelocity(a0Local, unitSystem, 1);
  const u0Fmt = fmtVelocity(liveU0, unitSystem, 1);
  const rcFmt = fmtSpecificHeat(coldGas.R, unitSystem);

  const altUnit = unitSystem === 'SI' ? 'm' : 'ft';
  const tempUnit = unitSystem === 'SI' ? 'K' : '°R';
  const velUnit = unitSystem === 'SI' ? 'm/s' : 'ft/s';
  const hvUnit = unitSystem === 'SI' ? 'MJ/kg' : 'Btu/lbm';
  const cpUnit = unitSystem === 'SI' ? 'J/(kg·K)' : 'Btu/(lbm·°R)';

  const poly = inputs.efficiencyModel === 'polytropic';

  const handleSpeedModeChange = (mode: FlightSpeedMode) => {
    if (mode === inputs.flightSpeedMode) return;
    if (mode === 'velocity') {
      onChange({ flightSpeedMode: 'velocity', velocity0: Number((inputs.mach0 * a0Local).toFixed(1)) });
    } else {
      onChange({ flightSpeedMode: 'mach', mach0: Number(Math.min(3, inputs.velocity0 / a0Local).toFixed(3)) });
    }
  };

  const gasModeLabel = !realActive
    ? 'Uniform'
    : inputs.afterburner
      ? 'Cold / Hot / AB'
      : 'Cold / Hot';

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-panel-border bg-panel lg:h-[calc(100vh-53px)] lg:w-[320px] lg:overflow-y-auto lg:border-r lg:border-b-0">
      {/* Section 1: Flight Conditions */}
      <section className="space-y-3.5 border-b border-panel-border p-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink">
            <Wind className="h-3.5 w-3.5 text-ink-muted" />
            Flight Conditions
          </h2>
          <span className="text-[11px] text-ink-muted">
            {ambient.overridden ? 'Manual ambient' : ambient.layer === 'troposphere' ? 'ISA troposphere' : 'ISA stratosphere'}
          </span>
        </div>

        <SliderControl
          label="Altitude (H)"
          title="Geopotential pressure altitude (ISA 0–20 km)"
          value={inputs.altitude}
          min={0}
          max={20000}
          step={250}
          unit={altUnit}
          accent="#38BDF8"
          toDisplay={(m) => altitudeToDisplay(m, unitSystem)}
          fromDisplay={(v) => altitudeFromDisplay(v, unitSystem)}
          inputDecimals={0}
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
                      ? 'bg-panel-elevated text-ink'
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
              symbol={
                <>
                  M<sub>0</sub>
                </>
              }
              hint={`u₀ = ${u0Fmt.value} ${u0Fmt.unit}`}
              value={inputs.mach0}
              min={0}
              max={3}
              step={0.05}
              accent="#38BDF8"
              inputDecimals={2}
              onChange={(mach0) => onChange({ mach0 })}
            />
          ) : (
            <SliderControl
              label="Flight Velocity"
              symbol={
                <>
                  u<sub>0</sub>
                </>
              }
              hint={`M₀ = ${liveM0.toFixed(2)}`}
              value={inputs.velocity0}
              min={0}
              max={1000}
              step={5}
              unit={velUnit}
              accent="#38BDF8"
              toDisplay={(ms) => velocityToDisplay(ms, unitSystem)}
              fromDisplay={(v) => velocityFromDisplay(v, unitSystem)}
              inputDecimals={1}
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
          unit={tempUnit}
          accent="#38BDF8"
          toDisplay={(dK) => tempDeltaToDisplay(dK, unitSystem)}
          fromDisplay={(v) => tempDeltaFromDisplay(v, unitSystem)}
          inputDecimals={0}
          onChange={(deltaTIsa) => onChange({ deltaTIsa })}
        />

        {/* Live ISA ambient readout strip */}
        <div className="grid grid-cols-3 gap-1.5 rounded-md border border-panel-border bg-obsidian p-2 text-center">
          <div>
            <div className="text-[10px] text-ink-muted">
              T<sub>a</sub>
            </div>
            <div className="tabular-telemetry text-xs font-semibold text-ink">
              {taFmt.value}
              <span className="ml-0.5 text-[10px] font-normal text-ink-muted">{taFmt.unit}</span>
            </div>
          </div>
          <div className="border-x border-panel-border">
            <div className="text-[10px] text-ink-muted">
              P<sub>a</sub>
            </div>
            <div className="tabular-telemetry text-xs font-semibold text-ink">
              {paFmt.value}
              <span className="ml-0.5 text-[10px] font-normal text-ink-muted">{paFmt.unit}</span>
            </div>
          </div>
          <div>
            <div className="text-[10px] text-ink-muted">
              a<sub>0</sub>
            </div>
            <div className="tabular-telemetry text-xs font-semibold text-ink">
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
            <span>
              Manual Ambient Override (T<sub>a</sub>, P<sub>a</sub>)
            </span>
            {showManualAmb ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
          {showManualAmb && (
            <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-md border border-panel-border bg-obsidian p-2.5">
              <label className="space-y-1">
                <span className="block text-[10px] text-ink-muted">
                  T<sub>a</sub> ({unitSystem === 'SI' ? 'K' : '°R'})
                </span>
                <input
                  type="number"
                  placeholder={taFmt.value}
                  value={
                    inputs.ambientTemperatureOverride !== null
                      ? Number(tempToDisplay(inputs.ambientTemperatureOverride, unitSystem).toFixed(2))
                      : ''
                  }
                  onChange={(e) => {
                    const v = e.target.value.trim();
                    onChange({
                      ambientTemperatureOverride:
                        v === '' ? null : tempFromDisplay(parseFloat(v), unitSystem),
                    });
                  }}
                  className="tabular-telemetry w-full rounded border border-panel-border bg-panel px-2 py-1 text-xs text-ink outline-none focus:border-cold"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[10px] text-ink-muted">
                  P<sub>a</sub> ({unitSystem === 'SI' ? 'kPa' : 'psia'})
                </span>
                <input
                  type="number"
                  placeholder={paFmt.value}
                  value={
                    inputs.ambientPressureOverride !== null
                      ? Number(pressureToDisplay(inputs.ambientPressureOverride, unitSystem).toFixed(3))
                      : ''
                  }
                  onChange={(e) => {
                    const v = e.target.value.trim();
                    onChange({
                      ambientPressureOverride:
                        v === '' ? null : pressureFromDisplay(parseFloat(v), unitSystem),
                    });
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
      <section className="space-y-3.5 border-b border-panel-border p-4">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink">
          <Gauge className="h-3.5 w-3.5 text-ink-muted" />
          Design Parameters
        </h2>

        <SliderControl
          label="Compressor Ratio"
          symbol={
            <>
              π<sub>c</sub>
            </>
          }
          value={inputs.piC}
          min={2}
          max={45}
          step={0.5}
          accent="#38BDF8"
          inputDecimals={1}
          onChange={(piC) => onChange({ piC, piF: Math.min(inputs.piF, piC) })}
        />

        {inputs.engineType === 'turbofan' && (
          <>
            <SliderControl
              label="Fan Pressure Ratio"
              symbol={
                <>
                  π<sub>f</sub>
                </>
              }
              value={inputs.piF}
              min={1.1}
              max={Math.min(4.5, inputs.piC)}
              step={0.05}
              accent="#38BDF8"
              inputDecimals={2}
              onChange={(piF) => onChange({ piF })}
            />
            <SliderControl
              label="Bypass Ratio"
              symbol="B"
              value={inputs.bypassRatio}
              min={0.2}
              max={12}
              step={0.1}
              accent="#38BDF8"
              inputDecimals={1}
              onChange={(bypassRatio) => onChange({ bypassRatio })}
            />
          </>
        )}

        <SliderControl
          label="Turbine Inlet Temp"
          symbol={
            <>
              T<sub>04</sub>
            </>
          }
          value={inputs.Tt4}
          min={900}
          max={2100}
          step={10}
          unit={tempUnit}
          accent="#F97316"
          toDisplay={(k) => tempToDisplay(k, unitSystem)}
          fromDisplay={(v) => tempFromDisplay(v, unitSystem)}
          inputDecimals={0}
          onChange={(Tt4) => onChange({ Tt4 })}
        />

        {inputs.afterburner && (
          <SliderControl
            label="Afterburner Temp"
            symbol={
              <>
                T<sub>07</sub>
              </>
            }
            value={inputs.Tt7}
            min={1200}
            max={2500}
            step={10}
            unit={tempUnit}
            accent="#EF4444"
            toDisplay={(k) => tempToDisplay(k, unitSystem)}
            fromDisplay={(v) => tempFromDisplay(v, unitSystem)}
            inputDecimals={0}
            onChange={(Tt7) => onChange({ Tt7 })}
          />
        )}

        <SliderControl
          label="Fuel Heating Value"
          symbol={
            <>
              Q<sub>R</sub>
            </>
          }
          value={inputs.QR}
          min={38e6}
          max={50e6}
          step={0.1e6}
          unit={hvUnit}
          accent="#38BDF8"
          toDisplay={(j) => heatingValueToDisplay(j, unitSystem)}
          fromDisplay={(v) => heatingValueFromDisplay(v, unitSystem)}
          inputDecimals={unitSystem === 'SI' ? 2 : 0}
          onChange={(QR) => onChange({ QR })}
        />

        {realActive && (
          <div className="space-y-2 pt-1">
            <NozzleSelect
              label="Core Nozzle"
              exitStation="9"
              value={inputs.coreNozzle}
              onChange={(coreNozzle) => onChange({ coreNozzle })}
            />
            {inputs.engineType === 'turbofan' && (
              <NozzleSelect
                label="Fan Nozzle"
                exitStation="19"
                value={inputs.fanNozzle}
                onChange={(fanNozzle) => onChange({ fanNozzle })}
              />
            )}
          </div>
        )}
      </section>

      {/* Section 3: Collapsible Component Efficiencies */}
      <section className="border-b border-panel-border p-4">
        <button
          type="button"
          onClick={() => setShowEfficiencies((s) => !s)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink">
            <Sliders className="h-3.5 w-3.5 text-ink-muted" />
            Component Efficiencies
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-ink-muted">
            {!realActive && <span className="font-mono text-[10px]">Ideal = 1.0</span>}
            {showEfficiencies ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </span>
        </button>

        {showEfficiencies && (
          <div className={`mt-4 space-y-3 ${!realActive ? 'pointer-events-none opacity-45' : ''}`}>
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

            <SliderControl
              label="Diffuser"
              symbol={
                <>
                  η<sub>d</sub>
                </>
              }
              value={inputs.etaD}
              min={0.75}
              max={1}
              step={0.01}
              accent="#38BDF8"
              inputDecimals={2}
              onChange={(etaD) => onChange({ etaD })}
            />

            {poly ? (
              <SliderControl
                label="Compressor Polytropic"
                symbol={
                  <>
                    e<sub>c</sub>
                  </>
                }
                value={inputs.eC}
                min={0.75}
                max={1}
                step={0.01}
                accent="#38BDF8"
                inputDecimals={2}
                onChange={(eC) => onChange({ eC })}
              />
            ) : (
              <SliderControl
                label="Compressor"
                symbol={
                  <>
                    η<sub>c</sub>
                  </>
                }
                value={inputs.etaC}
                min={0.7}
                max={1}
                step={0.01}
                accent="#38BDF8"
                inputDecimals={2}
                onChange={(etaC) => onChange({ etaC })}
              />
            )}

            {inputs.engineType === 'turbofan' &&
              (poly ? (
                <SliderControl
                  label="Fan Polytropic"
                  symbol={
                    <>
                      e<sub>f</sub>
                    </>
                  }
                  value={inputs.eF}
                  min={0.75}
                  max={1}
                  step={0.01}
                  accent="#38BDF8"
                  inputDecimals={2}
                  onChange={(eF) => onChange({ eF })}
                />
              ) : (
                <SliderControl
                  label="Fan"
                  symbol={
                    <>
                      η<sub>f</sub>
                    </>
                  }
                  value={inputs.etaF}
                  min={0.75}
                  max={1}
                  step={0.01}
                  accent="#38BDF8"
                  inputDecimals={2}
                  onChange={(etaF) => onChange({ etaF })}
                />
              ))}

            <SliderControl
              label="Combustor"
              symbol={
                <>
                  η<sub>b</sub>
                </>
              }
              value={inputs.etaB}
              min={0.85}
              max={1}
              step={0.01}
              accent="#F97316"
              inputDecimals={2}
              onChange={(etaB) => onChange({ etaB })}
            />
            <SliderControl
              label="Combustor Pressure Ratio"
              symbol={
                <>
                  π<sub>b</sub>
                </>
              }
              value={inputs.piB}
              min={0.88}
              max={1}
              step={0.01}
              accent="#F97316"
              inputDecimals={2}
              onChange={(piB) => onChange({ piB })}
            />

            {poly ? (
              <SliderControl
                label="Turbine Polytropic"
                symbol={
                  <>
                    e<sub>t</sub>
                  </>
                }
                value={inputs.eT}
                min={0.75}
                max={1}
                step={0.01}
                accent="#F97316"
                inputDecimals={2}
                onChange={(eT) => onChange({ eT })}
              />
            ) : (
              <SliderControl
                label="Turbine"
                symbol={
                  <>
                    η<sub>t</sub>
                  </>
                }
                value={inputs.etaT}
                min={0.75}
                max={1}
                step={0.01}
                accent="#F97316"
                inputDecimals={2}
                onChange={(etaT) => onChange({ etaT })}
              />
            )}

            <SliderControl
              label="Mechanical Shaft"
              symbol={
                <>
                  η<sub>m</sub>
                </>
              }
              value={inputs.etaM}
              min={0.95}
              max={1}
              step={0.005}
              accent="#38BDF8"
              inputDecimals={3}
              onChange={(etaM) => onChange({ etaM })}
            />
            <SliderControl
              label="Core Nozzle"
              symbol={
                <>
                  η<sub>n</sub>
                </>
              }
              value={inputs.etaN}
              min={0.85}
              max={1}
              step={0.01}
              accent="#F97316"
              inputDecimals={2}
              onChange={(etaN) => onChange({ etaN })}
            />

            {inputs.engineType === 'turbofan' && (
              <SliderControl
                label="Fan Nozzle"
                symbol={
                  <>
                    η<sub>fn</sub>
                  </>
                }
                value={inputs.etaFN}
                min={0.85}
                max={1}
                step={0.01}
                accent="#38BDF8"
                inputDecimals={2}
                onChange={(etaFN) => onChange({ etaFN })}
              />
            )}

            {inputs.afterburner && (
              <>
                <SliderControl
                  label="Afterburner"
                  symbol={
                    <>
                      η<sub>ab</sub>
                    </>
                  }
                  value={inputs.etaAB}
                  min={0.85}
                  max={1}
                  step={0.01}
                  accent="#EF4444"
                  inputDecimals={2}
                  onChange={(etaAB) => onChange({ etaAB })}
                />
                <SliderControl
                  label="Afterburner Pressure Ratio"
                  symbol={
                    <>
                      π<sub>ab</sub>
                    </>
                  }
                  value={inputs.piAB}
                  min={0.9}
                  max={1}
                  step={0.01}
                  accent="#EF4444"
                  inputDecimals={2}
                  onChange={(piAB) => onChange({ piAB })}
                />
              </>
            )}
          </div>
        )}
      </section>

      {/* Section 4: Collapsible Gas Properties */}
      <section className="p-4">
        <button
          type="button"
          onClick={() => setShowGasProps((s) => !s)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink">
            <Atom className="h-3.5 w-3.5 text-ink-muted" />
            <span>
              Gas Properties{' '}
              <span className="normal-case">
                (c<sub>p</sub>, γ)
              </span>
            </span>
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-ink-muted">
            <span className="text-[11px]">{gasModeLabel}</span>
            {showGasProps ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </span>
        </button>

        {showGasProps && (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between text-[11px] text-ink-muted">
              <span className="tabular-telemetry">
                R<sub>c</sub> = {rcFmt.value} {rcFmt.unit}
              </span>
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
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                {realActive ? 'Cold Section (Inlet / Fan / Comp)' : 'Working Fluid (Constant)'}
              </div>
              <SliderControl
                label="Specific Heat"
                symbol={
                  realActive ? (
                    <>
                      c<sub>p,c</sub>
                    </>
                  ) : (
                    <>
                      c<sub>p</sub>
                    </>
                  )
                }
                value={inputs.cpC}
                min={500}
                max={2500}
                step={0.5}
                unit={cpUnit}
                accent="#38BDF8"
                inputWidthClass="w-[84px]"
                toDisplay={(v) => specificHeatToDisplay(v, unitSystem)}
                fromDisplay={(v) => specificHeatFromDisplay(v, unitSystem)}
                inputDecimals={unitSystem === 'SI' ? 1 : 4}
                onChange={(cpC) => onChange({ cpC })}
              />
              <SliderControl
                label="Specific Heat Ratio"
                symbol={
                  realActive ? (
                    <>
                      γ<sub>c</sub>
                    </>
                  ) : (
                    'γ'
                  )
                }
                value={inputs.gammaC}
                min={1.1}
                max={1.67}
                step={0.005}
                accent="#38BDF8"
                inputDecimals={3}
                onChange={(gammaC) => onChange({ gammaC })}
              />
            </div>

            {realActive && (
              <div className="space-y-3 rounded-md border border-panel-border bg-obsidian/60 p-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-combustion">
                  Hot Section (Combustor / Turbine / Nozzle)
                </div>
                <SliderControl
                  label="Specific Heat"
                  symbol={
                    <>
                      c<sub>p,t</sub>
                    </>
                  }
                  value={inputs.cpT}
                  min={500}
                  max={2500}
                  step={0.5}
                  unit={cpUnit}
                  accent="#F97316"
                  inputWidthClass="w-[84px]"
                  toDisplay={(v) => specificHeatToDisplay(v, unitSystem)}
                  fromDisplay={(v) => specificHeatFromDisplay(v, unitSystem)}
                  inputDecimals={unitSystem === 'SI' ? 1 : 4}
                  onChange={(cpT) => onChange({ cpT })}
                />
                <SliderControl
                  label="Specific Heat Ratio"
                  symbol={
                    <>
                      γ<sub>t</sub>
                    </>
                  }
                  value={inputs.gammaT}
                  min={1.1}
                  max={1.67}
                  step={0.005}
                  accent="#F97316"
                  inputDecimals={3}
                  onChange={(gammaT) => onChange({ gammaT })}
                />
              </div>
            )}

            {realActive && inputs.afterburner && (
              <div className="space-y-3 rounded-md border border-panel-border bg-obsidian/60 p-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-afterburner">
                  Afterburner Section (Reheat / Exhaust)
                </div>
                <SliderControl
                  label="Specific Heat"
                  symbol={
                    <>
                      c<sub>p,ab</sub>
                    </>
                  }
                  value={inputs.cpAB}
                  min={500}
                  max={2500}
                  step={0.5}
                  unit={cpUnit}
                  accent="#EF4444"
                  inputWidthClass="w-[84px]"
                  toDisplay={(v) => specificHeatToDisplay(v, unitSystem)}
                  fromDisplay={(v) => specificHeatFromDisplay(v, unitSystem)}
                  inputDecimals={unitSystem === 'SI' ? 1 : 4}
                  onChange={(cpAB) => onChange({ cpAB })}
                />
                <SliderControl
                  label="Specific Heat Ratio"
                  symbol={
                    <>
                      γ<sub>ab</sub>
                    </>
                  }
                  value={inputs.gammaAB}
                  min={1.1}
                  max={1.67}
                  step={0.005}
                  accent="#EF4444"
                  inputDecimals={3}
                  onChange={(gammaAB) => onChange({ gammaAB })}
                />
              </div>
            )}
          </div>
        )}
      </section>
    </aside>
  );
}
