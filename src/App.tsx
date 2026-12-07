import { useMemo, useState } from 'react';
import { Activity, AlertTriangle, LineChart, OctagonAlert } from 'lucide-react';
import {
  createInputs,
  ENGINE_PRESETS,
  solveCycle,
  solveIdealAndReal,
  type EngineInputs,
  type EngineType,
  type StationId,
  type SweepParameter,
} from './engine';
import { Header } from './components/Header';
import { ControlSidebar } from './components/ControlSidebar';
import { KpiStrip } from './components/KpiStrip';
import { EngineCutaway } from './components/EngineCutaway';
import { BraytonChart } from './components/BraytonChart';
import { StationInspector } from './components/StationInspector';
import { TradeStudy } from './components/TradeStudy';
import { exportCycleReport, type DisplayMode, type UnitSystem } from './utils/units';

type WorkspaceTab = 'analyzer' | 'trade-study';

export default function App() {
  const [inputs, setInputs] = useState<EngineInputs>(() => createInputs());
  const [displayMode, setDisplayMode] = useState<DisplayMode>('real');
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('SI');
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [selectedStation, setSelectedStation] = useState<StationId>('4');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('analyzer');

  const { primary, idealRef } = useMemo(() => {
    if (displayMode === 'compare') {
      const { ideal, real } = solveIdealAndReal(inputs);
      return { primary: real, idealRef: ideal };
    }
    return {
      primary: solveCycle({ ...inputs, mode: displayMode }),
      idealRef: null,
    };
  }, [inputs, displayMode]);

  // Fall back gracefully if a station (e.g. 7, 13, 19) is removed by toggling config
  const effectiveStation: StationId = primary.stationMap[selectedStation]
    ? selectedStation
    : primary.stations[0]?.id ?? '0';

  const updateInputs = (patch: Partial<EngineInputs>) => {
    setActivePresetId(null);
    setInputs((prev) => ({ ...prev, ...patch }));
  };

  const handleEngineTypeChange = (engineType: EngineType) => {
    updateInputs({ engineType });
  };

  const handleAfterburnerToggle = () => {
    updateInputs({ afterburner: !inputs.afterburner });
  };

  const handleDisplayModeChange = (mode: DisplayMode) => {
    setDisplayMode(mode);
    setInputs((prev) => ({ ...prev, mode: mode === 'ideal' ? 'ideal' : 'real' }));
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = ENGINE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    const merged = createInputs(preset.inputs);
    setInputs(merged);
    if (displayMode === 'ideal' && merged.mode === 'real') {
      setDisplayMode('real');
    }
  };

  const handleApplySweepValue = (param: SweepParameter, value: number) => {
    if (param === 'piC') {
      updateInputs({ piC: value, piF: Math.min(inputs.piF, value) });
    } else if (param === 'mach0') {
      updateInputs({ flightSpeedMode: 'mach', mach0: value });
    } else {
      updateInputs({ [param]: value });
    }
  };

  const handleReset = () => {
    setActivePresetId(null);
    setInputs(createInputs());
    setDisplayMode('real');
    setSelectedStation('4');
  };

  return (
    <div className="flex min-h-screen flex-col bg-obsidian text-ink">
      <Header
        inputs={inputs}
        displayMode={displayMode}
        unitSystem={unitSystem}
        activePresetId={activePresetId}
        canExport={primary.valid}
        onEngineTypeChange={handleEngineTypeChange}
        onAfterburnerToggle={handleAfterburnerToggle}
        onDisplayModeChange={handleDisplayModeChange}
        onSelectPreset={handleSelectPreset}
        onUnitSystemChange={setUnitSystem}
        onReset={handleReset}
        onExport={() => exportCycleReport(primary, unitSystem)}
      />

      <div className="flex flex-1 flex-col lg:flex-row">
        <ControlSidebar
          inputs={inputs}
          ambient={primary.ambient}
          displayMode={displayMode}
          unitSystem={unitSystem}
          onChange={updateInputs}
        />

        {/* Main Telemetry Workspace */}
        <main className="telemetry-grid flex-1 space-y-4 overflow-y-auto p-4 lg:h-[calc(100vh-53px)] lg:p-5">
          {/* Workspace Mode Switcher + Live Status */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex rounded-md border border-panel-border bg-panel p-0.5 text-xs font-semibold"
              role="tablist"
              aria-label="Workspace view"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'analyzer'}
                onClick={() => setActiveTab('analyzer')}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 transition-colors ${
                  activeTab === 'analyzer'
                    ? 'bg-cold/15 text-cold ring-1 ring-cold/40'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Activity className="h-3.5 w-3.5" />
                Cycle Analyzer
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'trade-study'}
                onClick={() => setActiveTab('trade-study')}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 transition-colors ${
                  activeTab === 'trade-study'
                    ? 'bg-nominal/15 text-nominal ring-1 ring-nominal/40'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <LineChart className="h-3.5 w-3.5" />
                Parametric Trade Study
              </button>
            </div>

            <div className="tabular-telemetry flex items-center gap-2 text-[11px] text-ink-muted">
              <span
                className={`h-2 w-2 rounded-full ${
                  primary.valid ? 'bg-nominal' : 'bg-afterburner'
                }`}
              />
              <span>{primary.valid ? 'Solver Nominal' : 'Operating Point Invalid'}</span>
            </div>
          </div>

          {/* Error / Warning Banners */}
          {primary.errors.length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-afterburner/40 bg-afterburner/10 px-3.5 py-2.5 text-xs text-ink"
            >
              <OctagonAlert className="mt-0.5 h-4 w-4 shrink-0 text-afterburner" />
              <div className="space-y-0.5">
                <p className="font-semibold text-afterburner">Invalid Operating Point</p>
                {primary.errors.map((err) => (
                  <p key={err} className="text-ink/90">
                    {err}
                  </p>
                ))}
              </div>
            </div>
          )}

          {primary.valid && primary.warnings.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-compression/35 bg-compression/10 px-3.5 py-2 text-xs text-compression">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-3.5 w-3.5" />
                Notice
              </span>
              {primary.warnings.map((w) => (
                <span key={w} className="text-ink/90">
                  {w}
                </span>
              ))}
            </div>
          )}

          {/* Top KPI Strip (always visible for immediate feedback) */}
          <KpiStrip
            primary={primary}
            idealRef={idealRef}
            displayMode={displayMode}
            unitSystem={unitSystem}
          />

          {activeTab === 'analyzer' ? (
            <>
              {/* Center Visuals Grid: Interactive Cutaway + Live T-s Diagram */}
              <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <EngineCutaway
                  result={primary}
                  selectedStation={effectiveStation}
                  unitSystem={unitSystem}
                  activePresetId={activePresetId}
                  onSelectStation={setSelectedStation}
                />
                <BraytonChart
                  primary={primary}
                  idealRef={idealRef}
                  displayMode={displayMode}
                  selectedStation={effectiveStation}
                  unitSystem={unitSystem}
                  onSelectStation={setSelectedStation}
                />
              </section>

              {/* Bottom Panel: Station-by-Station LaTeX Derivation Inspector */}
              <StationInspector
                result={primary}
                selectedStation={effectiveStation}
                unitSystem={unitSystem}
                onSelectStation={setSelectedStation}
              />
            </>
          ) : (
            <TradeStudy
              inputs={inputs}
              displayMode={displayMode}
              unitSystem={unitSystem}
              onApplyValue={handleApplySweepValue}
            />
          )}
        </main>
      </div>
    </div>
  );
}
