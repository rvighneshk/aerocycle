import { useMemo, useState } from 'react';
import { Crosshair, SlidersHorizontal } from 'lucide-react';
import {
  runParametricSweep,
  SWEEP_DEFAULTS,
  type EngineInputs,
  type SweepParameter,
  type SweepPoint,
} from '../engine';
import {
  fmtPercent,
  fmtSpecificThrust,
  fmtTemp,
  fmtTsfc,
  type DisplayMode,
  type UnitSystem,
} from '../utils/units';
import { MathFormula } from './MathFormula';

interface TradeStudyProps {
  inputs: EngineInputs;
  displayMode: DisplayMode;
  unitSystem: UnitSystem;
  onApplyValue: (param: SweepParameter, value: number) => void;
}

const W = 560;
const H = 250;
const PAD = { top: 18, right: 70, bottom: 36, left: 70 };
const PW = W - PAD.left - PAD.right;
const PH = H - PAD.top - PAD.bottom;

function niceTicks(min: number, max: number, count = 5): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / (count - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  const start = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 0.001; v += step) ticks.push(Number(v.toFixed(6)));
  return ticks;
}

function makePath(pts: { x: number; y: number }[]): string {
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
}

/** Split sweep points into contiguous valid runs so invalid gaps are never bridged. */
function contiguousPaths(
  points: SweepPoint[],
  getY: (pt: SweepPoint) => number,
  sx: (x: number) => number,
  sy: (y: number) => number,
): string[] {
  const paths: string[] = [];
  let run: { x: number; y: number }[] = [];
  for (const pt of points) {
    const val = getY(pt);
    if (pt.valid && Number.isFinite(val)) {
      run.push({ x: sx(pt.x), y: sy(val) });
    } else if (run.length > 0) {
      if (run.length > 1) paths.push(makePath(run));
      run = [];
    }
  }
  if (run.length > 1) paths.push(makePath(run));
  return paths;
}

function fmtX(param: SweepParameter, x: number, unitSystem: UnitSystem): string {
  if (param === 'Tt4') {
    const f = fmtTemp(x, unitSystem, 0);
    return `${f.value} ${f.unit}`;
  }
  if (param === 'mach0') return x.toFixed(2);
  return x.toFixed(1);
}

export function TradeStudy({ inputs, displayMode, unitSystem, onApplyValue }: TradeStudyProps) {
  const [param, setParam] = useState<SweepParameter>('piC');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const effectiveParam: SweepParameter =
    param === 'bypassRatio' && inputs.engineType !== 'turbofan' ? 'piC' : param;

  const meta = SWEEP_DEFAULTS[effectiveParam];

  const sweep = useMemo(() => {
    const mode = displayMode === 'ideal' ? 'ideal' : 'real';
    return runParametricSweep(
      { ...inputs, mode },
      { parameter: effectiveParam, min: meta.min, max: meta.max, steps: meta.steps },
    );
  }, [inputs, displayMode, effectiveParam, meta.min, meta.max, meta.steps]);

  const valid = sweep.validPoints;
  const currentX = inputs[effectiveParam];

  const xMin = meta.min;
  const xMax = meta.max;
  const sx = (x: number) => PAD.left + ((x - xMin) / (xMax - xMin)) * PW;

  // Chart 1 scales: Specific Thrust (left) & TSFC (right)
  const thrustDomain = useMemo(() => {
    if (valid.length === 0) return { min: 0, max: 1000 };
    const vals = valid.map((p) => p.specificThrust);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = Math.max(20, (max - min) * 0.12);
    return { min: Math.max(0, min - pad), max: max + pad };
  }, [valid]);

  const tsfcDomain = useMemo(() => {
    if (valid.length === 0) return { min: 0, max: 5e-5 };
    const vals = valid.map((p) => p.tsfc);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = Math.max(1e-6, (max - min) * 0.12);
    return { min: Math.max(0, min - pad), max: max + pad };
  }, [valid]);

  const effDomain = useMemo(() => {
    const vals = valid.flatMap((p) => [p.etaTh, p.etaP, p.etaO]).filter(Number.isFinite);
    if (vals.length === 0) return { min: 0, max: 1 };
    const min = Math.min(0, ...vals);
    const max = Math.max(1, ...vals);
    return { min, max };
  }, [valid]);

  const syThrust = (v: number) =>
    PAD.top + PH - ((v - thrustDomain.min) / (thrustDomain.max - thrustDomain.min)) * PH;
  const syTsfc = (v: number) =>
    PAD.top + PH - ((v - tsfcDomain.min) / (tsfcDomain.max - tsfcDomain.min)) * PH;
  const syEff = (v: number) =>
    PAD.top + PH - ((v - effDomain.min) / (effDomain.max - effDomain.min)) * PH;

  const xTicks = useMemo(() => niceTicks(xMin, xMax, 6), [xMin, xMax]);
  const thrustTicks = useMemo(
    () => niceTicks(thrustDomain.min, thrustDomain.max, 5),
    [thrustDomain.min, thrustDomain.max],
  );
  const tsfcTicks = useMemo(
    () => niceTicks(tsfcDomain.min, tsfcDomain.max, 5),
    [tsfcDomain.min, tsfcDomain.max],
  );
  const effTicks = useMemo(
    () => niceTicks(effDomain.min, effDomain.max, 5),
    [effDomain.min, effDomain.max],
  );

  const hovered: SweepPoint | null =
    hoverIdx !== null && valid[hoverIdx] ? valid[hoverIdx] : null;

  const thrustUnit = fmtSpecificThrust(0, unitSystem).unit;
  const tsfcUnit = fmtTsfc(0, unitSystem).unit;

  const availableParams: SweepParameter[] =
    inputs.engineType === 'turbofan'
      ? ['piC', 'mach0', 'Tt4', 'bypassRatio']
      : ['piC', 'mach0', 'Tt4'];

  const handleSvgMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (valid.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const xVal = xMin + ((relX - PAD.left) / PW) * (xMax - xMin);
    let best = 0;
    let bestDist = Infinity;
    valid.forEach((pt, idx) => {
      const d = Math.abs(pt.x - xVal);
      if (d < bestDist) {
        bestDist = d;
        best = idx;
      }
    });
    setHoverIdx(best);
  };

  const maxThrustFmt = sweep.optMaxThrust
    ? fmtSpecificThrust(sweep.optMaxThrust.specificThrust, unitSystem)
    : null;
  const minTsfcFmt = sweep.optMinTsfc ? fmtTsfc(sweep.optMinTsfc.tsfc, unitSystem) : null;

  const summaryCards = [
    {
      title: 'Max Specific Thrust',
      pt: sweep.optMaxThrust,
      atBound: sweep.optMaxThrustAtBound,
      value: maxThrustFmt ? maxThrustFmt.value : '—',
      unit: maxThrustFmt ? maxThrustFmt.unit : thrustUnit,
    },
    {
      title: 'Min TSFC',
      pt: sweep.optMinTsfc,
      atBound: sweep.optMinTsfcAtBound,
      value: minTsfcFmt ? minTsfcFmt.value : '—',
      unit: minTsfcFmt ? minTsfcFmt.unit : tsfcUnit,
    },
    {
      title: 'Peak Overall Eff.',
      pt: sweep.optMaxEtaO,
      atBound: sweep.optMaxEtaOAtBound,
      value: sweep.optMaxEtaO ? fmtPercent(sweep.optMaxEtaO.etaO) : '—',
      unit: 'overall efficiency',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Sweep Parameter Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-panel-border bg-panel px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink">
            <SlidersHorizontal className="h-3.5 w-3.5 text-ink-muted" />
            Sweep Parameter
          </span>
          <div className="inline-flex flex-wrap rounded-md border border-panel-border bg-obsidian p-0.5 text-xs">
            {availableParams.map((p) => {
              const m = SWEEP_DEFAULTS[p];
              const active = effectiveParam === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setParam(p);
                    setHoverIdx(null);
                  }}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    active
                      ? 'bg-panel-elevated text-ink ring-1 ring-white/10'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {m.symbol} · {m.label}
                </button>
              );
            })}
          </div>
        </div>

        <span className="text-[11px] text-ink-muted">
          Click a chart point to set {meta.symbol}
        </span>
      </section>

      {/* Best Points on Sweep */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
        <span className="font-semibold uppercase tracking-wider text-ink/80">
          Best Points on Sweep ({sweep.points.length} points)
        </span>
        <span>Other inputs held fixed</span>
      </div>
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {summaryCards.map((card) => (
          <div
            key={card.title}
            className="flex flex-col justify-between rounded-lg border border-panel-border bg-panel px-3.5 py-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                {card.title}
              </span>
              {card.pt && card.atBound && (
                <span className="shrink-0 rounded border border-compression/40 bg-compression/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-compression">
                  At limit
                </span>
              )}
            </div>

            <div className="mt-1.5">
              <div className="tabular-telemetry text-xl font-semibold tracking-tight text-ink">
                {card.value}
              </div>
              <div className="tabular-telemetry min-h-[16px] text-[11px] text-ink-muted">
                {card.unit}
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-panel-border/60 pt-2">
              <span className="tabular-telemetry text-[11px] text-ink-muted">
                {card.pt ? `at ${meta.symbol} = ${fmtX(effectiveParam, card.pt.x, unitSystem)}` : 'No valid point in range'}
              </span>
              {card.pt && (
                <button
                  type="button"
                  onClick={() => onApplyValue(effectiveParam, card.pt!.x)}
                  className="shrink-0 rounded-md border border-panel-border bg-panel-elevated px-2.5 py-1 text-[11px] font-medium text-ink transition-colors hover:border-cold/50 hover:text-cold"
                >
                  Apply
                </button>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* Dual Plots */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Plot 1: Specific Thrust & TSFC */}
        <div className="rounded-lg border border-panel-border bg-panel p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
              Specific Thrust &amp; TSFC vs. <span className="normal-case">{meta.symbol}</span>
            </h3>
            <div className="flex items-center gap-3 text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-[2px] w-3 bg-cold" />
                F/ṁ₀
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-[2px] w-3 bg-compression" />
                TSFC
              </span>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-md border border-panel-border bg-obsidian">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="h-[250px] w-full cursor-crosshair select-none"
              onMouseMove={handleSvgMove}
              onMouseLeave={() => setHoverIdx(null)}
              onClick={() => hovered && onApplyValue(effectiveParam, hovered.x)}
            >
              {/* Grid */}
              <g stroke="#1F2937" strokeWidth="1">
                {thrustTicks.map((t) => (
                  <line key={`gt-${t}`} x1={PAD.left} y1={syThrust(t)} x2={PAD.left + PW} y2={syThrust(t)} opacity="0.55" />
                ))}
                {xTicks.map((x) => (
                  <line key={`gx-${x}`} x1={sx(x)} y1={PAD.top} x2={sx(x)} y2={PAD.top + PH} opacity="0.4" />
                ))}
              </g>

              {/* Current design point vertical line */}
              {currentX >= xMin && currentX <= xMax && (
                <line
                  x1={sx(currentX)}
                  y1={PAD.top}
                  x2={sx(currentX)}
                  y2={PAD.top + PH}
                  stroke="#9CA3AF"
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                  opacity="0.7"
                />
              )}

              {/* Curves (split across invalid gaps) */}
              {contiguousPaths(sweep.points, (p) => p.specificThrust, sx, syThrust).map((d, idx) => (
                <path key={`st-${idx}`} d={d} fill="none" stroke="#38BDF8" strokeWidth="2.1" />
              ))}
              {contiguousPaths(sweep.points, (p) => p.tsfc, sx, syTsfc).map((d, idx) => (
                <path key={`tsfc-${idx}`} d={d} fill="none" stroke="#F59E0B" strokeWidth="2.1" />
              ))}

              {/* Hover crosshair */}
              {hovered && (
                <g>
                  <line
                    x1={sx(hovered.x)}
                    y1={PAD.top}
                    x2={sx(hovered.x)}
                    y2={PAD.top + PH}
                    stroke="#9CA3AF"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  <circle cx={sx(hovered.x)} cy={syThrust(hovered.specificThrust)} r="3.8" fill="#38BDF8" stroke="#0B0F17" strokeWidth="1.4" />
                  <circle cx={sx(hovered.x)} cy={syTsfc(hovered.tsfc)} r="3.8" fill="#F59E0B" stroke="#0B0F17" strokeWidth="1.4" />
                </g>
              )}

              {/* Axes */}
              <g stroke="#374151" strokeWidth="1.2">
                <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + PH} />
                <line x1={PAD.left + PW} y1={PAD.top} x2={PAD.left + PW} y2={PAD.top + PH} />
                <line x1={PAD.left} y1={PAD.top + PH} x2={PAD.left + PW} y2={PAD.top + PH} />
              </g>

              {/* Left Y ticks (Specific Thrust) */}
              <g fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#38BDF8" textAnchor="end">
                {thrustTicks.map((t) => (
                  <text key={`yl-${t}`} x={PAD.left - 6} y={syThrust(t) + 3}>
                    {fmtSpecificThrust(t, unitSystem).value}
                  </text>
                ))}
              </g>

              {/* Right Y ticks (TSFC) */}
              <g fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#F59E0B" textAnchor="start">
                {tsfcTicks.map((t) => (
                  <text key={`yr-${t}`} x={PAD.left + PW + 6} y={syTsfc(t) + 3}>
                    {fmtTsfc(t, unitSystem).value}
                  </text>
                ))}
              </g>

              {/* Left Y-axis unit label */}
              <text
                x={14}
                y={PAD.top + PH / 2}
                textAnchor="middle"
                fontFamily="Manrope, sans-serif"
                fontSize="10"
                fontWeight="600"
                fill="#38BDF8"
                transform={`rotate(-90 14 ${PAD.top + PH / 2})`}
              >
                {thrustUnit}
              </text>

              {/* Right Y-axis unit label */}
              <text
                x={W - 14}
                y={PAD.top + PH / 2}
                textAnchor="middle"
                fontFamily="Manrope, sans-serif"
                fontSize="10"
                fontWeight="600"
                fill="#F59E0B"
                transform={`rotate(90 ${W - 14} ${PAD.top + PH / 2})`}
              >
                {tsfcUnit}
              </text>

              {/* X ticks */}
              <g fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#9CA3AF" textAnchor="middle">
                {xTicks.map((x) => (
                  <text key={`x1-${x}`} x={sx(x)} y={PAD.top + PH + 14}>
                    {effectiveParam === 'Tt4' ? fmtTemp(x, unitSystem, 0).value : Number(x.toFixed(1))}
                  </text>
                ))}
              </g>

              <text
                x={PAD.left + PW / 2}
                y={H - 6}
                textAnchor="middle"
                fontFamily="Manrope, sans-serif"
                fontSize="10"
                fill="#9CA3AF"
              >
                {meta.label} ({meta.symbol}
                {effectiveParam === 'Tt4' ? `, ${unitSystem === 'SI' ? 'K' : '°R'}` : meta.unit ? `, ${meta.unit}` : ''})
              </text>
            </svg>
          </div>
        </div>

        {/* Plot 2: Efficiencies */}
        <div className="rounded-lg border border-panel-border bg-panel p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
              Cycle Efficiencies vs. <span className="normal-case">{meta.symbol}</span>
            </h3>
            <div className="flex items-center gap-3 text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-[2px] w-3 bg-combustion" />
                <MathFormula tex="\eta_{th}" className="text-xs" />
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-[2px] w-3 bg-afterburner" />
                <MathFormula tex="\eta_p" className="text-xs" />
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-[2px] w-3 bg-nominal" />
                <MathFormula tex="\eta_o" className="text-xs" />
              </span>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-md border border-panel-border bg-obsidian">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="h-[250px] w-full cursor-crosshair select-none"
              onMouseMove={handleSvgMove}
              onMouseLeave={() => setHoverIdx(null)}
              onClick={() => hovered && onApplyValue(effectiveParam, hovered.x)}
            >
              <defs>
                <clipPath id="effPlotClip">
                  <rect x={PAD.left} y={PAD.top} width={PW} height={PH} />
                </clipPath>
              </defs>
              {/* Grid */}
              <g stroke="#1F2937" strokeWidth="1">
                {effTicks.map((e) => (
                  <line key={`ge-${e}`} x1={PAD.left} y1={syEff(e)} x2={PAD.left + PW} y2={syEff(e)} opacity="0.55" />
                ))}
                {xTicks.map((x) => (
                  <line key={`gx2-${x}`} x1={sx(x)} y1={PAD.top} x2={sx(x)} y2={PAD.top + PH} opacity="0.4" />
                ))}
              </g>

              {/* Current design point vertical line */}
              {currentX >= xMin && currentX <= xMax && (
                <line
                  x1={sx(currentX)}
                  y1={PAD.top}
                  x2={sx(currentX)}
                  y2={PAD.top + PH}
                  stroke="#9CA3AF"
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                  opacity="0.7"
                />
              )}

              {/* Efficiency Curves */}
              <g clipPath="url(#effPlotClip)">
                {contiguousPaths(sweep.points, (p) => p.etaTh, sx, syEff).map((d, idx) => (
                  <path key={`eth-${idx}`} d={d} fill="none" stroke="#F97316" strokeWidth="2" />
                ))}
                {contiguousPaths(sweep.points, (p) => p.etaP, sx, syEff).map((d, idx) => (
                  <path key={`ep-${idx}`} d={d} fill="none" stroke="#EF4444" strokeWidth="2" />
                ))}
                {contiguousPaths(sweep.points, (p) => p.etaO, sx, syEff).map((d, idx) => (
                  <path key={`eo-${idx}`} d={d} fill="none" stroke="#10B981" strokeWidth="2.2" />
                ))}
              </g>

              {/* Hover crosshair */}
              {hovered && (
                <g>
                  <line
                    x1={sx(hovered.x)}
                    y1={PAD.top}
                    x2={sx(hovered.x)}
                    y2={PAD.top + PH}
                    stroke="#9CA3AF"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  {Number.isFinite(hovered.etaTh) && (
                    <circle cx={sx(hovered.x)} cy={syEff(hovered.etaTh)} r="3.6" fill="#F97316" stroke="#0B0F17" strokeWidth="1.4" />
                  )}
                  {Number.isFinite(hovered.etaP) && (
                    <circle cx={sx(hovered.x)} cy={syEff(hovered.etaP)} r="3.6" fill="#EF4444" stroke="#0B0F17" strokeWidth="1.4" />
                  )}
                  {Number.isFinite(hovered.etaO) && (
                    <circle cx={sx(hovered.x)} cy={syEff(hovered.etaO)} r="3.8" fill="#10B981" stroke="#0B0F17" strokeWidth="1.4" />
                  )}
                </g>
              )}

              {/* Axes */}
              <g stroke="#374151" strokeWidth="1.2">
                <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + PH} />
                <line x1={PAD.left} y1={PAD.top + PH} x2={PAD.left + PW} y2={PAD.top + PH} />
              </g>

              {/* Left Y ticks (%) */}
              <g fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#9CA3AF" textAnchor="end">
                {effTicks.map((e) => (
                  <text key={`ye-${e}`} x={PAD.left - 6} y={syEff(e) + 3}>
                    {Math.round(e * 100)}%
                  </text>
                ))}
              </g>

              {/* X ticks */}
              <g fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#9CA3AF" textAnchor="middle">
                {xTicks.map((x) => (
                  <text key={`x2-${x}`} x={sx(x)} y={PAD.top + PH + 14}>
                    {effectiveParam === 'Tt4' ? fmtTemp(x, unitSystem, 0).value : Number(x.toFixed(1))}
                  </text>
                ))}
              </g>

              <text
                x={PAD.left + PW / 2}
                y={H - 6}
                textAnchor="middle"
                fontFamily="Manrope, sans-serif"
                fontSize="10"
                fill="#9CA3AF"
              >
                {meta.label} ({meta.symbol}
                {effectiveParam === 'Tt4' ? `, ${unitSystem === 'SI' ? 'K' : '°R'}` : meta.unit ? `, ${meta.unit}` : ''})
              </text>
            </svg>
          </div>
        </div>
      </section>

      {/* Hover Readout Strip */}
      <div className="tabular-telemetry flex flex-wrap items-center justify-between gap-3 rounded-lg border border-panel-border bg-panel px-4 py-2.5 text-xs">
        {hovered ? (
          <>
            <span className="inline-flex items-center gap-1.5 font-sans font-semibold text-ink">
              <Crosshair className="h-3.5 w-3.5 text-ink-muted" />
              {meta.symbol} = {fmtX(effectiveParam, hovered.x, unitSystem)}
            </span>
            <div className="flex flex-wrap items-center gap-4 text-ink-muted">
              <span>
                F/ṁ₀:{' '}
                <strong className="text-ink">{fmtSpecificThrust(hovered.specificThrust, unitSystem).value}</strong>{' '}
                {fmtSpecificThrust(hovered.specificThrust, unitSystem).unit}
              </span>
              <span>
                TSFC: <strong className="text-ink">{fmtTsfc(hovered.tsfc, unitSystem).value}</strong>{' '}
                {fmtTsfc(hovered.tsfc, unitSystem).unit}
              </span>
              <span>
                <MathFormula tex="\eta_{th}" className="text-xs" />:{' '}
                <strong className="text-ink">{fmtPercent(hovered.etaTh)}</strong>
              </span>
              <span>
                <MathFormula tex="\eta_p" className="text-xs" />:{' '}
                <strong className="text-ink">{fmtPercent(hovered.etaP)}</strong>
              </span>
              <span>
                <MathFormula tex="\eta_o" className="text-xs" />:{' '}
                <strong className="text-ink">{fmtPercent(hovered.etaO)}</strong>
              </span>
            </div>
          </>
        ) : (
          <span className="font-sans text-ink-muted">
            Hover across a chart to inspect points; dashed line marks current{' '}
            <strong className="font-mono text-ink">{meta.symbol} = {fmtX(effectiveParam, currentX, unitSystem)}</strong>.
          </span>
        )}
      </div>
    </div>
  );
}
