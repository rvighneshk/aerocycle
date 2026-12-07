# AeroCycle — Model Assumptions & Technical Limitations

AeroCycle is an **educational 1D on-design parametric gas turbine cycle analyzer**. The following simplifications and boundaries of validity apply to all calculated results:

1. **On-Design ("Rubber-Engine") Parametric Cycle Analysis Only:**
   Every slider change or trade-study sweep point sizes a fresh on-design engine at that ($`H, M_0, \pi_c, \pi_f, B, T_{04}, T_{07}`$) operating point. AeroCycle does **not** perform fixed-geometry off-design component-map matching, spool speed ($`N/\sqrt{T_0}`$) tracking, or fixed turbine/nozzle throat area choking constraints. Sweeping Flight Mach Number $`M_0`$ therefore traces a family of on-design engines rather than the off-design flight envelope of one fixed hardware engine.

2. **Zone-Constant Calorically Perfect Gas Properties:**
   Cold, hot, and afterburner sections use fixed user-specified ($`c_p, \gamma`$) constants rather than temperature- and composition-dependent NASA CEA / JANAF polynomials. High-temperature chemical dissociation (significant above $`\sim 2000\text{ K}`$) is not modelled. Independently adjusting $`c_p`$ and $`\gamma`$ changes $`R = c_p(\gamma-1)/\gamma`$; the solver emits a warning if $`R_c`$ deviates by $`>5\%`$ from dry air ($`287.05\text{ J/(kg}\cdot\text{K)}`$).

3. **Simplified 1D Inlet & Diffuser Model:**
   In Real mode, inlet recovery is modelled via a single adiabatic diffuser efficiency $`\eta_d`$:
   - At static conditions ($`M_0 = 0`$), $`\pi_d = P_{02}/P_{0a} \equiv 1`$ (bellmouth/duct viscous loss at zero flight speed is not represented).
   - At supersonic flight ($`M_0 > 1`$), no automatic oblique/normal shock recovery schedule (such as MIL-E-5008B) is applied; users must manually lower $`\eta_d`$ for high-Mach studies.

4. **Simplified 1D Nozzle Model & Conceptual Plume Visuals:**
   - `Convergent` mode models 1D choking at $`M_e = 1`$ with underexpanded exit pressure thrust $`(P_e - P_a)A_e`$.
   - `Adapted (P₉ = Pₐ)` mode models an idealized variable-area on-design nozzle expanding completely to ambient pressure $`P_a`$, computing the required supersonic area ratio $`A_e/A^*`$ when $`\text{NPR} \ge \text{NPR}_{\text{cr}}`$.
   - Fixed-geometry C-D off-design regimes (overexpanded $`P_e < P_a`$, internal normal shocks, flow separation, oblique exit shocks, Prandtl-Meyer fans) are **not** modelled.
   - Shock-cell diamonds rendered in the SVG cutaway for underexpanded nozzles ($`P_9 > P_a`$) are purely conceptual visual indicators—not a shock-wave or CFD flowfield solution.

5. **Secondary Air, Bleed & Installation Losses Omitted:**
   Compressor air bleed, turbine blade cooling air injection/mixing, customer bleed, accessory gearbox shaft power off-take, bypass duct pressure loss ($`\pi_{\text{duct}} = 1`$), nacelle external drag, spillage drag, and nozzle boattail/divergence losses are neglected.

6. **Single-Overall-Compressor & Separate-Exhaust Turbofan Architecture:**
   Core compression from Station `2` to Station `3` is lumped into a single overall pressure ratio $`\pi_c`$ and efficiency $`\eta_c`$ (or $`e_c`$) rather than splitting fan-root (`2 -> 21`) and HPC (`21 -> 3`) stages. All turbofan configurations assume separate core and bypass exhaust nozzles; mixed-flow turbofans with a common afterburner (such as the real Pratt &amp; Whitney F100) are approximated using a separate-exhaust core-only afterburner model.

7. **Assumed Internal Station Mach Numbers:**
   Stagnation-based cycle analysis does not determine internal duct cross-sectional areas. Static $`T, P`$ and axial velocity $`V`$ displayed at internal stations (`2, 13, 3, 4, 5, 7`) are computed from nominal assumed subsonic Mach numbers (`0.50, 0.45, 0.30, 0.15, 0.40, 0.25`) for educational display only and have zero effect on stagnation states or engine performance.

8. **Geopotential Pressure Altitude Range (0–20 km):**
   The ISA model covers geopotential pressure altitudes $`0 \le H \le 20\,000\text{ m}`$ (troposphere + isothermal lower stratosphere). At $`H = 20\text{ km}`$, geometric altitude is $`\approx 20.063\text{ km}`$.

9. **Discrete 1D Parametric Trade Studies:**
   Parametric sweeps evaluate a discrete uniform sample grid (44–45 points) holding all other parameters fixed. Reported extrema are the best sampled points on that grid (with boundary indicators when an extremum lies on a sweep or feasibility bound), not continuous multivariable constrained optimisation.

10. **Teaching Presets:**
    The *Concorde Olympus 593*, *CFM56*, and *F100* presets are approximate public-domain educational design points, not proprietary manufacturer deck data.
