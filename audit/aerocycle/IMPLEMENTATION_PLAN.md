# AeroCycle — Implementation Blueprint for Gemini Neon

> **Handover Instructions for Gemini Neon:**
> Execute the tasks below strictly in phase and dependency order (`Phase 0` → `Phase 6`). Do not introduce unrequested features, CFD/2D shock solvers, off-design component maps, or UI redesigns. Before starting `Phase 1`, confirm human sign-off on the five flagged engineering design decisions (`[HUMAN DECISION REQUIRED: D1–D5]`); recommended defaults are fully specified below so execution is unambiguous once approved.

---

## Task Tracking Summary Table

| Task ID | Priority | Status | Defect / Claim IDs | Summary Description | Dependencies |
|---|---|---|---|---|---|
| `T-01` | **P0** | Confirmed defect | `DEF-01`, `CLM-12` | Ground-frame wake-consistent propulsive power balance & $`F \le 0`$ efficiency guards | Decision `D1` |
| `T-02` | **P0** | Confirmed defect | `DEF-02` | $`298.15\text{ K}`$ LHV enthalpy datum (with optional `'0K'` mode) & strict $`f > 0, f_{ab} > 0`$ guards | Decision `D2` |
| `T-03` | **P0** | Confirmed defect | `DEF-03`, `DEF-04`, `DEF-13`, `CLM-05`, `CLM-13` | `criticalPressureRatio` low-$`\eta_n`$ guard, `solveNozzle` $`P_0 > P_a`$ check, `'SONIC EXIT'` tag, and $`A_9/A_8`$ area ratio | Decision `D3` |
| `T-04` | **P1** | Confirmed defect | `DEF-07`, `CLM-06` | SAE AS755 subset alignment (`'7'` for Afterburner Exit, `Tt7`, turbofan `ST 2` `'inlet'` stream, `"AS755 Stations"` badge) | Decision `D4` |
| `T-05` | **P1** | Confirmed defect | `DEF-05` | Standardize primary Specific Thrust on total inlet airflow $`F/\dot{m}_0`$ across KPIs, sweeps, and reports | Decision `D5` |
| `T-06` | **P1** | Confirmed defect | `DEF-06`, `CLM-08` | Remove `entropy.ts` linear fudge `correction * t` and separate open-cycle piecewise-$`c_p`$ vs. closed uniform-gas $`T\text{-}s`$ curves | `T-04` |
| `T-07` | **P2** | Confirmed defect | `DEF-09`, `DEF-10`, `DEF-11`, `CLM-07`, `CLM-09` | Comprehensive `Number.isFinite` input validation, `ambientState` override ordering, `R_c` air warning, and sweep $`\pi_f`$ / boundary flags | `T-03`, `T-05` |
| `T-08` | **P2** | Confirmed defect | `DEF-12`, `CLM-10` | Bidirectional SI/Imperial input & display conversion across controls, charts, entropy/$`c_p`$, and report export | `T-04`, `T-05` |
| `T-09` | **P1** | Confirmed defect | `DEF-08`, `CLM-01`, `CLM-11` | Verification suite overhaul (`VAL-01`–`VAL-09`) separating implementation parity from analytical & multi-convention validation | `T-01`–`T-08` |
| `T-10` | **P1** | Confirmed defect | `DEF-04`, `DEF-06`, `DEF-11`, `DEF-13`, `CLM-05`, `CLM-08`, `CLM-09`, `CLM-14` | Cutaway underexpanded-only shock cells & C-D contour, lowercase $`T\text{-}s`$ chart fixes, gap-safe sweep plots, and internal-Mach disclosure | `T-01`–`T-08` |
| `T-11` | **P2 / P3** | Confirmed defect / improvement | `DEF-14`, `CLM-01`–`CLM-14` | `README.md` truthfulness overhaul, `docs/ENGINEERING_MODEL.md`, `docs/LIMITATIONS.md`, `docs/VALIDATION.md`, screenshot recapture, and CI `npm ci` | `T-01`–`T-10` |

---

## Phase 0 — Baseline, Decisions & Environment Verification

### 0.1 Baseline Architecture & Defect Summary
- **Physics kernel (`src/engine/`):** Pure TypeScript (`types.ts`, `constants.ts`, `isa.ts`, `solver.ts`, `entropy.ts`, `sweep.ts`, `latex.ts`) + Vitest suite (`isa.test.ts` [14], `solver.test.ts` [67], `sweep.test.ts` [4] = 85 baseline tests).
- **UI & utilities (`src/utils/units.ts`, `src/components/`, `src/App.tsx`):** React 18 + Tailwind v4 + synchronous KaTeX + custom SVG charts/cutaway (0 baseline tests).
- **Confirmed baseline defects to remediate:** `DEF-01` through `DEF-14` (see `DEFECT_REGISTER.md`).
- **Checks executed during audit vs. required at Phase 0 start:** Static inspection of 100% of files and independent IEEE-754 PowerShell verification of governing equations were completed during the audit; Vitest, ESLint, `tsc`, Vite build, and Python execution were not run in the read-only audit sandbox.
- **First action for Gemini Neon (Baseline verification commands):**
  1. Run `docker compose run --rm app npm test` (or `npx vitest run` if local Node 22 is active) and verify all 85 baseline tests pass.
  2. Run `docker compose run --rm app npm run typecheck` (`tsc -b --noEmit`) and `docker compose run --rm app npm run lint`.
  3. Run `python scripts/reference_hand_calcs.py` and archive baseline JSON output for diff traceability.

### 0.2 Engineering Design Decisions Requiring Human Approval

| Decision ID | Engineering Question | Options | Auditor Recommendation |
|---|---|---|---|
| **D1** `[HUMAN DECISION REQUIRED]` | Real-cycle propulsive & thermal efficiency definition when fuel mass $`f_{\text{tot}} > 0`$ | **Option D1-A (Recommended):** Ground-frame wake-consistent formulation (Farokhi Ch. 3): $`P_{\text{jet}} = \Delta\text{KE}_{\text{engine}} + \frac{1}{2}f_{\text{tot}}u_0^2 = F u_0 + \frac{1}{2}(1+f_{\text{tot}})(u_{9,\text{eff}}-u_0)^2 + \frac{1}{2}B(u_{19,\text{eff}}-u_0)^2`$, $`\eta_p = (F u_0)/P_{\text{jet}} \in [0, 1]`$, total input $`Q_{\text{in,tot}} = f_{\text{tot}}(Q_R + \frac{1}{2}u_0^2)`$, $`\eta_{th} = P_{\text{jet}}/Q_{\text{in,tot}}`$, $`\eta_o = (F u_0)/Q_{\text{in,tot}} = \eta_{th}\eta_p`$.<br>**Option D1-B:** Keep Mattingly engine-frame $`\Delta\text{KE}_{\text{engine}}`$, set $`\eta_p = \text{NaN}`$ (and $`\eta_{th} = \text{NaN}`$ if $`\Delta\text{KE}_{\text{engine}} \le 0`$) with warning whenever $`\Delta\text{KE}_{\text{engine}} < F u_0`$ or $`F \le 0`$. | **Option D1-A.** Eliminates unphysical $`\eta_p > 100\%`$ and $`\eta_{th} < 0`$ across the entire positive-thrust envelope while reducing identically to the Ideal Brayton formulas when fuel mass is neglected (`coreMass = 1`) and differing by $`<0.5\%`$ at subsonic cruise. |
| **D2** `[HUMAN DECISION REQUIRED]` | Combustor & afterburner enthalpy reference datum $`T_{\text{ref}}`$ | **Option D2-A (Recommended):** Standard LHV reference temperature $`T_{\text{ref}} = 298.15\text{ K}`$ ($`h(T) = c_p(T - T_{\text{ref}})`$), matching standard $`Q_R(25^\circ\text{C})`$ thermodynamics and Saravanamuttoo Ch. 2, with optional `enthalpyDatum: '298.15K' \| '0K'` on `EngineInputs`.<br>**Option D2-B:** Retain Mattingly Ch. 7 $`T_{\text{ref}} = 0\text{ K}`$ approximation ($`h = c_p T`$) as default with strict $`f > 0, f_{ab} > 0`$ validation and explicit documentation of the $`\sim 5\%`$ datum offset. | **Option D2-A.** Thermodynamically consistent with $`Q_R(298.15\text{ K})`$ across zone $`c_p`$ jumps while retaining `'0K'` option for direct verification against Mattingly Ch. 7 formulas. |
| **D3** `[HUMAN DECISION REQUIRED]` | Nozzle model scope for `"Adapted C-D"` | **Option D3-A (Recommended):** Retain `'convergent'` and `'adapted'` (on-design $`P_9 = P_a`$), add closed-form throat area $`A_8/\dot{m}_c`$ and area ratio $`A_9/A_8`$ when $`\text{NPR} \ge \text{NPR}_{\text{cr}}`$, handle subsonic $`\text{NPR} < \text{NPR}_{\text{cr}}`$ honestly, and do **not** implement off-design fixed-geometry shock solvers.<br>**Option D3-B:** Remove `'adapted'` in Real mode (convergent only). | **Option D3-A.** Preserves supersonic design-point capability (Olympus 593, F100) with minimal, exact 1D gas-dynamic additions. |
| **D4** `[HUMAN DECISION REQUIRED]` | Station ID for Afterburner Exit (`'6'` vs `'7'`) | **Option D4-A (Recommended):** Rename Afterburner Exit station ID from `'6'` to `'7'` (`Tt7`), aligning with SAE AS755 and Mattingly (`7` = AB exit / nozzle inlet, `9` = nozzle exit), and label header badge `"AS755 Stations"`.<br>**Option D4-B:** Keep `'6'` and remove all `"ARP 755"` / `"AS755"` badges and compliance claims. | **Option D4-A.** Matches aerospace industry practice, AS755, and Mattingly (`solver.test.ts` already refers to `Tt7`). |
| **D5** `[HUMAN DECISION REQUIRED]` | Primary specific thrust basis for turbofans | **Option D5-A (Recommended):** Primary `specificThrust` in UI KPIs, Trade Study sweeps, and reports uses **total inlet air mass flow** $`\dot{m}_0 = (1+B)\dot{m}_c`$ ($`F/\dot{m}_0`$, identical to $`F/\dot{m}_a`$ for turbojets where $`B=0`$), with core-normalized $`F/\dot{m}_c`$ retained as `specificThrustCore` / secondary sublabel.<br>**Option D5-B:** Keep core-normalized $`F/\dot{m}_c`$ primary everywhere and only switch Bypass Ratio trade study to $`F/\dot{m}_0`$. | **Option D5-A.** Aligns with universal propulsion textbook definitions and restores physical intuition across turbojet-vs-turbofan comparisons and Bypass Ratio sweeps. |

---

## Phase 1 — Engineering Equation & Model Corrections

### Task `T-01` (Fixes `DEF-01`, `CLM-12`)
- **Task ID:** `T-01`
- **Priority:** **P0 — Critical**
- **Status:** Confirmed defect
- **Description:** Replace engine-frame $`\Delta\text{KE}`$ efficiency definitions with ground-frame wake-consistent propulsive power balance and enforce non-positive thrust guards ($`F \le 0`$).
- **Affected files:** `src/engine/types.ts`, `src/engine/solver.ts`, `scripts/reference_hand_calcs.py`
- **Affected symbols:** `PerformanceMetrics`, `solveCycle` (`src/engine/solver.ts:716-753`)
- **Dependencies:** Decision `D1`
- **Current implementation behaviour & technical problem:** `deltaKE` omits $`\frac{1}{2}f_{\text{tot}}u_0^2`$, allowing $`\Delta\text{KE} < F u_0`$ ($`\eta_p > 100\%`$, up to $`>3000\%`$) and $`\Delta\text{KE} < 0`$ ($`\eta_{th} < 0`$) when $`F > 0`$, and computes negative $`\eta_p, \eta_o`$ when $`F < 0`$.
- **Correct governing equations (LaTeX):**
  Let core mass-flow ratio be $`\mu_c = 1`$ (ideal) or $`1 + f_{\text{tot}}`$ (real), fuel-flow ratio in ground-frame KE be $`\mu_f = 0`$ (ideal, fuel mass neglected) or $`f_{\text{tot}}`$ (real), and bypass ratio be $`B`$ ($`0`$ for turbojet):

```math
\frac{F}{\dot{m}_c} = \left(\mu_c u_{9,\text{eff}} - u_0\right) + B\left(u_{19,\text{eff}} - u_0\right)
```

```math
\Delta\dot{e}_{k,\text{engine}} = \frac{1}{2}\left[\mu_c u_{9,\text{eff}}^2 + B u_{19,\text{eff}}^2 - (1 + B)u_0^2\right]
```

```math
p_{\text{jet}} = \Delta\dot{e}_{k,\text{engine}} + \frac{1}{2}\mu_f u_0^2 = \frac{F}{\dot{m}_c}u_0 + \frac{1}{2}\mu_c(u_{9,\text{eff}} - u_0)^2 + \frac{1}{2}B(u_{19,\text{eff}} - u_0)^2
```

```math
q_{\text{in}} = f_{\text{tot}} Q_R, \qquad q_{\text{in,tot}} = f_{\text{tot}} Q_R + \frac{1}{2}\mu_f u_0^2
```

  For $`F > 0`$:

```math
\eta_{th} = \frac{p_{\text{jet}}}{q_{\text{in,tot}}}, \qquad \eta_p = \begin{cases} 0, & u_0 = 0 \\ \dfrac{(F/\dot{m}_c) u_0}{p_{\text{jet}}}, & u_0 > 0 \end{cases}, \qquad \eta_o = \frac{(F/\dot{m}_c) u_0}{q_{\text{in,tot}}} = \eta_{th}\,\eta_p
```

  For $`F \le 0`$:

```math
\text{TSFC} = \text{NaN}, \qquad \eta_p = \text{NaN}, \qquad \eta_o = \text{NaN}, \qquad \eta_{th} = \begin{cases} p_{\text{jet}} / q_{\text{in,tot}}, & p_{\text{jet}} > 0 \\ \text{NaN}, & p_{\text{jet}} \le 0 \end{cases}
```

- **Variable definitions & SI units:**
  - $`F/\dot{m}_c`$: net thrust per unit core air mass flow $`[\text{N}\cdot\text{s/kg}]`$
  - $`u_0, u_{9,\text{eff}}, u_{19,\text{eff}}`$: flight velocity and core/fan effective exhaust velocities $`[\text{m/s}]`$
  - $`p_{\text{jet}}`$: total propulsive mechanical jet power per unit core air $`[\text{J/kg}]`$
  - $`\Delta\dot{e}_{k,\text{engine}}`$: engine-frame kinetic energy rise per unit core air $`[\text{J/kg}]`$
  - $`q_{\text{in}}, q_{\text{in,tot}}`$: chemical heat input and total ground-frame energy input per unit core air $`[\text{J/kg}]`$
  - $`\eta_{th}, \eta_p, \eta_o`$: dimensionless efficiencies $`[-]`$
- **Required physical assumptions:** Steady 1D axial inflow/outflow; fuel carried onboard at flight velocity $`u_0`$ with negligible axial injection velocity relative to the engine; effective exhaust velocity $`u_{\text{eff}} = u_e + (P_e - P_a)/(\rho_e u_e)`$ accounts for residual pressure thrust potential of choked convergent nozzles.
- **Implementation specification:**
  1. In `src/engine/types.ts` (`PerformanceMetrics`), retain `deltaKE` (engine-frame $`\Delta\dot{e}_{k,\text{engine}}`$) and add `propulsivePower: number` ($`p_{\text{jet}}`$).
  2. In `src/engine/solver.ts` (L720–752), define `const fuelMass = ideal ? 0 : fTotal;` and compute `deltaKE` as before, `const propulsivePower = deltaKE + 0.5 * fuelMass * u0 * u0;`, and `const totalEnergyInput = heatInput + 0.5 * fuelMass * u0 * u0;`.
  3. Compute `etaTh = propulsivePower > 0 ? propulsivePower / totalEnergyInput : Number.NaN`.
  4. When `F <= 0`, set `tsfc = Number.NaN`, `etaP = Number.NaN`, `etaO = Number.NaN`. When `F > 0`, set `etaP = u0 === 0 ? 0 : (F * u0) / propulsivePower` and `etaO = u0 === 0 ? 0 : (F * u0) / totalEnergyInput`.
- **Expected effect on calculated outputs:**
  - **Ideal mode (`fuelMass = 0`):** Zero numerical change ($`0.0000\%`$ difference); $`\eta_{th} = 1 - 1/(\tau_r\tau_c)`$ remains exact.
  - **Real mode at normal cruise ($`M_0 \approx 0.8\text{--}0.9`$):** `< 0.5%` relative shift in $`\eta_{th}, \eta_p, \eta_o`$ ($`\frac{1}{2}u_0^2 / Q_R \approx 0.0007`$).
  - **Real mode at high $`M_0`$ / low net thrust:** Completely eliminates $`\eta_p > 100\%`$ spikes and $`\eta_{th} < 0`$ inversions; guarantees $`0 \le \eta_p \le 1`$, $`0 < \eta_{th} < 1`$, and $`\eta_o = \eta_{th}\eta_p`$ for all $`F > 0`$.
- **Verification & acceptance criteria:**
  - Sweep Real Turbojet ($`h=11\text{ km}, \pi_c=12, T_{04}=1200\text{ K}`$) across $`M_0 \in [0, 3.0]`$ with 301 steps (`VAL-04`): for every valid point with $`F > 0`$, assert $`0 \le \eta_p \le 1`$, $`0 < \eta_{th} < 1`$, $`0 \le \eta_o < 1`$, and $`\lvert \eta_{th}\eta_p - \eta_o \rvert < 10^{-12}`$.
  - For $`F \le 0`$ points, assert `Number.isNaN(p.etaP)` and `Number.isNaN(p.etaO)`.
- **Documentation impact:** Update efficiency definitions in `README.md`, `src/components/KpiStrip.tsx` sublabels, and `docs/ENGINEERING_MODEL.md`.

---

### Task `T-02` (Fixes `DEF-02`)
- **Task ID:** `T-02`
- **Priority:** **P0 — Critical**
- **Status:** Confirmed defect
- **Description:** Enforce $`298.15\text{ K}`$ standard LHV enthalpy reference datum (with optional `'0K'` textbook compatibility mode) and add strict positive fuel-air ratio validation ($`f > 0`$, $`f_{ab} > 0`$) in combustor and afterburner energy balances.
- **Affected files:** `src/engine/types.ts`, `src/engine/constants.ts`, `src/engine/solver.ts`, `scripts/reference_hand_calcs.py`
- **Affected symbols:** `EngineInputs.enthalpyDatum`, `T_REF_STANDARD`, `solveCycle` (`src/engine/solver.ts:459-507, 568-625`)
- **Dependencies:** Decision `D2`
- **Current implementation behaviour & technical problem:** Uses $`T_{\text{ref}} = 0\text{ K}`$ ($`f = (c_{pt}T_{04}-c_{pc}T_{03})/(\eta_b Q_R - c_{pt}T_{04})`$) and never checks $`f > 0`$ or $`f_{ab} > 0`$, allowing negative fuel flow/TSFC when $`c_{pt} < c_{pc}`$ and biasing $`f`$ by $`\sim 5\%`$ relative to $`Q_R(298.15\text{ K})`$.
- **Correct governing equations (LaTeX):**
  With reference temperature $`T_{\text{ref}} = 298.15\text{ K}`$ (or $`T_{\text{ref}} = 0\text{ K}`$ when `enthalpyDatum === '0K'`):

```math
f = \frac{c_{pt}(T_{04} - T_{\text{ref}}) - c_{pc}(T_{03} - T_{\text{ref}})}{\eta_b Q_R - c_{pt}(T_{04} - T_{\text{ref}})}
```

```math
f_{ab} = \frac{(1 + f)\left[c_{p,ab}(T_{07} - T_{\text{ref}}) - c_{pt}(T_{05} - T_{\text{ref}})\right]}{\eta_{ab} Q_R - c_{p,ab}(T_{07} - T_{\text{ref}})}
```

  Feasibility constraints:

```math
T_{04} > T_{03}, \quad \eta_b Q_R > c_{pt}(T_{04} - T_{\text{ref}}), \quad f > 0
```

```math
T_{07} > T_{05}, \quad \eta_{ab} Q_R > c_{p,ab}(T_{07} - T_{\text{ref}}), \quad f_{ab} > 0
```

- **Variable definitions & SI units:** $`T_{\text{ref}}`$ $`[\text{K}]`$, $`c_{pc}, c_{pt}, c_{p,ab}`$ $`[\text{J/(kg}\cdot\text{K)}]`$, $`T_{03}, T_{04}, T_{05}, T_{07}`$ $`[\text{K}]`$, $`Q_R`$ $`[\text{J/kg}]`$, $`\eta_b, \eta_{ab}`$ $`[-]`$, $`f, f_{ab}`$ $`[\text{kg}_{\text{fuel}}/\text{kg}_{\text{core air}}]`$.
- **Required physical assumptions:** Adiabatic burner; fuel enters at $`T_f \approx T_{\text{ref}}`$ where lower heating value $`Q_R`$ is defined; zone-averaged specific heats $`c_{pc}, c_{pt}, c_{p,ab}`$ represent mean enthalpy differences relative to $`T_{\text{ref}}`$.
- **Implementation specification:**
  1. Export `export const T_REF_STANDARD = 298.15;` in `src/engine/constants.ts` and add `enthalpyDatum?: '298.15K' | '0K'` (default `'298.15K'`) to `EngineInputs` in `src/engine/types.ts` and `DEFAULT_INPUTS`.
  2. In `src/engine/solver.ts` combustor block, compute `const Tref = inputs.enthalpyDatum === '0K' ? 0 : T_REF_STANDARD;` (in `ideal` mode, $`c_{pt} = c_{pc}`$ so $`T_{\text{ref}}`$ cancels in the numerator and Ideal $`f = c_p(T_{04}-T_{03})/Q_R`$ is unchanged).
  3. In `real` mode, compute `num = hot.cp * (T04 - Tref) - cold.cp * (T03 - Tref)` and `den = e.etaB * QR - hot.cp * (T04 - Tref)`. If `den <= 0`, push infeasibility error and return; if `!(num > 0)` (or `!(f > 0)`), push `"Combustor enthalpy rise is non-positive (check custom c_p values and T04 vs T03)."` and return `valid: false`.
  4. Apply the identical `Tref`, `den <= 0`, and `!(fAB > 0)` checks to the afterburner block, and update symbolic/substituted KaTeX strings when `Tref > 0` to display $`T_{\text{ref}} = 298.15\text{ K}`$ explicitly.
- **Expected effect on calculated outputs:** Real-cycle fuel-air ratios $`f, f_{ab}`$ and TSFC decrease by $`\sim 4\text{--}6\%`$ to match $`298.15\text{ K}`$ LHV thermodynamics; unphysical negative $`f`$ / negative TSFC states are deterministically rejected (`valid: false`).
- **Verification & acceptance criteria:**
  - Verify `solveCycle({ mode: 'real', cpC: 1400, cpT: 1000, Tt4: 700, piC: 8 })` returns `valid: false` with a combustor enthalpy error instead of negative `f` (`VAL-09`).
  - Verify `enthalpyDatum: '298.15K'` vs `'0K'` both match analytical hand derivations (`VAL-05`) to $`< 10^{-12}`$ relative error.
- **Documentation impact:** Document $`T_{\text{ref}} = 298.15\text{ K}`$ LHV datum in `README.md`, Station 4/7 explanations, `docs/ENGINEERING_MODEL.md`, and `docs/VALIDATION.md`.

---

### Task `T-03` (Fixes `DEF-03`, kernel portion of `DEF-04`, LaTeX portion of `DEF-13`)
- **Task ID:** `T-03`
- **Priority:** **P0 — Critical**
- **Status:** Confirmed defect
- **Description:** Guard `criticalPressureRatio` and `solveNozzle` against low-$`\eta_n`$ mathematical breakdown and $`P_0 \le P_a`$ invalid calls; add `'SONIC EXIT'` tag; compute throat area $`A_8/\dot{m}_c`$ and area ratio $`A_9/A_8`$ for choked/supersonic nozzles.
- **Affected files:** `src/engine/types.ts`, `src/engine/solver.ts`
- **Affected symbols:** `ThermoTag`, `NozzleResult`, `criticalPressureRatio`, `solveNozzle`, `validateInputs`, `nozzleTags`, `nozzleLatex`
- **Dependencies:** Decision `D3`
- **Current implementation behaviour & technical problem:** `criticalPressureRatio` returns `NaN`/`Infinity` when $`\eta_n \le (\gamma-1)/(\gamma+1)`$; `solveNozzle` yields `NaN` when $`P_0 \le P_a`$; `nozzleTags` marks $`M_9 = 1`$ as `'SUBSONIC EXIT'`; `NozzleResult` omits throat area and area ratio $`A_9/A_8`$; choked pressure-thrust substituted LaTeX skips intermediate values.
- **Correct governing equations (LaTeX):**
  Minimum adiabatic efficiency for sonic choking at finite pressure ratio:

```math
\eta_{n,\min}(\gamma) = \frac{\gamma - 1}{\gamma + 1} \quad \left(\text{enforce } \eta_n > \eta_{n,\min} \text{ in solver, and } \eta_n \in [0.50, 1.0] \text{ in input validation}\right)
```

  Sonic throat state (when $`\text{NPR} \ge (P_0/P^*)_{\text{cr}}`$):

```math
T^* = \frac{2 T_0}{\gamma + 1}, \qquad P^* = \frac{P_0}{(P_0/P^*)_{\text{cr}}}, \qquad u^* = \sqrt{\gamma R T^*}, \qquad \rho^* = \frac{P^*}{R T^*}, \qquad \frac{A^*}{\dot{m}_{\text{nozzle}}} = \frac{1}{\rho^* u^*}
```

  For `'adapted'` nozzle with $`\text{NPR} \ge (P_0/P^*)_{\text{cr}}`$ ($`M_e \ge 1`$):

```math
\epsilon = \frac{A_e}{A^*} = \frac{\rho^* u^*}{\rho_e u_e}
```

  (When $`\eta_n = 1`$, $`\frac{\rho^* u^*}{\rho_e u_e}`$ reduces identically to the classical isentropic Area-Mach relation $`\frac{1}{M_e}\left[\frac{2}{\gamma+1}(1+\frac{\gamma-1}{2}M_e^2)\right]^{\frac{\gamma+1}{2(\gamma-1)}}`$, and for $`\eta_n < 1`$ it satisfies exact 1D continuity $`\dot{m} = \rho^* u^* A^* = \rho_e u_e A_e`$.)
  When $`\text{NPR} < (P_0/P^*)_{\text{cr}}`$ (unchoked subsonic expansion, $`M_e < 1`$), there is no sonic throat (`throatAreaPerCoreFlow = null`, `areaRatio = null`).
- **Variable definitions & SI units:** $`T^*`$ $`[\text{K}]`$, $`P^*`$ $`[\text{Pa}]`$, $`u^*`$ $`[\text{m/s}]`$, $`\rho^*`$ $`[\text{kg/m}^3]`$, $`A^*/\dot{m}_c`$ $`[\text{m}^2\cdot\text{s/kg}]`$, $`\epsilon = A_e/A^*`$ $`[-]`$.
- **Implementation specification:**
  1. Add `'SONIC EXIT'` to `ThermoTag` in `src/engine/types.ts`.
  2. Add `throatAreaPerCoreFlow: number | null` and `areaRatio: number | null` to `NozzleResult` in `src/engine/types.ts`.
  3. In `criticalPressureRatio(gamma, etaN = 1)`: if `!(gamma > 1) || !Number.isFinite(gamma) || !(etaN > 0 && etaN <= 1) || !Number.isFinite(etaN)` throw `RangeError`; compute `etaMin = (gamma - 1) / (gamma + 1)`; if `etaN <= etaMin + 1e-9` throw ``RangeError(`Nozzle efficiency ${etaN} is too low to reach sonic flow for γ = ${gamma} (must exceed ${etaMin.toFixed(4)}).`)``.
  4. In `validateInputs`, check that `etaN` (against `gammaT` / `gammaAB`) and `etaFN` (against `gammaC`) are $`\ge 0.5`$ (and strictly $`> (\gamma-1)/(\gamma+1) + 0.01`$), pushing a clear error message if violated.
  5. In `solveNozzle`, throw `RangeError('Nozzle inlet stagnation pressure P0 must exceed ambient pressure Pa.')` if `!(n.P0 > n.Pa) || !(n.T0 > 0) || !(n.Pa > 0)`. When `choked` is `true`, compute $`T^*, P^*, u^*, \rho^*`$ and set `throatAreaPerCoreFlow = n.massFlowRatio / (rhoStar * uStar)` and `areaRatio = (n.massFlowRatio * areaPerNozzleFlow) / throatAreaPerCoreFlow` (`1` for choked convergent, $`\ge 1`$ for supersonic adapted); when `choked` is `false`, set both to `null`.
  6. In `nozzleTags` (`src/engine/solver.ts:795`), replace the binary ternary with three regimes:
     `Math.abs(n.exitMach - 1) <= 1e-6 ? 'SONIC EXIT' : n.exitMach > 1 ? 'SUPERSONIC EXIT' : 'SUBSONIC EXIT'`.
  7. In `nozzleLatex`: for choked convergent pressure thrust (`src/engine/solver.ts:836`), substitute all intermediate values ($`m_{\text{ratio}}, P_e, P_a, \rho_e, u_e`$); for supersonic adapted nozzles (`n.type === 'adapted' && n.choked`), append symbolic and substituted equations for $`\epsilon = A_e / A^*`$.
- **Expected effect on calculated outputs:** Prevents `NaN` propagation; fixes `'SONIC EXIT'` badge on all choked convergent nozzles; provides physically consistent $`A_9/A_8`$ area ratios verifiable against NACA 1135 isentropic tables.
- **Verification & acceptance criteria:**
  - Verify `criticalPressureRatio(1.4, 0.16)` throws `RangeError` and `solveCycle({ mode: 'real', etaN: 0.15 }).valid === false` (`VAL-09`).
  - Verify `solveNozzle` with `P0 <= Pa` throws `RangeError` (`VAL-09`).
  - Verify choked convergent nozzle tags contain `'SONIC EXIT'` and NOT `'SUBSONIC EXIT'` (`VAL-02`).
  - Verify NACA 1135 Area-Mach values (`VAL-03`): at $`\gamma = 1.4, \eta_n = 1, M_9 = 2.0`$, `areaRatio === 1.687500` within $`< 10^{-11}`$.
- **Documentation impact:** Update nozzle capability description in `README.md`, `docs/ENGINEERING_MODEL.md`, and `StationInspector` explanations.

---

### Task `T-04` (Fixes `DEF-07`, `CLM-06`)
- **Task ID:** `T-04`
- **Priority:** **P1 — High**
- **Status:** Confirmed defect
- **Description:** Align station numbering with SAE AS755 subset (`'7'` for Afterburner Exit instead of `'6'`), fix turbofan Station `2` stream classification, and clarify notation.
- **Affected files:** `src/engine/types.ts`, `src/engine/constants.ts`, `src/engine/solver.ts`, `src/engine/entropy.ts`, `src/utils/units.ts`, `src/components/Header.tsx`, `src/components/ControlSidebar.tsx`, `src/components/EngineCutaway.tsx`, `src/components/BraytonChart.tsx`, `src/components/StationInspector.tsx`, `src/engine/solver.test.ts`
- **Affected symbols:** `StationId`, `FlowStream`, `EngineInputs.Tt7`, `DEFAULT_STATION_MACH`, `EXPLAIN`, `Header` badge
- **Dependencies:** Decision `D4`
- **Implementation specification:**
  1. In `src/engine/types.ts`, update `StationId` to `'0' | '2' | '13' | '3' | '4' | '5' | '7' | '9' | '19'` and add `'inlet'` to `FlowStream = 'freestream' | 'inlet' | 'core' | 'bypass'` so Station `2` in a turbofan is accurately tagged `'inlet'` (total engine airflow $`(1+B)\dot{m}_c`$ prior to the core/bypass splitter) rather than `'core'`.
  2. Rename `Tt6` → `Tt7` across `EngineInputs`, `DEFAULT_INPUTS`, `ENGINE_PRESETS`, `ControlSidebar.tsx` (`T₀₇`), `solver.ts` (`Station '7': Afterburner Exit`, $`P_{07} = \pi_{ab} P_{05}`$), `entropy.ts`, `EngineCutaway.tsx`, `BraytonChart.tsx`, `StationInspector.tsx`, and `units.ts`.
  3. In `src/components/Header.tsx:45`, change the badge text from `"ARP 755"` to `"AS755 Stations"` with `title="Simplified 1D subset of SAE AS755 station nomenclature"`.
- **Expected effect on calculated outputs:** Numerical values unchanged; station IDs and LaTeX subscripts (`T_{07}, P_{07}`) become consistent with SAE AS755 and Mattingly Ch. 5/7.
- **Verification & acceptance criteria:** Update station contract assertions in `src/engine/solver.test.ts` (`['0', '2', '3', '4', '5', '7', '9']` and `['0', '2', '13', '3', '4', '5', '7', '9', '19']`); verify zero occurrences of afterburner station `'6'` or `T_{06}` remain in code or LaTeX output.
- **Documentation impact:** Update Station Numbering table in `README.md` and `docs/ENGINEERING_MODEL.md`.

---

### Task `T-05` (Fixes `DEF-05`)
- **Task ID:** `T-05`
- **Priority:** **P1 — High**
- **Status:** Confirmed defect
- **Description:** Standardize primary Specific Thrust on **total engine inlet airflow** $`\dot{m}_0 = (1 + B)\dot{m}_c`$ across KPIs, parametric sweeps, and exported reports while preserving core-normalized thrust $`F/\dot{m}_c`$ as an explicit secondary metric for turbofans, and expose gross thrust and ram drag.
- **Affected files:** `src/engine/types.ts`, `src/engine/solver.ts`, `src/engine/sweep.ts`, `src/components/KpiStrip.tsx`, `src/components/TradeStudy.tsx`, `src/utils/units.ts`
- **Affected symbols:** `PerformanceMetrics`, `SweepPoint`, `runParametricSweep`, `KpiStrip`, `TradeStudy`, `exportCycleReport`
- **Dependencies:** Decision `D5`
- **Correct governing equations (LaTeX):**

```math
\dot{m}_0 = (1 + B)\dot{m}_c, \qquad \frac{F}{\dot{m}_0} = \frac{F / \dot{m}_c}{1 + B}, \qquad \text{TSFC} = \frac{\dot{m}_f}{F} = \frac{f_{\text{tot}}}{F / \dot{m}_c} = \frac{f_{\text{tot}} / (1 + B)}{F / \dot{m}_0}
```

  (For turbojets, $`B = 0 \implies \dot{m}_0 = \dot{m}_c \implies F/\dot{m}_0 \equiv F/\dot{m}_c`$.)
- **Implementation specification:**
  1. In `PerformanceMetrics` (`src/engine/types.ts`), define:
     - `specificThrust`: net thrust per unit **total inlet air mass flow** $`F/\dot{m}_0`$ $`[\text{N}\cdot\text{s/kg}]`$ (universal primary metric).
     - `specificThrustCore`: net thrust per unit **core air mass flow** $`F/\dot{m}_c`$ $`[\text{N}\cdot\text{s/kg}]`$.
     - `grossThrust`: total gross thrust (momentum + pressure across core and bypass) per unit total inlet air $`\dot{m}_0`$ $`[\text{N}\cdot\text{s/kg}]`$.
     - `ramDrag`: total ram drag per unit total inlet air $`\dot{m}_0`$ ($`= u_0`$) $`[\text{N}\cdot\text{s/kg}]`$.
  2. In `src/engine/solver.ts`, set `specificThrustCore = F` and `specificThrust = F / (1 + B)`. Compute `tsfc = F > 0 ? fTotal / F : Number.NaN` (using `specificThrustCore` matching `fTotal` core basis so TSFC is unchanged).
  3. In `src/components/KpiStrip.tsx`, display `p.specificThrust` with KaTeX symbol `F/\dot{m}_0` (or `F/\dot{m}_a` for turbojet, `F/\dot{m}_0` for turbofan) and sublabel `Core basis: ${fmtSpecificThrust(p.specificThrustCore, unitSystem).value} ${unit}` for turbofans.
  4. In `src/engine/sweep.ts` and `src/components/TradeStudy.tsx`, `pt.specificThrust` and `optMaxThrust` optimize and plot $`F/\dot{m}_0`$ (`F/ṁ₀`), restoring the monotonically decreasing specific-thrust vs. bypass-ratio curve.
  5. Update `exportCycleReport` (`src/utils/units.ts`) to report $`F/\dot{m}_0`$ and (for turbofans) $`F/\dot{m}_{\text{core}}`$.
- **Verification & acceptance criteria:**
  - Verify turbojet ($`B=0`$) `specificThrust === specificThrustCore` and `grossThrust - ramDrag === specificThrust`.
  - Verify turbofan ($`B > 0`$) `specificThrust === specificThrustCore / (1 + B)` and that sweeping $`B \in [0.5, 10]`$ (`VAL-06`) yields monotonically decreasing `specificThrust` ($`F/\dot{m}_0`$).
- **Documentation impact:** Update turbofan specific thrust columns in `README.md` and `docs/ENGINEERING_MODEL.md`.

---

### Task `T-06` (Fixes kernel portion of `DEF-06`, `CLM-08`)
- **Task ID:** `T-06`
- **Priority:** **P1 — High**
- **Status:** Confirmed defect
- **Description:** Eliminate the non-physical linear entropy fudge in `src/engine/entropy.ts` (`sampleProcess`) and represent open-cycle piecewise-$`c_p`$ vs. constant-$`c_p`$ $`T\text{-}s`$ curves honestly.
- **Affected files:** `src/engine/entropy.ts`, `src/engine/types.ts`
- **Affected symbols:** `sampleProcess`, `buildTsDiagram`, `TsDiagram`
- **Dependencies:** `T-04`
- **Technical problem & physical model:**
  - In an **open** gas turbine cycle with combustion products whose specific heat $`c_{pt} \neq c_{pc}`$, the working fluid changes chemical composition across the combustor (`3 -> 4`) and afterburner (`5 -> 7`), and exhausts to the atmosphere at Station `9` without returning as a closed pure-substance cycle. Forcing `9 -> a` back to $`(s=0, T_a, P_a)`$ via `correction * t` violates $`ds = c_p dT/T - R dP/P`$ along the plotted curve.
  - Conversely, in **Ideal** mode (or whenever $`c_{pc} = c_{pt} = c_{p,ab}`$), the working fluid is a single calorically perfect air-standard gas where $`\oint ds = 0`$ holds **identically** (`correction === 0`), so the closed air-standard Brayton loop `9 -> a` closes naturally without any fudge factor.
- **Implementation specification:**
  1. Remove `const correction = b.s - sEndRaw;` and `+ correction * t` from `sampleProcess` in `src/engine/entropy.ts`. Compute exact thermodynamic path points $`s(t) = s_a + c_p t \Delta\ln T - R t \Delta\ln P`$.
  2. For the atmospheric exhaust return leg:
     - For the **bypass** stream (`cold` air throughout, so $`s_{19} = c_{pc}\ln(T_{19}/T_a) - R_c\ln(P_{19}/P_a)`$ closes to $`s_a = 0`$ identically), include the atmospheric exhaust return leg `19 -> a` (`'Exhaust equilibration to atmosphere'`).
     - For the **core** stream: check `const uniformGas = Math.abs(ctx.cold.cp - nozzleGas.cp) < 1e-9 && Math.abs(ctx.cold.gamma - nozzleGas.gamma) < 1e-9 && Math.abs(ctx.cold.cp - ctx.hot.cp) < 1e-9;`.
       - When `uniformGas` is `true` (all Ideal cycles, and Real cycles with uniform gas properties), include the exact closing leg `9 -> a` (`isOpenCycle: false`).
       - When `uniformGas` is `false` (Real open cycle with distinct cold/hot gas properties), terminate the core curve at open-cycle exit `node('9')` and expose `isOpenCycle: true` on `TsDiagram`.
- **Verification & acceptance criteria:**
  - Verify `sampleProcess` contains zero artificial entropy offset and that for every engine segment `seg.points[last].s` equals the downstream station's `st.ts.s` within $`10^{-11}`$.
  - Verify `Ideal` mode produces a closed cycle (`isOpenCycle === false`, `pts[last].s === 0`), while `Real` mode with $`c_{pt} \neq c_{pc}`$ sets `isOpenCycle === true` without non-physical curve warping.
- **Documentation impact:** Document open-cycle vs. closed air-standard $`T\text{-}s`$ representation in `README.md`, `docs/ENGINEERING_MODEL.md`, and `BraytonChart`.

---

## Phase 2 — Numerical Robustness & Unit System Consistency

### Task `T-07` (Fixes `DEF-09`, `DEF-10`, and `sweep.ts` portion of `DEF-11`)
- **Task ID:** `T-07`
- **Priority:** **P2 — Medium**
- **Status:** Confirmed defect
- **Description:** Harden input validation against `Infinity`/`NaN`, fix `ambientState` override ordering, unify speed-of-sound reporting, and stop silent $`\pi_f`$ mutation in `runParametricSweep`.
- **Affected files:** `src/engine/isa.ts`, `src/engine/solver.ts`, `src/engine/sweep.ts`
- **Affected symbols:** `ambientState`, `validateInputs`, `solveCycle`, `runParametricSweep`, `SweepResult`
- **Dependencies:** `T-03`, `T-05`
- **Implementation specification:**
  1. **`src/engine/isa.ts` (`ambientState`):** Compute standard pressure `P_std = isaPressure(h)` and standard temperature `T_std = isaTemperature(h)` first; then set `T = TaOverride ?? (T_std + deltaT)` and `P = PaOverride ?? P_std`; *then* validate `Number.isFinite(T) && T > 0 && Number.isFinite(P) && P > 0` (and `Number.isFinite(deltaT)` when `TaOverride == null`).
  2. **`src/engine/solver.ts` (`validateInputs`):** Enforce `Number.isFinite(...)` and physical upper/lower bounds on **all** numeric fields:
     - `altitude` $`\in [0, 20000]`$, `deltaTIsa` $`\in [-100, 100]`$ (when not overridden), overrides finite and $`> 0`$ ($`T_a \in [50, 1000]\text{ K}`$, $`P_a \in [100, 10^7]\text{ Pa}`$).
     - `mach0` $`\in [0, 5]`$, `velocity0` finite $`\ge 0`$.
     - `piC` $`\in [1, 200]`$, `piF` $`\in [1, \pi_c]`$, `bypassRatio` $`\in [0, 50]`$.
     - `Tt4` $`\in (0, 5000]`$, `Tt7` $`\in (0, 5000]`$, `QR` $`\in [10^6, 2\times 10^8]`$.
     - `gammaC, gammaT, gammaAB` $`\in (1.05, 1.67]`$, `cpC, cpT, cpAB` $`\in [100, 10000]`$.
     - All `stationMach` entries present in `inputs.stationMach`: finite and in $`[0, 1)`$.
     - Add a physical plausibility warning if `Math.abs(cold.R - ISA.R) / ISA.R > 0.05`: `"Custom cold-gas properties imply R_c = ... J/(kg·K), differing by >5% from dry air (287.05 J/(kg·K))."`
  3. **`src/engine/sweep.ts` (`runParametricSweep`):**
     - Remove lines 62–64 (`if (config.parameter === 'piC' && patch.piF !== undefined && patch.piF > x) { patch.piF = x; }`). Points with $`\pi_c < \pi_f`$ at fixed $`\pi_f`$ must evaluate to `valid: false`.
     - Add boolean flags `optMaxThrustAtBound: boolean`, `optMinTsfcAtBound: boolean`, `optMaxEtaOAtBound: boolean` to `SweepResult` (`true` when the winning sample sits at the first or last valid index of the sweep or at `i === 0` / `i === steps - 1`).
- **Verification & acceptance criteria:**
  - Verify `Infinity` and `NaN` in every numeric field of `EngineInputs` (including `stationMach`) returns `valid: false` with zero `NaN` values leaked into valid results (`VAL-09`).
  - Verify `ambientState(11000, -250, 288.15, 101325)` succeeds and returns `T = 288.15` (`VAL-07`).
  - Verify turbofan $`\pi_c`$ sweep with $`\pi_f = 3.0`$ marks $`\pi_c < 3.0`$ points `valid: false` instead of mutating $`\pi_f`$.
- **Documentation impact:** Document input operating limits and geopotential pressure altitude in `docs/ENGINEERING_MODEL.md` and `docs/LIMITATIONS.md`.

---

### Task `T-08` (Fixes `DEF-12`, `CLM-10`)
- **Task ID:** `T-08`
- **Priority:** **P2 — Medium**
- **Status:** Confirmed defect
- **Description:** Make SI / Imperial unit conversions exact, bidirectional across UI controls, complete across $`c_p, R, \Delta s`$, `TradeStudy`, and `exportCycleReport`, and covered by round-trip unit tests.
- **Affected files:** `src/engine/constants.ts`, `src/utils/units.ts`, `src/utils/units.test.ts` (new test file), `src/components/ControlSidebar.tsx`, `src/components/StationInspector.tsx`, `src/components/BraytonChart.tsx`, `src/components/TradeStudy.tsx`
- **Affected symbols:** `TSFC_SI_TO_IMPERIAL`, `SPECIFIC_THRUST_SI_TO_IMPERIAL`, `units.ts` formatters & converters, `SliderControl`, `exportCycleReport`
- **Dependencies:** `T-04`, `T-05`
- **Correct conversion definitions:**
  - Exact international constants: $`1\text{ ft} = 0.3048\text{ m}`$, $`1\text{ lbm} = 0.45359237\text{ kg}`$, $`g_0 = 9.80665\text{ m/s}^2`$, $`1\text{ lbf} = 0.45359237 \times 9.80665\text{ N}`$, $`1\text{ K} = 1.8\,^\circ\text{R}`$, $`1\text{ Btu}_{\text{IT}}/\text{lbm} = 2326\text{ J/kg}`$, $`1\text{ Btu}_{\text{IT}}/(\text{lbm}\cdot{^\circ}\text{R}) = 4186.8\text{ J/(kg}\cdot\text{K)}`$.
  - `SPECIFIC_THRUST_SI_TO_IMPERIAL = 1 / 9.80665` $`[\text{lbf}/(\text{lbm/s}) \text{ per } \text{N}\cdot\text{s/kg}]`$
  - `TSFC_SI_TO_IMPERIAL = 3600 * 9.80665` $`[\text{lbm}/(\text{lbf}\cdot\text{h}) \text{ per } \text{kg/(N}\cdot\text{s)}]`$
- **Implementation specification:**
  1. Update `src/engine/constants.ts` and `src/utils/units.ts` to use the exact constants above, and add `fmtSpecificHeat(jPerKgK, unit)`, `fmtEntropy(jPerKgK, unit)` (`J/(kg·K)` in SI, `Btu/(lbm·°R)` in Imperial), `fmtTempDelta(dK, unit)` (`K` in SI, `°R` in Imperial), plus inverse input converters (`toDisplayUnit` / `fromDisplayUnit`).
  2. In `src/components/ControlSidebar.tsx`:
     - Extend `SliderControl` to accept optional `toDisplay?: (si: number) => number`, `fromDisplay?: (disp: number) => number`, and `inputDecimals?: number` so the `<input type="number">` box displays and edits values in the active `unitSystem` (`ft` vs `m`, `ft/s` vs `m/s`, `°R` vs `K`, `Btu/lbm` vs `MJ/kg`, `Btu/(lbm·°R)` vs `J/(kg·K)`), converting back to SI on change.
     - Update `ISA Deviation ΔT` and `Manual Ambient Override` inputs to display and accept `°R` and `psia` when `unitSystem === 'Imperial'`.
  3. Update `src/components/StationInspector.tsx`, `src/components/BraytonChart.tsx` X-axis ticks/title, `src/components/TradeStudy.tsx` (`Tt4` X-axis ticks, title, and hover/optimum text), and `exportCycleReport` (`src/utils/units.ts`) so zero SI-hardcoded quantities remain when `Imperial` is active (keeping only the `"Governing Equations & Live Substitution (SI Kernel)"` box explicitly labelled in SI).
- **Verification & acceptance criteria:** Create `src/utils/units.test.ts` (`VAL-08`) verifying exact conversion identities and $`< 10^{-12}`$ relative round-trip error across all physical quantities, plus string checks on report generation in both `'SI'` and `'Imperial'`.
- **Documentation impact:** Update Units section of `README.md` to include $`\text{Btu/lbm}`$ and $`\text{Btu/(lbm}\cdot{^\circ}\text{R)}`$.

---

## Phase 3 — Verification & Validation Framework

### Task `T-09` (Fixes `DEF-08`, `CLM-01`, `CLM-11`)
- **Task ID:** `T-09`
- **Priority:** **P1 — High**
- **Status:** Confirmed defect
- **Description:** Restructure automated verification to separate (a) cross-language implementation parity (`reference_hand_calcs.py`), (b) exact analytical mathematical/thermodynamic invariants, (c) multi-convention textbook benchmarks ($`298.15\text{ K}`$ vs $`0\text{ K}`$ datum and $`(1+f)`$ vs constant mass flow), and (d) numerical robustness & unit-conversion tests.
- **Affected files:** `src/engine/solver.test.ts`, `src/engine/isa.test.ts`, `src/engine/sweep.test.ts`, `src/utils/units.test.ts`, `scripts/reference_hand_calcs.py`
- **Affected symbols:** Test suites and reference script docstrings/functions
- **Dependencies:** `T-01` through `T-08`
- **Implementation specification:**
  1. Update `scripts/reference_hand_calcs.py` docstrings to title it `"Cross-language procedural verification script"` (removing misleading claims that synthetic cases R2–R4 are external textbook benchmarks), synchronize it with `T-01`–`T-05`, and add `saravanamuttoo_ex_3_1_const_mass()` to compute both constant-mass-flow and $`(1+f)`$ formulations side-by-side.
  2. Implement all test suites `VAL-01` through `VAL-09` specified in `VALIDATION_PLAN.md` (§3 & §4).
- **Verification & acceptance criteria:** 100% of existing and new Vitest tests pass (`0` failures) with clear `describe` block labels distinguishing `Cross-Language Parity`, `Analytical & Gas-Dynamic Validation`, `Physical Invariants`, `Textbook Convention Sensitivity`, `Boundary & Robustness`, and `Unit Conversions`.
- **Documentation impact:** Feeds directly into `docs/VALIDATION.md` and `README.md` (`T-11`).

---

## Phase 4 — Visualisation & UI Corrections

### Task `T-10` (Fixes UI portions of `DEF-04`, `DEF-06`, `DEF-11`, `DEF-13`, `CLM-05`, `CLM-08`, `CLM-09`, `CLM-14`)
- **Task ID:** `T-10`
- **Priority:** **P1 — High**
- **Status:** Confirmed defect
- **Description:** Correct misleading physics visuals and labels in `EngineCutaway`, `BraytonChart`, `TradeStudy`, `KpiStrip`, `ControlSidebar`, and `StationInspector`.
- **Affected files:** `src/components/EngineCutaway.tsx`, `src/components/BraytonChart.tsx`, `src/components/TradeStudy.tsx`, `src/components/KpiStrip.tsx`, `src/components/StationInspector.tsx`, `src/components/ControlSidebar.tsx`
- **Affected symbols:** `EngineCutaway`, `BraytonChart`, `TradeStudy`, `KpiStrip`, `StationInspector`, `NozzleSelect`
- **Dependencies:** `T-01` through `T-08`
- **Implementation specification:**
  1. **`src/components/EngineCutaway.tsx`:**
     - **Fix shock-diamond trigger (L320):** Render shock-cell polygons **only** when the core nozzle is genuinely **underexpanded** (`const coreUnderexpanded = Boolean(core && core.exitP > result.ambient.P * (1 + 1e-6));`), NEVER on adapted ($`P_9 = P_a`$) nozzles. Add `<title>Conceptual underexpanded jet shock cells (P9 > Pa)</title>`.
     - **Draw adaptive nozzle contour (L302–313):** When `core?.type === 'adapted' && (core?.exitMach ?? 0) > 1.01`, draw a **convergent-divergent** nozzle contour (converging to a throat between Station `5`/`7` and `9`, then diverging outward to Station `9`) instead of a purely convergent cone.
     - **Preset approximation notice:** When an engine preset (`olympus-593`, `cfm56`, `f100`) is active, display its teaching-approximation description beneath the header or schematic.
  2. **`src/components/BraytonChart.tsx`:**
     - **Fix title casing (L94):** Keep `<MathFormula tex="T\text{-}s" className="normal-case" />` outside CSS `uppercase` so lowercase intensive entropy $`s`$ is never rendered as $`S`$.
     - **Distinguish curve styles (L186–239):** Style the Ideal overlay curve with a distinct dashed slate/violet stroke (`#94A3B8` or `#A78BFA`) separate from bypass `#38BDF8` cyan.
     - **Fix Compare-mode footer note (L385–389):** Replace `"Rightward shift from dashed ideal curve shows entropy generation (Δs > 0)"` with `"Irreversibility tilts compression/expansion legs rightward (Δs_irr > 0); in Real mode, distinct hot-section c_p also shifts combustor Δs and leaves the gas path open at ST 9."`
  3. **`src/components/TradeStudy.tsx` & `src/components/ControlSidebar.tsx`:**
     - **Split non-contiguous valid segments:** Build polylines from `sweep.points` by splitting into contiguous runs where `pt.valid && Number.isFinite(metric)` so invalid gaps are never bridged by straight lines.
     - **Remove silent Y-clamping (L101):** Use dynamic `syEff` scaling (default `[0, 1]`) with `<clipPath>` instead of clamping individual points via `Math.min(1, Math.max(0, v))`.
     - **Qualify discrete optima (L180–230):** Title cards `"Sampled Sweep Extrema"`, apply exact `card.pt!.x` without `toFixed(3)` truncation, and display an `"At sweep bound"` badge whenever `opt*AtBound` is `true`.
     - **Rename `"Adapted C-D"` toggle (`ControlSidebar.tsx:112`):** Label `"Design-Adapted (P₉=Pₐ)"`.
  4. **`src/components/KpiStrip.tsx` & `src/components/StationInspector.tsx`:**
     - In `KpiStrip.tsx`, show `p.u0 === 0 ? 'Static (u₀ = 0)' : p.specificThrust <= 0 ? 'Net drag (F ≤ 0)' : 'Thrust power / jet power'` on $`\eta_p`$, and disclose `"Ideal assumes full expansion (P₉ = Pₐ) & uniform c_p"` in `Compare` mode.
     - In `StationInspector.tsx`, display `A₉/A₈` area ratio cell on Station `9`/`19` when supersonic adapted, clean up plain-text ASCII symbols in `EXPLAIN`, and display an explicit note on internal stations (`2, 13, 3, 4, 5, 7`) and below the All Stations table: `"Note: Static T, P, and V at internal stations (2–7) are evaluated at nominal assumed duct Mach numbers and do not affect stagnation cycle performance."`
- **Verification & acceptance criteria:** Manual & test inspection confirms zero shock diamonds on adapted nozzles, C-D nozzle contour drawn when supersonic adapted, lowercase $`T\text{-}s`$ header, gap-safe sweep polylines, boundary indicators on sweep cards, and internal-Mach disclosure visible in `StationInspector`.
- **Documentation impact:** Recapture all 4 screenshots in `docs/media/` after `T-10` (`T-11`).

---

## Phase 5 — Documentation & Reproducibility Corrections

### Task `T-11` (Fixes `DEF-14` and `CLM-01`–`CLM-14`)
- **Task ID:** `T-11`
- **Priority:** **P2 — Medium** (README truthfulness) / **P3 — Low** (CI hygiene)
- **Status:** Confirmed defect / documentation remediation
- **Description:** Overhaul `README.md`, create dedicated engineering model, limitations, and validation documentation under `docs/`, regenerate screenshots after Phase 4 UI fixes, and restore deterministic `npm ci` in GitHub Actions.
- **Affected files:** `README.md`, `docs/ENGINEERING_MODEL.md`, `docs/VALIDATION.md`, `docs/LIMITATIONS.md`, `docs/media/*.png`, `.github/workflows/pages.yml`, `package.json`, `package-lock.json`
- **Affected symbols:** Repository documentation & CI workflow
- **Dependencies:** `T-01` through `T-10`
- **Implementation specification:**
  1. Follow the exact section-by-section specification and evidence gates in `DOCUMENTATION_PLAN.md`.
  2. Verify `package.json` (`lucide-react` semver) inside the Node 22 container, regenerate a clean `package-lock.json` once if needed, and replace `rm -f package-lock.json && npm install` in `.github/workflows/pages.yml:30` with `npm ci` (plus `npm run lint` and `npm run typecheck` steps before `npm test`).
  3. Recapture `docs/media/cycle-analyzer.png`, `docs/media/ts-compare.png`, `docs/media/trade-study.png`, and `docs/media/station-katex.png` after `T-01`–`T-10` are complete.
- **Verification & acceptance criteria:** All evidence gates in `DOCUMENTATION_PLAN.md` §5 pass; CI workflow uses `npm ci` without deleting `package-lock.json`.
- **Documentation impact:** Completes all documentation deliverables.

---

## Phase 6 — Final Release Verification Checklist

Gemini Neon must execute and record pass/fail outputs for **every** item below before marking remediation complete (none of these post-remediation criteria are claimed satisfied today):

- [ ] **1. Automated Test Suite:** `docker compose run --rm app npm test` passes 100% of unit, invariant, benchmark, robustness, and unit-conversion tests with zero skipped tests.
- [ ] **2. Cross-Language Parity Script:** `python scripts/reference_hand_calcs.py` executes cleanly with zero errors and matches updated kernel parity tests within documented tolerance.
- [ ] **3. Static Type Checking:** `docker compose run --rm app npm run typecheck` (`tsc -b --noEmit`) exits with code `0`.
- [ ] **4. Linting:** `docker compose run --rm app npm run lint` (`eslint .`) exits with code `0` and zero warnings.
- [ ] **5. Production Bundle Build:** `docker compose run --rm app npm run build` succeeds and emits clean static assets in `dist/`.
- [ ] **6. Docker Container Workflow:** `docker compose up --build app` serves the application on `http://localhost:5173` without runtime console errors.
- [ ] **7. Manual UI Physics Audit:**
  - [ ] Dry & Wet Turbojet and Turbofan in `Ideal`, `Real`, and `Compare` modes render stations `0, 2, [13], 3, 4, 5, [7], 9, [19]`.
  - [ ] `Design-Adapted (P₉=Pₐ)` supersonic nozzle displays C-D geometry, reports $`A_9/A_8 > 1`$, and renders **no** shock diamonds; choked `Convergent` nozzle displays `'SONIC EXIT'` and renders underexpanded shock-cell indicators.
  - [ ] High-$`M_0`$ sweep on Real Turbojet ($`T_{04} = 1200\text{ K}, \pi_c = 12`$) keeps $`\eta_p \in [0\%, 100\%]`$ and $`\eta_{th} > 0\%`$ for all positive-thrust points, and shows `—` when $`F \le 0`$.
  - [ ] Turbofan Bypass Ratio $`B`$ sweep shows decreasing total-air Specific Thrust $`F/\dot{m}_0`$ and decreasing TSFC with increasing $`B`$.
  - [ ] Switching `SI` ↔ `IMP` updates **both** display values and numeric input boxes across sidebar, $`T\text{-}s`$ diagram, Station Inspector, Trade Study, and downloaded Markdown report.
- [ ] **8. Equation-to-Output Consistency:** Every symbolic and substituted KaTeX equation in `StationInspector` numerically matches the station card values to displayed rounding precision.
- [ ] **9. Documentation & Claim Traceability:** Every claim in `README.md` and `docs/*.md` satisfies the evidence gates in `DOCUMENTATION_PLAN.md`, with zero unsupported claims remaining from `CLAIM_REGISTER.md`.

---

## Tasks Explicitly Excluded (Unjustified Complexity for Intended Scope)

1. **Do NOT implement fixed-geometry off-design C-D nozzle normal-shock / oblique-shock / Prandtl-Meyer solvers:** Requires fixed throat/exit area scheduling and off-design mass-flow matching beyond 1D on-design parametric cycle analysis.
2. **Do NOT implement off-design compressor/turbine performance maps or spool-speed ($`N/\sqrt{T_0}`$) matching:** Transforms an educational parametric cycle deck into an NPSS / GasTurb clone with massive validation burden and opaque user inputs.
3. **Do NOT implement NASA CEA / JANAF temperature-polynomial chemical equilibrium gas properties:** Zone-constant calorically perfect properties with user-adjustable $`c_p, \gamma`$ and $`298.15\text{ K}`$ LHV datum are transparent, closed-form, and standard for undergraduate propulsion courses.
4. **Do NOT implement mixed-flow turbofan mixer (`Station 6` / `6A` Kutta/momentum-balance) solvers:** Keep the scope focused on the 4 existing separate-exhaust / turbojet architectures and state clearly that F100 is approximated via a core-afterburning separate-exhaust model.
