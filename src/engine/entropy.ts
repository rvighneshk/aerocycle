import type {
  GasProperties,
  Isobar,
  Station,
  StationId,
  TsCoordinate,
  TsCurve,
  TsDiagram,
  TsPoint,
  TsSegment,
} from './types';

/**
 * Entropy change of a calorically-perfect gas between two states:
 *   Δs = cp ln(T2/T1) − R ln(P2/P1)
 * Works for stagnation→stagnation or static→static pairs (stagnation
 * and static states of the same flow share the same entropy).
 */
export function entropyChange(T1: number, P1: number, T2: number, P2: number, gas: GasProperties): number {
  return gas.cp * Math.log(T2 / T1) - gas.R * Math.log(P2 / P1);
}

interface StateNode {
  id: StationId | 'a';
  T: number;
  P: number;
  s: number;
}

/**
 * Sample a process path between two states. Interpolating ln T and ln P
 * linearly reproduces a polytropic path (P·v^n = const), which degenerates
 * to an isobar when P1 = P2 and to an isentrope when Δs = 0. Because the
 * kernel uses different cp/R in different engine sections, a small linear
 * entropy correction is blended in so each segment lands exactly on the
 * downstream station's tabulated entropy.
 */
export function sampleProcess(
  a: StateNode,
  b: StateNode,
  gas: GasProperties,
  process: string,
  samples = 24,
): TsSegment {
  const points: TsPoint[] = [];
  const lnT1 = Math.log(a.T);
  const lnP1 = Math.log(a.P);
  const dLnT = Math.log(b.T) - lnT1;
  const dLnP = Math.log(b.P) - lnP1;
  const sEndRaw = a.s + gas.cp * dLnT - gas.R * dLnP;
  const correction = b.s - sEndRaw;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const T = Math.exp(lnT1 + t * dLnT);
    const P = Math.exp(lnP1 + t * dLnP);
    const s = a.s + gas.cp * t * dLnT - gas.R * t * dLnP + correction * t;
    const pt: TsPoint = { s, T, P };
    if (i === 0) pt.station = a.id;
    if (i === samples) pt.station = b.id;
    points.push(pt);
  }
  return { from: a.id, to: b.id, process, points };
}

/** Constant-pressure line T(s) = T_ref · exp((s − s_ref)/cp) across an entropy range. */
export function isobar(
  P: number,
  ref: TsCoordinate,
  gas: GasProperties,
  sMin: number,
  sMax: number,
  label: string,
  samples = 40,
): Isobar {
  const points: TsCoordinate[] = [];
  for (let i = 0; i <= samples; i++) {
    const s = sMin + ((sMax - sMin) * i) / samples;
    points.push({ s, T: ref.T * Math.exp((s - ref.s) / gas.cp) });
  }
  return { P, label, points };
}

export interface TsBuildContext {
  ambient: { T: number; P: number };
  stations: Partial<Record<StationId, Station>>;
  cold: GasProperties;
  hot: GasProperties;
  afterburnerGas: GasProperties;
  afterburner: boolean;
  turbofan: boolean;
}

/**
 * Build the closed Brayton-cycle T–s curves (core + bypass) from solved stations.
 * Cycle: a (ambient static) → 0 → 2 → 3 → 4 → 5 → [6] → 9 (exit static) → a
 * (the final leg is the open-cycle heat rejection to the atmosphere).
 */
export function buildTsDiagram(ctx: TsBuildContext): TsDiagram {
  const st = ctx.stations;
  const node = (id: StationId): StateNode => {
    const x = st[id]!;
    // Exit stations are plotted at their static state; everything else at stagnation.
    const exit = id === '9' || id === '19';
    return { id, T: exit ? x.T : x.T0, P: exit ? x.P : x.P0, s: x.s };
  };
  const amb: StateNode = { id: 'a', T: ctx.ambient.T, P: ctx.ambient.P, s: 0 };

  const coreSegs: TsSegment[] = [
    sampleProcess(amb, node('0'), ctx.cold, 'Ram compression (isentropic)'),
    sampleProcess(node('0'), node('2'), ctx.cold, 'Diffuser'),
    sampleProcess(node('2'), node('3'), ctx.cold, 'Compressor'),
    sampleProcess(node('3'), node('4'), ctx.hot, 'Combustor heat addition'),
    sampleProcess(node('4'), node('5'), ctx.hot, 'Turbine expansion'),
  ];
  let nozzleIn: StationId = '5';
  let nozzleGas = ctx.hot;
  if (ctx.afterburner && st['6']) {
    coreSegs.push(sampleProcess(node('5'), node('6'), ctx.afterburnerGas, 'Afterburner heat addition'));
    nozzleIn = '6';
    nozzleGas = ctx.afterburnerGas;
  }
  coreSegs.push(sampleProcess(node(nozzleIn), node('9'), nozzleGas, 'Core nozzle expansion'));
  coreSegs.push(sampleProcess(node('9'), amb, nozzleGas, 'Heat rejection to atmosphere'));

  let bypass: TsCurve | null = null;
  if (ctx.turbofan && st['13'] && st['19']) {
    const segs: TsSegment[] = [
      sampleProcess(amb, node('0'), ctx.cold, 'Ram compression (isentropic)'),
      sampleProcess(node('0'), node('2'), ctx.cold, 'Diffuser'),
      sampleProcess(node('2'), node('13'), ctx.cold, 'Fan'),
      sampleProcess(node('13'), node('19'), ctx.cold, 'Fan nozzle expansion'),
      sampleProcess(node('19'), amb, ctx.cold, 'Heat rejection to atmosphere'),
    ];
    bypass = { stream: 'bypass', segments: segs, points: flatten(segs) };
  }
  const core: TsCurve = { stream: 'core', segments: coreSegs, points: flatten(coreSegs) };

  const all = [...core.points, ...(bypass?.points ?? [])];
  const sMinRaw = Math.min(...all.map((p) => p.s));
  const sMaxRaw = Math.max(...all.map((p) => p.s));
  const pad = 0.08 * (sMaxRaw - sMinRaw || 1);
  const bounds = {
    sMin: sMinRaw - pad,
    sMax: sMaxRaw + pad,
    TMin: Math.min(...all.map((p) => p.T)),
    TMax: Math.max(...all.map((p) => p.T)),
  };

  // Reference isobars: ambient, compressor delivery, burner exit.
  const isobars: Isobar[] = [
    isobar(ctx.ambient.P, { s: 0, T: ctx.ambient.T }, ctx.cold, bounds.sMin, bounds.sMax, 'P_a'),
  ];
  const s3 = st['3'];
  if (s3) isobars.push(isobar(s3.P0, s3.ts, ctx.cold, bounds.sMin, bounds.sMax, 'P_{03}'));
  const s4 = st['4'];
  if (s4) isobars.push(isobar(s4.P0, s4.ts, ctx.hot, bounds.sMin, bounds.sMax, 'P_{04}'));

  return { core, bypass, isobars, bounds };
}

function flatten(segs: TsSegment[]): TsPoint[] {
  const out: TsPoint[] = [];
  segs.forEach((seg, i) => {
    // Skip the duplicated first point of every segment after the first.
    out.push(...(i === 0 ? seg.points : seg.points.slice(1)));
  });
  return out;
}
