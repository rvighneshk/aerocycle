# AeroCycle — Verification & Validation (V&V) Report

## 1. Reproducing All Verification Checks

Every verification check runs inside the pinned `node:22-alpine` Docker container (or host Python 3 for the cross-language parity script):

```bash
# 1. Automated Vitest suite (101 tests across 4 files)
docker compose run --rm app npm test

# 2. TypeScript strict type-checking and ESLint
docker compose run --rm app npm run typecheck
docker compose run --rm app npm run lint

# 3. Cross-language procedural Python verification script (stdlib only)
python scripts/reference_hand_calcs.py
```

---

## 2. Classification of Automated Verification Tests (101 Tests)

AeroCycle explicitly distinguishes **software/contract testing**, **cross-language implementation parity**, **analytical/gas-dynamic validation**, **physical invariants**, and **numerical robustness**:

| Test File | Tests | Verification Category | What Is Verified |
| :--- | :---: | :--- | :--- |
| `src/engine/isa.test.ts` | 14 | **Independent Standard Table Validation** + Boundary/Robustness | Matches ICAO Doc 7488 / U.S. Standard Atmosphere 1976 geopotential tables across $`0\text{--}20\text{ km}`$ ($`<2\times 10^{-5}`$ in $`P`$, $`<10^{-4}`$ in $`a`$), tropopause continuity, $`\Delta T_{\text{ISA}}`$ shifts, manual overrides with extreme $`\Delta T`$, and out-of-range guards. |
| `src/engine/solver.test.ts` | 76 | **Analytical Ideal Verification** (16) · **Cross-Language Parity & Convention Sensitivity** (20) · **NACA 1135 Area-Mach & Nozzle Continuity** (8) · **Physical & Boundedness Invariants** (9) · **Robustness Fuzz Guards** (10) · **UI/LaTeX/T–s Contracts** (13) | Verifies closed-form Mattingly Ch. 5 ideal $`\tau`$-relations, cross-language parity against `scripts/reference_hand_calcs.py` ($`<10^{-6}`$), $`298.15\text{ K}`$ vs $`0\text{ K}`$ LHV datum sensitivity, exact NACA 1135 isentropic Area-Mach ratios $`A/A^*(M, \gamma=1.4)`$ for $`M = 1.0\text{--}3.0`$ ($`<10^{-11}`$), $`C^0`$ choking continuity across $`\text{NPR} = \text{crit}(1 \pm 10^{-7})`$, static $`M_0=0`$ limits, ground-frame efficiency boundedness ($`0 \le \eta_p \le 1`$, $`0 < \eta_{th} < 1`$, $`\eta_o = \eta_{th}\eta_p`$) over 903 Mach-sweep points ($`M_0 \in [0, 3]`$), First/Second-Law closure, and rejection of `Infinity`, `NaN`, low $`\eta_n \le (\gamma-1)/(\gamma+1)`$, negative $`f`$, and invalid `stationMach`. |
| `src/engine/sweep.test.ts` | 6 | **Physical Plausibility & Sweep Invariants** | Verifies interior $`\pi_c`$ specific-thrust optimum, monotonic decrease of total-air $`F/\dot{m}_0`$ and TSFC with bypass ratio $`B`$, rejection of $`\pi_c < \pi_f`$ without mutating $`\pi_f`$, and boundary-clamping detection (`opt*AtBound`). |
| `src/utils/units.test.ts` | 5 | **Unit Conversion Equivalence & Report Integrity** | Verifies exact $`g_0 = 9.80665`$ factors, $`<10^{-12}`$ SI↔Imperial round-trip accuracy across all 7 physical dimensions, dimensionless Imperial identity $`(\text{TSFC}_{\text{imp}}/3600)(F/\dot{m}_0)_{\text{imp}} = f_{\text{tot}}/(1+B)`$, and unit-consistent Markdown report generation. |

---

## 3. Analytical & Cross-Language Reference Results

### 3.1 Independent Analytical Gas-Dynamic Checks

1. **NACA Report 1135 Isentropic Area-Mach Relation** ($`\gamma = 1.4, \eta_n = 1`$):

| Exit Mach $`M_9`$ | Exact Analytical $`A_9/A^*`$ | AeroCycle `areaRatio` | Relative Error |
| :---: | ---: | ---: | ---: |
| 1.0 | `1.000000000000` | `1.000000000000` | $`< 10^{-11}`$ |
| 1.5 | `1.176167052469` ($`24389/20736`$) | `1.176167052469` | $`< 10^{-11}`$ |
| 2.0 | `1.687500000000` ($`27/16`$) | `1.687500000000` | $`< 10^{-11}`$ |
| 2.5 | `2.636718750000` ($`675/256`$) | `2.636718750000` | $`< 10^{-11}`$ |
| 3.0 | `4.234567901235` ($`343/81`$) | `4.234567901235` | $`< 10^{-11}`$ |

2. **Closed-Form Ideal Parametric Relations (Mattingly Ch. 5 $`\tau`$-Notation vs. Station-by-Station Solver):**
   - **Ideal Dry Turbojet** ($`M_0=2.0, T_a=216.7\text{ K}, \pi_c=10, T_{04}=1666.7\text{ K}, Q_R=42.8\text{ MJ/kg}`$): $`F/\dot{m}_0 = 696.54\text{ N}\cdot\text{s/kg}`$, $`\text{TSFC} = 30.78\text{ mg/(N}\cdot\text{s)}`$, $`\eta_{th} = 71.23\%`$ ($`= 1 - 1/(\tau_r\tau_c)`$), $`\eta_o = 44.79\%`$.
   - **Ideal Afterburning Turbojet** ($`T_{07}=2222.2\text{ K}`$): $`F/\dot{m}_0 = 1089.74\text{ N}\cdot\text{s/kg}`$, $`\text{TSFC} = 39.46\text{ mg/(N}\cdot\text{s)}`$.
   - **Ideal Separate-Exhaust Turbofan** ($`M_0=0.8, \pi_c=24, \pi_f=2.0, B=8`$): $`F/\dot{m}_0 = 206.58\text{ N}\cdot\text{s/kg}`$ ($`F/\dot{m}_c = 1859.22\text{ N}\cdot\text{s/kg}`$), $`\text{TSFC} = 13.39\text{ mg/(N}\cdot\text{s)}`$.

### 3.2 Sensitivity to Textbook Real-Cycle Conventions (Real Turbojet Cruise Point)

Using the classic cruise point ($`u_0 = 260\text{ m/s}`$, $`T_a = 223.3\text{ K}`$, $`P_a = 26.5\text{ kPa}`$, $`\pi_c = 8`$, $`T_{04} = 1200\text{ K}`$, $`\eta_d = 0.93, \eta_c = 0.87, \eta_b = 0.98, \pi_b = 0.94, \eta_t = 0.90, \eta_m = 0.99, \eta_n = 0.95`$, $`c_{pc} = 1005, c_{pt} = 1148, \gamma_t = 4/3, Q_R = 43.1\text{ MJ/kg}`$), different textbook conventions yield measurably different fuel-air ratios and specific thrusts:

| Modelling Convention | $`f`$ | $`T_{05}`$ [K] | $`P_{05}`$ [kPa] | $`F/\dot{m}_0`$ [N·s/kg] | TSFC [mg/(N·s)] |
| :--- | ---: | ---: | ---: | ---: | ---: |
| **AeroCycle default:** $`T_{\text{ref}} = 298.15\text{ K}`$ + $`(1+f)`$ mass flow | `0.02029` | `992.31` | `134.18` | `593.18` | `34.20` |
| **Mattingly Ch. 7 datum:** $`T_{\text{ref}} = 0\text{ K}`$ + $`(1+f)`$ mass flow (`enthalpyDatum: '0K'`) | `0.02150` | `992.55` | `134.34` | `594.49` | `36.17` |
| **Constant-mass-flow procedure:** $`T_{\text{ref}} = 298.15\text{ K}`$ + $`\dot{m}_g = \dot{m}_a`$ (fuel offsets bleed) | `0.02029` | `988.09` | `131.61` | `571.28` | `35.51` |

This $`4\text{--}6\%`$ spread reflects physical modelling assumptions (enthalpy datum and fuel-mass vs. bleed-air cancellation), underscoring why cross-language implementation parity ($`<10^{-6}`$ against `scripts/reference_hand_calcs.py`) must be distinguished from empirical or multi-textbook agreement.
