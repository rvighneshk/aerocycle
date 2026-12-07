import { Download, Flame, Layers, RotateCcw } from 'lucide-react';
import { ENGINE_PRESETS } from '../engine';
import type { EngineInputs, EngineType } from '../engine';
import type { DisplayMode, UnitSystem } from '../utils/units';

interface HeaderProps {
  inputs: EngineInputs;
  displayMode: DisplayMode;
  unitSystem: UnitSystem;
  activePresetId: string | null;
  canExport: boolean;
  onEngineTypeChange: (type: EngineType) => void;
  onAfterburnerToggle: () => void;
  onDisplayModeChange: (mode: DisplayMode) => void;
  onSelectPreset: (presetId: string) => void;
  onUnitSystemChange: (unit: UnitSystem) => void;
  onReset: () => void;
  onExport: () => void;
}

export function Header({
  inputs,
  displayMode,
  unitSystem,
  activePresetId,
  canExport,
  onEngineTypeChange,
  onAfterburnerToggle,
  onDisplayModeChange,
  onSelectPreset,
  onUnitSystemChange,
  onReset,
  onExport,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-panel-border bg-panel/95 px-4 py-2.5 backdrop-blur-md">
      {/* Brand mark */}
      <div className="flex items-center gap-3">
        <div className="leading-tight">
          <div className="flex items-center gap-2">
            <span className="text-base font-bold tracking-tight text-ink">
              Aero<span className="text-cold">Cycle</span>
            </span>
            <span
              title="Simplified 1D subset of SAE AS755 station nomenclature"
              className="rounded border border-panel-border bg-obsidian px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted"
            >
              AS755 Stations
            </span>
          </div>
          <p className="hidden text-[11px] text-ink-muted sm:block">
            Jet Propulsion &amp; Brayton Cycle Simulator
          </p>
        </div>
      </div>

      {/* Primary configuration controls */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Engine type segmented toggle */}
        <div
          className="inline-flex rounded-md border border-panel-border bg-obsidian p-0.5 text-xs font-medium"
          role="group"
          aria-label="Engine configuration"
        >
          {(['turbojet', 'turbofan'] as const).map((type) => {
            const active = inputs.engineType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => onEngineTypeChange(type)}
                className={`rounded px-2.5 py-1 transition-colors ${
                  active
                    ? 'bg-cold/15 text-cold ring-1 ring-cold/40'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {type === 'turbojet' ? 'Turbojet' : 'Turbofan'}
              </button>
            );
          })}
        </div>

        {/* Afterburner toggle */}
        <button
          type="button"
          onClick={onAfterburnerToggle}
          aria-pressed={inputs.afterburner}
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            inputs.afterburner
              ? 'border-afterburner/50 bg-afterburner/15 text-afterburner'
              : 'border-panel-border bg-obsidian text-ink-muted hover:border-panel-border hover:text-ink'
          }`}
        >
          <Flame className="h-3.5 w-3.5" />
          <span>{inputs.afterburner ? 'Afterburner ON' : 'Dry'}</span>
        </button>

        {/* Cycle mode: Ideal / Real / Compare */}
        <div
          className="inline-flex rounded-md border border-panel-border bg-obsidian p-0.5 text-xs font-medium"
          role="group"
          aria-label="Cycle analysis mode"
        >
          {(
            [
              { id: 'ideal', label: 'Ideal' },
              { id: 'real', label: 'Real' },
              { id: 'compare', label: 'Compare' },
            ] as const
          ).map((item) => {
            const active = displayMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onDisplayModeChange(item.id)}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition-colors ${
                  active
                    ? item.id === 'compare'
                      ? 'bg-nominal/15 text-nominal ring-1 ring-nominal/40'
                      : 'bg-compression/15 text-compression ring-1 ring-compression/40'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.id === 'compare' && <Layers className="h-3 w-3" />}
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Preset selector */}
        <label className="inline-flex items-center gap-1.5">
          <span className="sr-only">Engine preset</span>
          <select
            value={activePresetId ?? 'custom'}
            onChange={(e) => {
              if (e.target.value !== 'custom') onSelectPreset(e.target.value);
            }}
            className="rounded-md border border-panel-border bg-obsidian px-2.5 py-1.5 text-xs font-medium text-ink outline-none transition-colors hover:border-cold/40 focus:border-cold"
          >
            <option value="custom" disabled>
              Custom Design Point
            </option>
            {ENGINE_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>
        </label>

        {/* Unit system toggle */}
        <div
          className="inline-flex rounded-md border border-panel-border bg-obsidian p-0.5 font-mono text-[11px] font-medium"
          role="group"
          aria-label="Unit system"
        >
          {(['SI', 'Imperial'] as const).map((unit) => {
            const active = unitSystem === unit;
            return (
              <button
                key={unit}
                type="button"
                onClick={() => onUnitSystemChange(unit)}
                className={`rounded px-2 py-1 transition-colors ${
                  active ? 'bg-panel-elevated text-ink ring-1 ring-panel-border' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {unit === 'SI' ? 'SI' : 'IMP'}
              </button>
            );
          })}
        </div>

        {/* Reset & Export */}
        <button
          type="button"
          onClick={onReset}
          title="Reset to default parameters"
          className="inline-flex items-center justify-center rounded-md border border-panel-border bg-obsidian p-1.5 text-ink-muted transition-colors hover:border-cold/40 hover:text-ink"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onExport}
          disabled={!canExport}
          className="inline-flex items-center gap-1.5 rounded-md border border-cold/40 bg-cold/10 px-2.5 py-1.5 text-xs font-semibold text-cold transition-colors hover:bg-cold/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Export</span>
        </button>
      </div>
    </header>
  );
}
