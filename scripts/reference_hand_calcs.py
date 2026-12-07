"""
AeroCycle — cross-language procedural verification script (Python standard library only).

Purpose & V&V Classification:
  * Ideal cases (1–3) evaluate Mattingly's closed-form dimensionless tau-relations
    (Mattingly, "Elements of Gas Turbine Propulsion", Ch. 5) independently of the
    TypeScript station-by-station solver.
  * Real cases (4–7) implement the same 1D zone-constant real-cycle equations in
    plain procedural Python (default 298.15 K LHV datum + ground-frame wake-consistent
    propulsive power balance) to verify cross-language double-precision implementation
    parity. Cases R2–R4 are synthetic engineering design points, not published
    textbook solution tables.
  * `real_turbojet_convention_sensitivity` compares the Saravanamuttoo Ch. 3 Ex. 3.1
    cruise operating point across three textbook conventions:
      (A) 298.15 K LHV datum + (1 + f) downstream mass flow (AeroCycle default),
      (B) 0 K Mattingly datum + (1 + f) downstream mass flow,
      (C) 298.15 K LHV datum + constant mass flow (mdot_g = mdot_a, Saravanamuttoo Ex. 3.1).

Run:   python scripts/reference_hand_calcs.py
"""

import json
import math

# ---------------------------------------------------------------- ISA (ICAO Doc 7488 / ISO 2533)
R_ISA = 287.05287
G0 = 9.80665
T_REF_STANDARD = 298.15


def isa(h):
    if h <= 11000:
        T = 288.15 - 0.0065 * h
        P = 101325.0 * (T / 288.15) ** (G0 / (0.0065 * R_ISA))
    else:
        P11 = 101325.0 * (216.65 / 288.15) ** (G0 / (0.0065 * R_ISA))
        T = 216.65
        P = P11 * math.exp(-G0 * (h - 11000) / (R_ISA * T))
    return T, P


# ---------------------------------------------------------------- Ideal (Mattingly Ch. 5 closed form)
def ideal_turbojet(M0, T0, Tt4, pic, hPR, Tt7=None, g=1.4, cp=1004.5):
    R = (g - 1) / g * cp
    a0 = math.sqrt(g * R * T0)
    tau_r = 1 + (g - 1) / 2 * M0**2
    tau_c = pic ** ((g - 1) / g)
    tau_lam = Tt4 / T0
    tau_t = 1 - tau_r / tau_lam * (tau_c - 1)
    if Tt7 is None:
        v9a0 = math.sqrt(2 / (g - 1) * tau_lam / (tau_r * tau_c) * (tau_r * tau_c * tau_t - 1))
        f = cp * T0 * (tau_lam - tau_r * tau_c) / hPR
        T9 = T0 * tau_lam / (tau_r * tau_c)
    else:
        tau_lamAB = Tt7 / T0
        v9a0 = math.sqrt(2 / (g - 1) * tau_lamAB * (1 - 1 / (tau_r * tau_c * tau_t)))
        f = cp * T0 * (tau_lamAB - tau_r) / hPR
        T9 = Tt7 / (tau_r * tau_c * tau_t)
    Fm = a0 * (v9a0 - M0)
    S = f / Fm
    u0 = M0 * a0
    u9 = v9a0 * a0
    eta_th = 0.5 * (u9**2 - u0**2) / (f * hPR)
    eta_p = 2 * u0 / (u9 + u0) if M0 > 0 else 0.0
    return dict(
        a0=a0, u0=u0, tau_r=tau_r, tau_c=tau_c, tau_t=tau_t,
        Tt3=T0 * tau_r * tau_c, Tt5=Tt4 * tau_t, u9=u9, T9=T9,
        f=f, specificThrust=Fm, specificThrustCore=Fm, tsfc=S,
        etaTh=eta_th, etaP=eta_p, etaO=eta_th * eta_p,
        braytonEtaTh=1 - 1 / (tau_r * tau_c),
    )


def ideal_turbofan(M0, T0, Tt4, pic, pif, alpha, hPR, g=1.4, cp=1004.5):
    R = (g - 1) / g * cp
    a0 = math.sqrt(g * R * T0)
    tau_r = 1 + (g - 1) / 2 * M0**2
    tau_c = pic ** ((g - 1) / g)
    tau_f = pif ** ((g - 1) / g)
    tau_lam = Tt4 / T0
    tau_t = 1 - tau_r / tau_lam * (tau_c - 1 + alpha * (tau_f - 1))
    v9a0 = math.sqrt(2 / (g - 1) * (tau_lam / (tau_r * tau_c)) * (tau_r * tau_c * tau_t - 1))
    v19a0 = math.sqrt(2 / (g - 1) * (tau_r * tau_f - 1))
    F_core = a0 * (v9a0 - M0 + alpha * (v19a0 - M0))
    F_total = F_core / (1 + alpha)
    f = cp * T0 * (tau_lam - tau_r * tau_c) / hPR
    u0 = M0 * a0
    u9, u19 = v9a0 * a0, v19a0 * a0
    dKE = 0.5 * (u9**2 + alpha * u19**2 - (1 + alpha) * u0**2)
    return dict(
        a0=a0, u0=u0, tau_t=tau_t, Tt5=Tt4 * tau_t, Tt13=T0 * tau_r * tau_f,
        u9=u9, u19=u19, f=f,
        specificThrust=F_total, specificThrustCore=F_core,
        tsfc=f / F_core, etaTh=dKE / (f * hPR), etaP=F_core * u0 / dKE,
        etaO=F_core * u0 / (f * hPR),
    )


# ---------------------------------------------------------------- Real 1D cycle (procedural Python)
def real_engine(c, t_ref=T_REF_STANDARD, include_fuel_mass=True):
    gc, cpc = c["gc"], c["cpc"]
    gt, cpt = c["gt"], c["cpt"]
    Rc = cpc * (gc - 1) / gc
    Rt = cpt * (gt - 1) / gt
    Ta, Pa, M0 = c["Ta"], c["Pa"], c["M0"]
    B = c.get("B", 0.0)
    a0 = math.sqrt(gc * Rc * Ta)
    u0 = M0 * a0
    out = dict(u0=u0)

    # Diffuser: T02 = Ta + u0^2/2cp ; P02 from eta_d applied to ram temperature rise
    T02 = Ta + u0**2 / (2 * cpc)
    P02 = Pa * (1 + c["etad"] * (T02 - Ta) / Ta) ** (gc / (gc - 1))
    # Fan (Station 13)
    if B > 0:
        T013 = T02 + T02 / c["etaf"] * (c["pif"] ** ((gc - 1) / gc) - 1)
        P013 = c["pif"] * P02
    else:
        T013, P013 = T02, P02
    # Compressor (Station 3)
    T03 = T02 + T02 / c["etac"] * (c["pic"] ** ((gc - 1) / gc) - 1)
    P03 = c["pic"] * P02
    # Combustor (Station 4)
    T04 = c["Tt4"]
    P04 = c["pib"] * P03
    f = (cpt * (T04 - t_ref) - cpc * (T03 - t_ref)) / (c["etab"] * c["QR"] - cpt * (T04 - t_ref))
    # Turbine (Station 5)
    turb_mass = (1 + f) if include_fuel_mass else 1.0
    work = cpc * (T03 - T02) + B * cpc * (T013 - T02)
    T05 = T04 - work / (c["etam"] * turb_mass * cpt)
    T05s = T04 - (T04 - T05) / c["etat"]
    P05 = P04 * (T05s / T04) ** (gt / (gt - 1))
    out.update(T02=T02, P02=P02, T013=T013, P013=P013, T03=T03, P03=P03, P04=P04,
               f=f, T05=T05, P05=P05)

    # Afterburner (Station 7 — SAE AS755)
    fab = 0.0
    T0n, P0n, gn, cpn, Rn = T05, P05, gt, cpt, Rt
    if c.get("Tt7"):
        gab, cpab = c["gab"], c["cpab"]
        Rab = cpab * (gab - 1) / gab
        T07 = c["Tt7"]
        P07 = c["piab"] * P05
        fab = (1 + f) * (cpab * (T07 - t_ref) - cpt * (T05 - t_ref)) / (c["etaab"] * c["QR"] - cpab * (T07 - t_ref))
        T0n, P0n, gn, cpn, Rn = T07, P07, gab, cpab, Rab
        out.update(P07=P07, fab=fab)

    def nozzle(T0, P0, g, cp, R, eta, mdot, kind):
        crit = 1 / (1 - (1 / eta) * (g - 1) / (g + 1)) ** (g / (g - 1))
        npr = P0 / Pa
        choked = npr >= crit
        if kind == "convergent" and choked:
            T9 = 2 * T0 / (g + 1)
            P9 = P0 / crit
            u9 = math.sqrt(g * R * T9)
        else:
            P9 = Pa
            T9s = T0 * (Pa / P0) ** ((g - 1) / g)
            T9 = T0 - eta * (T0 - T9s)
            u9 = math.sqrt(2 * cp * (T0 - T9))
        rho9 = P9 / (R * T9)
        A_per_mdot = 1 / (rho9 * u9)
        area_ratio = None
        if choked:
            Tstar = 2 * T0 / (g + 1)
            Pstar = P0 / crit
            ustar = math.sqrt(g * R * Tstar)
            rhostar = Pstar / (R * Tstar)
            area_ratio = (rhostar * ustar) / (rho9 * u9)
        Fp = mdot * (P9 - Pa) * A_per_mdot
        ueff = u9 + (P9 - Pa) * A_per_mdot
        return dict(T9=T9, P9=P9, u9=u9, choked=choked, crit=crit, npr=npr,
                    areaRatio=area_ratio, pressureThrust=Fp, ueff=ueff, mdot=mdot)

    core_mass = (1 + f + fab) if include_fuel_mass else 1.0
    core = nozzle(T0n, P0n, gn, cpn, Rn, c["etan"], core_mass, c.get("coreNozzle", "convergent"))
    F_core = core["mdot"] * core["u9"] + core["pressureThrust"] - u0
    dKE = core["mdot"] * core["ueff"] ** 2 - u0**2
    if B > 0:
        fan = nozzle(T013, P013, gc, cpc, Rc, c["etafn"], B, c.get("fanNozzle", "convergent"))
        F_core += B * fan["u9"] + fan["pressureThrust"] - B * u0
        dKE += B * fan["ueff"] ** 2 - B * u0**2
        out["fan"] = fan
    dKE *= 0.5
    fuel_mass = (f + fab) if include_fuel_mass else 0.0
    p_jet = dKE + 0.5 * fuel_mass * u0**2
    Q_in = (f + fab) * c["QR"] + 0.5 * fuel_mass * u0**2
    F_total = F_core / (1 + B)
    out.update(
        core=core,
        specificThrust=F_total,
        specificThrustCore=F_core,
        tsfc=(f + fab) / F_core,
        propulsivePower=p_jet,
        etaTh=p_jet / Q_in,
        etaP=F_core * u0 / p_jet,
        etaO=F_core * u0 / Q_in,
    )
    return out


def main():
    ref = {}
    ref["ideal_turbojet"] = ideal_turbojet(M0=2.0, T0=216.7, Tt4=1666.7, pic=10, hPR=42.8e6)
    ref["ideal_turbojet_static"] = ideal_turbojet(M0=0.0, T0=288.15, Tt4=1666.7, pic=10, hPR=42.8e6)
    ref["ideal_ab_turbojet"] = ideal_turbojet(M0=2.0, T0=216.7, Tt4=1666.7, pic=10, hPR=42.8e6, Tt7=2222.2)
    ref["ideal_turbofan"] = ideal_turbofan(M0=0.8, T0=216.7, Tt4=1666.7, pic=24, pif=2.0, alpha=8, hPR=42.8e6)

    # R1 — Real turbojet cruise point (Saravanamuttoo Ch. 3 Ex. 3.1 inputs)
    gc, cpc = 1.4, 1005.0
    a0 = math.sqrt(gc * cpc * (gc - 1) / gc * 223.3)
    R1 = dict(Ta=223.3, Pa=26500.0, M0=260.0 / a0, gc=gc, cpc=cpc, gt=4 / 3, cpt=1148.0,
              pic=8.0, Tt4=1200.0, etad=0.93, etac=0.87, etab=0.98, pib=0.94, etat=0.90,
              etam=0.99, etan=0.95, QR=43.1e6, coreNozzle="convergent")
    ref["real_turbojet_298K"] = real_engine(R1, t_ref=T_REF_STANDARD) | {"M0": R1["M0"]}
    ref["real_turbojet_0K"] = real_engine(R1, t_ref=0.0) | {"M0": R1["M0"]}
    ref["real_turbojet_const_mass"] = real_engine(R1, t_ref=T_REF_STANDARD, include_fuel_mass=False) | {"M0": R1["M0"]}

    # R2 — Synthetic real afterburning turbojet parity case
    R2 = R1 | dict(Tt7=1800.0, etaab=0.95, piab=0.97, gab=1.30, cpab=1244.0)
    ref["real_ab_turbojet"] = real_engine(R2, t_ref=T_REF_STANDARD) | {"M0": R2["M0"]}

    # R3 — Synthetic real separate-exhaust high-bypass turbofan parity case (ISA 11 km, M0 0.85)
    Ta, Pa = isa(11000)
    R3 = dict(Ta=Ta, Pa=Pa, M0=0.85, gc=1.4, cpc=1004.5, gt=1.333, cpt=1150.0,
              pic=25.0, pif=1.65, B=5.0, Tt4=1450.0, etad=0.97, etaf=0.90, etac=0.88,
              etab=0.99, pib=0.96, etat=0.92, etam=0.99, etan=0.98, etafn=0.98, QR=43.0e6,
              coreNozzle="convergent", fanNozzle="convergent")
    ref["real_turbofan"] = real_engine(R3, t_ref=T_REF_STANDARD) | {"Ta": Ta, "Pa": Pa}

    # R4 — Synthetic real low-bypass turbofan with core afterburner parity case (adapted core nozzle)
    R4 = R3 | dict(M0=0.9, pic=24.0, pif=3.0, B=0.7, Tt4=1670.0, Tt7=2000.0, etaab=0.95,
                   piab=0.97, gab=1.30, cpab=1244.0, coreNozzle="adapted", fanNozzle="convergent")
    ref["real_ab_turbofan"] = real_engine(R4, t_ref=T_REF_STANDARD) | {"Ta": Ta, "Pa": Pa}

    print(json.dumps(ref, indent=2, default=float))


if __name__ == "__main__":
    main()
