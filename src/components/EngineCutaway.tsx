import { useMemo } from 'react';
import { Flame } from 'lucide-react';
import { ENGINE_PRESETS, type CycleResult, type Station, type StationId } from '../engine';
import { fmtPressure, fmtTemp, type UnitSystem } from '../utils/units';

interface EngineCutawayProps {
  result: CycleResult;
  selectedStation: StationId;
  unitSystem: UnitSystem;
  activePresetId?: string | null;
  onSelectStation: (id: StationId) => void;
}

/** Map gas temperature [K] to a thermal accent color along the engine. */
function thermalColor(T: number): string {
  if (T < 380) return '#38BDF8'; // Sky Cyan (ambient / cold)
  if (T < 750) return '#F59E0B'; // Amber (compression)
  if (T < 1450) return '#F97316'; // Orange (combustion / turbine)
  return '#EF4444'; // Crimson (peak / afterburner)
}

interface StationAnchor {
  id: StationId;
  x: number;
  y: number;
  labelY: number;
}

export function EngineCutaway({
  result,
  selectedStation,
  unitSystem,
  activePresetId = null,
  onSelectStation,
}: EngineCutawayProps) {
  const isTurbofan = result.engineType === 'turbofan';
  const isAB = result.afterburner;
  const coreNozzle = result.nozzles.core;
  const fanNozzle = result.nozzles.fan;
  const coreChoked = Boolean(coreNozzle?.choked && coreNozzle.type === 'convergent');
  const fanChoked = Boolean(fanNozzle?.choked && fanNozzle.type === 'convergent');
  const coreUnderexpanded = Boolean(coreNozzle && coreNozzle.exitP > result.ambient.P * (1 + 1e-6));
  const coreSupersonicAdapted = Boolean(
    coreNozzle && coreNozzle.type === 'adapted' && coreNozzle.exitMach > 1.01,
  );
  const activePreset = activePresetId ? ENGINE_PRESETS.find((p) => p.id === activePresetId) ?? null : null;

  // Dynamic x-coordinates for stations along the 760×260 engineering viewBox
  const anchors = useMemo<StationAnchor[]>(() => {
    const base: StationAnchor[] = [
      { id: '0', x: 56, y: 130, labelY: 36 },
      { id: '2', x: 168, y: 130, labelY: 36 },
      { id: '3', x: 318, y: 130, labelY: 36 },
      { id: '4', x: 416, y: 130, labelY: 36 },
      { id: '5', x: 492, y: 130, labelY: 36 },
    ];
    if (isAB) {
      base.push({ id: '7', x: 582, y: 130, labelY: 36 });
      base.push({ id: '9', x: 668, y: 130, labelY: 36 });
    } else {
      base.push({ id: '9', x: 598, y: 130, labelY: 36 });
    }
    if (isTurbofan) {
      base.push({ id: '13', x: 240, y: 70, labelY: 234 });
      base.push({ id: '19', x: 396, y: 70, labelY: 234 });
    }
    return base;
  }, [isTurbofan, isAB]);

  // Animation duration scales inversely with exhaust velocity (faster jet = quicker particles)
  const u9 = result.stationMap['9']?.velocity ?? 600;
  const u19 = result.stationMap['19']?.velocity ?? 320;
  const coreDur = Math.max(0.7, Math.min(2.6, 1100 / Math.max(u9, 200)));
  const bypassDur = Math.max(1.1, Math.min(3.2, 800 / Math.max(u19, 150)));

  const nozzleExitX = isAB ? 668 : 598;
  const selectedData: Station | undefined = result.stationMap[selectedStation];

  return (
    <div className="flex flex-col justify-between rounded-lg border border-panel-border bg-panel p-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">
            Engine Cutaway Schematic
          </h2>
          <span className="rounded border border-panel-border bg-obsidian px-1.5 py-0.5 font-mono text-[10px] uppercase text-ink-muted">
            {isTurbofan ? 'Turbofan' : 'Turbojet'}
            {isAB ? ' · Wet' : ' · Dry'}
          </span>
          {coreChoked && (
            <span className="inline-flex items-center gap-1 rounded border border-afterburner/40 bg-afterburner/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-afterburner">
              <Flame className="h-3 w-3" />
              Core Choked
            </span>
          )}
          {coreSupersonicAdapted && coreNozzle?.areaRatio !== null && coreNozzle?.areaRatio !== undefined && (
            <span className="rounded border border-nominal/40 bg-nominal/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-nominal">
              Adapted C-D · A₉/A* {coreNozzle.areaRatio.toFixed(2)}
            </span>
          )}
          {fanChoked && (
            <span className="rounded border border-compression/40 bg-compression/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-compression">
              Fan Choked
            </span>
          )}
        </div>
        <span className="text-[11px] text-ink-muted">Click any station node to inspect</span>
      </div>

      {/* SVG Technical Cross-Section */}
      <div className="relative my-2 overflow-hidden rounded-md border border-panel-border bg-obsidian/90">
        <svg
          viewBox="0 0 760 260"
          className="h-[240px] w-full select-none"
          role="img"
          aria-label="Interactive jet engine cutaway schematic"
        >
          <defs>
            {/* Core thermal flow gradient */}
            <linearGradient id="coreThermalGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="28%" stopColor="#38BDF8" />
              <stop offset="46%" stopColor="#F59E0B" />
              <stop offset="60%" stopColor="#F97316" />
              <stop offset="82%" stopColor={isAB ? '#EF4444' : '#F97316'} />
              <stop offset="100%" stopColor={isAB ? '#FCA5A5' : '#FB923C'} />
            </linearGradient>

            {/* Exhaust plume gradient */}
            <linearGradient id="plumeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={isAB ? '#EF4444' : '#F97316'} stopOpacity="0.85" />
              <stop offset="55%" stopColor={isAB ? '#F97316' : '#F59E0B'} stopOpacity="0.35" />
              <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
            </linearGradient>

            {/* Bypass duct cold flow gradient */}
            <linearGradient id="bypassGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.15" />
            </linearGradient>

            {/* Subtle glow filter for hot sections & active marker */}
            <filter id="thermalGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            {/* Core & bypass animation paths */}
            <path id="coreStreamUpper" d={`M 20 112 L 165 112 L 320 107 L 415 107 L 495 109 L ${nozzleExitX + 68} 118`} />
            <path id="coreStreamLower" d={`M 20 148 L 165 148 L 320 153 L 415 153 L 495 151 L ${nozzleExitX + 68} 142`} />
            <path id="bypassStreamUpper" d="M 35 84 L 168 72 L 240 68 L 396 68 L 465 72" />
            <path id="bypassStreamLower" d="M 35 176 L 168 188 L 240 192 L 396 192 L 465 188" />
          </defs>

          {/* Subtle centerline */}
          <line
            x1="14"
            y1="130"
            x2="746"
            y2="130"
            stroke="#1F2937"
            strokeWidth="1"
            strokeDasharray="6 4"
          />

          {/* ── TURBOFAN NACELLE & BYPASS DUCT ───────────────────────── */}
          {isTurbofan && (
            <g>
              {/* Outer nacelle cowl (top & bottom) */}
              <path
                d="M 118 68 C 132 50, 175 48, 240 50 L 398 55 L 398 84 L 240 84 L 175 88 Z"
                fill="url(#bypassGrad)"
                stroke="#38BDF8"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
              <path
                d="M 118 192 C 132 210, 175 212, 240 210 L 398 205 L 398 176 L 240 176 L 175 172 Z"
                fill="url(#bypassGrad)"
                stroke="#38BDF8"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
              {/* Fan blades at Station 2 -> 13 */}
              <g stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" opacity="0.9">
                <line x1="188" y1="56" x2="188" y2="112" />
                <line x1="202" y1="55" x2="202" y2="110" />
                <line x1="188" y1="148" x2="188" y2="204" />
                <line x1="202" y1="150" x2="202" y2="205" />
              </g>
              {/* Bypass nozzle exit chevrons */}
              <line x1="398" y1="55" x2="398" y2="84" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="3 2" />
              <line x1="398" y1="176" x2="398" y2="205" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="3 2" />
              {/* Bypass flow animated particles */}
              {[0, 0.33, 0.66].map((offset) => (
                <g key={`bp-${offset}`}>
                  <circle r="2.4" fill="#38BDF8">
                    <animateMotion dur={`${bypassDur}s`} begin={`-${offset * bypassDur}s`} repeatCount="indefinite">
                      <mpath href="#bypassStreamUpper" />
                    </animateMotion>
                  </circle>
                  <circle r="2.4" fill="#38BDF8">
                    <animateMotion dur={`${bypassDur}s`} begin={`-${offset * bypassDur}s`} repeatCount="indefinite">
                      <mpath href="#bypassStreamLower" />
                    </animateMotion>
                  </circle>
                </g>
              ))}
            </g>
          )}

          {/* ── CORE ENGINE CASING ───────────────────────────────────── */}
          {/* Intake / Diffuser (0 -> 2) */}
          <path
            d="M 110 95 L 175 90 L 175 170 L 110 165 Z"
            fill="#111827"
            fillOpacity="0.85"
            stroke="#38BDF8"
            strokeOpacity="0.5"
            strokeWidth="1.25"
          />

          {/* Compressor (2 -> 3): converging annulus */}
          <path
            d="M 175 90 L 320 98 L 320 162 L 175 170 Z"
            fill="#111827"
            fillOpacity="0.9"
            stroke="#F59E0B"
            strokeOpacity="0.65"
            strokeWidth="1.25"
          />
          {/* Axial compressor rotor/stator stages */}
          {[205, 224, 243, 262, 281, 300].map((x, idx) => {
            const topY = 92 + idx * 1.1;
            const botY = 168 - idx * 1.1;
            return (
              <g key={x} stroke={idx % 2 === 0 ? '#F59E0B' : '#9CA3AF'} strokeWidth="1.5" opacity="0.8">
                <line x1={x} y1={topY} x2={x} y2="117" />
                <line x1={x} y1="143" x2={x} y2={botY} />
              </g>
            );
          })}

          {/* Combustor (3 -> 4) */}
          <path
            d="M 320 98 L 418 94 L 418 166 L 320 162 Z"
            fill="#F97316"
            fillOpacity="0.14"
            stroke="#F97316"
            strokeOpacity="0.8"
            strokeWidth="1.3"
          />
          {/* Flame liner rings */}
          <ellipse cx="368" cy="110" rx="34" ry="8" fill="#F97316" fillOpacity="0.28" stroke="#F97316" strokeWidth="1" />
          <ellipse cx="368" cy="150" rx="34" ry="8" fill="#F97316" fillOpacity="0.28" stroke="#F97316" strokeWidth="1" />

          {/* Turbine (4 -> 5): diverging annulus */}
          <path
            d="M 418 94 L 494 88 L 494 172 L 418 166 Z"
            fill="#111827"
            fillOpacity="0.9"
            stroke="#F97316"
            strokeOpacity="0.7"
            strokeWidth="1.25"
          />
          {[438, 456, 474].map((x, idx) => (
            <g key={x} stroke="#FB923C" strokeWidth="1.7" opacity="0.9">
              <line x1={x} y1={93 - idx * 1.5} x2={x} y2="118" />
              <line x1={x} y1="142" x2={x} y2={167 + idx * 1.5} />
            </g>
          ))}

          {/* Central shaft & nose cone */}
          <path
            d="M 134 130 Q 152 117 175 117 L 494 118 L 516 130 L 494 142 L 175 143 Q 152 143 134 130 Z"
            fill="#161F30"
            stroke="#4B5563"
            strokeWidth="1.2"
          />

          {/* ── AFTERBURNER TAILPIPE (optional, 5 -> 6) ──────────────── */}
          {isAB && (
            <g>
              <path
                d="M 494 88 L 598 92 L 598 168 L 494 172 Z"
                fill="#EF4444"
                fillOpacity="0.16"
                stroke="#EF4444"
                strokeOpacity="0.85"
                strokeWidth="1.35"
              />
              {/* V-gutter flameholders */}
              <path
                d="M 520 105 L 530 112 L 520 119 M 520 141 L 530 148 L 520 155"
                fill="none"
                stroke="#FCA5A5"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Glowing reheat core */}
              <path
                d="M 532 108 L 596 100 L 596 160 L 532 152 Z"
                fill="#EF4444"
                fillOpacity="0.22"
                filter="url(#thermalGlow)"
              />
            </g>
          )}

          {/* ── CORE EXHAUST NOZZLE (5/7 -> 9) ───────────────────────── */}
          <path
            d={
              coreSupersonicAdapted
                ? isAB
                  ? 'M 598 92 L 634 111 L 668 100 L 668 160 L 634 149 L 598 168 Z'
                  : 'M 494 88 L 548 110 L 598 98 L 598 162 L 548 150 L 494 172 Z'
                : isAB
                  ? 'M 598 92 L 668 106 L 668 154 L 598 168 Z'
                  : 'M 494 88 L 598 104 L 598 156 L 494 172 Z'
            }
            fill="#111827"
            fillOpacity="0.85"
            stroke={isAB ? '#EF4444' : '#F97316'}
            strokeOpacity="0.8"
            strokeWidth="1.35"
          />

          {/* Exhaust plume & conceptual shock-cell indicators ONLY when underexpanded (P9 > Pa) */}
          <path
            d={`M ${nozzleExitX} ${coreSupersonicAdapted ? 100 : 106} L ${nozzleExitX + 82} 118 L ${nozzleExitX + 82} 142 L ${nozzleExitX} ${coreSupersonicAdapted ? 160 : 154} Z`}
            fill="url(#plumeGrad)"
          />
          {coreUnderexpanded && (
            <g opacity="0.7" filter="url(#thermalGlow)">
              <title>Conceptual underexpanded jet shock cells (P9 &gt; Pa)</title>
              {[16, 40, 62].map((dx) => (
                <polygon
                  key={dx}
                  points={`${nozzleExitX + dx - 8},130 ${nozzleExitX + dx},123 ${nozzleExitX + dx + 8},130 ${nozzleExitX + dx},137`}
                  fill={isAB ? '#FCA5A5' : '#FDE68A'}
                  fillOpacity="0.55"
                />
              ))}
            </g>
          )}

          {/* ── CORE STREAMLINES & ANIMATED PARTICLES ────────────────── */}
          <use href="#coreStreamUpper" fill="none" stroke="url(#coreThermalGrad)" strokeWidth="1.2" opacity="0.35" />
          <use href="#coreStreamLower" fill="none" stroke="url(#coreThermalGrad)" strokeWidth="1.2" opacity="0.35" />

          {[0, 0.2, 0.4, 0.6, 0.8].map((offset) => (
            <g key={`core-${offset}`}>
              <circle r="2.6" fill="url(#coreThermalGrad)">
                <animateMotion dur={`${coreDur}s`} begin={`-${offset * coreDur}s`} repeatCount="indefinite">
                  <mpath href="#coreStreamUpper" />
                </animateMotion>
              </circle>
              <circle r="2.6" fill="url(#coreThermalGrad)">
                <animateMotion dur={`${coreDur}s`} begin={`-${offset * coreDur}s`} repeatCount="indefinite">
                  <mpath href="#coreStreamLower" />
                </animateMotion>
              </circle>
            </g>
          ))}

          {/* ── CLICKABLE ARP 755 STATION MARKERS ────────────────────── */}
          {anchors.map((anchor) => {
            const st = result.stationMap[anchor.id];
            if (!st) return null;
            const active = selectedStation === anchor.id;
            const color = thermalColor(st.T0);
            const isBottom = anchor.labelY > 150;

            return (
              <g
                key={anchor.id}
                onClick={() => onSelectStation(anchor.id)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`Inspect Station ${anchor.id}: ${st.component}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectStation(anchor.id);
                  }
                }}
              >
                {/* Vertical station plane line */}
                <line
                  x1={anchor.x}
                  y1={isBottom ? anchor.y + 8 : anchor.labelY + 13}
                  x2={anchor.x}
                  y2={isBottom ? anchor.labelY - 13 : anchor.y - 6}
                  stroke={color}
                  strokeWidth={active ? 1.8 : 1}
                  strokeDasharray={active ? undefined : '2 3'}
                  opacity={active ? 0.95 : 0.45}
                />

                {/* Active pulse ring */}
                {active && (
                  <circle
                    cx={anchor.x}
                    cy={anchor.y}
                    r="11"
                    fill="none"
                    stroke={color}
                    strokeWidth="1.5"
                    opacity="0.6"
                  />
                )}

                {/* Station node */}
                <circle
                  cx={anchor.x}
                  cy={anchor.y}
                  r={active ? 5.5 : 4}
                  fill={active ? color : '#0B0F17'}
                  stroke={color}
                  strokeWidth="2"
                />

                {/* Station badge pill */}
                <rect
                  x={anchor.x - 14}
                  y={anchor.labelY - 11}
                  width="28"
                  height="20"
                  rx="4"
                  fill={active ? color : '#111827'}
                  stroke={color}
                  strokeWidth={active ? 1.5 : 1}
                  strokeOpacity={active ? 1 : 0.65}
                />
                <text
                  x={anchor.x}
                  y={anchor.labelY + 3}
                  textAnchor="middle"
                  fontFamily="JetBrains Mono, monospace"
                  fontSize="11"
                  fontWeight="700"
                  fill={active ? '#0B0F17' : '#F3F4F6'}
                >
                  {anchor.id}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Bottom Telemetry Bar for Selected Station */}
      <div className="space-y-1">
        <div className="tabular-telemetry flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
          {selectedData ? (
            <>
              <span>
                <strong className="text-ink">ST {selectedData.id}</strong> · {selectedData.component}
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  T₀: <strong className="text-ink">{fmtTemp(selectedData.T0, unitSystem, 1).value}</strong>{' '}
                  {unitSystem === 'SI' ? 'K' : '°R'}
                </span>
                <span>
                  P₀: <strong className="text-ink">{fmtPressure(selectedData.P0, unitSystem, 2).value}</strong>{' '}
                  {unitSystem === 'SI' ? 'kPa' : 'psia'}
                </span>
                <span>
                  M: <strong className="text-ink">{selectedData.mach.toFixed(3)}</strong>
                </span>
              </div>
            </>
          ) : (
            <span>Select a station on the cutaway to view telemetry.</span>
          )}
        </div>
        {activePreset && (
          <p className="text-[10px] text-ink-muted">
            <strong className="text-ink/80">Teaching Preset ({activePreset.name}):</strong> {activePreset.description}
          </p>
        )}
      </div>
    </div>
  );
}
