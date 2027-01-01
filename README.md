<h1 align="center">AeroCycle</h1>

<p align="center">
  <strong>Jet Engine Cycle Simulator &amp; Brayton T-s Visualizer</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Vitest-101%20passing-10B981?style=flat-square&logo=vitest&logoColor=white" alt="Vitest 101 passing" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/Workflow-AI%20Assisted-6366F1?style=flat-square" alt="AI Assisted" />
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" alt="License: MIT" />
  </a>
</p>

---

**AeroCycle** is a browser-based jet engine cycle simulator for turbojets and separate-exhaust turbofans.

I built this while taking my Year 3 propulsion course to check hand calculations and actually see how gas turbine cycles respond when you change flight conditions, pressure ratios, or component losses, instead of repeatedly grinding through tables by hand.

Try it directly at **[AeroCycle Live App](https://rvighneshk.github.io/aerocycle/)** · [Equations](./docs/ENGINEERING_MODEL.md) · [Validation](./docs/VALIDATION.md) · [Limitations](./docs/LIMITATIONS.md)

> [!IMPORTANT]
> AeroCycle is a **1D design-point ("rubber-engine")** simulator meant for coursework and preliminary trade studies. Every slider move or sweep point sizes a new engine at that condition. It does not model fixed-geometry off-design matching, compressor/turbine maps, blade cooling, bleed air, or installation drag. See [docs/LIMITATIONS.md](./docs/LIMITATIONS.md) for the full list of assumptions.

---

## Visual Tour

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Engine Cutaway &amp; KPIs</strong><br/>
      <sub>Click any station on the cutaway to inspect T, P, Mach, and live thrust/TSFC readouts.</sub><br/><br/>
      <img src="./docs/media/cycle-analyzer.png" alt="AeroCycle Cycle Analyzer and Engine Cutaway" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>T-s Diagram (Ideal vs. Real)</strong><br/>
      <sub>Overlay the ideal cycle (dashed) against the real cycle (solid) to see losses and hot-gas shifts.</sub><br/><br/>
      <img src="./docs/media/ts-compare.png" alt="Ideal vs. Real Brayton Cycle T-s Diagram Overlay" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Parameter Sweeps</strong><br/>
      <sub>Sweep &pi;<sub>c</sub>, M<sub>0</sub>, T<sub>04</sub>, or bypass ratio B to see where thrust peaks or TSFC drops.</sub><br/><br/>
      <img src="./docs/media/trade-study.png" alt="Parametric Trade Study Sweep Charts" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Station Inspector &amp; Equations</strong><br/>
      <sub>Check choked convergent or adapted nozzles alongside symbolic and substituted SI equations.</sub><br/><br/>
      <img src="./docs/media/station-katex.png" alt="Station Inspector with Symbolic and Substituted KaTeX Derivations" width="100%" />
    </td>
  </tr>
</table>

---

## What It Covers

- **Engine types:** Dry and afterburning turbojets, plus separate-exhaust turbofans (dry or with a core afterburner).
- **Ideal, Real, and Compare modes:** Ideal air-standard cycle (uniform $`c_p, \gamma`$, $`\eta = 1`$, $`P_9 = P_a`$) and real cycles with component losses (isentropic $`\eta`$ or polytropic $`e`$), burner pressure drops, $`298.15\text{ K}`$ LHV datum, and separate cold/hot/afterburner $`c_p, \gamma`$.
- **Atmosphere & flight inputs:** ICAO / ISO 2533 Standard Atmosphere ($`0\text{--}20\text{ km}`$ geopotential altitude) with $`\Delta T_{\text{ISA}}`$ offsets, manual $`T_a / P_a`$ overrides, and Mach ($`M_0`$) or velocity ($`u_0`$) input.
- **Nozzles:** Convergent nozzle (checks choking at $`M = 1`$ and adds pressure thrust when $`P_9 > P_a`$) or adapted nozzle ($`P_9 = P_a`$, reporting $`A_9/A^*`$ when supersonic).
- **Sweeps, presets & export:** 1D sweeps over $`\pi_c`$, $`M_0`$, $`T_{04}`$, or $`B`$, approximate reference presets (*Olympus 593*, *CFM56*, *F100*), SI/Imperial toggle, and Markdown report export.

> [!NOTE]
> - **Units & equations:** The solver runs in SI internally (including TSFC in $`\text{kg/(N}\cdot\text{s)}`$, displayed as $`\text{mg/(N}\cdot\text{s)}`$). The UI and exported reports convert between SI and Imperial, while the Station Inspector equations always show SI values.
> - **Conventions:** Specific thrust ($`F/\dot{m}_0`$) is based on total inlet air $`\dot{m}_0 = (1 + B)\dot{m}_c`$ (core-basis $`F/\dot{m}_c`$ is shown underneath for turbofans). Real-cycle efficiencies use Farokhi's ground-frame balance (including onboard fuel kinetic energy $`\tfrac{1}{2}f_{\text{tot}}u_0^2`$), and static $`T, P, V`$ at internal stations use assumed duct Mach numbers for display only.
>
> All governing equations are written out in [docs/ENGINEERING_MODEL.md](./docs/ENGINEERING_MODEL.md).

---

## Station Numbering

Uses a simplified subset of **SAE AS755** (skipping intermediate planes `1`, `21`/`25`, `6`, and `8`/`18`):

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

To make sure the numbers held up, I wrote **101 Vitest tests** checking ICAO ISA tables, NACA Report 1135 isentropic Area-Mach ratios ($`<10^{-11}`$), Mattingly Ch. 5 ideal $`\tau`$-relations, physical invariants, and cross-checks against a separate Python script ([`scripts/reference_hand_calcs.py`](./scripts/reference_hand_calcs.py)).

| Verification Case | Flight / Design Point | Metric | Python Ref | AeroCycle | Relative Diff |
| :--- | :--- | :--- | ---: | ---: | ---: |
| **1. Ideal Dry Turbojet** *(Mattingly Ch. 5)* | $`M_0 = 2.0`$, $`T_a = 216.7\text{ K}`$, $`\pi_c = 10`$, $`T_{04} = 1666.7\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 696.54 / 30.78 | 696.54 / 30.78 | $`<10^{-6}`$ |
| **2. Ideal Wet Turbojet** *(Mattingly Ch. 5)* | Same + $`T_{07} = 2222.2\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 1089.74 / 39.46 | 1089.74 / 39.46 | $`<10^{-6}`$ |
| **3. Ideal Turbofan** *(Mattingly Ch. 5)* | $`M_0 = 0.8`$, $`\pi_c = 24`$, $`\pi_f = 2.0`$, $`B = 8`$ | $`F/\dot{m}_0`$ / $`F/\dot{m}_c`$ [N·s/kg] | 206.58 / 1859.22 | 206.58 / 1859.22 | $`<10^{-6}`$ |
| **4. Real Turbojet (Choked)** *(Saravanamuttoo Ex. 3.1 inputs)* | $`u_0 = 260\text{ m/s}`$, $`T_a = 223.3\text{ K}`$, $`P_a = 26.5\text{ kPa}`$, $`\pi_c = 8`$, $`T_{04} = 1200\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 593.18 / 34.20 | 593.18 / 34.20 | $`<10^{-6}`$ |
| **5. Real Wet Turbojet** *(Python check)* | Same + $`T_{07} = 1800\text{ K}`$, $`\pi_{ab} = 0.97`$, $`\eta_{ab} = 0.95`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 919.51 / 52.49 | 919.51 / 52.49 | $`<10^{-6}`$ |
| **6. Real High-Bypass Turbofan** *(Python check)* | ISA $`11\text{ km}`$, $`M_0 = 0.85`$, $`\pi_c = 25`$, $`\pi_f = 1.65`$, $`B = 5`$, $`T_{04} = 1450\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / TSFC [mg/(N·s)] | 191.65 / 19.99 | 191.65 / 19.99 | $`<10^{-6}`$ |
| **7. Real Wet Turbofan** *(Python check, adapted core)* | ISA $`11\text{ km}`$, $`M_0 = 0.9`$, $`\pi_c = 24`$, $`\pi_f = 3.0`$, $`B = 0.7`$, $`T_{07} = 2000\text{ K}`$ | $`F/\dot{m}_0`$ [N·s/kg] / $`A_9/A^*`$ | 822.88 / 2.123 | 822.88 / 2.123 | $`<10^{-6}`$ |

> [!NOTE]
> Cases 1–3 match Mattingly's closed-form ideal equations directly. Cases 4–7 are cross-language checks against `scripts/reference_hand_calcs.py` using the default $`298.15\text{ K}`$ LHV datum and $`(1+f)`$ mass flow (Cases 5–7 are custom test points, not textbook tables). Switching between the $`298.15\text{ K}`$ datum, Mattingly's $`0\text{ K}`$ datum, or constant mass flow shifts Case 4 by ~4–6%—see [docs/VALIDATION.md](./docs/VALIDATION.md) for the breakdown and NACA 1135 numbers.

---

## Quick Start (Docker)

Everything runs inside the `node:22-alpine` container defined in [`Dockerfile`](./Dockerfile) and [`docker-compose.yml`](./docker-compose.yml), so you don't need Node installed locally:

```bash
# Start the Vite dev server on http://localhost:5173
docker compose up --build app

# Run the Vitest suite (101 tests)
docker compose run --rm app npm test

# Type-check, lint, and build
docker compose run --rm app npm run typecheck
docker compose run --rm app npm run lint
docker compose run --rm app npm run build
```

On Windows PowerShell, [`aero.ps1`](./aero.ps1) wraps the common commands:

```powershell
./aero.ps1 dev     # Vite dev server -> http://localhost:5173
./aero.ps1 test    # Vitest suite
./aero.ps1 lint    # ESLint
./aero.ps1 build   # tsc -b && vite build
./aero.ps1 down    # Stop containers
```

---

## Repo Layout

```text
aerocycle/
├── .github/workflows/pages.yml     # CI test, build & GitHub Pages deploy
├── Dockerfile & docker-compose.yml # node:22-alpine container setup
├── aero.ps1                        # PowerShell helper for Docker commands
├── docs/                           # Equations, limitations, validation & screenshots
├── scripts/reference_hand_calcs.py # Standalone Python verification script
└── src/
    ├── engine/                     # Pure TypeScript solver, ISA, entropy, sweeps + tests
    ├── utils/                      # SI/Imperial converters & Markdown report export
    └── components/                 # React UI (cutaway, T-s chart, inspector, trade study)
```

---

## References

- **Mattingly, J. D.** *Elements of Propulsion: Gas Turbines and Rockets* — ideal $`\tau`$-relations, effective exhaust velocity, $`0\text{ K}`$-datum real cycles.
- **Saravanamuttoo et al.** *Gas Turbine Theory* — station-by-station real cycles, $`298.15\text{ K}`$ LHV datum, polytropic efficiency, choked convergent nozzles.
- **Hill, P. G. &amp; Peterson, C. R.** *Mechanics and Thermodynamics of Propulsion* — diffuser efficiency $`\eta_d`$ and nozzle critical pressure ratio with $`\eta_n`$.
- **Farokhi, S.** *Aircraft Propulsion* — ground-frame thermal/propulsive efficiency balance with fuel kinetic energy.
- **NACA Report 1135** (1953), **SAE AS755**, and **ICAO Doc 7488 / ISO 2533** (ISA $`0\text{--}20\text{ km}`$).

---

Built with React, TypeScript, Vite, Tailwind CSS, KaTeX, Vitest, and Docker. Released under the **MIT License** — see [LICENSE](./LICENSE).
