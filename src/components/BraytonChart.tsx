import { useMemo, useState } from 'react';
import type { CycleResult, Station, StationId, TsCoordinate } from '../engine';
import {
  fmtEntropy,
  fmtPressure,
  fmtTemp,
  specificHeatToDisplay,
  type DisplayMode,
  type UnitSystem,
} from '../utils/units';
import { MathFormula } from './MathFormula';

interface BraytonChartProps {
  primary: CycleResult;
  idealRef: CycleResult | null;
  displayMode: DisplayMode;
  selectedStation: StationId;
  unitSystem: UnitSystem;
  onSelectStation: (id: StationId) => void;
}

const W = 560;
const H = 260;
const PAD = { top: 18, right: 24, bottom: 38, left: 56 };
const PW = W - PAD.left - PAD.right;
const PH = H - PAD.top - PAD.bottom;

function segmentColor(process: string): string {
  const p = process.toLowerCase();
  if (p.includes('ram') || p.includes('diffuser') || p.includes('heat rejection')) return '#38BDF8';
  if (p.includes('compressor') || p.includes('fan')) return '#F59E0B';
  if (p.includes('afterburner')) return '#EF4444';
  if (p.includes('combustor') || p.includes('turbine')) return '#F97316';
  return '#FB923C';
}

function niceTicks(min: number, max: number, count = 5): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const rawStep = span / (count - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  const start = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 0.001; v += step) {
    ticks.push(Number(v.toFixed(6)));
  }
  return ticks;
}

function polylinePath(pts: TsCoordinate[], sx: (s: number) => number, sy: (T: number) => number): string {
  if (pts.length === 0) return '';
  return pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${sx(p.s).toFixed(1)} ${sy(p.T).toFixed(1)}`)
    .join(' ');
}

export function BraytonChart({
  primary,
  idealRef,
  displayMode,
  selectedStation,
  unitSystem,
  onSelectStation,
}: BraytonChartProps) {
  const [hoveredId, setHoveredId] = useState<StationId | null>(null);
  const [showIsobars, setShowIsobars] = useState(true);

  const tsPrimary = primary.ts;
  const tsIdeal = displayMode === 'compare' ? idealRef?.ts ?? null : null;

  const domain = useMemo(() => {
    if (!tsPrimary) return { sMin: -50, sMax: 1000, TMin: 200, TMax: 1600 };
    const sMin = tsIdeal ? Math.min(tsPrimary.bounds.sMin, tsIdeal.bounds.sMin) : tsPrimary.bounds.sMin;
    const sMax = tsIdeal ? Math.max(tsPrimary.bounds.sMax, tsIdeal.bounds.sMax) : tsPrimary.bounds.sMax;
    const TMinRaw = tsIdeal ? Math.min(tsPrimary.bounds.TMin, tsIdeal.bounds.TMin) : tsPrimary.bounds.TMin;
    const TMaxRaw = tsIdeal ? Math.max(tsPrimary.bounds.TMax, tsIdeal.bounds.TMax) : tsPrimary.bounds.TMax;
    const tPad = Math.max(40, (TMaxRaw - TMinRaw) * 0.1);
    return {
      sMin,
      sMax: Math.max(sMax, sMin + 50),
      TMin: Math.max(0, TMinRaw - tPad),
      TMax: TMaxRaw + tPad,
    };
  }, [tsPrimary, tsIdeal]);

  const sx = (s: number) => PAD.left + ((s - domain.sMin) / (domain.sMax - domain.sMin)) * PW;
  const sy = (T: number) => PAD.top + PH - ((T - domain.TMin) / (domain.TMax - domain.TMin)) * PH;

  const sTicks = useMemo(() => niceTicks(domain.sMin, domain.sMax, 5), [domain.sMin, domain.sMax]);
  const tTicks = useMemo(() => niceTicks(domain.TMin, domain.TMax, 5), [domain.TMin, domain.TMax]);

  const hoveredStation: Station | null = hoveredId ? primary.stationMap[hoveredId] ?? null : null;

  return (
    <div className="flex flex-col justify-between rounded-lg border border-panel-border bg-panel p-4">
      {/* Header + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold tracking-wider text-ink">
            <span className="uppercase">Brayton Cycle</span>{' '}
            <MathFormula tex="T\text{-}s" className="normal-case" />{' '}
            <span className="uppercase">Diagram</span>
          </h2>
          <span className="rounded border border-panel-border bg-obsidian px-1.5 py-0.5 font-mono text-[10px] uppercase text-ink-muted">
            {displayMode === 'compare' ? 'Real + Ideal' : displayMode}
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-[2px] w-3.5 bg-combustion" />
            Core
          </span>
          {tsPrimary?.bypass && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-[2px] w-3.5 bg-cold" />
              Bypass
            </span>
          )}
          {tsIdeal && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0 w-3.5 border-t border-dashed border-[#A78BFA]" />
              Ideal
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowIsobars((v) => !v)}
            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
              showIsobars
                ? 'border-panel-border bg-obsidian text-ink'
                : 'border-panel-border bg-transparent text-ink-muted hover:text-ink'
            }`}
          >
            Isobars
          </button>
        </div>
      </div>

      {/* Plot Canvas */}
      <div className="relative my-2 overflow-hidden rounded-md border border-panel-border bg-obsidian/90">
        {!tsPrimary ? (
          <div className="flex h-[240px] items-center justify-center text-xs text-ink-muted">
            Adjust parameters to a valid operating point to plot the Brayton cycle.
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-[240px] w-full select-none"
            role="img"
            aria-label="Temperature-entropy Brayton cycle diagram"
          >
            <defs>
              <clipPath id="tsPlotClip">
                <rect x={PAD.left} y={PAD.top} width={PW} height={PH} />
              </clipPath>
              <filter id="tsGlow" x="-15%" y="-15%" width="130%" height="130%">
                <feGaussianBlur stdDeviation="2.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Gridlines */}
            <g stroke="#1F2937" strokeWidth="1">
              {tTicks.map((t) => (
                <line key={`gt-${t}`} x1={PAD.left} y1={sy(t)} x2={PAD.left + PW} y2={sy(t)} opacity="0.6" />
              ))}
              {sTicks.map((s) => (
                <line key={`gs-${s}`} x1={sx(s)} y1={PAD.top} x2={sx(s)} y2={PAD.top + PH} opacity="0.45" />
              ))}
            </g>

            {/* Reference Isobars (clipped) */}
            {showIsobars && (
              <g clipPath="url(#tsPlotClip)">
                {tsPrimary.isobars.map((iso) => (
                  <path
                    key={iso.label}
                    d={polylinePath(iso.points, sx, sy)}
                    fill="none"
                    stroke="#4B5563"
                    strokeWidth="1"
                    strokeDasharray="3 4"
                    opacity="0.45"
                  />
                ))}
              </g>
            )}

            {/* Ideal Overlay Curve (Compare Mode) */}
            {tsIdeal && (
              <g clipPath="url(#tsPlotClip)">
                <path
                  d={polylinePath(tsIdeal.core.points, sx, sy)}
                  fill="none"
                  stroke="#A78BFA"
                  strokeWidth="1.6"
                  strokeDasharray="5 4"
                  opacity="0.82"
                />
                {tsIdeal.bypass && (
                  <path
                    d={polylinePath(tsIdeal.bypass.points, sx, sy)}
                    fill="none"
                    stroke="#A78BFA"
                    strokeWidth="1.2"
                    strokeDasharray="2 3"
                    opacity="0.55"
                  />
                )}
              </g>
            )}

            {/* Bypass Stream Curve (Turbofan) */}
            {tsPrimary.bypass && (
              <g clipPath="url(#tsPlotClip)">
                <path
                  d={polylinePath(tsPrimary.bypass.points, sx, sy)}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="1.8"
                  opacity="0.78"
                />
              </g>
            )}

            {/* Primary Core Cycle Segments */}
            <g clipPath="url(#tsPlotClip)" filter="url(#tsGlow)">
              {tsPrimary.core.segments.map((seg) => {
                const isReject = seg.process.toLowerCase().includes('rejection');
                return (
                  <path
                    key={`${seg.from}-${seg.to}`}
                    d={polylinePath(seg.points, sx, sy)}
                    fill="none"
                    stroke={segmentColor(seg.process)}
                    strokeWidth={isReject ? 1.5 : 2.4}
                    strokeDasharray={isReject ? '4 4' : undefined}
                    opacity={isReject ? 0.65 : 0.98}
                  />
                );
              })}
            </g>

            {/* Axes */}
            <g stroke="#374151" strokeWidth="1.2">
              <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + PH} />
              <line x1={PAD.left} y1={PAD.top + PH} x2={PAD.left + PW} y2={PAD.top + PH} />
            </g>

            {/* Y-axis ticks (Temperature) */}
            <g fontFamily="JetBrains Mono, monospace" fontSize="10" fill="#9CA3AF" textAnchor="end">
              {tTicks.map((t) => (
                <text key={`yt-${t}`} x={PAD.left - 8} y={sy(t) + 3}>
                  {fmtTemp(t, unitSystem, 0).value}
                </text>
              ))}
            </g>

            {/* X-axis ticks (Entropy) */}
            <g fontFamily="JetBrains Mono, monospace" fontSize="10" fill="#9CA3AF" textAnchor="middle">
              {sTicks.map((s) => (
                <text key={`xt-${s}`} x={sx(s)} y={PAD.top + PH + 15}>
                  {unitSystem === 'Imperial'
                    ? specificHeatToDisplay(s, unitSystem).toFixed(2)
                    : Math.round(s)}
                </text>
              ))}
            </g>

            {/* Axis Titles */}
            <text
              x={PAD.left + PW / 2}
              y={H - 6}
              textAnchor="middle"
              fontFamily="Manrope, sans-serif"
              fontSize="10"
              fill="#9CA3AF"
            >
              Specific Entropy Δs [{unitSystem === 'SI' ? 'J/(kg·K)' : 'Btu/(lbm·°R)'}]
            </text>
            <text
              x={14}
              y={PAD.top + PH / 2}
              textAnchor="middle"
              fontFamily="Manrope, sans-serif"
              fontSize="10"
              fill="#9CA3AF"
              transform={`rotate(-90 14 ${PAD.top + PH / 2})`}
            >
              Temperature ({unitSystem === 'SI' ? 'K' : '°R'})
            </text>

            {/* Ambient reference point 'a' */}
            <g>
              <circle cx={sx(0)} cy={sy(primary.ambient.T)} r="3.5" fill="#38BDF8" stroke="#0B0F17" strokeWidth="1.2" />
              <text
                x={sx(0) - 8}
                y={sy(primary.ambient.T) + 12}
                fontFamily="JetBrains Mono, monospace"
                fontSize="10"
                fill="#38BDF8"
              >
                a
              </text>
            </g>

            {/* Interactive Station Nodes */}
            {primary.stations.map((st) => {
              const cx = sx(st.ts.s);
              const cy = sy(st.ts.T);
              const active = selectedStation === st.id;
              const hovered = hoveredId === st.id;
              const color =
                st.stream === 'bypass'
                  ? '#38BDF8'
                  : st.id === '7' || st.id === '9'
                    ? '#EF4444'
                    : st.id === '4' || st.id === '5'
                      ? '#F97316'
                      : st.id === '3'
                        ? '#F59E0B'
                        : '#38BDF8';

              return (
                <g
                  key={st.id}
                  className="cursor-pointer"
                  onClick={() => onSelectStation(st.id)}
                  onMouseEnter={() => setHoveredId(st.id)}
                  onMouseLeave={() => setHoveredId(null)}
                >
                  {(active || hovered) && (
                    <circle cx={cx} cy={cy} r="9" fill={color} fillOpacity="0.2" stroke={color} strokeWidth="1.2" />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={active ? 4.8 : 3.8}
                    fill={active ? color : '#0B0F17'}
                    stroke={color}
                    strokeWidth="2"
                  />
                  <text
                    x={cx + 7}
                    y={cy - 6}
                    fontFamily="JetBrains Mono, monospace"
                    fontSize="10"
                    fontWeight="600"
                    fill={active || hovered ? '#F3F4F6' : '#9CA3AF'}
                  >
                    {st.id}
                  </text>
                </g>
              );
            })}
          </svg>
        )}

        {/* Hover Telemetry Tooltip */}
        {hoveredStation && (
          <div className="tabular-telemetry pointer-events-none absolute top-2 right-2 rounded-md border border-panel-border bg-panel/95 px-2.5 py-2 text-[11px] shadow-lg backdrop-blur">
            <div className="font-sans font-semibold text-ink">
              Station {hoveredStation.id} · {hoveredStation.component}
            </div>
            <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-ink-muted">
              <span>
                T₀: <strong className="text-ink">{fmtTemp(hoveredStation.T0, unitSystem, 1).value}</strong>{' '}
                {unitSystem === 'SI' ? 'K' : '°R'}
              </span>
              <span>
                P₀: <strong className="text-ink">{fmtPressure(hoveredStation.P0, unitSystem, 2).value}</strong>{' '}
                {unitSystem === 'SI' ? 'kPa' : 'psia'}
              </span>
              <span>
                s: <strong className="text-ink">{fmtEntropy(hoveredStation.s, unitSystem).value}</strong>{' '}
                {unitSystem === 'SI' ? 'J/kg·K' : 'Btu/lbm·°R'}
              </span>
              <span>
                Δs:{' '}
                <strong className={hoveredStation.deltaS > 1e-3 ? 'text-combustion' : 'text-nominal'}>
                  {fmtEntropy(hoveredStation.deltaS, unitSystem, true).value}
                </strong>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Footer note */}
      <div className="tabular-telemetry flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
        <span>
          {displayMode === 'compare'
            ? 'Irreversibility tilts compression/expansion legs rightward (Δs_irr > 0); distinct hot-gas c_p shifts combustor Δs and leaves Real core open at ST 9'
            : tsPrimary?.isOpenCycle
              ? 'Open-cycle gas path terminates at ST 9 (piecewise zone-constant c_p)'
              : 'Hover or click station nodes to inspect thermodynamic state'}
        </span>
        {tsPrimary && (
          <span>
            Peak T: <strong className="text-ink">{fmtTemp(tsPrimary.bounds.TMax, unitSystem, 0).value}</strong>{' '}
            {unitSystem === 'SI' ? 'K' : '°R'}
          </span>
        )}
      </div>
    </div>
  );
}
