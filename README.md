<h1 align="center">AeroCycle</h1>

<p align="center">
  <strong>Interactive Jet Propulsion &amp; Brayton Cycle Simulator</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Vitest-85%20passing-10B981?style=flat-square&logo=vitest&logoColor=white" alt="Vitest 85 passing" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker Ready" />
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" alt="License: MIT" />
  </a>
</p>

---

**AeroCycle** is a browser-based gas turbine cycle simulator and propulsion visualizer built for aerospace students, educators, and propulsion engineers.

Gas turbine cycle analysis is often trapped in static textbook tables, fragile spreadsheets, or black-box calculators that hide the physics behind a single final number. AeroCycle turns those governing compressible-flow equations into live, interactive intuition—adjust flight Mach number or custom velocity, altitude, compressor pressure ratio, turbine inlet temperature, or specific heat capacities, and watch the engine cutaway, Brayton $T\text{-}s$ diagram, nozzle choking state, and every substituted LaTeX equation update in real time.

Complexity is optional: start with a textbook **Ideal** turbojet in one click, or switch to **Real** and **Compare** modes to explore isentropic/polytropic turbomachinery losses, distinct cold/hot/afterburner gas properties, convergent vs. adapted C-D nozzles, core afterburners, and parametric trade studies.

---

## Visual Tour

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Station-by-Station Cycle Verification</strong><br/>
      <sub>Inspect every ARP 755 station on an adaptive cutaway with real-time KPIs for Thrust, TSFC, and efficiencies.</sub><br/><br/>
      <img src="./docs/media/cycle-analyzer.png" alt="AeroCycle Cycle Analyzer and Engine Cutaway" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Visualizing Entropy &amp; Real-World Losses</strong><br/>
      <sub>Overlay Ideal (dashed) vs. Real (solid) Brayton cycles on the live T–s diagram to see irreversibility (Δs &gt; 0) directly.</sub><br/><br/>
      <img src="./docs/media/ts-compare.png" alt="Ideal vs. Real Brayton Cycle T-s Diagram Overlay" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Parametric Design Optimization</strong><br/>
      <sub>Sweep π<sub>c</sub>, M<sub>0</sub>, T<sub>04</sub>, or Bypass Ratio B to find and one-click apply peak thrust, minimum TSFC, or max η<sub>o</sub>.</sub><br/><br/>
      <img src="./docs/media/trade-study.png" alt="Parametric Trade Study Sweep Charts" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Afterburners, Choked Nozzles &amp; Live LaTeX</strong><br/>
      <sub>Toggle wet reheat, compare convergent shock-diamond choking vs. adapted C-D nozzles, and audit every substituted KaTeX equation.</sub><br/><br/>
      <img src="./docs/media/station-katex.png" alt="Station Inspector with Symbolic and Substituted KaTeX Derivations" width="100%" />
    </td>
  </tr>
</table>

---

## Key Capabilities

| Capability | Description |
| :--- | :--- |
| **4 Engine Architectures** | Dry Turbojet, Afterburning (Wet) Turbojet, Separate-Exhaust Dry Turbofan, and Separate-Exhaust Turbofan with Core Afterburner. |
| **Ideal, Real & Compare Modes** | Ideal isentropic/isobaric cycle, Real cycle with full component losses (isentropic $\eta$ or polytropic $e$ models), and a **Compare** overlay plotting Ideal (dashed) vs. Real (solid) on the $T\text{-}s$ diagram and KPI cards. |
| **Flexible Flight & Gas Inputs** | Switch between **Flight Mach ($M_0$)** and **Custom Flight Velocity ($u_0$)**; customize **Specific Heat Capacities ($c_p, \gamma$)** uniformly in Ideal mode or separately for Cold, Hot, and Afterburner sections in Real mode. |
| **ISA Standard Atmosphere (0–20 km)** | Automatic troposphere and lower stratosphere lookup with $\Delta T_{\text{ISA}}$ hot/cold-day shifts and manual $T_a / P_a$ overrides. |
| **Interactive Engine Cutaway** | Adaptive SVG cross-section with velocity-scaled thermal streamlines, shock diamonds when nozzles choke, and clickable ARP 755 station markers. |
| **Live $T\text{-}s$ Diagram & KaTeX Inspector** | Real-time Brayton cycle plot with reference isobars ($P_a, P_{03}, P_{04}$), bypass loop, hover tooltips, thermodynamic state tags, physical explanations, and paired symbolic + substituted KaTeX derivations. |
| **Parametric Trade Study** | Sweep $\pi_c$, $M_0$, $T_{04}$, or Bypass Ratio $B$ to plot Specific Thrust, TSFC, and $\eta_{th}, \eta_p, \eta_o$, with automatic optimum detection and one-click apply. |
| **Presets, Units & Report Export** | Includes *Concorde Olympus 593*, *CFM56*, and *F100* presets, instant **SI / Imperial** unit switching, and one-click Markdown engineering report export. |

---

## Quick Start (Docker — No Local Node Required)

Every build, test, lint, and dev command runs inside the self-contained `node:22-alpine` container defined in [`Dockerfile`](./Dockerfile) and [`docker-compose.yml`](./docker-compose.yml).

```bash
# Start the Vite dev server on http://localhost:5173
docker compose up --build app

# Run the Vitest benchmark suite (85 tests)
docker compose run --rm app npm test

# Run ESLint
docker compose run --rm app npm run lint

# Type-check and build the production bundle
docker compose run --rm app npm run build
```

On Windows PowerShell, you can also use the included [`aero.ps1`](./aero.ps1) wrapper:

```powershell
./aero.ps1 dev     # Vite dev server -> http://localhost:5173
./aero.ps1 test    # Vitest suite
./aero.ps1 lint    # ESLint
./aero.ps1 build   # tsc -b && vite build
./aero.ps1 down    # Stop containers
```

---

## Engineering Conventions

### Units

The physics kernel operates internally in strict **SI units** ($\text{K}$, $\text{Pa}$, $\text{m/s}$, $\text{J/(kg}\cdot\text{K)}$, $\text{N}\cdot\text{s/kg}$, $\text{mg/(N}\cdot\text{s)}$). The UI supports instant switching between **SI** and **Imperial** ($\text{ft}$, $^{\circ}\text{R}$, $\text{psia}$, $\text{ft/s}$, $\text{lbf/(lbm/s)}$, $\text{lbm/(lbf}\cdot\text{h)}$) from the top bar.

### Station Numbering (SAE ARP 755 / AS755)

AeroCycle follows the aerospace standard **SAE ARP 755 (AS755)** station designation:

| ARP 755 Station | Component / Location | Hill & Peterson Equivalent |
| :--- | :--- | :--- |
| **`a` / `0`** | Ambient / Free Stream | `a` |
| **`2`** | Diffuser / Inlet Exit | `2` |
| **`13`** | Fan Exit *(Turbofan bypass)* | `2f` / `13` |
| **`3`** | Compressor Exit | `3` |
| **`4`** | Combustor Exit / Turbine Inlet | `4` |
| **`5`** | Turbine Exit | `5` |
| **`6`** | Afterburner Exit *(Wet mode)* | `6` / `7` |
| **`9`** | Core Nozzle Exit | `e` / `7` |
| **`19`** | Fan Nozzle Exit *(Turbofan bypass)* | `ef` / `19` |

---

## Textbook Validation Benchmarks

The UI-agnostic physics kernel (`src/engine/`) is verified by **85 automated Vitest tests** against an independent Python reference solver ([`scripts/reference_hand_calcs.py`](./scripts/reference_hand_calcs.py)) covering **Mattingly** (Ch. 5) and **Saravanamuttoo / Hill & Peterson** real-cycle procedures. All benchmark metrics match within **< 0.01%** (well inside the 0.5% target tolerance).

| Benchmark Case | Flight / Design Point | Metric | Reference | AeroCycle | Error |
| :--- | :--- | :--- | ---: | ---: | ---: |
| **1. Ideal Turbojet** *(Mattingly Ch. 5)* | $M_0 = 2.0$, $T_a = 216.7\text{ K}$, $\pi_c = 10$, $T_{04} = 1666.7\text{ K}$ | $F/\dot{m}_a$ [N·s/kg] | 696.54 | 696.54 | <0.001% |
| | | TSFC [mg/(N·s)] | 30.78 | 30.78 | <0.001% |
| | | $\eta_{th}$ / $\eta_o$ | 71.23% / 44.79% | 71.23% / 44.79% | <0.001% |
| **2. Ideal Afterburning Turbojet** *(Mattingly Ch. 5)* | Same + $T_{06} = 2222.2\text{ K}$ | $F/\dot{m}_a$ [N·s/kg] | 1089.74 | 1089.74 | <0.001% |
| | | TSFC [mg/(N·s)] | 39.46 | 39.46 | <0.001% |
| **3. Ideal Turbofan** *(Mattingly Ch. 5)* | $M_0 = 0.8$, $\pi_c = 24$, $\pi_f = 2.0$, $B = 8$ | $F/\dot{m}_a$ (core) [N·s/kg] | 1859.22 | 1859.22 | <0.001% |
| | | TSFC [mg/(N·s)] | 13.39 | 13.39 | <0.001% |
| **4. Real Turbojet (Choked)** *(Saravanamuttoo Ex. 3.1-style)* | $u_0 = 260\text{ m/s}$, $T_a = 223.3\text{ K}$, $P_a = 26.5\text{ kPa}$, $\pi_c = 8$, $T_{04} = 1200\text{ K}$ | $F/\dot{m}_a$ [N·s/kg] | 594.49 | 594.49 | <0.001% |
| | | TSFC [mg/(N·s)] | 36.17 | 36.17 | <0.001% |
| **5. Real Afterburning Turbojet** | Same + $T_{06} = 1800\text{ K}$, $\pi_{ab} = 0.97$, $\eta_{ab} = 0.95$ | $F/\dot{m}_a$ [N·s/kg] | 922.33 | 922.33 | <0.001% |
| **6. Real High-Bypass Turbofan** | ISA $11\text{ km}$, $M_0 = 0.85$, $\pi_c = 25$, $\pi_f = 1.65$, $B = 5$, $T_{04} = 1450\text{ K}$ | $F/\dot{m}_a$ (core) [N·s/kg] | 1151.77 | 1151.77 | <0.001% |
| | | TSFC [mg/(N·s)] | 21.05 | 21.05 | <0.001% |
| **7. Real Afterburning Turbofan** *(F100-like)* | ISA $11\text{ km}$, $M_0 = 0.9$, $\pi_c = 24$, $\pi_f = 3.0$, $B = 0.7$, $T_{06} = 2000\text{ K}$ | $F/\dot{m}_a$ (core) [N·s/kg] | 1402.72 | 1402.72 | <0.001% |

---

## Project Architecture

```text
aerocycle/
├── Dockerfile & docker-compose.yml # Isolated node:22-alpine dev & test environment
├── aero.ps1                        # Windows PowerShell Docker wrapper
├── scripts/
│   └── reference_hand_calcs.py     # Independent Python reference solver
└── src/
    ├── engine/                     # Pure, UI-agnostic TypeScript physics kernel
    │   ├── isa.ts                  # International Standard Atmosphere (0–20 km)
    │   ├── constants.ts            # Gas models, defaults, classic engine presets
    │   ├── types.ts                # ARP 755 station & solver contracts
    │   ├── latex.ts                # KaTeX formatting helpers
    │   ├── solver.ts               # Ideal & real station-by-station cycle solver
    │   ├── entropy.ts              # T-s diagram curve & isobar generator
    │   ├── sweep.ts                # Parametric trade-study sweep kernel
    │   ├── isa.test.ts             # ISA atmosphere unit tests
    │   ├── solver.test.ts          # 7 textbook benchmarks + invariants + guards
    │   └── sweep.test.ts           # Parametric sweep tests
    ├── utils/
    │   └── units.ts                # SI / Imperial conversions & Markdown report export
    ├── components/
    │   ├── Header.tsx              # Mode toggles, presets, unit switch, export
    │   ├── ControlSidebar.tsx      # Flight, design, efficiency, and gas controls
    │   ├── KpiStrip.tsx            # Thrust, TSFC, and efficiency telemetry cards
    │   ├── EngineCutaway.tsx       # Adaptive animated SVG cutaway schematic
    │   ├── BraytonChart.tsx        # Live T-s diagram with Ideal vs. Real overlay
    │   ├── StationInspector.tsx    # KaTeX symbolic + substituted derivations
    │   ├── TradeStudy.tsx          # Interactive parametric sweep plots
    │   └── MathFormula.tsx         # Synchronous KaTeX renderer
    └── App.tsx                     # Telemetry workspace shell
```

---

## References & Credits

### Aerospace Engineering References
- **Mattingly, J. D.** — *Elements of Propulsion: Gas Turbines and Rockets* / *Elements of Gas Turbine Propulsion* (AIAA Education Series). Source for the closed-form ideal parametric cycle relations and SI benchmark design points.
- **Saravanamuttoo, H. I. H., Rogers, G. F. C., Cohen, H., & Straznicky, P. V.** — *Gas Turbine Theory* (Pearson). Source for real-cycle station-by-station methodology and choked convergent-nozzle analysis.
- **Hill, P. G., & Peterson, C. R.** — *Mechanics and Thermodynamics of Propulsion* (Addison-Wesley). Source for adiabatic nozzle critical pressure ratio and polytropic/isentropic turbomachinery formulations.
- **Farokhi, S.** — *Aircraft Propulsion* (Wiley). Reference for gas turbine station modeling and afterburning cycle behavior.
- **SAE Aerospace Standard AS755 / ARP 755** — *Aircraft Propulsion System Performance Station Designation and Nomenclature*.
- **ICAO Doc 7488 / U.S. Standard Atmosphere (1976)** — Reference constants and pressure-altitude relations for the 0–20 km ISA model.

### Open-Source Libraries & Tooling
Built with [React](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Vite](https://vite.dev/), [Tailwind CSS](https://tailwindcss.com/), [KaTeX](https://katex.org/), [Lucide Icons](https://lucide.dev/), [Vitest](https://vitest.dev/), and [Docker](https://www.docker.com/). Typography uses [Manrope](https://fonts.google.com/specimen/Manrope) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/).

---

## Contributing & License

Contributions, bug reports, and new cycle benchmarks are welcome—please run `./aero.ps1 test` and `./aero.ps1 lint` (or the equivalent `docker compose run` commands) before opening a pull request.

Released under the **MIT License**. See [`LICENSE`](./LICENSE) for details.
