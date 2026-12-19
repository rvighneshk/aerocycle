# AeroCycle Verification & Validation

## 1. Running the Checks

All automated tests run inside the `node:22-alpine` Docker container (the Python reference script runs with standard library Python 3 on the host):

```bash
# 1. Vitest suite (101 tests across 4 files)
docker compose run --rm app npm test

# 2. TypeScript type-checking and ESLint
docker compose run --rm app npm run typecheck
docker compose run --rm app npm run lint

# 3. Independent Python reference script (stdlib only)
python scripts/reference_hand_calcs.py
```

---

## 2. Automated Test Breakdown (101 Tests)

The test suite separates independent standard/analytical checks from cross-language parity, physical invariants, and input guards:

| Test File | Tests | Category | What Is Checked |
| :--- | :---: | :--- | :--- |
| `src/engine/isa.test.ts` | 14 | **Standard Atmosphere Tables** &amp; Bounds | Matches ICAO Doc 7488 / U.S. Standard Atmosphere 1976 tables over $`0\text{--}20\text{ km}`$ ($`<2\times 10^{-5}`$ in $`P`$, $`<10^{-4}`$ in $`a`$), tropopause continuity, $`\Delta T_{\text{ISA}}`$ shifts, manual overrides, and out-of-range errors. |
| `src/engine/solver.test.ts` | 76 | **Ideal Analytical** (16) · **Python Parity &amp; Conventions** (20) · **NACA 1135 &amp; Nozzle Continuity** (8) · **Physical Invariants** (9) · **Input Robustness** (10) · **UI/LaTeX/T–s Contracts** (13) | Checks Mattingly Ch. 5 ideal $`\tau`$-relations, cross-language parity with `scripts/reference_hand_calcs.py` ($`<10^{-6}`$), $`298.15\text{ K}`$ vs. $`0\text{ K}`$ LHV datum difference, NACA 1135 Area-Mach ratios $`A/A^*(M, \gamma=1.4)`$ for $`M = 1.0\text{--}3.0`$ ($`<10^{-11}`$), choking continuity across $`\text{NPR} = \text{crit}(1 \pm 10^{-7})`$, static $`M_0 = 0`$ limits, efficiency bounds ($`0 \le \eta_p \le 1`$, $`0 < \eta_{th} < 1`$, $`\eta_o = \eta_{th}\eta_p`$) over 903 Mach-sweep points ($`M_0 \in [0, 3]`$), First/Second-Law checks, and rejection of `Infinity`, `NaN`, low $`\eta_n \le (\gamma-1)/(\gamma+1)`$, negative $`f`$, and invalid `stationMach`. |
| `src/engine/sweep.test.ts` | 6 | **Trade-Study Sweeps** | Checks interior $`\pi_c`$ thrust peak, monotonic drop in $`F/\dot{m}_0`$ and TSFC with bypass ratio $`B`$, rejection of $`\pi_c < \pi_f`$ without mutating $`\pi_f`$, and endpoint flags (`opt*AtBound`). |
| `src/utils/units.test.ts` | 5 | **Unit Conversions &amp; Report Export** | Checks exact $`g_0 = 9.80665`$ factors, $`<10^{-12}`$ SI↔Imperial round-trip precision across all 7 dimensions, the Imperial identity $`(\text{TSFC}_{\text{imp}}/3600)(F/\dot{m}_0)_{\text{imp}} = f_{\text{tot}}/(1+B)`$, and unit-consistent Markdown report export. |

---

## 3. Reference Comparisons

### 3.1 Analytical Gas-Dynamic &amp; Ideal Cycle Checks

1. **NACA Report 1135 Isentropic Area-Mach Relation** ($`\gamma = 1.4, \eta_n = 1`$):

| Exit Mach $`M_9`$ | Exact $`A_9/A^*`$ | AeroCycle `areaRatio` | Relative Error |
| :---: | ---: | ---: | ---: |
| 1.0 | `1.000000000000` | `1.000000000000` | $`< 10^{-11}`$ |
| 1.5 | `1.176167052469` ($`24389/20736`$) | `1.176167052469` | $`< 10^{-11}`$ |
| 2.0 | `1.687500000000` ($`27/16`$) | `1.687500000000` | $`< 10^{-11}`$ |
| 2.5 | `2.636718750000` ($`675/256`$) | `2.636718750000` | $`< 10^{-11}`$ |
| 3.0 | `4.234567901235` ($`343/81`$) | `4.234567901235` | $`< 10^{-11}`$ |

2. **Closed-Form Ideal Cycles (Mattingly Ch. 5 $`\tau`$-Relations vs. Station-by-Station Solver):**
   - **Ideal Dry Turbojet** ($`M_0=2.0, T_a=216.7\text{ K}, \pi_c=10, T_{04}=1666.7\text{ K}, Q_R=42.8\text{ MJ/kg}`$): $`F/\dot{m}_0 = 696.54\text{ N}\cdot\text{s/kg}`$, $`\text{TSFC} = 30.78\text{ mg/(N}\cdot\text{s)}`$, $`\eta_{th} = 71.23\%`$ ($`= 1 - 1/(\tau_r\tau_c)`$), $`\eta_o = 44.79\%`$.
   - **Ideal Afterburning Turbojet** ($`T_{07}=2222.2\text{ K}`$): $`F/\dot{m}_0 = 1089.74\text{ N}\cdot\text{s/kg}`$, $`\text{TSFC} = 39.46\text{ mg/(N}\cdot\text{s)}`$.
   - **Ideal Separate-Exhaust Turbofan** ($`M_0=0.8, \pi_c=24, \pi_f=2.0, B=8`$): $`F/\dot{m}_0 = 206.58\text{ N}\cdot\text{s/kg}`$ ($`F/\dot{m}_c = 1859.22\text{ N}\cdot\text{s/kg}`$), $`\text{TSFC} = 13.39\text{ mg/(N}\cdot\text{s)}`$.

### 3.2 Effect of Textbook Conventions on Real-Cycle Results (Case 4)

Using the classic real turbojet cruise point from Saravanamuttoo Ex. 3.1 ($`u_0 = 260\text{ m/s}`$, $`T_a = 223.3\text{ K}`$, $`P_a = 26.5\text{ kPa}`$, $`\pi_c = 8`$, $`T_{04} = 1200\text{ K}`$, $`\eta_d = 0.93, \eta_c = 0.87, \eta_b = 0.98, \pi_b = 0.94, \eta_t = 0.90, \eta_m = 0.99, \eta_n = 0.95`$, $`c_{pc} = 1005, c_{pt} = 1148, \gamma_t = 4/3, Q_R = 43.1\text{ MJ/kg}`$), textbook choices for the enthalpy datum and downstream fuel mass shift $`f`$, thrust, and TSFC by 4–6%:

| Convention | $`f`$ | $`T_{05}`$ [K] | $`P_{05}`$ [kPa] | $`F/\dot{m}_0`$ [N·s/kg] | TSFC [mg/(N·s)] |
| :--- | ---: | ---: | ---: | ---: | ---: |
| **AeroCycle default:** $`T_{\text{ref}} = 298.15\text{ K}`$ + $`(1+f)`$ mass flow | `0.02029` | `992.31` | `134.18` | `593.18` | `34.20` |
| **Mattingly Ch. 7 datum:** $`T_{\text{ref}} = 0\text{ K}`$ + $`(1+f)`$ mass flow (`enthalpyDatum: '0K'`) | `0.02150` | `992.55` | `134.34` | `594.49` | `36.17` |
| **Constant-mass-flow procedure:** $`T_{\text{ref}} = 298.15\text{ K}`$ + $`\dot{m}_g = \dot{m}_a`$ (fuel offsets bleed) | `0.02029` | `988.09` | `131.61` | `571.28` | `35.51` |

Because of that 4–6% convention spread, implementation parity ($`<10^{-6}`$ against `scripts/reference_hand_calcs.py`) verifies code accuracy under a chosen convention, rather than agreement across all textbooks.
