# AeroCycle — Engineering & Thermodynamic Model Specification

This document specifies every governing equation, sign convention, and physical assumption implemented in the UI-agnostic TypeScript physics kernel (`src/engine/`). All kernel calculations operate strictly in **SI units** ($`\text{K}`$, $`\text{Pa}`$, $`\text{m/s}`$, $`\text{kg/m}^3`$, $`\text{J/kg}`$, $`\text{J/(kg}\cdot\text{K)}`$, $`\text{N}\cdot\text{s/kg}`$, $`\text{kg/(N}\cdot\text{s)}`$).

---

## 1. Station Nomenclature (Simplified SAE AS755 Subset)

AeroCycle uses a simplified 1D subset of **SAE AS755**:

| Station | Location / Component | Flow Stream |
| :--- | :--- | :--- |
| **`0`** (`a` static) | Ambient / Undisturbed Free Stream | Freestream |
| **`2`** | Diffuser / Inlet Exit (Fan / Compressor Face) | Inlet (turbofan) / Core (turbojet) |
| **`13`** | Fan Exit (Bypass Duct Entry, turbofan only) | Bypass |
| **`3`** | Overall Compressor Exit | Core |
| **`4`** | Primary Combustor Exit / Turbine Inlet | Core |
| **`5`** | Turbine Exit | Core |
| **`7`** | Afterburner Exit / Core Nozzle Inlet (wet mode only) | Core |
| **`9`** | Core Nozzle Exit | Core |
| **`19`** | Fan Nozzle Exit (turbofan only) | Bypass |

> Intermediate hardware planes defined in full SAE AS755 (`1` inlet lip, `21`/`25` LPC–HPC split, `6` turbine exhaust duct / afterburner inlet, `8`/`18` nozzle throats) are omitted in the lumped 1D cycle model (throat states `8`/`18` are evaluated internally inside `solveNozzle` to compute area ratios $`A_9/A^*`$ and $`A_{19}/A^*`$ when choked).

---

## 2. Standard Atmosphere Model (`src/engine/isa.ts`)

Implemented over **geopotential pressure altitude** $`H \in [0, 20\,000]\text{ m}`$ per ICAO Doc 7488 / ISO 2533 ($`T_0 = 288.15\text{ K}`$, $`P_0 = 101\,325\text{ Pa}`$, $`g_0 = 9.80665\text{ m/s}^2`$, $`R_{\text{ISA}} = 287.05287\text{ J/(kg}\cdot\text{K)}`$, $`L = 0.0065\text{ K/m}`$, tropopause $`H_{11} = 11\,000\text{ m}`$, $`T_{11} = 216.65\text{ K}`$):

**Troposphere** ($`0 \le H \le 11\,000\text{ m}`$):

```math
T_{\text{std}}(H) = T_0 - L H, \qquad P_{\text{std}}(H) = P_0 \left(\frac{T_{\text{std}}(H)}{T_0}\right)^{\frac{g_0}{L R_{\text{ISA}}}}
```

**Isothermal Lower Stratosphere** ($`11\,000 < H \le 20\,000\text{ m}`$):

```math
T_{\text{std}}(H) = T_{11}, \qquad P_{\text{std}}(H) = P_{11} \exp\!\left(-\frac{g_0 (H - H_{11})}{R_{\text{ISA}} T_{11}}\right)
```

**Non-Standard Day & Manual Overrides:**

- $`\Delta T_{\text{ISA}}`$ shifts ambient temperature ($`T_a = T_{\text{std}} + \Delta T_{\text{ISA}}`$) at constant pressure altitude ($`P_a = P_{\text{std}}`$), updating density $`\rho_a = P_a / (R_{\text{ISA}} T_a)`$.
- Manual overrides ($`T_{a,\text{ovr}}, P_{a,\text{ovr}}`$) replace the ISA values prior to positivity validation.

---

## 3. Working-Fluid Gas Model (`src/engine/constants.ts`)

Each gas zone is modelled as a **zone-constant calorically perfect ideal gas** with derived specific gas constant:

```math
R = c_p \frac{\gamma - 1}{\gamma}
```

- **Ideal Mode:** Single uniform working fluid (`gammaC`, `cpC`; default $`\gamma = 1.4`$, $`c_p = 1004.5\text{ J/(kg}\cdot\text{K)}`$, $`R = 287.00\text{ J/(kg}\cdot\text{K)}`$) throughout the cycle; fuel mass flow is neglected downstream ($`f \ll 1`$).
- **Real Mode:** Three zone-constant property sets:
  - Cold section (`0, 2, 13, 3, 19`): default $`\gamma_c = 1.40`$, $`c_{pc} = 1004.5\text{ J/(kg}\cdot\text{K)}`$.
  - Hot section (`4, 5`, and `9` when dry): default $`\gamma_t = 1.33`$, $`c_{pt} = 1156.0\text{ J/(kg}\cdot\text{K)}`$.
  - Afterburner section (`7`, and `9` when wet): default $`\gamma_{ab} = 1.30`$, $`c_{p,ab} = 1243.0\text{ J/(kg}\cdot\text{K)}`$.

---

## 4. Station-by-Station Component Equations (`src/engine/solver.ts`)

### 4.1 Free Stream (Station `0`) & Diffuser (Station `2`)

```math
a_0 = \sqrt{\gamma_c R_c T_a}, \qquad \tau_r = 1 + \frac{\gamma_c - 1}{2} M_0^2
```

```math
T_{0a} = T_a \tau_r, \qquad P_{0a} = P_a \tau_r^{\frac{\gamma_c}{\gamma_c - 1}}
```

```math
T_{02} = T_{0a}, \qquad P_{02} = P_a \left(1 + \eta_d \frac{\gamma_c - 1}{2} M_0^2\right)^{\frac{\gamma_c}{\gamma_c - 1}}
```

*(In Ideal mode, $`\eta_d = 1 \implies P_{02} = P_{0a}`$. Under the $`\eta_d`$ definition, $`\pi_d = P_{02}/P_{0a} = 1`$ at static $`M_0 = 0`$.)*

### 4.2 Fan (Station `13`, Turbofan) & Compressor (Station `3`)

With pressure ratio $`\pi \in \{\pi_f, \pi_c\}`$ and $`k_c = (\gamma_c - 1)/\gamma_c`$:

```math
P_{0,\text{out}} = \pi P_{02}
```

**Isentropic efficiency model** ($`\eta \in \{\eta_f, \eta_c\}`$):

```math
T_{0,\text{out}} = T_{02}\left[1 + \frac{1}{\eta}\left(\pi^{k_c} - 1\right)\right]
```

**Polytropic efficiency model** ($`e \in \{e_f, e_c\}`$):

```math
T_{0,\text{out}} = T_{02}\,\pi^{\frac{k_c}{e}}
```

**Specific work per unit core air mass flow:**

```math
w_c = c_{pc}(T_{03} - T_{02}), \qquad w_f = B\,c_{pc}(T_{013} - T_{02})
```

### 4.3 Combustor (Station `4`) & Afterburner (Station `7`)

```math
P_{04} = \pi_b P_{03}, \qquad P_{07} = \pi_{ab} P_{05}
```

**Ideal mode:**

```math
f = \frac{c_p(T_{04} - T_{03})}{Q_R}, \qquad f_{ab} = \frac{c_p(T_{07} - T_{05})}{Q_R}
```

**Real mode** (default standard LHV reference datum $`T_{\text{ref}} = 298.15\text{ K}`$, or optional `enthalpyDatum = '0K'` for Mattingly Ch. 7 comparison):

```math
f = \frac{c_{pt}(T_{04} - T_{\text{ref}}) - c_{pc}(T_{03} - T_{\text{ref}})}{\eta_b Q_R - c_{pt}(T_{04} - T_{\text{ref}})}
```

```math
f_{ab} = \frac{(1 + f)\left[c_{p,ab}(T_{07} - T_{\text{ref}}) - c_{pt}(T_{05} - T_{\text{ref}})\right]}{\eta_{ab} Q_R - c_{p,ab}(T_{07} - T_{\text{ref}})}
```

Feasibility requires $`T_{04} > T_{03}`$, $`f > 0`$, $`\eta_b Q_R > c_{pt}(T_{04} - T_{\text{ref}})`$ (and analogously for the afterburner).

### 4.4 Turbine (Station `5`)

Let $`\mu_t = 1`$ (Ideal) or $`1 + f`$ (Real):

```math
T_{05} = T_{04} - \frac{w_c + w_f}{\eta_m \mu_t c_{pt}}, \qquad w_t = \mu_t c_{pt}(T_{04} - T_{05})
```

**Isentropic efficiency model** ($`\eta_t`$):

```math
P_{05} = P_{04}\left[1 - \frac{1}{\eta_t}\left(1 - \frac{T_{05}}{T_{04}}\right)\right]^{\frac{\gamma_t}{\gamma_t - 1}}
```

**Polytropic efficiency model** ($`e_t`$):

```math
P_{05} = P_{04}\left(\frac{T_{05}}{T_{04}}\right)^{\frac{\gamma_t}{(\gamma_t - 1)e_t}}
```

### 4.5 Adiabatic Nozzles (Stations `9` & `19`)

For nozzle inlet ($`T_{0,\text{in}}, P_{0,\text{in}}`$), ambient $`P_a`$, gas ($`\gamma, c_p, R`$), and adiabatic efficiency $`\eta_n > (\gamma - 1)/(\gamma + 1)`$:

```math
\text{NPR} = \frac{P_{0,\text{in}}}{P_a}, \qquad \left(\frac{P_0}{P^*}\right)_{\text{cr}} = \left[1 - \frac{1}{\eta_n}\frac{\gamma - 1}{\gamma + 1}\right]^{-\frac{\gamma}{\gamma - 1}}
```

The nozzle chokes when $`\text{NPR} \ge (P_0/P^*)_{\text{cr}}`$.

**1. Choked Convergent Nozzle** (`type = 'convergent'` and choked):

```math
M_e = 1, \qquad T_e = \frac{2 T_{0,\text{in}}}{\gamma + 1}, \qquad P_e = \frac{P_{0,\text{in}}}{(P_0/P^*)_{\text{cr}}}, \qquad u_e = \sqrt{\gamma R T_e}
```

```math
\frac{A_e}{\dot{m}_e} = \frac{1}{\rho_e u_e}, \qquad \frac{F_p}{\dot{m}_c} = \frac{\dot{m}_e}{\dot{m}_c}(P_e - P_a)\frac{A_e}{\dot{m}_e}
```

**2. Unchoked or Design-Adapted Nozzle** (`type = 'adapted'` or unchoked):

```math
P_e = P_a, \qquad u_e = \sqrt{2 \eta_n c_p T_{0,\text{in}} \left[1 - \left(\frac{P_a}{P_{0,\text{in}}}\right)^{\frac{\gamma - 1}{\gamma}}\right]}, \qquad T_e = T_{0,\text{in}} - \frac{u_e^2}{2 c_p}, \qquad M_e = \frac{u_e}{\sqrt{\gamma R T_e}}
```

**3. Throat Area & Supersonic Area Ratio (when choked):**

```math
T^* = \frac{2 T_{0,\text{in}}}{\gamma + 1}, \quad P^* = \frac{P_{0,\text{in}}}{(P_0/P^*)_{\text{cr}}}, \quad u^* = \sqrt{\gamma R T^*}, \quad \rho^* = \frac{P^*}{R T^*}, \quad \frac{A_e}{A^*} = \frac{\rho^* u^*}{\rho_e u_e}
```

For $`\eta_n = 1`$, $`A_e / A^*`$ reduces identically to the NACA Report 1135 isentropic Area-Mach relation.

---

## 5. Thrust, TSFC & Ground-Frame Efficiency Equations

Let $`\mu_c = 1`$ (Ideal) or $`1 + f_{\text{tot}}`$ (Real), $`\mu_f = 0`$ (Ideal) or $`f_{\text{tot}}`$ (Real), $`u_{\text{eff}} = u_e + (P_e - P_a)/(\rho_e u_e)`$, and total inlet airflow factor $`(1 + B)`$:

```math
\frac{F}{\dot{m}_c} = \left(\mu_c u_{9,\text{eff}} - u_0\right) + B\left(u_{19,\text{eff}} - u_0\right), \qquad \frac{F}{\dot{m}_0} = \frac{F / \dot{m}_c}{1 + B}
```

```math
\text{TSFC} = \frac{\dot{m}_f}{F} = \frac{f_{\text{tot}}}{F / \dot{m}_c} \quad (\text{defined for } F > 0)
```

To prevent the unphysical $`\eta_p > 100\%`$ and $`\eta_{th} < 0`$ breakdown near zero net thrust caused by omitting onboard fuel kinetic energy $`\tfrac{1}{2} f_{\text{tot}} u_0^2`$, AeroCycle evaluates the **ground-frame wake-consistent propulsive power balance** (Farokhi, *Aircraft Propulsion*, Ch. 3):

```math
p_{\text{jet}} = \frac{F}{\dot{m}_c} u_0 + \frac{1}{2}\mu_c(u_{9,\text{eff}} - u_0)^2 + \frac{1}{2}B(u_{19,\text{eff}} - u_0)^2 = \Delta\dot{e}_{k,\text{engine}} + \frac{1}{2}\mu_f u_0^2
```

```math
q_{\text{in,tot}} = f_{\text{tot}} Q_R + \frac{1}{2}\mu_f u_0^2
```

For $`F > 0`$:

```math
\eta_{th} = \frac{p_{\text{jet}}}{q_{\text{in,tot}}}, \qquad \eta_p = \begin{cases} 0, & u_0 = 0 \\ \dfrac{(F/\dot{m}_c) u_0}{p_{\text{jet}}}, & u_0 > 0 \end{cases}, \qquad \eta_o = \frac{(F/\dot{m}_c) u_0}{q_{\text{in,tot}}} = \eta_{th}\,\eta_p
```

Because $`p_{\text{jet}} \ge (F/\dot{m}_c) u_0 \ge 0`$ strictly for all $`F > 0`$, this guarantees $`0 \le \eta_p \le 1`$, $`0 < \eta_{th} < 1`$, and $`\eta_o = \eta_{th}\eta_p`$ across the entire positive-thrust flight envelope, while reducing identically to the classical Ideal Brayton relations when $`\mu_f = 0`$. When $`F \le 0`$ (net drag), $`\text{TSFC}`$, $`\eta_p`$, and $`\eta_o`$ are reported as `NaN` (`—`).

---

## 6. Entropy & T–s Diagram Construction (`src/engine/entropy.ts`)

Entropy change across each component process uses the exact calorically perfect gas relation:

```math
\Delta s = c_p \ln\!\left(\frac{T_2}{T_1}\right) - R \ln\!\left(\frac{P_2}{P_1}\right)
```

- **Uniform working fluid (Ideal mode, or Real mode with identical cold/hot/AB properties):** $`\oint ds = 0`$ holds identically, and the $`T\text{-}s`$ diagram closes naturally back to ambient state `a` along `9 -> a`.
- **Multi-zone working fluid (Real mode with $`c_{pt} \neq c_{pc}`$):** Because distinct calorically perfect gases do not form a closed single-substance loop, the core $`T\text{-}s`$ curve terminates honestly at open-cycle exhaust Station `9` without artificial entropy drift correction.
