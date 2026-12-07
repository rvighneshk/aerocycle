import type { EngineInputs, GasProperties, StationId } from './types';

/** Build a calorically-perfect gas with R derived consistently from γ and cp. */
export function makeGas(gamma: number, cp: number): GasProperties {
  return { gamma, cp, R: (cp * (gamma - 1)) / gamma };
}

/** Ideal-cycle working fluid (spec §2.2): γ = 1.4, cp = 1004.5 J/(kg·K) throughout. */
export const IDEAL_GAMMA = 1.4;
export const IDEAL_CP = 1004.5;
export const IDEAL_GAS: GasProperties = makeGas(IDEAL_GAMMA, IDEAL_CP);

/** Exact conversion: 1 kg/(N·s) → lbm/(lbf·h) = 3600 · g0. */
export const TSFC_SI_TO_IMPERIAL = 3600 * 9.806_65;
/** Exact conversion: 1 N/(kg/s) → lbf/(lbm/s) = 1 / g0. */
export const SPECIFIC_THRUST_SI_TO_IMPERIAL = 1 / 9.806_65;

/** Typical hydrocarbon jet fuel lower heating value [J/kg] (measured at 298.15 K). */
export const JET_A_HEATING_VALUE = 43.0e6;

/** Standard enthalpy-of-reaction reference temperature for LHV [K] (25 °C). */
export const T_REF_STANDARD = 298.15;

/**
 * Nominal axial Mach numbers used to back out *static* properties at internal
 * stations. They do not affect stagnation quantities or performance.
 */
export const DEFAULT_STATION_MACH: Record<Exclude<StationId, '0' | '9' | '19'>, number> = {
  '2': 0.5,
  '13': 0.45,
  '3': 0.3,
  '4': 0.15,
  '5': 0.4,
  '7': 0.25,
};

export const DEFAULT_INPUTS: EngineInputs = {
  engineType: 'turbojet',
  afterburner: false,
  mode: 'real',

  altitude: 11_000,
  flightSpeedMode: 'mach',
  mach0: 0.85,
  velocity0: 250,
  deltaTIsa: 0,
  ambientTemperatureOverride: null,
  ambientPressureOverride: null,

  piC: 12,
  piF: 1.6,
  bypassRatio: 5,
  Tt4: 1500,
  Tt7: 2000,
  QR: JET_A_HEATING_VALUE,
  enthalpyDatum: '298.15K',

  efficiencyModel: 'isentropic',
  etaD: 0.97,
  etaC: 0.87,
  etaF: 0.89,
  etaB: 0.99,
  piB: 0.96,
  etaT: 0.9,
  etaM: 0.99,
  etaN: 0.98,
  etaFN: 0.98,
  etaAB: 0.96,
  piAB: 0.97,
  eC: 0.9,
  eF: 0.89,
  eT: 0.91,

  gammaC: 1.4,
  cpC: 1004.5,
  gammaT: 1.33,
  cpT: 1156,
  gammaAB: 1.3,
  cpAB: 1243,

  coreNozzle: 'convergent',
  fanNozzle: 'convergent',

  stationMach: {},
};

/** Merge a partial input record with defaults. */
export function createInputs(partial: Partial<EngineInputs> = {}): EngineInputs {
  return {
    ...DEFAULT_INPUTS,
    ...partial,
    stationMach: { ...DEFAULT_INPUTS.stationMach, ...(partial.stationMach ?? {}) },
  };
}

export interface EnginePreset {
  id: string;
  name: string;
  description: string;
  inputs: Partial<EngineInputs>;
}

/**
 * Representative (public-domain, approximate) design points for classic engines.
 * Values are cycle-analysis approximations for teaching, not manufacturer data.
 */
export const ENGINE_PRESETS: EnginePreset[] = [
  {
    id: 'olympus-593',
    name: 'Concorde Olympus 593',
    description: 'Supersonic-cruise twin-spool turbojet, Mach 2.0 at ~16 km (dry supercruise).',
    inputs: {
      engineType: 'turbojet',
      afterburner: false,
      mode: 'real',
      altitude: 16_000,
      mach0: 2.0,
      piC: 15.5,
      Tt4: 1450,
      Tt7: 1700,
      etaD: 0.95,
      coreNozzle: 'adapted',
    },
  },
  {
    id: 'cfm56',
    name: 'CFM56 High-Bypass Turbofan',
    description: 'Subsonic airliner separate-exhaust turbofan at Mach 0.8 cruise, 35 000 ft.',
    inputs: {
      engineType: 'turbofan',
      afterburner: false,
      mode: 'real',
      altitude: 10_668,
      mach0: 0.8,
      piC: 27,
      piF: 1.6,
      bypassRatio: 5.5,
      Tt4: 1500,
      coreNozzle: 'convergent',
      fanNozzle: 'convergent',
    },
  },
  {
    id: 'f100',
    name: 'F100 Afterburning Fighter Engine',
    description: 'Low-bypass afterburning turbofan (core afterburner model), Mach 0.9 at 11 km.',
    inputs: {
      engineType: 'turbofan',
      afterburner: true,
      mode: 'real',
      altitude: 11_000,
      mach0: 0.9,
      piC: 24,
      piF: 3.0,
      bypassRatio: 0.7,
      Tt4: 1670,
      Tt7: 2000,
      coreNozzle: 'adapted',
      fanNozzle: 'convergent',
    },
  },
];
