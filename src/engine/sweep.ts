import { solveCycle } from './solver';
import type { EngineInputs } from './types';

export type SweepParameter = 'piC' | 'mach0' | 'Tt4' | 'bypassRatio';

export interface SweepConfig {
  parameter: SweepParameter;
  min: number;
  max: number;
  steps?: number;
}

export interface SweepPoint {
  x: number;
  valid: boolean;
  specificThrust: number;
  specificThrustTotal: number;
  tsfc: number;
  etaTh: number;
  etaP: number;
  etaO: number;
  choked: boolean;
}

export interface SweepResult {
  parameter: SweepParameter;
  points: SweepPoint[];
  validPoints: SweepPoint[];
  optMaxThrust: SweepPoint | null;
  optMinTsfc: SweepPoint | null;
  optMaxEtaO: SweepPoint | null;
}

export const SWEEP_DEFAULTS: Record<
  SweepParameter,
  { label: string; symbol: string; unit: string; min: number; max: number; steps: number }
> = {
  piC: { label: 'Compressor Pressure Ratio', symbol: 'πc', unit: '', min: 2, max: 45, steps: 44 },
  mach0: { label: 'Flight Mach Number', symbol: 'M₀', unit: '', min: 0, max: 3.0, steps: 45 },
  Tt4: { label: 'Turbine Inlet Temperature', symbol: 'T₀₄', unit: 'K', min: 1000, max: 2100, steps: 45 },
  bypassRatio: { label: 'Bypass Ratio', symbol: 'B', unit: '', min: 0.2, max: 12, steps: 45 },
};

/**
 * Sweep a single engine parameter across [min, max] while holding all other inputs fixed.
 * Pure, UI-agnostic kernel function.
 */
export function runParametricSweep(
  baseInputs: Partial<EngineInputs>,
  config: SweepConfig,
): SweepResult {
  const steps = Math.max(2, Math.round(config.steps ?? SWEEP_DEFAULTS[config.parameter].steps));
  const points: SweepPoint[] = [];

  for (let i = 0; i < steps; i++) {
    const x = config.min + ((config.max - config.min) * i) / (steps - 1);
    const patch: Partial<EngineInputs> = { ...baseInputs, [config.parameter]: x };
    if (config.parameter === 'mach0') {
      patch.flightSpeedMode = 'mach';
    }
    // Keep piF <= piC when sweeping piC in turbofan mode
    if (config.parameter === 'piC' && patch.piF !== undefined && patch.piF > x) {
      patch.piF = x;
    }
    const res = solveCycle(patch);
    const p = res.performance;
    if (res.valid && p && p.specificThrust > 0 && Number.isFinite(p.tsfc)) {
      points.push({
        x,
        valid: true,
        specificThrust: p.specificThrust,
        specificThrustTotal: p.specificThrustTotal,
        tsfc: p.tsfc,
        etaTh: p.etaTh,
        etaP: p.etaP,
        etaO: p.etaO,
        choked: Boolean(res.nozzles.core?.choked),
      });
    } else {
      points.push({
        x,
        valid: false,
        specificThrust: Number.NaN,
        specificThrustTotal: Number.NaN,
        tsfc: Number.NaN,
        etaTh: Number.NaN,
        etaP: Number.NaN,
        etaO: Number.NaN,
        choked: false,
      });
    }
  }

  const validPoints = points.filter((pt) => pt.valid);
  let optMaxThrust: SweepPoint | null = null;
  let optMinTsfc: SweepPoint | null = null;
  let optMaxEtaO: SweepPoint | null = null;

  for (const pt of validPoints) {
    if (!optMaxThrust || pt.specificThrust > optMaxThrust.specificThrust) optMaxThrust = pt;
    if (!optMinTsfc || pt.tsfc < optMinTsfc.tsfc) optMinTsfc = pt;
    if (Number.isFinite(pt.etaO) && (!optMaxEtaO || pt.etaO > optMaxEtaO.etaO)) optMaxEtaO = pt;
  }

  return {
    parameter: config.parameter,
    points,
    validPoints,
    optMaxThrust,
    optMinTsfc,
    optMaxEtaO,
  };
}
