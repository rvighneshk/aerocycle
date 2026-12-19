# AeroCycle Engineering Model

This document lists the equations, sign conventions, and assumptions implemented in `src/engine/`. All calculations inside the solver run in **SI units** ($`\text{K}`$, $`\text{Pa}`$, $`\text{m/s}`$, $`\text{kg/m}^3`$, $`\text{J/kg}`$, $`\text{J/(kg}\cdot\text{K)}`$, $`\text{N}\cdot\text{s/kg}`$, $`\text{kg/(N}\cdot\text{s)}`$).

---

## 1. Station Numbering (SAE AS755 Subset)

AeroCycle uses a simplified subset of **SAE AS755**:

| Station | Location / Component | Flow Stream |
| :--- | :--- | :--- |
| **`0`** (`a` static) | Ambient / Free Stream | Freestream |
| **`2`** | Diffuser / Inlet Exit (Fan / Compressor Face) | Inlet (turbofan) / Core (turbojet) |
| **`13`** | Fan Exit (Bypass Duct Entry, turbofan only) | Bypass |
| **`3`** | Compressor Exit | Core |
| **`4`** | Combustor Exit / Turbine Inlet | Core |
| **`5`** | Turbine Exit | Core |
| **`7`** | Afterburner Exit / Core Nozzle Inlet (wet mode only) | Core |
| **`9`** | Core Nozzle Exit | Core |
| **`19`** | Fan Nozzle Exit (turbofan only) | Bypass |

Intermediate planes from full SAE AS755 (`1` inlet lip, `21`/`25` LPC–HPC split, `6` turbine exhaust duct, `8`/`18` nozzle throats) are not shown as separate stations. Throat states (`8`/`18`) are still solved internally in `solveNozzle` whenever a nozzle is choked so that $`A_9/A^*`$ and $`A_{19}/A^*`$ can be computed.

---

## 2. Standard Atmosphere (`src/engine/isa.ts`)

Implemented for **geopotential altitude** $`H \in [0, 20\,000]\text{ m}`$ per ICAO Doc 7488 / ISO 2533 ($`T_0 = 288.15\text{ K}`$, $`P_0 = 101\,325\text{ Pa}`$, $`g_0 = 9.80665\text{ m/s}^2`$, $`R_{\text{ISA}} = 287.05287\text{ J/(kg}\cdot\text{K)}`$, $`L = 0.0065\text{ K/m}`$, tropopause $`H_{11} = 11\,000\text{ m}`$, $`T_{11} = 216.65\text{ K}`$):

**Troposphere** ($`0 \le H \le 11\,000\text{ m}`$):

```math
T_{\text{std}}(H) = T_0 - L H, \qquad P_{\text{std}}(H) = P_0 \left(\frac{T_{\text{std}}(H)}{T_0}\right)^{\frac{g_0}{L R_{\text{ISA}}}}
```

**Lower Stratosphere** ($`11\,000 < H \le 20\,000\text{ m}`$):

```math
T_{\text{std}}(H) = T_{11}, \qquad P_{\text{std}}(H) = P_{11} \exp\!\left(-\frac{g_0 (H - H_{11})}{R_{\text{ISA}} T_{11}}\right)
```

**Non-Standard Day & Manual Overrides:**

- $`\Delta T_{\text{ISA}}`$ shifts ambient temperature ($`T_a = T_{\text{std}} + \Delta T_{\text{ISA}}`$) at constant pressure ($`P_a = P_{\text{std}}`$), updating density $`\rho_a = P_a / (R_{\text{ISA}} T_a)`$.
- Manual $`T_a`$ or $`P_a`$ overrides replace the ISA values before input validation.

---

## 3. Gas Model (`src/engine/constants.ts`)

Each section of the engine uses constant ideal-gas properties ($`c_p, \gamma`$) with gas constant:

```math
R = c_p \frac{\gamma - 1}{\gamma}
```

- **Ideal Mode:** One set of properties (`gammaC`, `cpC`; default $`\gamma = 1.4`$, $`c_p = 1004.5\text{ J/(kg}\cdot\text{K)}`$, $`R = 287.00\text{ J/(kg}\cdot\text{K)}`$) across the whole engine; fuel mass flow is neglected downstream ($`f \ll 1`$).
- **Real Mode:** Separate constant properties for each section:
  - Cold section (`0, 2, 13, 3, 19`): default $`\gamma_c = 1.40`$, $`c_{pc} = 1004.5\text{ J/(kg}\cdot\text{K)}`$.
  - Hot section (`4, 5`, and `9` when dry): default $`\gamma_t = 1.33`$, $`c_{pt} = 1156.0\text{ J/(kg}\cdot\text{K)}`$.
  - Afterburner section (`7`, and `9` when wet): default $`\gamma_{ab} = 1.30`$, $`c_{p,ab} = 1243.0\text{ J/(kg}\cdot\text{K)}`$.

---

## 4. Component Equations (`src/engine/solver.ts`)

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

In Ideal mode, $`\eta_d = 1`$ so $`P_{02} = P_{0a}`$. Note that this diffuser efficiency definition gives $`\pi_d = P_{02}/P_{0a} = 1`$ at static conditions ($`M_0 = 0`$).

### 4.2 Fan (Station `13`, Turbofan) & Compressor (Station `3`)

With pressure ratio $`\pi \in \{\pi_f, \pi_c\}`$ and $`k_c = (\gamma_c - 1)/\gamma_c`$:

```math
P_{0,\text{out}} = \pi P_{02}
```

**Isentropic efficiency** ($`\eta \in \{\eta_f, \eta_c\}`$):

```math
T_{0,\text{out}} = T_{02}\left[1 + \frac{1}{\eta}\left(\pi^{k_c} - 1\right)\right]
```

**Polytropic efficiency** ($`e \in \{e_f, e_c\}`$):

```math
T_{0,\text{out}} = T_{02}\,\pi^{\frac{k_c}{e}}
```

**Specific work (per unit core air mass flow):**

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

**Real mode** (default LHV reference temperature $`T_{\text{ref}} = 298.15\text{ K}`$, or optional `enthalpyDatum = '0K'` to match Mattingly Ch. 7):

```math
f = \frac{c_{pt}(T_{04} - T_{\text{ref}}) - c_{pc}(T_{03} - T_{\text{ref}})}{\eta_b Q_R - c_{pt}(T_{04} - T_{\text{ref}})}
```

```math
f_{ab} = \frac{(1 + f)\left[c_{p,ab}(T_{07} - T_{\text{ref}}) - c_{pt}(T_{05} - T_{\text{ref}})\right]}{\eta_{ab} Q_R - c_{p,ab}(T_{07} - T_{\text{ref}})}
```

Valid solutions require $`T_{04} > T_{03}`$, $`f > 0`$, and $`\eta_b Q_R > c_{pt}(T_{04} - T_{\text{ref}})`$ (and the same checks for the afterburner).

### 4.4 Turbine (Station `5`)

Let $`\mu_t = 1`$ (Ideal) or $`1 + f`$ (Real):

```math
T_{05} = T_{04} - \frac{w_c + w_f}{\eta_m \mu_t c_{pt}}, \qquad w_t = \mu_t c_{pt}(T_{04} - T_{05})
```

**Isentropic efficiency** ($`\eta_t`$):

```math
P_{05} = P_{04}\left[1 - \frac{1}{\eta_t}\left(1 - \frac{T_{05}}{T_{04}}\right)\right]^{\frac{\gamma_t}{\gamma_t - 1}}
```

**Polytropic efficiency** ($`e_t`$):

```math
P_{05} = P_{04}\left(\frac{T_{05}}{T_{04}}\right)^{\frac{\gamma_t}{(\gamma_t - 1)e_t}}
```

### 4.5 Adiabatic Nozzles (Stations `9` & `19`)

Given nozzle inlet ($`T_{0,\text{in}}, P_{0,\text{in}}`$), ambient $`P_a`$, gas ($`\gamma, c_p, R`$), and efficiency $`\eta_n > (\gamma - 1)/(\gamma + 1)`$:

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

**2. Unchoked or Adapted Nozzle** (`type = 'adapted'` or unchoked):

```math
P_e = P_a, \qquad u_e = \sqrt{2 \eta_n c_p T_{0,\text{in}} \left[1 - \left(\frac{P_a}{P_{0,\text{in}}}\right)^{\frac{\gamma - 1}{\gamma}}\right]}, \qquad T_e = T_{0,\text{in}} - \frac{u_e^2}{2 c_p}, \qquad M_e = \frac{u_e}{\sqrt{\gamma R T_e}}
```

**3. Throat Area & Supersonic Area Ratio (when choked):**

```math
T^* = \frac{2 T_{0,\text{in}}}{\gamma + 1}, \quad P^* = \frac{P_{0,\text{in}}}{(P_0/P^*)_{\text{cr}}}, \quad u^* = \sqrt{\gamma R T^*}, \quad \rho^* = \frac{P^*}{R T^*}, \quad \frac{A_e}{A^*} = \frac{\rho^* u^*}{\rho_e u_e}
```

When $`\eta_n = 1`$, $`A_e / A^*`$ matches the NACA Report 1135 isentropic Area-Mach relation exactly.

---

## 5. Thrust, TSFC & Efficiencies

Let $`\mu_c = 1`$ (Ideal) or $`1 + f_{\text{tot}}`$ (Real), $`\mu_f = 0`$ (Ideal) or $`f_{\text{tot}}`$ (Real), $`u_{\text{eff}} = u_e + (P_e - P_a)/(\rho_e u_e)`$, and total inlet airflow per unit core flow $`1 + B`$:

```math
\frac{F}{\dot{m}_c} = \left(\mu_c u_{9,\text{eff}} - u_0\right) + B\left(u_{19,\text{eff}} - u_0\right), \qquad \frac{F}{\dot{m}_0} = \frac{F / \dot{m}_c}{1 + B}
```

```math
\text{TSFC} = \frac{\dot{m}_f}{F} = \frac{f_{\text{tot}}}{F / \dot{m}_c} \quad (\text{defined for } F > 0)
```

Near zero net thrust, omitting onboard fuel kinetic energy ($`\tfrac{1}{2} f_{\text{tot}} u_0^2`$) can produce unphysical values like $`\eta_p > 100\%`$ or $`\eta_{th} < 0`$. To avoid that, AeroCycle uses the ground-frame power balance from Farokhi (*Aircraft Propulsion*, Ch. 3):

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

Because $`p_{\text{jet}} \ge (F/\dot{m}_c) u_0 \ge 0`$ whenever $`F > 0`$, this guarantees $`0 \le \eta_p \le 1`$, $`0 < \eta_{th} < 1`$, and $`\eta_o = \eta_{th}\eta_p`$, and reduces to the standard Ideal Brayton formulas when $`\mu_f = 0`$. When $`F \le 0`$ (net drag), $`\text{TSFC}`$, $`\eta_p`$, and $`\eta_o`$ are reported as `NaN` (`—`).

---

## 6. Entropy & T–s Diagram (`src/engine/entropy.ts`)

Entropy change across each component uses the constant-property ideal-gas relation:

```math
\Delta s = c_p \ln\!\left(\frac{T_2}{T_1}\right) - R \ln\!\left(\frac{P_2}{P_1}\right)
```

- **Uniform gas (Ideal mode, or Real mode with identical cold/hot/AB properties):** $`\oint ds = 0`$ holds exactly, so the $`T\text{-}s`$ curve closes back to ambient state `a` along `9 -> a`.
- **Different cold vs. hot gas properties (Real mode with $`c_{pt} \neq c_{pc}`$):** Because the working fluid changes $`c_p`$ across the combustor, the cycle does not form a closed single-gas loop, so the core curve stops at exhaust Station `9` instead of forcing a fake closure line back to `a`.
