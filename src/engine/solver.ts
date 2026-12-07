import { ambientState, isaAtmosphere, ISA } from './isa';
import { createInputs, DEFAULT_STATION_MACH, makeGas, T_REF_STANDARD, TSFC_SI_TO_IMPERIAL } from './constants';
import { buildTsDiagram, entropyChange } from './entropy';
import { fx, kPa, par, sig, U } from './latex';
import type {
  AmbientState,
  CycleResult,
  EngineInputs,
  FlowStream,
  GasProperties,
  NozzleResult,
  NozzleType,
  PerformanceMetrics,
  Station,
  StationId,
  ThermoTag,
} from './types';

/* ──────────────────────────────────────────────────────────────────────────
 * Generic gas-dynamic helpers
 * ────────────────────────────────────────────────────────────────────────── */

/** T0/T = 1 + (γ−1)/2 · M² */
export function stagnationTemperatureRatio(M: number, gamma: number): number {
  return 1 + ((gamma - 1) / 2) * M * M;
}

/** P0/P = (T0/T)^(γ/(γ−1)) */
export function stagnationPressureRatio(M: number, gamma: number): number {
  return Math.pow(stagnationTemperatureRatio(M, gamma), gamma / (gamma - 1));
}

/**
 * Critical nozzle pressure ratio P0/P* for an adiabatic nozzle of efficiency η_n
 * (Hill & Peterson). Reduces to ((γ+1)/2)^(γ/(γ−1)) ≈ 1.893 for η_n = 1, γ = 1.4.
 * Requires η_n > (γ − 1)/(γ + 1) so sonic flow is physically attainable at finite NPR.
 */
export function criticalPressureRatio(gamma: number, etaN = 1): number {
  if (!Number.isFinite(gamma) || !(gamma > 1)) {
    throw new RangeError(`Specific heat ratio γ must be finite and > 1; got ${gamma}.`);
  }
  if (!Number.isFinite(etaN) || !(etaN > 0 && etaN <= 1)) {
    throw new RangeError(`Nozzle efficiency η_n must lie in (0, 1]; got ${etaN}.`);
  }
  const etaMin = (gamma - 1) / (gamma + 1);
  if (etaN <= etaMin + 1e-9) {
    throw new RangeError(
      `Nozzle efficiency η_n = ${etaN} cannot reach sonic choking for γ = ${gamma} (must exceed ${etaMin.toFixed(4)}).`,
    );
  }
  const base = 1 - ((1 / etaN) * (gamma - 1)) / (gamma + 1);
  return Math.pow(base, -gamma / (gamma - 1));
}

function staticFromMach(T0: number, P0: number, gas: GasProperties, M: number) {
  const T = T0 / stagnationTemperatureRatio(M, gas.gamma);
  const P = P0 / stagnationPressureRatio(M, gas.gamma);
  return { T, P, mach: M, velocity: M * Math.sqrt(gas.gamma * gas.R * T) };
}

export interface NozzleInput {
  stream: 'core' | 'bypass';
  type: NozzleType;
  T0: number;
  P0: number;
  Pa: number;
  gas: GasProperties;
  eta: number;
  /** Mass flow through this nozzle per unit core air flow. */
  massFlowRatio: number;
}

/**
 * Adiabatic nozzle solver.
 *  • convergent + NPR ≥ critical → choked: M_e = 1, T_e = 2T0/(γ+1), P_e = P0/(P0/P*)cr, pressure thrust.
 *  • otherwise → design-adapted full expansion to Pa: u_e = √(2 η_n cp T0 [1 − (Pa/P0)^((γ−1)/γ)]).
 * When choked (NPR ≥ critical), also computes sonic throat area A* and area ratio A_e/A* = (ρ* u*)/(ρ_e u_e).
 */
export function solveNozzle(n: NozzleInput): NozzleResult {
  if (
    !Number.isFinite(n.P0) ||
    !Number.isFinite(n.Pa) ||
    !Number.isFinite(n.T0) ||
    !(n.T0 > 0) ||
    !(n.Pa > 0) ||
    !(n.P0 > n.Pa)
  ) {
    throw new RangeError(
      `Nozzle requires finite positive T0, Pa and P0 > Pa (got T0=${n.T0}, P0=${n.P0}, Pa=${n.Pa}).`,
    );
  }
  const { gamma: g, cp, R } = n.gas;
  const npr = n.P0 / n.Pa;
  const crit = criticalPressureRatio(g, n.eta);
  const choked = npr >= crit;
  let T9: number, P9: number, u9: number, M9: number;
  if (n.type === 'convergent' && choked) {
    T9 = (2 * n.T0) / (g + 1);
    P9 = n.P0 / crit;
    u9 = Math.sqrt(g * R * T9);
    M9 = 1;
  } else {
    P9 = n.Pa;
    u9 = Math.sqrt(2 * n.eta * cp * n.T0 * (1 - Math.pow(n.Pa / n.P0, (g - 1) / g)));
    T9 = n.T0 - (u9 * u9) / (2 * cp);
    M9 = u9 / Math.sqrt(g * R * T9);
  }
  const rho9 = P9 / (R * T9);
  const areaPerNozzleFlow = 1 / (rho9 * u9);
  let throatAreaPerCoreFlow: number | null = null;
  let areaRatio: number | null = null;
  if (choked) {
    const Tstar = (2 * n.T0) / (g + 1);
    const Pstar = n.P0 / crit;
    const ustar = Math.sqrt(g * R * Tstar);
    const rhostar = Pstar / (R * Tstar);
    const throatAreaPerNozzleFlow = 1 / (rhostar * ustar);
    throatAreaPerCoreFlow = n.massFlowRatio * throatAreaPerNozzleFlow;
    areaRatio = areaPerNozzleFlow / throatAreaPerNozzleFlow;
  }
  const pressureThrust = n.massFlowRatio * (P9 - n.Pa) * areaPerNozzleFlow;
  return {
    stream: n.stream,
    type: n.type,
    inletT0: n.T0,
    inletP0: n.P0,
    npr,
    criticalPressureRatio: crit,
    choked,
    exitT: T9,
    exitP: P9,
    exitMach: M9,
    exitVelocity: u9,
    massFlowRatio: n.massFlowRatio,
    areaPerCoreFlow: n.massFlowRatio * areaPerNozzleFlow,
    throatAreaPerCoreFlow,
    areaRatio,
    momentumThrust: n.massFlowRatio * u9,
    pressureThrust,
    effectiveVelocity: u9 + (P9 - n.Pa) * areaPerNozzleFlow,
  };
}

/* ──────────────────────────────────────────────────────────────────────────
 * Input validation
 * ────────────────────────────────────────────────────────────────────────── */

function validateInputs(x: EngineInputs, errors: string[]): void {
  const inUnit = (v: number, name: string) => {
    if (!Number.isFinite(v) || !(v > 0 && v <= 1)) errors.push(`${name} must lie in (0, 1]; got ${v}.`);
  };
  const inRange = (v: number, min: number, max: number, label: string, inclusiveMin = true) => {
    const ok = Number.isFinite(v) && (inclusiveMin ? v >= min : v > min) && v <= max;
    if (!ok) errors.push(`${label} must lie in ${inclusiveMin ? '[' : '('}${min}, ${max}]; got ${v}.`);
  };

  if (x.ambientTemperatureOverride !== null) {
    inRange(x.ambientTemperatureOverride, 50, 1000, 'Ambient temperature override Ta [K]');
  } else {
    inRange(x.deltaTIsa, -100, 100, 'ISA temperature deviation ΔT [K]');
  }
  if (x.ambientPressureOverride !== null) {
    inRange(x.ambientPressureOverride, 100, 1e7, 'Ambient pressure override Pa [Pa]');
  }

  if (x.flightSpeedMode === 'velocity') {
    if (!Number.isFinite(x.velocity0) || x.velocity0 < 0) {
      errors.push(`Flight velocity u0 must be finite and ≥ 0 m/s; got ${x.velocity0}.`);
    }
  } else {
    inRange(x.mach0, 0, 5, 'Flight Mach M0');
  }

  if (!Number.isFinite(x.gammaC) || !(x.gammaC > 1.05 && x.gammaC <= 1.67) || !Number.isFinite(x.cpC) || !(x.cpC >= 100 && x.cpC <= 10_000)) {
    errors.push(`Invalid cold-section gas properties (γ = ${x.gammaC}, cp = ${x.cpC}).`);
  }
  inRange(x.piC, 1, 200, 'Compressor pressure ratio π_c');
  inRange(x.Tt4, 0, 5000, 'Turbine inlet temperature T04 [K]', false);
  if (x.afterburner) {
    inRange(x.Tt7, 0, 5000, 'Afterburner exit temperature T07 [K]', false);
  }
  inRange(x.QR, 1e6, 2e8, 'Fuel heating value Q_R [J/kg]');

  if (x.engineType === 'turbofan') {
    inRange(x.piF, 1, 200, 'Fan pressure ratio π_f');
    inRange(x.bypassRatio, 0, 50, 'Bypass ratio B');
    if (Number.isFinite(x.piF) && Number.isFinite(x.piC) && x.piF > x.piC) {
      errors.push(`Fan pressure ratio π_f (${x.piF}) cannot exceed overall π_c (${x.piC}).`);
    }
  }

  for (const [id, mach] of Object.entries(x.stationMach)) {
    if (mach !== undefined && (!Number.isFinite(mach) || mach < 0 || mach >= 1)) {
      errors.push(`Assumed internal Mach number at station ${id} must lie in [0, 1); got ${mach}.`);
    }
  }

  if (x.mode === 'real') {
    inUnit(x.etaD, 'η_d');
    inUnit(x.etaB, 'η_b');
    inUnit(x.piB, 'π_b');
    inUnit(x.etaM, 'η_m');
    inUnit(x.etaN, 'η_n');
    const coreNozzleGamma = x.afterburner ? x.gammaAB : x.gammaT;
    if (coreNozzleGamma > 1 && Number.isFinite(coreNozzleGamma)) {
      const minCoreEta = Math.max(0.5, (coreNozzleGamma - 1) / (coreNozzleGamma + 1) + 0.01);
      if (Number.isFinite(x.etaN) && x.etaN < minCoreEta) {
        errors.push(`Core nozzle efficiency η_n must be ≥ ${minCoreEta.toFixed(2)} for physically valid choking; got ${x.etaN}.`);
      }
    }
    if (x.efficiencyModel === 'polytropic') {
      inUnit(x.eC, 'e_c');
      inUnit(x.eT, 'e_t');
    } else {
      inUnit(x.etaC, 'η_c');
      inUnit(x.etaT, 'η_t');
    }
    if (x.engineType === 'turbofan') {
      inUnit(x.etaFN, 'η_fn');
      if (x.gammaC > 1 && Number.isFinite(x.gammaC)) {
        const minFanEta = Math.max(0.5, (x.gammaC - 1) / (x.gammaC + 1) + 0.01);
        if (Number.isFinite(x.etaFN) && x.etaFN < minFanEta) {
          errors.push(`Fan nozzle efficiency η_fn must be ≥ ${minFanEta.toFixed(2)} for physically valid choking; got ${x.etaFN}.`);
        }
      }
      inUnit(x.efficiencyModel === 'polytropic' ? x.eF : x.etaF, x.efficiencyModel === 'polytropic' ? 'e_f' : 'η_f');
    }
    if (x.afterburner) {
      inUnit(x.etaAB, 'η_ab');
      inUnit(x.piAB, 'π_ab');
    }
    for (const [g, cp, label] of [
      [x.gammaT, x.cpT, 'hot'],
      [x.gammaAB, x.cpAB, 'afterburner'],
    ] as const) {
      if (!Number.isFinite(g) || !(g > 1.05 && g <= 1.67) || !Number.isFinite(cp) || !(cp >= 100 && cp <= 10_000)) {
        errors.push(`Invalid ${label}-section gas properties (γ = ${g}, cp = ${cp}).`);
      }
    }
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 * Station explanations (physical intuition, 2 sentences each)
 * ────────────────────────────────────────────────────────────────────────── */

const EXPLAIN: Record<StationId, { ideal: string; real: string }> = {
  '0': {
    ideal:
      'Free-stream air approaches the engine at flight speed u₀; bringing it to rest isentropically defines the stagnation state T₀ₐ, P₀ₐ. All ram compression available to the cycle is set here by Mach number and altitude.',
    real: 'Free-stream air approaches the engine at flight speed u₀; bringing it to rest isentropically defines the stagnation state T₀ₐ, P₀ₐ. All ram compression available to the cycle is set here by Mach number and altitude.',
  },
  '2': {
    ideal:
      'The inlet decelerates the flow to a low Mach number, converting kinetic energy into pressure with no losses. Stagnation temperature and pressure are both conserved (P₀₂ = P₀ₐ).',
    real: 'The inlet decelerates the flow to a low Mach number; friction and diffusion losses mean only a fraction ηd of the ram temperature rise is recovered as pressure. Stagnation temperature is conserved (adiabatic) while stagnation pressure falls, generating entropy (note: ηd gives πd = 1 at static M₀ = 0).',
  },
  '13': {
    ideal:
      'The fan does isentropic work on the bypass stream, raising its stagnation pressure by πf. This low-velocity, high-mass-flow stream produces thrust efficiently with little added kinetic energy.',
    real: 'The fan does work on the bypass stream, but blade losses mean more work is required than the isentropic minimum (ηf < 1). The extra work appears as a higher T₀₁₃ and an entropy rise.',
  },
  '3': {
    ideal:
      'Shaft work from the turbine compresses the core air isentropically by πc. Raising the pressure ratio raises the ideal Brayton thermal efficiency, ηth = 1 − 1/(τr τc).',
    real: 'Shaft work compresses the core air by overall pressure ratio πc, and aerodynamic losses (ηc < 1) heat the air beyond the isentropic temperature. The higher T₀₃ increases compressor work and tilts the compression path rightward on the T–s diagram.',
  },
  '4': {
    ideal:
      'Fuel is burned at constant pressure, raising the gas to the turbine inlet temperature T₀₄. This is the primary heat input of the Brayton cycle; fuel mass is neglected (f ≪ 1).',
    real: 'Fuel is burned to reach T₀₄ with combustion efficiency ηb and a stagnation pressure loss (πb < 1) from mixing and friction. Hot-gas products use zone-constant cp,t and γt referenced to the standard 298.15 K LHV datum.',
  },
  '5': {
    ideal:
      'The turbine expands the hot gas isentropically, extracting exactly the work needed to drive the compressor (and fan). The remaining pressure above ambient is available for jet acceleration.',
    real: 'The turbine extracts the compressor and fan work plus mechanical losses (ηm), and its own irreversibility (ηt < 1) requires a larger pressure drop for the same work. Less pressure remains for the core nozzle.',
  },
  '7': {
    ideal:
      'The afterburner adds heat at constant pressure downstream of the turbine, raising the gas temperature to T₀₇ (SAE AS755 Station 7). Thrust rises sharply at a high fuel cost because heat is added at lower pressure.',
    real: 'The afterburner burns extra fuel (ηab) in the turbine exhaust to reach T₀₇, incurring a stagnation pressure drop (πab < 1). Thrust rises sharply while TSFC worsens because reheat occurs at lower pressure.',
  },
  '9': {
    ideal:
      'The core nozzle expands the gas isentropically to ambient pressure (P₉ = Pₐ), converting enthalpy into jet velocity u₉. Complete expansion yields maximum momentum thrust.',
    real: 'The core nozzle accelerates the gas with adiabatic efficiency ηn; a convergent nozzle chokes at M₉ = 1 above the critical NPR and adds underexpanded pressure thrust (P₉ > Pₐ), while a design-adapted nozzle expands to P₉ = Pₐ with required area ratio A₉/A*.',
  },
  '19': {
    ideal:
      'The fan nozzle expands the bypass air isentropically to ambient pressure (P₁₉ = Pₐ). Its moderate velocity u₁₉ yields high propulsive efficiency.',
    real: 'The fan nozzle accelerates the bypass air with efficiency ηfn and chokes at M₁₉ = 1 if NPR exceeds the critical value in convergent mode. Any residual exit pressure above ambient adds pressure thrust.',
  },
};

/* ──────────────────────────────────────────────────────────────────────────
 * Main cycle solver
 * ────────────────────────────────────────────────────────────────────────── */

/**
 * Solve the station-by-station cycle for the given (partial) inputs.
 * Never throws for physical invalidity — check `result.valid` / `result.errors`.
 */
export function solveCycle(partial: Partial<EngineInputs> = {}): CycleResult {
  const inputs = createInputs(partial);
  const ideal = inputs.mode === 'ideal';
  const turbofan = inputs.engineType === 'turbofan';
  const ab = inputs.afterburner;
  const poly = !ideal && inputs.efficiencyModel === 'polytropic';
  const B = turbofan ? inputs.bypassRatio : 0;
  const errors: string[] = [];
  const warnings: string[] = [];

  const cold = makeGas(inputs.gammaC, inputs.cpC);
  const hot = ideal ? cold : makeGas(inputs.gammaT, inputs.cpT);
  const abGas = ideal ? cold : makeGas(inputs.gammaAB, inputs.cpAB);

  const e = ideal
    ? { etaD: 1, etaC: 1, etaF: 1, etaB: 1, piB: 1, etaT: 1, etaM: 1, etaN: 1, etaFN: 1, etaAB: 1, piAB: 1, eC: 1, eF: 1, eT: 1 }
    : inputs;

  let ambient: AmbientState;
  try {
    ambient = ambientState(
      inputs.altitude,
      inputs.deltaTIsa,
      inputs.ambientTemperatureOverride,
      inputs.ambientPressureOverride,
    );
  } catch (err) {
    errors.push((err as Error).message);
    ambient = isaAtmosphere(Math.min(Math.max(Number(inputs.altitude) || 0, 0), ISA.maxAltitude));
  }
  validateInputs(inputs, errors);

  const stationMap: Partial<Record<StationId, Station>> = {};
  const stations: Station[] = [];
  const result: CycleResult = {
    inputs,
    mode: inputs.mode,
    engineType: inputs.engineType,
    afterburner: ab,
    valid: false,
    errors,
    warnings,
    ambient,
    gas: { cold, hot, afterburner: abGas },
    stations,
    stationMap,
    nozzles: { core: null, fan: null },
    performance: null,
    ts: null,
  };
  if (errors.length) return result;
  if (Math.abs(cold.R - ISA.R) / ISA.R > 0.05) {
    warnings.push(
      `Custom cold-gas properties imply R_c = ${fx(cold.R, 2)} J/(kg·K), differing by >5% from dry air (${fx(ISA.R, 2)} J/(kg·K)).`,
    );
  }

  const machAt = (id: StationId) =>
    inputs.stationMach[id] ?? (DEFAULT_STATION_MACH as Partial<Record<StationId, number>>)[id] ?? 0;

  const add = (st: Omit<Station, 'ts'>) => {
    const exit = st.id === '9' || st.id === '19';
    const full: Station = { ...st, ts: { s: st.s, T: exit ? st.T : st.T0 } };
    stationMap[st.id] = full;
    stations.push(full);
    return full;
  };
  const isenTag = (ds: number): ThermoTag => (Math.abs(ds) < 1e-6 ? 'ISENTROPIC' : 'NON-ISENTROPIC');
  const internal = (
    id: StationId,
    name: string,
    component: string,
    stream: FlowStream,
    from: StationId,
    T0: number,
    P0: number,
    gas: GasProperties,
    s: number,
    deltaS: number,
    tags: ThermoTag[],
    latexSymbolic: string[],
    latexSubstituted: string[],
  ) =>
    add({
      id,
      name,
      component,
      stream,
      from,
      T0,
      P0,
      ...staticFromMach(T0, P0, gas, machAt(id)),
      s,
      deltaS,
      gas,
      tags,
      explanation: EXPLAIN[id][inputs.mode],
      latexSymbolic,
      latexSubstituted,
    });

  const gc = cold.gamma;
  const gcS = sig(gc, 4);
  const expC = gc / (gc - 1);
  const expCS = sig(expC, 4);
  const kC = (gc - 1) / gc;
  const kCS = sig(kC, 4);

  /* ── Station 0: free stream ───────────────────────────────────────────── */
  const Ta = ambient.T;
  const Pa = ambient.P;
  const a0 = Math.sqrt(gc * cold.R * Ta);
  const byVelocity = inputs.flightSpeedMode === 'velocity';
  const u0 = byVelocity ? inputs.velocity0 : inputs.mach0 * a0;
  const M0 = byVelocity ? u0 / a0 : inputs.mach0;
  if (M0 > 5) {
    errors.push(`Flight velocity ${fx(u0, 1)} m/s corresponds to M0 = ${fx(M0, 2)}, exceeding the solver limit M0 ≤ 5.`);
    return result;
  }
  const tauR = stagnationTemperatureRatio(M0, gc);
  const T0a = Ta * tauR;
  const P0a = Pa * Math.pow(tauR, expC);
  const s0 = entropyChange(Ta, Pa, T0a, P0a, cold);
  add({
    id: '0',
    name: 'Free Stream',
    component: 'Ambient / Free Stream',
    stream: 'freestream',
    from: null,
    T0: T0a,
    P0: P0a,
    T: Ta,
    P: Pa,
    mach: M0,
    velocity: u0,
    s: s0,
    deltaS: s0,
    gas: cold,
    tags: M0 > 0 ? ['REFERENCE', 'RAM COMPRESSION', 'ISENTROPIC'] : ['REFERENCE'],
    explanation: EXPLAIN['0'][inputs.mode],
    latexSymbolic: [
      byVelocity ? 'M_0 = \\frac{u_0}{\\sqrt{\\gamma_c R\\, T_a}}' : 'u_0 = M_0\\sqrt{\\gamma_c R\\, T_a}',
      'T_{0a} = T_a\\left(1+\\frac{\\gamma_c-1}{2}M_0^2\\right)',
      'P_{0a} = P_a\\left(1+\\frac{\\gamma_c-1}{2}M_0^2\\right)^{\\frac{\\gamma_c}{\\gamma_c-1}}',
    ],
    latexSubstituted: [
      byVelocity
        ? `M_0 = \\frac{${fx(u0, 2)}}{\\sqrt{${gcS}\\cdot ${fx(cold.R, 2)}\\cdot ${fx(Ta, 2)}}} = ${fx(M0, 4)}`
        : `u_0 = ${fx(M0, 3)}\\sqrt{${gcS}\\cdot ${fx(cold.R, 2)}\\cdot ${fx(Ta, 2)}} = ${fx(u0, 2)}${U.ms}`,
      `T_{0a} = ${fx(Ta, 2)}\\left(1+\\frac{${gcS}-1}{2}(${fx(M0, 3)})^2\\right) = ${fx(T0a, 2)}${U.K}`,
      `P_{0a} = ${kPa(Pa)}\\left(1+\\frac{${gcS}-1}{2}(${fx(M0, 3)})^2\\right)^{${expCS}} = ${kPa(P0a)}${U.kPa}`,
    ],
  });

  /* ── Station 2: diffuser ──────────────────────────────────────────────── */
  const T02 = T0a;
  const P02 = Pa * Math.pow(1 + e.etaD * ((gc - 1) / 2) * M0 * M0, expC);
  const ds2 = entropyChange(T0a, P0a, T02, P02, cold);
  const s2 = s0 + ds2;
  internal(
    '2',
    'Diffuser Exit',
    'Diffuser / Inlet',
    turbofan ? 'inlet' : 'core',
    '0',
    T02,
    P02,
    cold,
    s2,
    ds2,
    ['COMPRESSION', 'ADIABATIC', isenTag(ds2)],
    ideal
      ? ['T_{02} = T_{0a}', 'P_{02} = P_{0a} = P_a\\left(1+\\frac{\\gamma-1}{2}M_0^2\\right)^{\\frac{\\gamma}{\\gamma-1}}']
      : [
          'T_{02} = T_{0a}',
          'P_{02} = P_a\\left(1+\\eta_d\\frac{\\gamma_c-1}{2}M_0^2\\right)^{\\frac{\\gamma_c}{\\gamma_c-1}}',
          '\\pi_d = P_{02}/P_{0a}',
        ],
    ideal
      ? [
          `T_{02} = ${fx(T02, 2)}${U.K}`,
          `P_{02} = ${kPa(Pa)}\\left(1+\\frac{${gcS}-1}{2}(${fx(M0, 3)})^2\\right)^{${expCS}} = ${kPa(P02)}${U.kPa}`,
        ]
      : [
          `T_{02} = ${fx(T02, 2)}${U.K}`,
          `P_{02} = ${kPa(Pa)}\\left(1+${fx(e.etaD, 3)}\\cdot\\frac{${gcS}-1}{2}(${fx(M0, 3)})^2\\right)^{${expCS}} = ${kPa(P02)}${U.kPa}`,
          `\\pi_d = \\frac{${kPa(P02)}}{${kPa(P0a)}} = ${fx(P02 / P0a, 4)}`,
        ],
  );

  /* ── Compression helper (fan & compressor) ───────────────────────────── */
  const compress = (pi: number, eta: number, ePoly: number) =>
    poly ? T02 * Math.pow(pi, kC / ePoly) : T02 * (1 + (Math.pow(pi, kC) - 1) / eta);
  const compressionLatex = (out: string, piSym: string, etaSym: string, eSym: string, pi: number, eta: number, ePoly: number, Tout: number, Pout: number) => {
    const sym = [`P_{0${out}} = ${piSym}\\,P_{02}`];
    const sub = [`P_{0${out}} = ${sig(pi, 4)}\\cdot ${kPa(P02)} = ${kPa(Pout)}${U.kPa}`];
    if (ideal) {
      sym.push(`T_{0${out}} = T_{02}\\,${piSym}^{\\frac{\\gamma-1}{\\gamma}}`);
      sub.push(`T_{0${out}} = ${fx(T02, 2)}\\cdot ${sig(pi, 4)}^{${kCS}} = ${fx(Tout, 2)}${U.K}`);
    } else if (poly) {
      sym.push(`T_{0${out}} = T_{02}\\,${piSym}^{\\frac{\\gamma_c-1}{\\gamma_c ${eSym}}}`);
      sub.push(`T_{0${out}} = ${fx(T02, 2)}\\cdot ${sig(pi, 4)}^{\\frac{${kCS}}{${fx(ePoly, 3)}}} = ${fx(Tout, 2)}${U.K}`);
    } else {
      sym.push(`T_{0${out}} = T_{02}\\left[1+\\frac{1}{${etaSym}}\\left(${piSym}^{\\frac{\\gamma_c-1}{\\gamma_c}}-1\\right)\\right]`);
      sub.push(
        `T_{0${out}} = ${fx(T02, 2)}\\left[1+\\frac{1}{${fx(eta, 3)}}\\left(${sig(pi, 4)}^{${kCS}}-1\\right)\\right] = ${fx(Tout, 2)}${U.K}`,
      );
    }
    return { sym, sub };
  };

  /* ── Station 13: fan (turbofan only) ──────────────────────────────────── */
  let T013 = T02;
  let P013 = P02;
  let s13 = s2;
  if (turbofan) {
    const piF = inputs.piF;
    T013 = compress(piF, e.etaF, e.eF);
    P013 = piF * P02;
    const ds = entropyChange(T02, P02, T013, P013, cold);
    s13 = s2 + ds;
    const lx = compressionLatex('13', '\\pi_f', '\\eta_f', 'e_f', piF, e.etaF, e.eF, T013, P013);
    const wF = B * cold.cp * (T013 - T02);
    lx.sym.push('w_f = B\\,c_{pc}\\,(T_{013}-T_{02})');
    lx.sub.push(`w_f = ${sig(B, 4)}\\cdot ${fx(cold.cp, 1)}\\,(${fx(T013, 2)}-${fx(T02, 2)}) = ${sig(wF / 1000, 5)}\\,\\text{kJ/kg}`);
    internal('13', 'Fan Exit', 'Fan', 'bypass', '2', T013, P013, cold, s13, ds, ['COMPRESSION', 'WORK INPUT', 'ADIABATIC', isenTag(ds)], lx.sym, lx.sub);
  }

  /* ── Station 3: compressor ────────────────────────────────────────────── */
  const piC = inputs.piC;
  const T03 = compress(piC, e.etaC, e.eC);
  const P03 = piC * P02;
  const ds3 = entropyChange(T02, P02, T03, P03, cold);
  const s3 = s2 + ds3;
  const wC = cold.cp * (T03 - T02);
  const wF = B * cold.cp * (T013 - T02);
  {
    const lx = compressionLatex('3', '\\pi_c', '\\eta_c', 'e_c', piC, e.etaC, e.eC, T03, P03);
    lx.sym.push('w_c = c_{pc}\\,(T_{03}-T_{02})');
    lx.sub.push(`w_c = ${fx(cold.cp, 1)}\\,(${fx(T03, 2)}-${fx(T02, 2)}) = ${sig(wC / 1000, 5)}\\,\\text{kJ/kg}`);
    internal('3', 'Compressor Exit', 'Compressor', 'core', '2', T03, P03, cold, s3, ds3, ['COMPRESSION', 'WORK INPUT', 'ADIABATIC', isenTag(ds3)], lx.sym, lx.sub);
  }

  /* ── Station 4: combustor ─────────────────────────────────────────────── */
  const T04 = inputs.Tt4;
  if (T04 <= T03) {
    errors.push(
      `T04 (${fx(T04, 1)} K) must exceed compressor exit temperature T03 (${fx(T03, 1)} K) — no heat can be added. Raise T04 or lower π_c.`,
    );
    return result;
  }
  const P04 = e.piB * P03;
  const QR = inputs.QR;
  const Tref = inputs.enthalpyDatum === '0K' ? 0 : T_REF_STANDARD;
  let f: number;
  if (ideal) {
    f = (cold.cp * (T04 - T03)) / QR;
  } else {
    const h04 = hot.cp * (T04 - Tref);
    const h03 = cold.cp * (T03 - Tref);
    const num = h04 - h03;
    const den = e.etaB * QR - h04;
    if (den <= 0) {
      errors.push('Combustor energy balance infeasible: η_b·Q_R ≤ c_pt·(T04 − T_ref).');
      return result;
    }
    if (!(num > 0)) {
      errors.push(
        `Combustor enthalpy rise is non-positive (c_pt·(T04 − T_ref) ≤ c_pc·(T03 − T_ref)). Check custom gas c_p values and T04 vs T03.`,
      );
      return result;
    }
    f = num / den;
  }
  if (f > 0.068) warnings.push(`Fuel–air ratio f = ${fx(f, 4)} exceeds the stoichiometric limit (~0.068) for kerosene.`);
  const ds4 = entropyChange(T03, P03, T04, P04, hot);
  const s4 = s3 + ds4;
  const combustorSym = ideal
    ? ['P_{04} = P_{03}', 'f = \\frac{c_p\\,(T_{04}-T_{03})}{Q_R}']
    : Tref > 0
      ? [
          'P_{04} = \\pi_b\\,P_{03}',
          'f = \\frac{c_{pt}(T_{04}-T_{\\text{ref}}) - c_{pc}(T_{03}-T_{\\text{ref}})}{\\eta_b Q_R - c_{pt}(T_{04}-T_{\\text{ref}})}',
        ]
      : ['P_{04} = \\pi_b\\,P_{03}', 'f = \\frac{c_{pt}T_{04} - c_{pc}T_{03}}{\\eta_b Q_R - c_{pt}T_{04}}'];
  const combustorSub = ideal
    ? [
        `P_{04} = ${kPa(P04)}${U.kPa}`,
        `f = \\frac{${fx(cold.cp, 1)}\\,(${fx(T04, 2)}-${fx(T03, 2)})}{${sig(QR / 1e6, 5)}\\times10^{6}} = ${fx(f, 5)}`,
      ]
    : Tref > 0
      ? [
          `P_{04} = ${fx(e.piB, 3)}\\cdot ${kPa(P03)} = ${kPa(P04)}${U.kPa}`,
          `f = \\frac{${fx(hot.cp, 1)}\\,(${fx(T04, 2)}-${fx(Tref, 2)}) - ${fx(cold.cp, 1)}\\,(${fx(T03, 2)}-${fx(Tref, 2)})}{${fx(e.etaB, 3)}\\cdot ${sig(QR / 1e6, 5)}\\times10^{6} - ${fx(hot.cp, 1)}\\,(${fx(T04, 2)}-${fx(Tref, 2)})} = ${fx(f, 5)}`,
        ]
      : [
          `P_{04} = ${fx(e.piB, 3)}\\cdot ${kPa(P03)} = ${kPa(P04)}${U.kPa}`,
          `f = \\frac{${fx(hot.cp, 1)}\\cdot ${fx(T04, 2)} - ${fx(cold.cp, 1)}\\cdot ${fx(T03, 2)}}{${fx(e.etaB, 3)}\\cdot ${sig(QR / 1e6, 5)}\\times10^{6} - ${fx(hot.cp, 1)}\\cdot ${fx(T04, 2)}} = ${fx(f, 5)}`,
        ];
  internal(
    '4',
    'Combustor Exit',
    'Combustor',
    'core',
    '3',
    T04,
    P04,
    hot,
    s4,
    ds4,
    ['HEAT ADDITION', ideal ? 'ISOBARIC' : e.piB < 1 ? 'NON-ISOBARIC' : 'ISOBARIC'],
    combustorSym,
    combustorSub,
  );

  /* ── Station 5: turbine ───────────────────────────────────────────────── */
  const turbineMass = ideal ? 1 : 1 + f;
  const T05 = T04 - (wC + wF) / (e.etaM * turbineMass * hot.cp);
  const gt = hot.gamma;
  const expT = gt / (gt - 1);
  if (!(T05 > 0)) {
    errors.push('Turbine cannot supply the compressor/fan work (T05 ≤ 0). Raise T04 or reduce π_c / π_f / B.');
    return result;
  }
  let P05: number;
  if (ideal) {
    P05 = P04 * Math.pow(T05 / T04, expT);
  } else if (poly) {
    P05 = P04 * Math.pow(T05 / T04, expT / e.eT);
  } else {
    const base = 1 - (1 - T05 / T04) / e.etaT;
    if (base <= 0) {
      errors.push('Turbine work requirement exceeds what the turbine can deliver at this η_t (P05 → 0). Raise T04 or reduce compression work.');
      return result;
    }
    P05 = P04 * Math.pow(base, expT);
  }
  const ds5 = entropyChange(T04, P04, T05, P05, hot);
  const s5 = s4 + ds5;
  const wT = turbineMass * hot.cp * (T04 - T05);
  {
    const fanTermSym = turbofan ? (ideal ? ' - B\\,(T_{013}-T_{02})' : ' + B\\,c_{pc}(T_{013}-T_{02})') : '';
    const fanTermSub = turbofan
      ? ideal
        ? ` - ${sig(B, 4)}\\,(${fx(T013, 2)}-${fx(T02, 2)})`
        : ` + ${sig(B, 4)}\\cdot ${fx(cold.cp, 1)}\\,(${fx(T013, 2)}-${fx(T02, 2)})`
      : '';
    const sym: string[] = [];
    const sub: string[] = [];
    if (ideal) {
      sym.push(`T_{05} = T_{04} - (T_{03}-T_{02})${fanTermSym}`);
      sub.push(`T_{05} = ${fx(T04, 2)} - (${fx(T03, 2)}-${fx(T02, 2)})${fanTermSub} = ${fx(T05, 2)}${U.K}`);
      sym.push('P_{05} = P_{04}\\left(\\frac{T_{05}}{T_{04}}\\right)^{\\frac{\\gamma}{\\gamma-1}}');
      sub.push(`P_{05} = ${kPa(P04)}\\left(\\frac{${fx(T05, 2)}}{${fx(T04, 2)}}\\right)^{${sig(expT, 4)}} = ${kPa(P05)}${U.kPa}`);
    } else {
      sym.push(`T_{05} = T_{04} - \\frac{c_{pc}(T_{03}-T_{02})${fanTermSym}}{\\eta_m (1+f)\\,c_{pt}}`);
      sub.push(
        `T_{05} = ${fx(T04, 2)} - \\frac{${fx(cold.cp, 1)}\\,(${fx(T03, 2)}-${fx(T02, 2)})${fanTermSub}}{${fx(e.etaM, 3)}\\cdot ${fx(1 + f, 5)}\\cdot ${fx(hot.cp, 1)}} = ${fx(T05, 2)}${U.K}`,
      );
      if (poly) {
        sym.push('P_{05} = P_{04}\\left(\\frac{T_{05}}{T_{04}}\\right)^{\\frac{\\gamma_t}{(\\gamma_t-1)\\,e_t}}');
        sub.push(
          `P_{05} = ${kPa(P04)}\\left(\\frac{${fx(T05, 2)}}{${fx(T04, 2)}}\\right)^{\\frac{${sig(expT, 4)}}{${fx(e.eT, 3)}}} = ${kPa(P05)}${U.kPa}`,
        );
      } else {
        sym.push('P_{05} = P_{04}\\left[1-\\frac{1}{\\eta_t}\\left(1-\\frac{T_{05}}{T_{04}}\\right)\\right]^{\\frac{\\gamma_t}{\\gamma_t-1}}');
        sub.push(
          `P_{05} = ${kPa(P04)}\\left[1-\\frac{1}{${fx(e.etaT, 3)}}\\left(1-\\frac{${fx(T05, 2)}}{${fx(T04, 2)}}\\right)\\right]^{${sig(expT, 4)}} = ${kPa(P05)}${U.kPa}`,
        );
      }
    }
    internal('5', 'Turbine Exit', 'Turbine', 'core', '4', T05, P05, hot, s5, ds5, ['EXPANSION', 'WORK EXTRACTION', 'ADIABATIC', isenTag(ds5)], sym, sub);
  }

  /* ── Station 7: afterburner (optional, SAE AS755 Station 7) ───────────── */
  let fAB = 0;
  let T0n = T05;
  let P0n = P05;
  let sN = s5;
  let nozzleGas = hot;
  let nozzleFrom: StationId = '5';
  if (ab) {
    const T07 = inputs.Tt7;
    if (!(T07 > T05)) {
      errors.push(`Afterburner exit temperature T07 (${fx(T07, 1)} K) must exceed turbine exit T05 (${fx(T05, 1)} K).`);
      return result;
    }
    const P07 = e.piAB * P05;
    if (ideal) {
      fAB = (cold.cp * (T07 - T05)) / QR;
    } else {
      const h07 = abGas.cp * (T07 - Tref);
      const h05 = hot.cp * (T05 - Tref);
      const num = (1 + f) * (h07 - h05);
      const den = e.etaAB * QR - h07;
      if (den <= 0) {
        errors.push('Afterburner energy balance infeasible: η_ab·Q_R ≤ c_p,ab·(T07 − T_ref).');
        return result;
      }
      if (!(num > 0)) {
        errors.push(
          `Afterburner enthalpy rise is non-positive (c_p,ab·(T07 − T_ref) ≤ c_pt·(T05 − T_ref)). Check custom gas c_p values and T07 vs T05.`,
        );
        return result;
      }
      fAB = num / den;
    }
    if (f + fAB > 0.068) warnings.push(`Total fuel–air ratio ${fx(f + fAB, 4)} exceeds the stoichiometric limit (~0.068).`);
    const ds = entropyChange(T05, P05, T07, P07, abGas);
    const s7 = s5 + ds;
    const abSym = ideal
      ? ['P_{07} = P_{05}', 'f_{ab} = \\frac{c_p\\,(T_{07}-T_{05})}{Q_R}']
      : Tref > 0
        ? [
            'P_{07} = \\pi_{ab}\\,P_{05}',
            'f_{ab} = \\frac{(1+f)\\left[c_{p,ab}(T_{07}-T_{\\text{ref}}) - c_{pt}(T_{05}-T_{\\text{ref}})\\right]}{\\eta_{ab} Q_R - c_{p,ab}(T_{07}-T_{\\text{ref}})}',
          ]
        : ['P_{07} = \\pi_{ab}\\,P_{05}', 'f_{ab} = \\frac{(1+f)\\left(c_{p,ab}T_{07} - c_{pt}T_{05}\\right)}{\\eta_{ab} Q_R - c_{p,ab}T_{07}}'];
    const abSub = ideal
      ? [
          `P_{07} = ${kPa(P07)}${U.kPa}`,
          `f_{ab} = \\frac{${fx(cold.cp, 1)}\\,(${fx(T07, 2)}-${fx(T05, 2)})}{${sig(QR / 1e6, 5)}\\times10^{6}} = ${fx(fAB, 5)}`,
        ]
      : Tref > 0
        ? [
            `P_{07} = ${fx(e.piAB, 3)}\\cdot ${kPa(P05)} = ${kPa(P07)}${U.kPa}`,
            `f_{ab} = \\frac{${fx(1 + f, 5)}\\left[${fx(abGas.cp, 1)}\\,(${fx(T07, 2)}-${fx(Tref, 2)}) - ${fx(hot.cp, 1)}\\,(${fx(T05, 2)}-${fx(Tref, 2)})\\right]}{${fx(e.etaAB, 3)}\\cdot ${sig(QR / 1e6, 5)}\\times10^{6} - ${fx(abGas.cp, 1)}\\,(${fx(T07, 2)}-${fx(Tref, 2)})} = ${fx(fAB, 5)}`,
          ]
        : [
            `P_{07} = ${fx(e.piAB, 3)}\\cdot ${kPa(P05)} = ${kPa(P07)}${U.kPa}`,
            `f_{ab} = \\frac{${fx(1 + f, 5)}\\left(${fx(abGas.cp, 1)}\\cdot ${fx(T07, 2)} - ${fx(hot.cp, 1)}\\cdot ${fx(T05, 2)}\\right)}{${fx(e.etaAB, 3)}\\cdot ${sig(QR / 1e6, 5)}\\times10^{6} - ${fx(abGas.cp, 1)}\\cdot ${fx(T07, 2)}} = ${fx(fAB, 5)}`,
          ];
    internal(
      '7',
      'Afterburner Exit',
      'Afterburner',
      'core',
      '5',
      T07,
      P07,
      abGas,
      s7,
      ds,
      ['HEAT ADDITION', ideal ? 'ISOBARIC' : e.piAB < 1 ? 'NON-ISOBARIC' : 'ISOBARIC'],
      abSym,
      abSub,
    );
    T0n = T07;
    P0n = P07;
    sN = s7;
    nozzleGas = abGas;
    nozzleFrom = '7';
  }

  /* ── Nozzles ──────────────────────────────────────────────────────────── */
  const fTotal = f + fAB;
  const coreMass = ideal ? 1 : 1 + fTotal;
  if (P0n <= Pa) {
    errors.push(`Core nozzle inlet pressure (${kPa(P0n)} kPa) is at or below ambient (${kPa(Pa)} kPa): the jet cannot expand.`);
    return result;
  }
  const core = solveNozzle({
    stream: 'core',
    type: ideal ? 'adapted' : inputs.coreNozzle,
    T0: T0n,
    P0: P0n,
    Pa,
    gas: nozzleGas,
    eta: e.etaN,
    massFlowRatio: coreMass,
  });
  result.nozzles.core = core;
  add({
    id: '9',
    name: 'Core Nozzle Exit',
    component: 'Core Nozzle',
    stream: 'core',
    from: nozzleFrom,
    ...nozzleStationState(core, nozzleGas),
    s: sN + entropyChange(T0n, P0n, core.exitT, core.exitP, nozzleGas),
    deltaS: entropyChange(T0n, P0n, core.exitT, core.exitP, nozzleGas),
    gas: nozzleGas,
    tags: nozzleTags(core, entropyChange(T0n, P0n, core.exitT, core.exitP, nozzleGas)),
    explanation: EXPLAIN['9'][inputs.mode],
    ...nozzleLatex(core, {
      exit: '9',
      inlet: nozzleFrom === '7' ? '07' : '05',
      gamma: ideal ? '\\gamma' : nozzleFrom === '7' ? '\\gamma_{ab}' : '\\gamma_t',
      cp: ideal ? 'c_p' : nozzleFrom === '7' ? 'c_{p,ab}' : 'c_{pt}',
      eta: '\\eta_n',
      etaValue: e.etaN,
      mass: ideal ? '' : ab ? '(1+f+f_{ab})' : '(1+f)',
      gas: nozzleGas,
      Pa,
      ideal,
    }),
  });

  let fan: NozzleResult | null = null;
  if (turbofan) {
    if (P013 <= Pa) {
      errors.push(`Fan nozzle inlet pressure (${kPa(P013)} kPa) is at or below ambient: raise π_f.`);
      return result;
    }
    fan = solveNozzle({
      stream: 'bypass',
      type: ideal ? 'adapted' : inputs.fanNozzle,
      T0: T013,
      P0: P013,
      Pa,
      gas: cold,
      eta: e.etaFN,
      massFlowRatio: B,
    });
    result.nozzles.fan = fan;
    const ds19 = entropyChange(T013, P013, fan.exitT, fan.exitP, cold);
    add({
      id: '19',
      name: 'Fan Nozzle Exit',
      component: 'Fan Nozzle',
      stream: 'bypass',
      from: '13',
      ...nozzleStationState(fan, cold),
      s: s13 + ds19,
      deltaS: ds19,
      gas: cold,
      tags: nozzleTags(fan, ds19),
      explanation: EXPLAIN['19'][inputs.mode],
      ...nozzleLatex(fan, {
        exit: '19',
        inlet: '013',
        gamma: ideal ? '\\gamma' : '\\gamma_c',
        cp: ideal ? 'c_p' : 'c_{pc}',
        eta: '\\eta_{fn}',
        etaValue: e.etaFN,
        mass: 'B',
        gas: cold,
        Pa,
        ideal,
      }),
    });
  }

  /* ── Performance ──────────────────────────────────────────────────────── */
  const coreThrustCore = core.momentumThrust + core.pressureThrust - u0;
  const fanThrustCore = fan ? fan.momentumThrust + fan.pressureThrust - B * u0 : 0;
  const FCore = coreThrustCore + fanThrustCore;
  const totalAir = 1 + B;
  const grossThrustCore =
    core.momentumThrust +
    core.pressureThrust +
    (fan ? fan.momentumThrust + fan.pressureThrust : 0);
  const heatInput = fTotal * QR;
  const fuelMass = ideal ? 0 : fTotal;
  const deltaKE =
    0.5 *
    (core.massFlowRatio * core.effectiveVelocity ** 2 +
      (fan ? fan.massFlowRatio * fan.effectiveVelocity ** 2 : 0) -
      totalAir * u0 * u0);
  // Ground-frame propulsive jet power includes onboard fuel kinetic energy (½ f_tot u0²)
  // so that p_jet = F·u0/ṁ_c + wake KE loss ≥ F·u0/ṁ_c strictly whenever F > 0.
  const propulsivePower = deltaKE + 0.5 * fuelMass * u0 * u0;
  const totalEnergyInput = heatInput + 0.5 * fuelMass * u0 * u0;
  const positiveThrust = FCore > 0;
  if (!positiveThrust) warnings.push('Net thrust is zero or negative at this condition (ram drag exceeds gross thrust).');
  if (core.choked && core.type === 'convergent') warnings.push('Core nozzle is choked (M₉ = 1) and underexpanded — pressure thrust included.');
  if (fan?.choked && fan.type === 'convergent') warnings.push('Fan nozzle is choked (M₁₉ = 1) and underexpanded — pressure thrust included.');
  const tsfc = positiveThrust ? fTotal / FCore : Number.NaN;
  const etaTh = propulsivePower > 0 ? propulsivePower / totalEnergyInput : Number.NaN;
  const etaP = positiveThrust ? (u0 === 0 ? 0 : (FCore * u0) / propulsivePower) : Number.NaN;
  const etaO = positiveThrust ? (u0 === 0 ? 0 : (FCore * u0) / totalEnergyInput) : Number.NaN;
  const performance: PerformanceMetrics = {
    u0,
    f,
    fAB,
    fTotal,
    specificThrust: FCore / totalAir,
    specificThrustCore: FCore,
    grossThrust: grossThrustCore / totalAir,
    ramDrag: u0,
    coreThrust: coreThrustCore / totalAir,
    fanThrust: fanThrustCore / totalAir,
    pressureThrust: (core.pressureThrust + (fan?.pressureThrust ?? 0)) / totalAir,
    tsfc,
    tsfcMg: tsfc * 1e6,
    tsfcImperial: tsfc * TSFC_SI_TO_IMPERIAL,
    heatInput,
    deltaKE,
    propulsivePower,
    etaTh,
    etaP,
    etaO,
    compressorWork: wC,
    fanWork: wF,
    turbineWork: wT,
  };
  result.performance = performance;

  result.ts = buildTsDiagram({
    ambient: { T: Ta, P: Pa },
    stations: stationMap,
    cold,
    hot,
    afterburnerGas: abGas,
    afterburner: ab,
    turbofan,
  });
  result.valid = true;
  return result;
}

/** Solve the same configuration in both ideal and real modes (for compare-overlay). */
export function solveIdealAndReal(partial: Partial<EngineInputs> = {}): { ideal: CycleResult; real: CycleResult } {
  return {
    ideal: solveCycle({ ...partial, mode: 'ideal' }),
    real: solveCycle({ ...partial, mode: 'real' }),
  };
}

/* ──────────────────────────────────────────────────────────────────────────
 * Nozzle station helpers
 * ────────────────────────────────────────────────────────────────────────── */

function nozzleStationState(n: NozzleResult, gas: GasProperties) {
  return {
    T0: n.inletT0, // adiabatic nozzle: T0 conserved
    P0: n.exitP * stagnationPressureRatio(n.exitMach, gas.gamma), // exit stagnation pressure (after losses)
    T: n.exitT,
    P: n.exitP,
    mach: n.exitMach,
    velocity: n.exitVelocity,
  };
}

function nozzleTags(n: NozzleResult, ds: number): ThermoTag[] {
  const tags: ThermoTag[] = ['EXPANSION', 'ADIABATIC', Math.abs(ds) < 1e-6 ? 'ISENTROPIC' : 'NON-ISENTROPIC'];
  if (n.choked) tags.push('CHOKED FLOW');
  const Pa = n.inletP0 / n.npr;
  tags.push(n.exitP > Pa * (1 + 1e-9) ? 'UNDEREXPANDED' : 'FULLY EXPANDED');
  tags.push(Math.abs(n.exitMach - 1) <= 1e-6 ? 'SONIC EXIT' : n.exitMach > 1 ? 'SUPERSONIC EXIT' : 'SUBSONIC EXIT');
  return tags;
}

interface NozzleLatexSymbols {
  exit: '9' | '19';
  inlet: string; // e.g. '05', '06', '013'
  gamma: string;
  cp: string;
  eta: string;
  etaValue: number;
  mass: string;
  gas: GasProperties;
  Pa: number;
  ideal: boolean;
}

function nozzleLatex(n: NozzleResult, s: NozzleLatexSymbols): { latexSymbolic: string[]; latexSubstituted: string[] } {
  const g = s.gas.gamma;
  const gS = sig(g, 4);
  const T0 = `T_{${s.inlet}}`;
  const P0 = `P_{${s.inlet}}`;
  const x = s.exit;
  const etaPart = s.ideal ? '' : `\\frac{1}{${s.eta}}`;
  const etaVal = s.ideal ? '' : `\\frac{1}{${fx(s.etaValue, 3)}}`;
  const sym = [
    `\\text{NPR} = \\frac{${P0}}{P_a}`,
    `\\left(\\frac{P_0}{P^*}\\right)_{cr} = \\left[1-${etaPart}\\frac{${s.gamma}-1}{${s.gamma}+1}\\right]^{-\\frac{${s.gamma}}{${s.gamma}-1}}`,
  ];
  const sub = [
    `\\text{NPR} = \\frac{${kPa(n.inletP0)}}{${kPa(s.Pa)}} = ${fx(n.npr, 4)} \\; ${n.choked ? '\\geq' : '<'} \\; ${fx(n.criticalPressureRatio, 4)}`,
    `\\left(\\frac{P_0}{P^*}\\right)_{cr} = \\left[1-${etaVal}\\frac{${gS}-1}{${gS}+1}\\right]^{-${sig(g / (g - 1), 4)}} = ${fx(n.criticalPressureRatio, 4)}`,
  ];
  if (n.type === 'convergent' && n.choked) {
    const rhoExit = n.exitP / (s.gas.R * n.exitT);
    sym.push(`T_{${x}} = \\frac{2\\,${T0}}{${s.gamma}+1}`);
    sub.push(`T_{${x}} = \\frac{2\\cdot ${fx(n.inletT0, 2)}}{${gS}+1} = ${fx(n.exitT, 2)}${U.K}`);
    sym.push(`P_{${x}} = ${P0} \\Big/ \\left(\\frac{P_0}{P^*}\\right)_{cr}`);
    sub.push(`P_{${x}} = \\frac{${kPa(n.inletP0)}}{${fx(n.criticalPressureRatio, 4)}} = ${kPa(n.exitP)}${U.kPa}`);
    sym.push(`u_{${x}} = \\sqrt{${s.gamma} R\\, T_{${x}}} \\quad (M_{${x}} = 1)`);
    sub.push(`u_{${x}} = \\sqrt{${gS}\\cdot ${fx(s.gas.R, 2)}\\cdot ${fx(n.exitT, 2)}} = ${fx(n.exitVelocity, 2)}${U.ms}`);
    sym.push(`\\frac{(P_{${x}}-P_a)A_{${x}}}{\\dot m_c} = ${s.mass}\\frac{P_{${x}}-P_a}{\\rho_{${x}}\\, u_{${x}}}`);
    sub.push(
      `\\frac{(P_{${x}}-P_a)A_{${x}}}{\\dot m_c} = ${fx(n.massFlowRatio, 4)}\\cdot\\frac{(${kPa(n.exitP)}-${kPa(s.Pa)})\\times 10^3}{${fx(rhoExit, 4)}\\cdot ${fx(n.exitVelocity, 2)}} = ${fx(n.pressureThrust, 2)}${U.Nskg}`,
    );
  } else {
    const etaS = s.ideal ? '' : `${s.eta}\\,`;
    const etaN = s.ideal ? '' : `${fx(s.etaValue, 3)}\\cdot `;
    sym.push(
      `u_{${x}} = \\sqrt{2\\,${etaS}${s.cp}\\,${T0}\\left[1-\\left(\\frac{P_a}{${P0}}\\right)^{\\frac{${s.gamma}-1}{${s.gamma}}}\\right]}`,
    );
    sub.push(
      `u_{${x}} = \\sqrt{2\\cdot ${etaN}${fx(s.gas.cp, 1)}\\cdot ${fx(n.inletT0, 2)}\\left[1-\\left(\\frac{${kPa(s.Pa)}}{${kPa(n.inletP0)}}\\right)^{${sig((g - 1) / g, 4)}}\\right]} = ${fx(n.exitVelocity, 2)}${U.ms}`,
    );
    sym.push(`T_{${x}} = ${T0} - \\frac{u_{${x}}^2}{2\\,${s.cp}}, \\quad M_{${x}} = \\frac{u_{${x}}}{\\sqrt{${s.gamma} R\\,T_{${x}}}}`);
    sub.push(
      `T_{${x}} = ${fx(n.inletT0, 2)} - \\frac{${par(fx(n.exitVelocity, 2))}^2}{2\\cdot ${fx(s.gas.cp, 1)}} = ${fx(n.exitT, 2)}${U.K}, \\quad M_{${x}} = ${fx(n.exitMach, 4)}`,
    );
    if (n.choked && n.areaRatio !== null && n.throatAreaPerCoreFlow !== null) {
      sym.push(`\\frac{A_{${x}}}{A^*} = \\frac{\\rho^* u^*}{\\rho_{${x}} u_{${x}}}`);
      sub.push(
        `\\frac{A_{${x}}}{A^*} = \\frac{${sig(n.areaPerCoreFlow, 5)}}{${sig(n.throatAreaPerCoreFlow, 5)}} = ${fx(n.areaRatio, 4)}`,
      );
    }
  }
  return { latexSymbolic: sym, latexSubstituted: sub };
}
