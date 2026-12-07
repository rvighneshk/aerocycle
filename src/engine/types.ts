/**
 * AeroCycle physics kernel — public type definitions.
 *
 * Units (SI throughout the kernel):
 *   temperature K · pressure Pa · velocity m/s · specific heat J/(kg·K)
 *   heating value J/kg · entropy J/(kg·K) · specific thrust N/(kg/s) · TSFC kg/(N·s)
 *
 * Station numbering uses a simplified 1D subset of SAE AS755:
 *   0 (free stream), 2 (diffuser exit), 13 (fan exit), 3 (compressor exit),
 *   4 (combustor exit), 5 (turbine exit), 7 (afterburner exit),
 *   9 (core nozzle exit), 19 (fan nozzle exit).
 */

export type EngineType = 'turbojet' | 'turbofan';
export type CycleMode = 'ideal' | 'real';
/** `convergent` → choke check + pressure thrust; `adapted` → design-adapted full expansion (P9 = Pa). */
export type NozzleType = 'convergent' | 'adapted';
export type EfficiencyModel = 'isentropic' | 'polytropic';
export type FlightSpeedMode = 'mach' | 'velocity';
/** Reference temperature datum for real-cycle combustor/afterburner LHV enthalpy balance. */
export type EnthalpyDatum = '298.15K' | '0K';

export type StationId = '0' | '2' | '13' | '3' | '4' | '5' | '7' | '9' | '19';
export type FlowStream = 'freestream' | 'inlet' | 'core' | 'bypass';

export type ThermoTag =
  | 'REFERENCE'
  | 'RAM COMPRESSION'
  | 'COMPRESSION'
  | 'EXPANSION'
  | 'ISENTROPIC'
  | 'ADIABATIC'
  | 'NON-ISENTROPIC'
  | 'HEAT ADDITION'
  | 'ISOBARIC'
  | 'NON-ISOBARIC'
  | 'WORK INPUT'
  | 'WORK EXTRACTION'
  | 'CHOKED FLOW'
  | 'SUBSONIC EXIT'
  | 'SONIC EXIT'
  | 'SUPERSONIC EXIT'
  | 'FULLY EXPANDED'
  | 'UNDEREXPANDED';

/** Calorically-perfect gas description. R is derived: R = cp(γ − 1)/γ. */
export interface GasProperties {
  gamma: number;
  cp: number;
  R: number;
}

/** Flat input record — maps 1:1 onto UI sliders/controls. */
export interface EngineInputs {
  engineType: EngineType;
  afterburner: boolean;
  mode: CycleMode;

  // ── Flight condition ──────────────────────────────────────────
  /** Geopotential altitude [m], 0 – 20 000. */
  altitude: number;
  /** Whether flight speed is specified by Mach number or free-stream velocity. */
  flightSpeedMode: FlightSpeedMode;
  /** Flight Mach number M0 (used when flightSpeedMode === 'mach'). */
  mach0: number;
  /** Free-stream flight velocity u0 [m/s] (used when flightSpeedMode === 'velocity'). */
  velocity0: number;
  /** ISA temperature deviation [K] (e.g. +15 for a hot day). Pressure is unaffected. */
  deltaTIsa: number;
  /** Manual ambient override [K]; replaces ISA temperature when set. */
  ambientTemperatureOverride: number | null;
  /** Manual ambient override [Pa]; replaces ISA pressure when set. */
  ambientPressureOverride: number | null;

  // ── Design parameters ────────────────────────────────────────
  /** Overall compressor pressure ratio P03/P02. */
  piC: number;
  /** Fan pressure ratio P013/P02 (turbofan only). */
  piF: number;
  /** Bypass ratio B = ṁ_bypass / ṁ_core (turbofan only). */
  bypassRatio: number;
  /** Turbine inlet stagnation temperature T04 [K]. */
  Tt4: number;
  /** Afterburner exit stagnation temperature T07 [K] (afterburner only, SAE AS755 Station 7). */
  Tt7: number;
  /** Fuel lower heating value Q_R [J/kg] (standard LHV measured at 298.15 K). */
  QR: number;
  /** Combustor/afterburner enthalpy reference datum ('298.15K' standard LHV datum, or '0K' Mattingly Ch. 7 approximation). */
  enthalpyDatum: EnthalpyDatum;

  // ── Component performance (real mode only) ───────────────────
  efficiencyModel: EfficiencyModel;
  etaD: number;
  etaC: number;
  etaF: number;
  etaB: number;
  piB: number;
  etaT: number;
  etaM: number;
  etaN: number;
  etaFN: number;
  etaAB: number;
  piAB: number;
  /** Polytropic efficiencies (used when efficiencyModel === 'polytropic'). */
  eC: number;
  eF: number;
  eT: number;

  // ── Gas properties (ideal uses gammaC/cpC uniformly; real uses cold/hot/ab) ──
  gammaC: number;
  cpC: number;
  gammaT: number;
  cpT: number;
  gammaAB: number;
  cpAB: number;

  coreNozzle: NozzleType;
  fanNozzle: NozzleType;

  /**
   * Assumed axial Mach numbers used only to report *static* T, P at internal
   * stations (cycle analysis is stagnation-based and does not fix these).
   */
  stationMach: Partial<Record<StationId, number>>;
}

export interface AmbientState {
  altitude: number;
  /** Static temperature [K]. */
  T: number;
  /** Static pressure [Pa]. */
  P: number;
  /** Density [kg/m³]. */
  rho: number;
  /** Speed of sound [m/s] using ISA R and γ = 1.4. */
  a: number;
  deltaT: number;
  layer: 'troposphere' | 'stratosphere';
  overridden: boolean;
}

export interface TsCoordinate {
  /** Specific entropy relative to the ambient static state [J/(kg·K)]. */
  s: number;
  /** Temperature [K]. */
  T: number;
}

export interface Station {
  id: StationId;
  name: string;
  component: string;
  stream: FlowStream;
  /** Upstream station this one was computed from (null for free stream). */
  from: StationId | null;
  /** Stagnation temperature [K]. */
  T0: number;
  /** Stagnation pressure [Pa]. */
  P0: number;
  /** Static temperature [K]. */
  T: number;
  /** Static pressure [Pa]. */
  P: number;
  mach: number;
  /** Axial velocity [m/s]. */
  velocity: number;
  /** Entropy relative to ambient static state [J/(kg·K)]; for stations 9/19 this is the exit (static) state. */
  s: number;
  /** Entropy change across the process ending at this station [J/(kg·K)]. */
  deltaS: number;
  gas: GasProperties;
  tags: ThermoTag[];
  explanation: string;
  latexSymbolic: string[];
  latexSubstituted: string[];
  /** Point to plot on the T–s diagram (stagnation state; static exit state for 9 / 19). */
  ts: TsCoordinate;
}

export interface NozzleResult {
  stream: 'core' | 'bypass';
  type: NozzleType;
  inletT0: number;
  inletP0: number;
  /** Nozzle pressure ratio P0_inlet / Pa. */
  npr: number;
  /** Critical pressure ratio P0/P* (includes nozzle efficiency). */
  criticalPressureRatio: number;
  /** True when the throat is sonic (NPR ≥ critical). */
  choked: boolean;
  exitT: number;
  exitP: number;
  exitMach: number;
  exitVelocity: number;
  /** Nozzle mass flow per unit core air flow (1 + f + f_ab for core, B for bypass). */
  massFlowRatio: number;
  /** Exit area per unit core air mass flow A9/ṁ_core [m²·s/kg]. */
  areaPerCoreFlow: number;
  /** Sonic throat area per unit core air mass flow A8/ṁ_core [m²·s/kg] when choked; null when unchoked. */
  throatAreaPerCoreFlow: number | null;
  /** Exit-to-throat area ratio A_exit/A* when choked (1 for choked convergent, ≥1 for supersonic adapted); null when unchoked. */
  areaRatio: number | null;
  /** Momentum thrust per unit core air [N·s/kg] (excludes ram drag). */
  momentumThrust: number;
  /** Pressure thrust per unit core air [N·s/kg]. */
  pressureThrust: number;
  /** Equivalent fully-expanded velocity u_eff = u9 + (P9 − Pa)A9/ṁ9 [m/s]. */
  effectiveVelocity: number;
}

export interface PerformanceMetrics {
  /** Flight velocity u0 [m/s]. */
  u0: number;
  /** Primary burner fuel–air ratio (per unit core air). */
  f: number;
  /** Afterburner fuel–air ratio (per unit core air). */
  fAB: number;
  /** Total fuel–air ratio f + f_ab (per unit core air). */
  fTotal: number;
  /** Specific thrust per unit *total* engine inlet air flow F/ṁ_0 = F/[(1+B)ṁ_c] [N·s/kg]. */
  specificThrust: number;
  /** Specific thrust per unit *core* air flow F/ṁ_c [N·s/kg] (equals specificThrust for turbojets). */
  specificThrustCore: number;
  /** Total gross thrust (momentum + pressure) per unit total inlet air F_g/ṁ_0 [N·s/kg]. */
  grossThrust: number;
  /** Ram drag per unit total inlet air (= u0) [N·s/kg]. */
  ramDrag: number;
  /** Core-stream net thrust contribution per unit total inlet air [N·s/kg]. */
  coreThrust: number;
  /** Bypass-stream net thrust contribution per unit total inlet air [N·s/kg]. */
  fanThrust: number;
  /** Total pressure-thrust contribution per unit total inlet air [N·s/kg]. */
  pressureThrust: number;
  /** Thrust-specific fuel consumption [kg/(N·s)]. */
  tsfc: number;
  /** TSFC in mg/(N·s). */
  tsfcMg: number;
  /** TSFC in lbm/(lbf·h). */
  tsfcImperial: number;
  /** Fuel chemical power per unit core air f_tot · Q_R [J/kg]. */
  heatInput: number;
  /** Engine-frame kinetic-energy rise per unit core air [J/kg] (using effective exhaust velocities). */
  deltaKE: number;
  /** Ground-frame propulsive mechanical jet power per unit core air: F·u0/ṁ_c + wake KE loss = ΔKE + ½ f_tot u0² [J/kg]. */
  propulsivePower: number;
  etaTh: number;
  etaP: number;
  etaO: number;
  /** Specific work: compressor work per unit core air [J/kg]. */
  compressorWork: number;
  /** Fan work per unit core air [J/kg]. */
  fanWork: number;
  /** Turbine work per unit core air [J/kg]. */
  turbineWork: number;
}

export interface TsPoint extends TsCoordinate {
  P: number;
  station?: StationId | 'a';
}

export interface TsSegment {
  from: StationId | 'a';
  to: StationId | 'a';
  process: string;
  points: TsPoint[];
}

export interface TsCurve {
  stream: 'core' | 'bypass';
  segments: TsSegment[];
  /** Flattened polyline (convenient for plotting). */
  points: TsPoint[];
}

export interface Isobar {
  P: number;
  label: string;
  points: TsCoordinate[];
}

export interface TsDiagram {
  core: TsCurve;
  bypass: TsCurve | null;
  isobars: Isobar[];
  /** True when distinct zone-constant gas properties (c_p, γ) make the core an open cycle terminating at Station 9. */
  isOpenCycle: boolean;
  bounds: { sMin: number; sMax: number; TMin: number; TMax: number };
}

export interface CycleResult {
  inputs: EngineInputs;
  mode: CycleMode;
  engineType: EngineType;
  afterburner: boolean;
  valid: boolean;
  errors: string[];
  warnings: string[];
  ambient: AmbientState;
  gas: { cold: GasProperties; hot: GasProperties; afterburner: GasProperties };
  stations: Station[];
  stationMap: Partial<Record<StationId, Station>>;
  nozzles: { core: NozzleResult | null; fan: NozzleResult | null };
  performance: PerformanceMetrics | null;
  ts: TsDiagram | null;
}
