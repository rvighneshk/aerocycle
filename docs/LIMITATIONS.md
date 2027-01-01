# AeroCycle Assumptions & Limitations

AeroCycle is a 1D design-point gas turbine cycle simulator built for coursework and preliminary trade studies. Keep these assumptions in mind when reading the outputs:

1. **Design-Point ("Rubber-Engine") Analysis Only:**
   Every slider change or sweep point sizes a new engine at that ($`H, M_0, \pi_c, \pi_f, B, T_{04}, T_{07}`$) operating point. AeroCycle does **not** run fixed-geometry off-design matching with compressor/turbine maps, corrected shaft speed ($`N/\sqrt{T_0}`$), or fixed throat areas. Sweeping Mach number $`M_0`$ compares a family of engines designed for each Mach number, not one fixed engine flying across a Mach range.

2. **Constant Section Gas Properties:**
   Cold, hot, and afterburner sections each use constant ($`c_p, \gamma`$) values rather than temperature-dependent NASA CEA / JANAF tables. High-temperature dissociation (important above $`\sim 2000\text{ K}`$) is not modelled. Changing $`c_p`$ or $`\gamma`$ independently changes $`R = c_p(\gamma-1)/\gamma`$; the solver shows a warning if $`R_c`$ differs from dry air ($`287.05\text{ J/(kg}\cdot\text{K)}`$) by more than 5%.

3. **Simple Inlet / Diffuser Loss Model:**
   In Real mode, inlet loss is set by a single diffuser efficiency $`\eta_d`$:
   - At static conditions ($`M_0 = 0`$), $`\pi_d = P_{02}/P_{0a} = 1`$, so static inlet viscous losses are not included.
   - Above Mach 1, no automatic shock-recovery curve (such as MIL-E-5008B) is applied; lower $`\eta_d`$ manually for supersonic cases.

4. **Simple Nozzle Model & Cutaway Visuals:**
   - `Convergent` mode checks for sonic choking ($`M_e = 1`$) and adds underexpanded pressure thrust $`(P_e - P_a)A_e`$.
   - `Adapted (P₉ = Pₐ / P₁₉ = Pₐ)` mode assumes an ideal variable-area nozzle that always expands to $`P_a`$, reporting the required area ratio $`A_e/A^*`$ when choked.
   - Off-design converging-diverging nozzle behavior (overexpansion $`P_e < P_a`$, internal normal shocks, flow separation, oblique exit shocks, Prandtl-Meyer fans) is **not** modelled.
   - Shock diamonds drawn on the cutaway when $`P_9 > P_a`$ are visual indicators only, not a shock-wave or CFD calculation.

5. **No Bleed, Cooling, or Installation Losses:**
   Compressor bleed, turbine blade cooling air and mixing losses, accessory power extraction, bypass duct pressure drop ($`\pi_{\text{duct}} = 1`$), nacelle drag, spillage drag, and nozzle boattail/divergence losses are all omitted.

6. **Single Overall Compressor & Separate-Exhaust Turbofan:**
   Core compression from Station `2` to Station `3` is treated as one compressor with overall ratio $`\pi_c`$ and efficiency $`\eta_c`$ (or $`e_c`$), rather than separate fan-root (`2 -> 21`) and HPC (`21 -> 3`) stages. Turbofans always use separate core and bypass nozzles; mixed-flow afterburning turbofans (like the real Pratt & Whitney F100) are approximated with a separate-exhaust core afterburner.

7. **Assumed Internal Mach Numbers:**
   A stagnation cycle model does not determine internal duct areas. Static $`T`$, $`P`$, and velocity $`V`$ at internal stations (`2, 13, 3, 4, 5, 7`) are backed out from assumed subsonic Mach numbers (`0.50, 0.45, 0.30, 0.15, 0.40, 0.25`) for display only and do not affect stagnation states or engine performance.

8. **Geopotential Altitude Range (0–20 km):**
   The ISA model covers geopotential altitudes from $`0`$ to $`20\,000\text{ m}`$ (troposphere and lower stratosphere). At $`H = 20\text{ km}`$, geometric altitude is about $`20.063\text{ km}`$.

9. **Discrete 1D Parameter Sweeps:**
   Trade-study plots evaluate a uniform 1D grid (44–45 points) with all other inputs held fixed. Reported maxima and minima are the best points on that grid (flagged when they fall at an endpoint of the sweep or valid range), not continuous multivariable optimization.

10. **Approximate Reference Presets:**
    The *Concorde Olympus 593*, *CFM56*, and *F100* presets are approximate public-domain design points for quick reference, not manufacturer performance decks.
