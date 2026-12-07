<h1 align="center">AeroCycle</h1>

<p align="center">
  <strong>Interactive 1D On-Design Jet Propulsion &amp; Brayton Cycle Analyzer</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Vitest-101%20passing-10B981?style=flat-square&logo=vitest&logoColor=white" alt="Vitest 101 passing" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker Ready" />
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" alt="License: MIT" />
  </a>
</p>

---

**AeroCycle** is a browser-based **1D on-design parametric gas turbine cycle analyzer** and propulsion visualizer built for aerospace students, educators, and preliminary cycle trade studies.

Adjust flight Mach number or custom velocity, geopotential pressure altitude, compressor pressure ratio, turbine inlet temperature, component efficiencies, or zone-constant specific heat capacities, and inspect the engine cutaway, Brayton $`T\text{-}s`$ diagram, nozzle choking and area-ratio state, and paired symbolic + substituted KaTeX equations in real time.

Start with a textbook **Ideal** air-standard cycle in one click, or switch to **Real** and **Compare** modes to study lumped 1D turbomachinery losses (isentropic $`\eta`$ or polytropic $`e`$), zone-constant cold/hot/afterburner gas properties ($`298.15\text{ K}`$ LHV datum), choked convergent vs. design-adapted ($`P_9 = P_a`$) nozzles, core afterburners, and 1D parametric trade studies.

> **Technical Documentation:** See [`docs/ENGINEERING_MODEL.md`](./docs/ENGINEERING_MODEL.md) for governing equations, [`docs/LIMITATIONS.md`](./docs/LIMITATIONS.md) for explicit 1D on-design assumptions and boundaries of validity, and [`docs/VALIDATION.md`](./docs/VALIDATION.md) for the full V&amp;V record.

---

## Visual Tour

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Station-by-Station Cycle Verification</strong><br/>
      <sub>Inspect engine stations (simplified SAE AS755 subset) on an adaptive cutaway with real-time KPIs for Specific Thrust, TSFC, and efficiencies.</sub><br/><br/>
      <img src="./docs/media/cycle-analyzer.png" alt="AeroCycle Cycle Analyzer and Engine Cutaway" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Brayton T–s Diagram &amp; Real-Cycle Overlay</strong><br/>
      <sub>Overlay Ideal (dashed) vs. Real (solid) cycles on the live T–s diagram to compare irreversible compression/expansion paths and hot-section gas property effects.</sub><br/><br/>
      <img src="./docs/media/ts-compare.png" alt="Ideal vs. Real Brayton Cycle T-s Diagram Overlay" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>1D Parametric Design Trade Studies</strong><br/>
      <sub>Sweep &pi;<sub>c</sub>, M<sub>0</sub>, T<sub>04</sub>, or Bypass Ratio B on a discrete grid to inspect sampled peak specific thrust, minimum TSFC, and peak &eta;<sub>o</sub> (with boundary-limit indicators).</sub><br/><br/>
      <img src="./docs/media/trade-study.png" alt="Parametric Trade Study Sweep Charts" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Afterburners, Nozzles &amp; Live KaTeX</strong><br/>
      <sub>Compare choked underexpanded convergent nozzles vs. design-adapted fully expanded nozzles (P<sub>9</sub> = P<sub>a</sub>) and audit every substituted KaTeX derivation.</sub><br/><br/>
      <img src="./docs/media/station-katex.png" alt="Station Inspector with Symbolic and Substituted KaTeX Derivations" width="100%" />
    </td>
  </tr>
</table>

---

## Key Capabilities

| Capability | Description |
| :--- | :--- |
| **4 On-Design Engine Architectures** | 1D single-overall-compressor parametric models for Dry Turbojet, Afterburning (Wet) Turbojet, Separate-Exhaust Dry Turbofan, and Separate-Exhaust Turbofan with Core Afterburner. |
| **Ideal, Real &amp; Compare Modes** | Ideal air-standard cycle ($`\eta = 1`$, uniform $`c_p, \gamma`$, $`P_9 = P_a`$), Real cycle with lumped 1D component efficiencies and burner pressure ratios (isentropic $`\eta`$ or polytropic $`e`$ turbomachinery, $`\eta_d, \eta_b, \pi_b, \eta_m, \eta_{ab}, \pi_{ab}, \eta_n, \eta_{fn}`$, $`298.15\text{ K}`$ LHV datum), and a **Compare** overlay on the $`T\text{-}s`$ diagram and KPI cards. |
| **Flexible Flight &amp; Zone-Constant Gas Inputs** | Switch between **Flight Mach** ($`M_0`$) and **Custom Flight Velocity** ($`u_0`$); customize **zone-constant calorically perfect gas properties** ($`c_p, \gamma`$) uniformly in Ideal mode or separately for Cold, Hot, and Afterburner zones in Real mode. |
| **ISA Standard Atmosphere (0–20 km Geopotential)** | ICAO / ISO 2533 troposphere and isothermal lower stratosphere model over $`0\text{--}20\text{ km}`$ geopotential pressure altitude with $`\Delta T_{\text{ISA}}`$ shifts and manual $`T_a / P_a`$ overrides. |
| **Nozzle &amp; Cutaway Schematic** | Compare choked/unchoked convergent nozzles (with underexpanded pressure thrust and conceptual shock-cell indicators when $`P_9 > P_a`$) against design-adapted nozzles ($`P_9 = P_a`$, computing required supersonic area ratio $`A_9/A^*`$ and rendering a C-D contour when $`M_9 > 1`$). |
| **Live T–s Diagram &amp; KaTeX Inspector** | Real-time $`T\text{-}s`$ plot with reference isobars ($`P_a, P_{03}, P_{04}`$), honest open-cycle termination at Station `9` for multi-zone $`c_p`$, hover tooltips, thermodynamic state tags, and paired symbolic + substituted KaTeX derivations. |
| **1D Parametric Trade Studies** | Discrete grid sweeps over $`\pi_c`$, $`M_0`$, $`T_{04}`$, or Bypass Ratio $`B`$ plotting total-air Specific Thrust ($`F/\dot{m}_0`$), TSFC, and ground-frame efficiencies ($`\eta_{th}, \eta_p, \eta_o`$), flagging sampled extrema that lie on sweep/feasibility bounds. |
| **Teaching Presets, Bidirectional Units &amp; Export** | Includes approximate educational presets inspired by *Concorde Olympus 593*, *CFM56*, and *F100* (approximated as separate-exhaust core-afterburning), consistent **SI / Imperial** input and display unit switching, and one-click Markdown engineering report export. |

---

## Quick Start (Docker — No Local Node Required)

Every build, test, lint, and dev command runs inside the self-contained `node:22-alpine` container defined in [`Dockerfile`](./Dockerfile) and [`docker-compose.yml`](./docker-compose.yml).

```bash
# Start the Vite dev server on http://localhost:5173
docker compose up --build app

# Run the Vitest verification suite (101 tests)
docker compose run --rm app npm test

# Run strict TypeScript type-checking and ESLint
docker compose run --rm app npm run typecheck
docker compose run --rm app npm run lint

# Build the production bundle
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

The physics kernel operates internally in strict **SI units** ($`\text{K}`$, $`\text{Pa}`$, $`\text{m/s}`$, $`\text{J/(kg}\cdot\text{K)}`$, $`\text{N}\cdot\text{s/kg}`$, $`\text{mg/(N}\cdot\text{s)}`$). The UI and Markdown report exporter support consistent bidirectional **SI / Imperial** switching ($`\text{ft}`$, $`^{\circ}\text{R}`$, $`\text{psia}`$, $`\text{ft/s}`$, $`\text{lbf/(lbm/s)}`$, $`\text{lbm/(lbf}\cdot\text{h)}`$, $`\text{Btu/lbm}`$, $`\text{Btu/(lbm}\cdot{^\circ}\text{R)}`$). The Station Inspector's symbolic/substituted KaTeX box explicitly displays internal SI kernel values.

### Specific Thrust &amp; Efficiency Conventions

- **Specific Thrust** ($`F/\dot{m}_0`$): Reported per unit **total engine inlet air mass flow** $`\dot{m}_0 = (1 + B)\dot{m}_c`$ (identical to $`F/\dot{m}_a`$ for turbojets where $`B = 0`$), with core-normalized thrust $`F/\dot{m}_c`$ shown as a secondary readout for turbofans.
- **Ground-Frame Efficiencies:** Real-cycle thermal and propulsive efficiencies use the wake-consistent ground-frame propulsive power balance $`p_{\text{jet}} = \Delta\dot{e}_{k,\text{engine}} + \tfrac{1}{2}f_{\text{tot}}u_0^2`$ (Farokhi, Ch. 3), guaranteeing $`0 \le \eta_p \le 1`$, $`0 < \eta_{th} < 1`$, and $`\eta_o = \eta_{th}\eta_p`$ for all positive-thrust conditions.

### Station Numbering (Simplified SAE AS755 Subset)

AeroCycle uses a simplified 1D teaching subset of **SAE AS755** (omitting intermediate planes `1`, `21`/`25`, `6`, and `8`/`18`):

| Station | Component / Location | Hill &amp; Peterson Equivalent |
| :--- | :--- | :--- |
| **`0`** (`a` static) | Ambient / Free Stream | `a` |
| **`2`** | Diffuser / Inlet Exit | `2` |
| **`13`** | Fan Exit *(Turbofan bypass)* | `2f` / `13` |
| **`3`** | Overall Compressor Exit | `3` |
| **`4`** | Combustor Exit / Turbine Inlet | `4` |
| **`5`** | Turbine Exit | `5` |
| **`7`** | Afterburner Exit *(Wet mode)* | `6` / `7` |
| **`9`** | Core Nozzle Exit | `e` / `7` |
| **`19`** | Fan Nozzle Exit *(Turbofan bypass)* | `ef` / `19` |

---

## Verification &amp; Reference Comparisons

The physics kernel (`src/engine/`) and unit utilities (`src/utils/units.ts`) are verified by **101 automated Vitest tests** covering ICAO ISA tables, NACA Report 1135 isentropic Area-Mach ratios ($`<10^{-11}`$), Mattingly Ch. 5 closed-form ideal $`\tau`$-relations, physical/boundedness invariants, and cross-language implementation parity against [`scripts/reference_hand_calcs.py`](./scripts/reference_hand_calcs.py). Full V&amp;V methodology and test classifications are documented in [`docs/VALIDATION.md`](./docs/VALIDATION.md).

### Table A — Analytical Ideal &amp; Cross-Language Parity Checks

> Cases 1–3 compare the station-by-station solver against Mattingly Ch. 5 closed-form dimensionless $`\tau`$-relations. Cases 4–7 are cross-language double-precision parity checks against `scripts/reference_hand_calcs.py` (default $`298.15\text{ K}`$ LHV datum + ground-frame efficiencies; Cases 5–7 are synthetic engineering design points, not published textbook tables).

| Verification Case | Flight / Design Point | Metric | Python Reference | AeroCycle | Parity |
| :--- | :--- | :--- | ---: | ---: | ---: |
| **1. Ideal Dry Turbojet** *(Mattingly Ch. 5 $`\tau`$-form)* | $`M_0 = 2.0`$, $`T_a = 216.7\text{ K}`$, $`\pi_c = 10`$, $`T_{04} = 1666.7\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 696.54 / 30.78 | 696.54 / 30.78 | $`<10^{-6}`$ |
| **2. Ideal Wet Turbojet** *(Mattingly Ch. 5 $`\tau`$-form)* | Same + $`T_{07} = 2222.2\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 1089.74 / 39.46 | 1089.74 / 39.46 | $`<10^{-6}`$ |
| **3. Ideal Turbofan** *(Mattingly Ch. 5 $`\tau`$-form)* | $`M_0 = 0.8`$, $`\pi_c = 24`$, $`\pi_f = 2.0`$, $`B = 8`$ | $`F/\dot{m}_0`$ (total) / $`F/\dot{m}_c`$ [N·s/kg] | 206.58 / 1859.22 | 206.58 / 1859.22 | $`<10^{-6}`$ |
| **4. Real Turbojet (Choked)** *(Ex. 3.1 inputs, 298.15 K datum)* | $`u_0 = 260\text{ m/s}`$, $`T_a = 223.3\text{ K}`$, $`P_a = 26.5\text{ kPa}`$, $`\pi_c = 8`$, $`T_{04} = 1200\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 593.18 / 34.20 | 593.18 / 34.20 | $`<10^{-6}`$ |
| **5. Real Wet Turbojet** *(Synthetic parity case)* | Same + $`T_{07} = 1800\text{ K}`$, $`\pi_{ab} = 0.97`$, $`\eta_{ab} = 0.95`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 919.51 / 52.49 | 919.51 / 52.49 | $`<10^{-6}`$ |
| **6. Real High-Bypass Turbofan** *(Synthetic parity case)* | ISA $`11\text{ km}`$, $`M_0 = 0.85`$, $`\pi_c = 25`$, $`\pi_f = 1.65`$, $`B = 5`$, $`T_{04} = 1450\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 191.65 / 19.99 | 191.65 / 19.99 | $`<10^{-6}`$ |
| **7. Real Wet Turbofan** *(Synthetic parity case, adapted core)* | ISA $`11\text{ km}`$, $`M_0 = 0.9`$, $`\pi_c = 24`$, $`\pi_f = 3.0`$, $`B = 0.7`$, $`T_{07} = 2000\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / $`A_9/A^*`$ | 822.88 / 2.123 | 822.88 / 2.123 | $`<10^{-6}`$ |

### Table B — Sensitivity to Textbook Modelling Conventions (Case 4 Real Turbojet)

| Convention | $`f`$ | $`F/\dot{m}_0`$ [N·s/kg] | TSFC [mg/(N·s)] |
| :--- | ---: | ---: | ---: |
| AeroCycle default ($`T_{\text{ref}} = 298.15\text{ K}`$ LHV datum + $`1+f`$ mass flow) | 0.02029 | 593.18 | 34.20 |
| Mattingly Ch. 7 datum ($`T_{\text{ref}} = 0\text{ K}`$ + $`1+f`$ mass flow, `enthalpyDatum: '0K'`) | 0.02150 | 594.49 | 36.17 |
| Constant-mass-flow procedure ($`T_{\text{ref}} = 298.15\text{ K}`$, $`\dot{m}_g = \dot{m}_a`$) | 0.02029 | 571.28 | 35.51 |

---

## Project Architecture

```text
aerocycle/
├── Dockerfile & docker-compose.yml # Isolated node:22-alpine dev & test environment
├── aero.ps1                        # Windows PowerShell Docker wrapper
├── docs/
│   ├── ENGINEERING_MODEL.md        # Complete governing equations & SI conventions
│   ├── LIMITATIONS.md              # Explicit 1D on-design assumptions & scope boundaries
│   └── VALIDATION.md               # V&V classification, NACA 1135 checks & convention analysis
├── scripts/
│   └── reference_hand_calcs.py     # Cross-language procedural Python verification script
└── src/
    ├── engine/                     # Pure, UI-agnostic TypeScript physics kernel
    │   ├── isa.ts                  # ICAO / ISO 2533 Standard Atmosphere (0–20 km geopotential)
    │   ├── constants.ts            # Gas models, defaults, exact unit constants, teaching presets
    │   ├── types.ts                # Simplified SAE AS755 station & solver contracts
    │   ├── latex.ts                # KaTeX formatting helpers
    │   ├── solver.ts               # Ideal & real station-by-station cycle & nozzle solver
    │   ├── entropy.ts              # Polytropic T-s curve & isobar generator
    │   ├── sweep.ts                # 1D discrete parametric trade-study kernel
    │   ├── isa.test.ts             # ISA table validation & boundary tests (14 tests)
    │   ├── solver.test.ts          # Analytical, parity, NACA 1135, invariant & guard tests (76 tests)
    │   └── sweep.test.ts           # Parametric sweep & boundary-flag tests (6 tests)
    ├── utils/
    │   ├── units.ts                # Bidirectional SI / Imperial conversions & Markdown report builder
    │   └── units.test.ts           # Unit round-trip & report integrity tests (5 tests)
    ├── components/
    │   ├── Header.tsx              # Mode toggles, presets, unit switch, export
    │   ├── ControlSidebar.tsx      # Bidirectional SI/Imperial flight, design, loss & gas controls
    │   ├── KpiStrip.tsx            # Specific Thrust, TSFC, and efficiency telemetry cards
    │   ├── EngineCutaway.tsx       # Adaptive animated SVG cutaway schematic
    │   ├── BraytonChart.tsx        # Live T-s diagram with Ideal vs. Real overlay
    │   ├── StationInspector.tsx    # KaTeX symbolic + substituted derivations & station table
    │   ├── TradeStudy.tsx          # Interactive discrete parametric sweep plots
    │   └── MathFormula.tsx         # Synchronous KaTeX renderer
    └── App.tsx                     # Telemetry workspace shell
```

---

## References &amp; Credits

### Aerospace Engineering References
- **Mattingly, J. D.** — *Elements of Propulsion: Gas Turbines and Rockets* / *Elements of Gas Turbine Propulsion* (AIAA Education Series). Closed-form ideal parametric $`\tau`$-relations, effective exhaust velocity convention, and $`0\text{ K}`$-datum real-cycle equations.
- **Saravanamuttoo, H. I. H., Rogers, G. F. C., Cohen, H., &amp; Straznicky, P. V.** — *Gas Turbine Theory* (Pearson). Station-by-station real-cycle procedure, $`298.15\text{ K}`$ LHV reference datum, polytropic turbomachinery relations, and choked convergent-nozzle analysis.
- **Hill, P. G., &amp; Peterson, C. R.** — *Mechanics and Thermodynamics of Propulsion* (Addison-Wesley). Adiabatic nozzle critical pressure ratio with $`\eta_n`$ and diffuser adiabatic efficiency $`\eta_d`$.
- **Farokhi, S.** — *Aircraft Propulsion* (Wiley). Ground-frame propulsive and thermal efficiency formulation accounting for onboard fuel kinetic energy $`\tfrac{1}{2}\dot{m}_f u_0^2`$.
- **Ames Research Staff** — *Equations, Tables, and Charts for Compressible Flow*, NACA Report 1135 (1953). Exact isentropic Area-Mach relations.
- **SAE Aerospace Standard AS755** — Reference for the simplified 1D station numbering subset (`0, 2, 13, 3, 4, 5, 7, 9, 19`).
- **ICAO Doc 7488/3 / ISO 2533:1975** — Reference constants and geopotential barometric relations for the $`0\text{--}20\text{ km}`$ ISA model.

### Open-Source Libraries &amp; Tooling
Built with React, TypeScript, Vite, Tailwind CSS, KaTeX, Lucide Icons, Vitest and Docker. Typography uses Manrope and JetBrains Mono.

---

## Contributing &amp; License

Contributions, bug reports, and new verification cases are welcome—please run `./aero.ps1 test`, `docker compose run --rm app npm run typecheck`, and `./aero.ps1 lint` before opening a pull request.

Released under the **MIT License**. See [LICENSE](./LICENSE) for details.
