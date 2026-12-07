# AeroCycle — Technical Documentation & Truthfulness Remediation Plan

## 1. Guiding Principle & Evidence Gates

Documentation in an undergraduate aerospace engineering portfolio project is judged by **intellectual honesty, mathematical precision, and transparent boundaries of validity**, not marketing superlatives. No technical claim may be published in `README.md` or `docs/` until its corresponding implementation task (`T-01`–`T-10`) and verification gate in Section 5 below are satisfied (`T-11`).

---

## 2. Required `README.md` Structure & Exact Corrections

Retain a clean, visual, recruiter- and professor-friendly `README.md`, applying the following structural and wording corrections:

1. **Header & Badges (`README.md:1-16`):**
   - Update Vitest badge count dynamically to match the post-Phase-3 (`T-09`) test count, scoped accurately (`Vitest-<N> passing`).
   - Do **not** include an unvalidated `"<0.01% textbook error"` badge.
2. **Project Overview (`README.md:19-24`):**
   - Explicitly identify AeroCycle as an **interactive 1D on-design parametric gas turbine & Brayton cycle analyzer** (clarifying immediately that it solves steady 1D thermodynamics and compressible nozzle relations for education and preliminary cycle trade studies).
3. **Visual Tour (`README.md:27-55`):**
   - **Card 1:** Replace `"Inspect every ARP 755 station"` with `"Inspect engine stations (simplified SAE AS755 subset)"` (`CLM-06`).
   - **Card 2:** Replace `"to see irreversibility (Δs > 0) directly"` with `"to compare irreversible compression/expansion paths and hot-section gas property effects"` (`CLM-08`).
   - **Card 3:** Replace `"Parametric Design Optimization"` with `"1D Parametric Design Trade Studies"` and `"find and one-click apply sampled peak specific thrust, minimum TSFC, or peak η_o"` (`CLM-09`).
   - **Card 4:** Replace `"compare convergent shock-diamond choking vs. adapted C-D nozzles"` with `"compare choked underexpanded convergent nozzles vs. design-adapted fully expanded nozzles (P₉ = Pₐ)"` (`CLM-05`).
4. **Key Capabilities Table (`README.md:58-70`):**
   - Apply the exact replacement wordings from `CLAIM_REGISTER.md` (`CLM-02` through `CLM-10` and `CLM-14`), including disclosing that *Olympus 593*, *CFM56*, and *F100* presets are **approximate educational cycle design points** (noting F100 is approximated as a separate-exhaust core-afterburning turbofan).
5. **Engineering Conventions (`README.md:103-125`):**
   - **Units:** List all internal SI units and all supported Imperial units (including $`\text{Btu/lbm}`$ and $`\text{Btu/(lbm}\cdot{^\circ}\text{R)}`$ after `T-08`), noting that symbolic/substituted KaTeX derivations always display internal SI kernel values.
   - **Station Numbering:** Present the updated `0, 2, 13, 3, 4, 5, 7, 9, 19` table (`7` = Afterburner Exit per SAE AS755 & Mattingly after `T-04`), explicitly stating that intermediate stations (`1` inlet lip, `21/25` fan-core/HPC interface, `6` turbine exhaust duct / AB inlet, `8/18` nozzle throats) are omitted in the 1D lumped-component model.
   - **Specific Thrust Convention:** Explicitly state that Specific Thrust is reported per unit **total engine inlet air mass flow** $`F/\dot{m}_0 = F/[(1+B)\dot{m}_c]`$ (with core-air basis $`F/\dot{m}_c`$ also shown for turbofans after `T-05`).
6. **Verification & Reference Comparisons Section (`README.md:127-146` — Major Correction for `CLM-11`):**
   - Rename `"Textbook Validation Benchmarks"` to **"Verification & Reference Comparisons"** and split into two honest sub-tables:
     - **Table A — Analytical & Cross-Language Parity Checks:** Ideal closed-form Mattingly Ch. 5 $`\tau`$-relations (Cases 1–3), NACA 1135 Area-Mach checks (`VAL-03`), and procedural Python cross-checks (`scripts/reference_hand_calcs.py`, Cases 4–7), clearly explaining that $`<0.001\%`$ agreement demonstrates **mathematical and double-precision implementation parity** between two independent code paths of the same 1D equations.
     - **Table B — Sensitivity to Textbook Modelling Conventions (Real Turbojet Cruise Point, `VAL-05`):** Show the Saravanamuttoo Ch. 3 Ex. 3.1 operating point across the three documented textbook conventions (`298.15 K` datum + $`1+f`$ mass flow; `0 K` Mattingly datum + $`1+f`$ mass flow; constant mass flow $`\dot{m}_g = \dot{m}_a`$ + `298.15 K` datum), demonstrating engineering awareness of why textbook solutions differ by $`4\text{--}6\%`$.
7. **Links to Detailed Technical Docs:** Link prominently to `docs/ENGINEERING_MODEL.md`, `docs/LIMITATIONS.md`, and `docs/VALIDATION.md`.

---

## 3. Dedicated Technical Documentation (`docs/`)

### 3.1 `docs/ENGINEERING_MODEL.md`
Must document every governing equation implemented in `src/engine/` with full variable nomenclature and SI units:
1. **ISA Atmosphere ($`0\text{--}20\text{ km}`$ Geopotential Pressure Altitude):** Troposphere lapse equation, isothermal lower stratosphere exponential decay, $`\Delta T_{\text{ISA}}`$ constant-pressure-altitude shift, and manual $`T_a, P_a`$ override precedence (`T-07`).
2. **Gas Model:** Zone-constant calorically perfect gas relation $`R = c_p(\gamma - 1)/\gamma`$ across Cold, Hot, and Afterburner zones (and uniform gas in Ideal mode).
3. **Component Equations (`0 -> 2 -> [13] -> 3 -> 4 -> 5 -> [7]`):**
   - Free-stream ram recovery & diffuser adiabatic efficiency $`\eta_d`$.
   - Compressor & fan total temperature rise under both **isentropic** ($`\eta_c, \eta_f`$) and **polytropic** ($`e_c, e_f`$) formulations, plus specific work $`w_c, w_f`$.
   - Combustor & afterburner First-Law energy balance with $`T_{\text{ref}} = 298.15\text{ K}`$ LHV datum (and optional $`0\text{ K}`$ Mattingly mode, `T-02`), stagnation pressure ratios $`\pi_b, \pi_{ab}`$, and combustion efficiencies $`\eta_b, \eta_{ab}`$.
   - Turbine shaft work balance (including mechanical efficiency $`\eta_m`$ and $`(1+f)`$ mass flow) and total pressure ratio under isentropic ($`\eta_t`$) and polytropic ($`e_t`$) expansion.
4. **Nozzle & Compressible Flow Equations (`9` and `19`, `T-03`):**
   - Adiabatic critical pressure ratio $`(P_0/P^*)_{\text{cr}}(\gamma, \eta_n)`$ and minimum choking efficiency threshold $`\eta_n > (\gamma-1)/(\gamma+1)`$.
   - Convergent nozzle choked ($`M_e = 1, P_e > P_a`$, pressure thrust) vs. unchoked ($`P_e = P_a, M_e < 1`$) branches.
   - Design-adapted nozzle ($`P_e = P_a`$) and continuity-derived supersonic area ratio $`\epsilon = A_e/A^* = (\rho^* u^*)/(\rho_e u_e)`$.
5. **Thrust, TSFC & Ground-Frame Efficiency Equations (`T-01`, `T-05`):**
   - Momentum thrust, pressure thrust, ram drag, gross vs. net thrust, $`F/\dot{m}_0`$ vs. $`F/\dot{m}_c`$, TSFC, ground-frame propulsive jet power $`p_{\text{jet}}`$ (explaining the $`\frac{1}{2}f_{\text{tot}}u_0^2`$ onboard fuel kinetic energy term), $`\eta_{th}, \eta_p, \eta_o`$, and effective exhaust velocity $`u_{\text{eff}}`$.
6. **Entropy & $`T\text{-}s`$ Diagram Construction (`T-06`):** Exact polytropic segment interpolation, reference isobars, and why open-cycle multi-zone-$`c_p`$ curves terminate at Station `9` whereas single-fluid air-standard cycles close along `9 -> a`.

### 3.2 `docs/LIMITATIONS.md` (Assumptions & Technical Boundaries)
Must transparently list what AeroCycle assumes and what it **does not** model:
1. **On-design ("rubber-engine") parametric analysis only** — changing $`M_0`$, altitude, or $`\pi_c`$ designs a new point engine rather than running a fixed-geometry engine off-design along compressor/turbine maps.
2. **Zone-constant specific heats** — $`c_p`$ and $`\gamma`$ do not vary continuously with temperature $`T`$ or fuel-air ratio $`f`$, and chemical dissociation at high $`T_{04}/T_{07}`$ ($`>2000\text{ K}`$) is not modelled.
3. **Simplified 1D inlet & nozzle aerodynamics** — no supersonic oblique/normal shock inlet recovery schedule (e.g., MIL-E-5008B), zero static bellmouth loss at $`M_0 = 0`$ under $`\eta_d`$ definition, no fixed-area C-D overexpanded/underexpanded shock solutions, and purely illustrative underexpanded shock-cell graphics in the SVG cutaway.
4. **Secondary air & installation losses omitted** — no turbine cooling air bleed, customer bleed, shaft power off-take, bypass duct pressure drop, nacelle drag, or boattail/spillage drag.
5. **Single-overall-compressor & separate-exhaust turbofan scope** — core fan-root and HPC compression are lumped into overall $`\pi_c, \eta_c`$; mixed-flow turbofans (common core/bypass mixer + shared afterburner, such as the real PW F100) are approximated via core-only afterburning.
6. **Assumed internal station Mach numbers** — static $`T, P, V`$ at internal stations `2`–`7` use nominal assumed Mach numbers for display only.
7. **Discrete 1D trade-study grid** — sweeps evaluate a discrete uniform sample grid (typically 44–45 points) rather than continuous multivariable constrained optimisation.

### 3.3 `docs/VALIDATION.md`
Must provide reproducible V&V evidence:
- Exact commands to run `vitest` and `python scripts/reference_hand_calcs.py`.
- Summary table of test categories (`VAL-01`–`VAL-09`: ISA table validation, analytical gas-dynamic identities, NACA 1135 Area-Mach checks, Second-Law/First-Law invariants, cross-language parity, textbook convention comparisons, unit-conversion round trips, and invalid-input guards).
- Explicit discussion of `298.15 K` vs `0 K` combustor enthalpy datum and $`(1+f)`$ vs constant-mass-flow sensitivity.

---

## 4. References, Citations & Screenshot Requirements

### 4.1 Citation Standards
- Cite standard aerospace textbooks accurately for the specific equations borrowed:
  - **Mattingly, J. D.** (*Elements of Gas Turbine Propulsion* / *Elements of Propulsion: Gas Turbines and Rockets*, AIAA Education Series) — closed-form ideal $`\tau`$-relations, effective exhaust velocity convention, and $`0\text{ K}`$-datum parametric real-cycle equations.
  - **Saravanamuttoo, H. I. H., Rogers, G. F. C., Cohen, H., & Straznicky, P. V.** (*Gas Turbine Theory*, Pearson) — station-by-station dimensional cycle procedure, $`298.15\text{ K}`$ LHV reference datum, polytropic efficiency relations, and choked convergent-nozzle pressure thrust.
  - **Hill, P. G., & Peterson, C. R.** (*Mechanics and Thermodynamics of Propulsion*, Addison-Wesley) — adiabatic nozzle critical pressure ratio with $`\eta_n`$ and diffuser adiabatic efficiency $`\eta_d`$.
  - **Farokhi, S.** (*Aircraft Propulsion*, Wiley) — ground-frame propulsive and thermal efficiency formulation accounting for onboard fuel kinetic energy $`\frac{1}{2}\dot{m}_f u_0^2`$.
  - **Ames Research Staff** (*Equations, Tables, and Charts for Compressible Flow*, NACA Report 1135, 1953) — exact isentropic Area-Mach relations.
  - **ICAO Doc 7488/3** & **ISO 2533:1975** — International Standard Atmosphere ($`0\text{--}20\text{ km}`$ geopotential altitude).
  - **SAE AS755** — station numbering reference (explicitly cited as a simplified subset, not formal compliance).
- **Rule:** Do not publish specific page numbers or printed textbook numerical answers unless a human reviewer verifies them directly against the physical edition in hand.

### 4.2 Screenshot Regeneration Requirements (`docs/media/`)
All four screenshots (`cycle-analyzer.png`, `ts-compare.png`, `trade-study.png`, `station-katex.png`) **must be recaptured** after `T-10` implementation so that:
1. `cycle-analyzer.png` shows the updated `"AS755 Stations"` header badge and shock-cell indicators **only** on a choked underexpanded convergent nozzle (or clean C-D bell with no shock diamonds when adapted).
2. `ts-compare.png` shows lowercase **`T-s`** in the header, distinct Ideal vs. Real curve colours, open-cycle termination at `ST 9` in Real mode, and the corrected thermodynamic caption.
3. `trade-study.png` shows total-air Specific Thrust $`F/\dot{m}_0`$, `"Sampled Sweep Extrema"`, and `"At sweep bound"` badges whenever an extremum lies at $`\pi_c = 45.0`$.
4. `station-katex.png` shows clean Unicode/math typography in explanations, $`298.15\text{ K}`$ datum substitution in `ST 4`, and the assumed-internal-Mach disclosure note.

---

## 5. Evidence Gates Required Before Publishing Any Technical Claim

| Technical Claim Topic | Mandatory Pre-Publication Evidence Gate |
|---|---|
| Test count badge (`N passing`) | Exact passing test count output from `docker compose run --rm app npm test` on clean `npm ci` build (`T-09`, `T-11`). |
| Propulsive & thermal efficiencies ($`\eta_p, \eta_{th}, \eta_o`$) | Passing `VAL-04` sweep test proving $`0 \le \eta_p \le 1`$, $`0 < \eta_{th} < 1`$, and $`\eta_o = \eta_{th}\eta_p`$ across all positive-thrust operating points (`T-01`). |
| Design-adapted C-D nozzle & area ratio $`A_9/A_8`$ | Passing `VAL-03` NACA 1135 Area-Mach tests ($`M = 1.0\text{--}3.0`$ matching to $`<10^{-11}`$) + verified UI screenshot showing C-D nozzle contour and zero shock diamonds when $`P_9 = P_a`$ (`T-03`, `T-10`). |
| Simplified SAE AS755 station subset | Station `'7'` implemented for afterburner exit across all solver, UI, test, and export paths (`T-04` complete). |
| SI & Imperial unit support | Passing `src/utils/units.test.ts` (`VAL-08`, `T-08`) + manual UI check confirming inputs, charts, tables, and exported Markdown reports convert consistently in `IMP` mode. |
| Textbook benchmark error percentage | Human verification of exact printed numbers from physical edition of cited textbook (recording edition, example number, and datum assumptions), **never** circular comparison against `scripts/reference_hand_calcs.py` (`T-09`). |
