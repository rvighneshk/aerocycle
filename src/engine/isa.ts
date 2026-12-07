import type { AmbientState } from './types';

/**
 * International Standard Atmosphere (ICAO Doc 7488 / ISO 2533 / US Std. Atm. 1976)
 * for geopotential altitudes 0 – 20 km (troposphere + lower stratosphere).
 */
export const ISA = {
  T0: 288.15, // K, sea-level temperature
  P0: 101_325, // Pa, sea-level pressure
  rho0: 1.225, // kg/m³
  R: 287.052_87, // J/(kg·K), specific gas constant for dry air
  gamma: 1.4,
  g0: 9.806_65, // m/s²
  lapseRate: 0.0065, // K/m (troposphere)
  tropopause: 11_000, // m
  maxAltitude: 20_000, // m
  /** Temperature at the tropopause [K]. */
  T11: 216.65,
} as const;

/** Exponent g0 / (L·R) ≈ 5.255 88 for the troposphere pressure law. */
const TROPO_EXPONENT = ISA.g0 / (ISA.lapseRate * ISA.R);
/** Pressure at the tropopause [Pa] ≈ 22 632.06 Pa. */
export const P_TROPOPAUSE = ISA.P0 * Math.pow(ISA.T11 / ISA.T0, TROPO_EXPONENT);

/** Standard-day static temperature [K] at geopotential altitude h [m]. */
export function isaTemperature(h: number): number {
  assertAltitude(h);
  return h <= ISA.tropopause ? ISA.T0 - ISA.lapseRate * h : ISA.T11;
}

/** Standard-day static pressure [Pa] at geopotential altitude h [m]. */
export function isaPressure(h: number): number {
  assertAltitude(h);
  if (h <= ISA.tropopause) {
    return ISA.P0 * Math.pow(isaTemperature(h) / ISA.T0, TROPO_EXPONENT);
  }
  return P_TROPOPAUSE * Math.exp((-ISA.g0 * (h - ISA.tropopause)) / (ISA.R * ISA.T11));
}

/**
 * Full ambient state at altitude h with optional ISA temperature deviation.
 * Following standard practice for non-standard days, ΔT shifts temperature
 * (and hence density / speed of sound) but leaves the pressure–altitude law intact.
 */
export function isaAtmosphere(h: number, deltaT = 0): AmbientState {
  if (!Number.isFinite(deltaT)) {
    throw new RangeError(`ISA temperature deviation ΔT must be finite; got ${deltaT}.`);
  }
  const T = isaTemperature(h) + deltaT;
  const P = isaPressure(h);
  if (T <= 0) throw new RangeError(`Non-physical ambient temperature ${T} K (ΔT = ${deltaT} K).`);
  return {
    altitude: h,
    T,
    P,
    rho: P / (ISA.R * T),
    a: Math.sqrt(ISA.gamma * ISA.R * T),
    deltaT,
    layer: h <= ISA.tropopause ? 'troposphere' : 'stratosphere',
    overridden: false,
  };
}

/**
 * Ambient state with optional manual overrides of Ta and/or Pa
 * (for test-cell / non-standard-day studies).
 * Overrides are evaluated prior to checking T > 0 so a valid TaOverride
 * succeeds regardless of deltaT.
 */
export function ambientState(
  h: number,
  deltaT = 0,
  TaOverride: number | null = null,
  PaOverride: number | null = null,
): AmbientState {
  const Tstd = isaTemperature(h);
  const Pstd = isaPressure(h);
  const overridden = TaOverride !== null || PaOverride !== null;
  if (TaOverride === null && !Number.isFinite(deltaT)) {
    throw new RangeError(`ISA temperature deviation ΔT must be finite; got ${deltaT}.`);
  }
  const T = TaOverride ?? Tstd + deltaT;
  const P = PaOverride ?? Pstd;
  if (!Number.isFinite(T) || !(T > 0) || !Number.isFinite(P) || !(P > 0)) {
    throw new RangeError(`Ambient temperature (${T} K) and pressure (${P} Pa) must be finite and positive.`);
  }
  return {
    altitude: h,
    T,
    P,
    rho: P / (ISA.R * T),
    a: Math.sqrt(ISA.gamma * ISA.R * T),
    deltaT: TaOverride !== null ? 0 : deltaT,
    layer: h <= ISA.tropopause ? 'troposphere' : 'stratosphere',
    overridden,
  };
}

function assertAltitude(h: number): void {
  if (!Number.isFinite(h) || h < 0 || h > ISA.maxAltitude) {
    throw new RangeError(`Altitude ${h} m outside ISA model range [0, ${ISA.maxAltitude}] m.`);
  }
}
