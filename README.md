<h1 align="center">AeroCycle</h1>

<p align="center">
  <strong>Interactive Jet Engine Cycle Analyzer &amp; Brayton T–s Visualizer</strong>
</p>

<p align="center">
  <a href="https://rvighneshk.github.io/aerocycle/"><strong>Live App (GitHub Pages)</strong></a>
  &nbsp;·&nbsp;
  <a href="./docs/ENGINEERING_MODEL.md">Equations</a>
  &nbsp;·&nbsp;
  <a href="./docs/VALIDATION.md">Verification</a>
  &nbsp;·&nbsp;
  <a href="./docs/LIMITATIONS.md">Limitations</a>
</p>

<p align="center">
  <a href="https://github.com/rvighneshk/aerocycle/actions/workflows/pages.yml">
    <img src="https://github.com/rvighneshk/aerocycle/actions/workflows/pages.yml/badge.svg" alt="Test & Deploy to GitHub Pages" />
  </a>
  <img src="https://img.shields.io/badge/Vitest-101%20passing-10B981?style=flat-square&logo=vitest&logoColor=white" alt="Vitest 101 passing" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 18" />
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" alt="License: MIT" />
  </a>
</p>

---

**AeroCycle** is a browser-based gas turbine cycle analyzer built for propulsion coursework and quick design-point studies.

Change flight Mach or velocity, altitude, compressor pressure ratio, turbine inlet temperature, component efficiencies, or gas properties, and watch the engine cutaway, Brayton $`T\text{-}s`$ diagram, nozzle state, and substituted KaTeX equations update live. Start with an **Ideal** air-standard cycle or switch to **Real** and **Compare** modes to see how component losses, separate cold/hot gas properties, choked nozzles, and afterburners affect thrust, TSFC, and efficiency.

Built by [Vighnesh](https://github.com/rvighneshk). Try it directly at **[rvighneshk.github.io/aerocycle](https://rvighneshk.github.io/aerocycle/)**.

---

## Visual Tour

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Engine Cutaway &amp; KPIs</strong><br/>
      <sub>Click any station on the cutaway to inspect temperature, pressure, Mach number, and live performance metrics.</sub><br/><br/>
      <img src="./docs/media/cycle-analyzer.png" alt="AeroCycle Cycle Analyzer and Engine Cutaway" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>T–s Diagram (Ideal vs. Real)</strong><br/>
      <sub>Overlay the Ideal cycle (dashed) against the Real cycle (solid) to see entropy generation and hot-gas property shifts.</sub><br/><br/>
      <img src="./docs/media/ts-compare.png" alt="Ideal vs. Real Brayton Cycle T-s Diagram Overlay" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Trade Studies</strong><br/>
      <sub>Sweep &pi;<sub>c</sub>, M<sub>0</sub>, T<sub>04</sub>, or bypass ratio B to compare specific thrust, TSFC, and cycle efficiencies across design points.</sub><br/><br/>
      <img src="./docs/media/trade-study.png" alt="Parametric Trade Study Sweep Charts" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Station Inspector &amp; Equations</strong><br/>
      <sub>Inspect choked convergent or adapted nozzles alongside symbolic and numerically substituted SI equations.</sub><br/><br/>
      <img src="./docs/media/station-katex.png" alt="Station Inspector with Symbolic and Substituted KaTeX Derivations" width="100%" />
    </td>
  </tr>
</table>

---

## Features

- **Engine configurations:** Dry turbojet, afterburning turbojet, separate-exhaust dry turbofan, and separate-exhaust turbofan with a core afterburner.
- **Ideal, Real, and Compare modes:** Ideal air-standard cycle (uniform $`c_p, \gamma`$, $`\eta = 1`$, $`P_9 = P_a`$), Real cycle with component efficiencies (isentropic $`\eta`$ or polytropic $`e`$), burner pressure losses, $`298.15\text{ K}`$ LHV datum, and separate cold/hot/afterburner $`c_p, \gamma`$.
- **Atmosphere and flight inputs:** ICAO / ISO 2533 Standard Atmosphere from $`0\text{--}20\text{ km}`$ geopotential altitude with $`\Delta T_{\text{ISA}}`$ offsets, manual $`T_a / P_a`$ overrides, and Mach ($`M_0`$) or velocity ($`u_0`$) speed input.
- **Nozzle options:** Convergent nozzle (choking check at $`M = 1`$ plus pressure thrust when $`P_9 > P_a`$) or adapted nozzle expanding to $`P_9 = P_a`$ (reporting required $`A_9/A^*`$ when supersonic).
- **Trade studies:** 1D design-point sweeps over $`\pi_c`$, $`M_0`$, $`T_{04}`$, or $`B`$, with one-click apply to the live engine.
- **Presets, units, and export:** Approximate teaching presets (*Concorde Olympus 593*, *CFM56*, *F100*), SI / Imperial switching, and Markdown report export.

For the full equations, assumptions, and boundaries of validity, see [`docs/ENGINEERING_MODEL.md`](./docs/ENGINEERING_MODEL.md) and [`docs/LIMITATIONS.md`](./docs/LIMITATIONS.md).

---

## Quick Start (Docker)

All dev, test, lint, and build commands run inside the `node:22-alpine` container defined in [`Dockerfile`](./Dockerfile) and [`docker-compose.yml`](./docker-compose.yml), so you do not need Node installed locally.

```bash
# Start the Vite dev server on http://localhost:5173
docker compose up --build app

# Run the Vitest suite (101 tests)
docker compose run --rm app npm test

# Run TypeScript type-checking and ESLint
docker compose run --rm app npm run typecheck
docker compose run --rm app npm run lint

# Build the production bundle
docker compose run --rm app npm run build
```

On Windows PowerShell, you can use the [`aero.ps1`](./aero.ps1) wrapper:

```powershell
./aero.ps1 dev     # Vite dev server -> http://localhost:5173
./aero.ps1 test    # Vitest suite
./aero.ps1 lint    # ESLint
./aero.ps1 build   # tsc -b && vite build
./aero.ps1 down    # Stop containers
```

---

## Engineering Conventions

- **Units:** The solver runs in SI units ($`\text{K}`$, $`\text{Pa}`$, $`\text{m/s}`$, $`\text{J/(kg}\cdot\text{K)}`$, $`\text{N}\cdot\text{s/kg}`$, and TSFC in $`\text{kg/(N}\cdot\text{s)}`$ internally, displayed as $`\text{mg/(N}\cdot\text{s)}`$). The UI and report exporter convert inputs and outputs between SI and Imperial ($`\text{ft}`$, $`^{\circ}\text{R}`$, $`\text{psia}`$, $`\text{ft/s}`$, $`\text{lbf/(lbm/s)}`$, $`\text{lbm/(lbf}\cdot\text{h)}`$, $`\text{Btu/lbm}`$, $`\text{Btu/(lbm}\cdot{^\circ}\text{R)}`$). The Station Inspector equations always show SI values.
- **Specific thrust ($`F/\dot{m}_0`$):** Defined per unit total engine inlet air mass flow $`\dot{m}_0 = (1 + B)\dot{m}_c`$ (for turbojets, $`B = 0`$ so $`\dot{m}_0 = \dot{m}_a`$). For turbofans, core-basis thrust $`F/\dot{m}_c`$ is shown as a secondary readout.
- **Efficiencies:** Real-cycle thermal and propulsive efficiencies use the ground-frame power balance $`p_{\text{jet}} = \Delta\dot{e}_{k,\text{engine}} + \tfrac{1}{2}f_{\text{tot}}u_0^2`$ (Farokhi, Ch. 3), which includes onboard fuel kinetic energy and guarantees $`0 \le \eta_p \le 1`$, $`0 < \eta_{th} < 1`$, and $`\eta_o = \eta_{th}\eta_p`$ whenever net thrust is positive.

### Station Numbering (SAE AS755 Subset)

AeroCycle uses a simplified subset of **SAE AS755** (omitting intermediate planes `1`, `21`/`25`, `6`, and `8`/`18`):

| Station | Component / Location | Hill &amp; Peterson Equivalent |
| :--- | :--- | :--- |
| **`0`** (`a` static) | Ambient / Free Stream | `a` |
| **`2`** | Diffuser / Inlet Exit | `2` |
| **`13`** | Fan Exit *(Turbofan bypass)* | `2f` / `13` |
| **`3`** | Compressor Exit | `3` |
| **`4`** | Combustor Exit / Turbine Inlet | `4` |
| **`5`** | Turbine Exit | `5` |
| **`7`** | Afterburner Exit *(Wet mode)* | `6` / `7` |
| **`9`** | Core Nozzle Exit | `e` / `7` |
| **`19`** | Fan Nozzle Exit *(Turbofan bypass)* | `ef` / `19` |

---

## Verification

The solver (`src/engine/`) and unit helpers (`src/utils/units.ts`) are covered by **101 Vitest tests** checking ICAO ISA tables, NACA Report 1135 isentropic Area-Mach ratios ($`<10^{-11}`$), Mattingly Ch. 5 ideal $`\tau`$-relations, physical invariants, and cross-language parity against [`scripts/reference_hand_calcs.py`](./scripts/reference_hand_calcs.py).

Cases 1–3 match Mattingly Ch. 5 closed-form ideal equations. Cases 4–7 are cross-language checks against `scripts/reference_hand_calcs.py` using the default $`298.15\text{ K}`$ LHV datum and ground-frame efficiencies (Cases 5–7 are synthetic test points, not published textbook tables).

| Verification Case | Flight / Design Point | Metric | Python Reference | AeroCycle | Relative Diff |
| :--- | :--- | :--- | ---: | ---: | ---: |
| **1. Ideal Dry Turbojet** *(Mattingly Ch. 5)* | $`M_0 = 2.0`$, $`T_a = 216.7\text{ K}`$, $`\pi_c = 10`$, $`T_{04} = 1666.7\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 696.54 / 30.78 | 696.54 / 30.78 | $`<10^{-6}`$ |
| **2. Ideal Wet Turbojet** *(Mattingly Ch. 5)* | Same + $`T_{07} = 2222.2\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 1089.74 / 39.46 | 1089.74 / 39.46 | $`<10^{-6}`$ |
| **3. Ideal Turbofan** *(Mattingly Ch. 5)* | $`M_0 = 0.8`$, $`\pi_c = 24`$, $`\pi_f = 2.0`$, $`B = 8`$ | $`F/\dot{m}_0`$ / $`F/\dot{m}_c`$ [N·s/kg] | 206.58 / 1859.22 | 206.58 / 1859.22 | $`<10^{-6}`$ |
| **4. Real Turbojet (Choked)** *(Saravanamuttoo Ex. 3.1 inputs, 298.15 K datum)* | $`u_0 = 260\text{ m/s}`$, $`T_a = 223.3\text{ K}`$, $`P_a = 26.5\text{ kPa}`$, $`\pi_c = 8`$, $`T_{04} = 1200\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 593.18 / 34.20 | 593.18 / 34.20 | $`<10^{-6}`$ |
| **5. Real Wet Turbojet** *(Synthetic check)* | Same + $`T_{07} = 1800\text{ K}`$, $`\pi_{ab} = 0.97`$, $`\eta_{ab} = 0.95`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 919.51 / 52.49 | 919.51 / 52.49 | $`<10^{-6}`$ |
| **6. Real High-Bypass Turbofan** *(Synthetic check)* | ISA $`11\text{ km}`$, $`M_0 = 0.85`$, $`\pi_c = 25`$, $`\pi_f = 1.65`$, $`B = 5`$, $`T_{04} = 1450\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 191.65 / 19.99 | 191.65 / 19.99 | $`<10^{-6}`$ |
| **7. Real Wet Turbofan** *(Synthetic check, adapted core)* | ISA $`11\text{ km}`$, $`M_0 = 0.9`$, $`\pi_c = 24`$, $`\pi_f = 3.0`$, $`B = 0.7`$, $`T_{07} = 2000\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / $`A_9/A^*`$ | 822.88 / 2.123 | 822.88 / 2.123 | $`<10^{-6}`$ |

For the full test breakdown, NACA 1135 Area-Mach checks, and how different textbook conventions ($`298.15\text{ K}`$ vs. $`0\text{ K}`$ enthalpy datum and fuel mass flow) shift Case 4 by 4–6%, see [`docs/VALIDATION.md`](./docs/VALIDATION.md).

---

## Project Layout

```text
aerocycle/
├── .github/workflows/pages.yml     # CI test, build & GitHub Pages deployment
├── Dockerfile & docker-compose.yml # node:22-alpine dev & test container
├── aero.ps1                        # PowerShell Docker helper
├── docs/
│   ├── ENGINEERING_MODEL.md        # Governing equations & SI conventions
│   ├── LIMITATIONS.md              # Model assumptions & scope limits
│   ├── VALIDATION.md               # Verification tests & convention comparison
│   └── media/                      # README screenshots
├── scripts/
│   └── reference_hand_calcs.py     # Independent Python verification script
└── src/
    ├── engine/                     # TypeScript physics solver
    │   ├── isa.ts                  # ICAO / ISO 2533 Standard Atmosphere (0–20 km)
    │   ├── constants.ts            # Gas defaults, unit constants, teaching presets
    │   ├── types.ts                # Station & solver types
    │   ├── latex.ts                # KaTeX formatting helpers
    │   ├── solver.ts               # Station-by-station cycle & nozzle solver
    │   ├── entropy.ts              # T-s curve & isobar generator
    │   ├── sweep.ts                # 1D parameter sweep kernel
    │   ├── isa.test.ts             # ISA validation tests (14 tests)
    │   ├── solver.test.ts          # Cycle, NACA 1135, invariant & guard tests (76 tests)
    │   └── sweep.test.ts           # Parameter sweep tests (6 tests)
    ├── utils/
    │   ├── units.ts                # SI / Imperial conversions & Markdown report builder
    │   └── units.test.ts           # Unit conversion & report tests (5 tests)
    ├── components/
    │   ├── Header.tsx              # Engine config, mode, presets, units & export
    │   ├── ControlSidebar.tsx      # Flight, design, efficiency & gas controls
    │   ├── KpiStrip.tsx            # Specific thrust, TSFC & efficiency cards
    │   ├── EngineCutaway.tsx       # Interactive SVG engine cutaway
    │   ├── BraytonChart.tsx        # Live T-s diagram with Ideal/Real overlay
    │   ├── StationInspector.tsx    # Station state & KaTeX derivations
    │   ├── TradeStudy.tsx          # Parameter sweep charts
    │   └── MathFormula.tsx         # KaTeX renderer
    └── App.tsx                     # Main workspace layout
```

---

## References

- **Mattingly, J. D.** *Elements of Propulsion: Gas Turbines and Rockets* / *Elements of Gas Turbine Propulsion* (AIAA). Ideal parametric $`\tau`$-relations, effective exhaust velocity, and $`0\text{ K}`$-datum real-cycle equations.
- **Saravanamuttoo, H. I. H., Rogers, G. F. C., Cohen, H., &amp; Straznicky, P. V.** *Gas Turbine Theory* (Pearson). Station-by-station real-cycle procedure, $`298.15\text{ K}`$ LHV datum, polytropic turbomachinery relations, and choked convergent nozzles.
- **Hill, P. G., &amp; Peterson, C. R.** *Mechanics and Thermodynamics of Propulsion* (Addison-Wesley). Nozzle critical pressure ratio with $`\eta_n`$ and diffuser efficiency $`\eta_d`$.
- **Farokhi, S.** *Aircraft Propulsion* (Wiley). Ground-frame propulsive and thermal efficiency balance including fuel kinetic energy $`\tfrac{1}{2}\dot{m}_f u_0^2`$.
- **Ames Research Staff.** *Equations, Tables, and Charts for Compressible Flow*, NACA Report 1135 (1953). Isentropic Area-Mach relations.
- **SAE AS755.** Station numbering reference (`0, 2, 13, 3, 4, 5, 7, 9, 19`).
- **ICAO Doc 7488/3 / ISO 2533:1975.** Standard Atmosphere constants and barometric relations ($`0\text{--}20\text{ km}`$).

Built with React, TypeScript, Vite, Tailwind CSS, KaTeX, Lucide Icons, Vitest, and Docker.

---

## Contributing &amp; License

Bug reports, PRs, and extra verification cases are welcome. Before opening a PR, run `./aero.ps1 test`, `docker compose run --rm app npm run typecheck`, and `./aero.ps1 lint`.

Released under the **MIT License**. See [LICENSE](./LICENSE).
