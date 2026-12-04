"""
AeroCycle — independent reference hand-calculations for the Vitest benchmark suite.

This script is deliberately written *independently* of the TypeScript kernel
(plain procedural Python, textbook notation) so that the unit tests compare two
separate implementations:

  * Ideal cases use Mattingly's closed-form parametric (tau-notation) relations,
    "Elements of Gas Turbine Propulsion", Ch. 5 (ideal turbojet, ideal
    afterburning turbojet, ideal separate-exhaust turbofan).
  * Real cases follow the Hill & Peterson / Saravanamuttoo station-by-station
    hand procedure (component isentropic efficiencies, burner pressure loss,
    convergent-nozzle choke check with pressure thrust).

Run (host Python or any python container):   python scripts/reference_hand_calcs.py
"""

import json
import math

# ---------------------------------------------------------------- ISA (US Std 1976)
R_ISA = 287.05287
G0 = 9.80665


def isa(h):
    if h <= 11000:
        T = 288.15 - 0.0065 * h
        P = 101325.0 * (T / 288.15) ** (G0 / (0.0065 * R_ISA))
    else:
        P11 = 101325.0 * (216.65 / 288.15) ** (G0 / (0.0065 * R_ISA))
        T = 216.65
        P = P11 * math.exp(-G0 * (h - 11000) / (R_ISA * T))
    return T, P


# ---------------------------------------------------------------- Ideal (Mattingly closed form)
def ideal_turbojet(M0, T0, Tt4, pic, hPR, Tt7=None, g=1.4, cp=1004.5):
    R = (g - 1) / g * cp
    a0 = math.sqrt(g * R * T0)
    tau_r = 1 + (g - 1) / 2 * M0**2
    tau_c = pic ** ((g - 1) / g)
    tau_lam = Tt4 / T0
    tau_t = 1 - tau_r / tau_lam * (tau_c - 1)
    if Tt7 is None:
        # V9/a0 = sqrt( 2/(g-1) * tau_lam/(tau_r tau_c) * (tau_r tau_c tau_t - 1) )
        v9a0 = math.sqrt(2 / (g - 1) * tau_lam / (tau_r * tau_c) * (tau_r * tau_c * tau_t - 1))
        f = cp * T0 * (tau_lam - tau_r * tau_c) / hPR
        T9 = T0 * tau_lam / (tau_r * tau_c)
    else:
        tau_lamAB = Tt7 / T0
        # Mattingly ideal afterburning turbojet: V9/a0 = sqrt( 2/(g-1) * tau_lamAB * (1 - 1/(tau_r tau_c tau_t)) )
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
        f=f, specificThrust=Fm, tsfc=S, etaTh=eta_th, etaP=eta_p, etaO=eta_th * eta_p,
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
    F_core_basis = a0 * (v9a0 - M0 + alpha * (v19a0 - M0))  # per unit CORE air
    f = cp * T0 * (tau_lam - tau_r * tau_c) / hPR
    u0 = M0 * a0
    u9, u19 = v9a0 * a0, v19a0 * a0
    dKE = 0.5 * (u9**2 + alpha * u19**2 - (1 + alpha) * u0**2)
    return dict(
        a0=a0, u0=u0, tau_t=tau_t, Tt5=Tt4 * tau_t, Tt13=T0 * tau_r * tau_f,
        u9=u9, u19=u19, f=f,
        specificThrust=F_core_basis, specificThrustTotal=F_core_basis / (1 + alpha),
        tsfc=f / F_core_basis, etaTh=dKE / (f * hPR), etaP=F_core_basis * u0 / dKE,
        etaO=F_core_basis * u0 / (f * hPR),
    )


# ---------------------------------------------------------------- Real (H&P station-by-station)
def real_engine(c):
    gc, cpc = c["gc"], c["cpc"]
    gt, cpt = c["gt"], c["cpt"]
    Rc = cpc * (gc - 1) / gc
    Rt = cpt * (gt - 1) / gt
    Ta, Pa, M0 = c["Ta"], c["Pa"], c["M0"]
    B = c.get("B", 0.0)
    a0 = math.sqrt(gc * Rc * Ta)
    u0 = M0 * a0
    out = dict(u0=u0)

    # Diffuser: T02 = Ta + u0^2/2cp ; P02 from eta_d applied to the ram temperature rise
    T02 = Ta + u0**2 / (2 * cpc)
    P02 = Pa * (1 + c["etad"] * (T02 - Ta) / Ta) ** (gc / (gc - 1))
    # Fan
    if B > 0:
        T013 = T02 + T02 / c["etaf"] * (c["pif"] ** ((gc - 1) / gc) - 1)
        P013 = c["pif"] * P02
    else:
        T013, P013 = T02, P02
    # Compressor
    T03 = T02 + T02 / c["etac"] * (c["pic"] ** ((gc - 1) / gc) - 1)
    P03 = c["pic"] * P02
    # Combustor
    T04 = c["Tt4"]
    P04 = c["pib"] * P03
    f = (cpt * T04 - cpc * T03) / (c["etab"] * c["QR"] - cpt * T04)
    # Turbine (work balance incl. fuel mass and mechanical efficiency)
    work = cpc * (T03 - T02) + B * cpc * (T013 - T02)
    T05 = T04 - work / (c["etam"] * (1 + f) * cpt)
    T05s = T04 - (T04 - T05) / c["etat"]  # isentropic turbine exit temperature
    P05 = P04 * (T05s / T04) ** (gt / (gt - 1))
    out.update(T02=T02, P02=P02, T013=T013, P013=P013, T03=T03, P03=P03, P04=P04,
               f=f, T05=T05, P05=P05)

    # Afterburner
    fab = 0.0
    T0n, P0n, gn, cpn, Rn = T05, P05, gt, cpt, Rt
    if c.get("Tt6"):
        gab, cpab = c["gab"], c["cpab"]
        Rab = cpab * (gab - 1) / gab
        T06 = c["Tt6"]
        P06 = c["piab"] * P05
        fab = (1 + f) * (cpab * T06 - cpt * T05) / (c["etaab"] * c["QR"] - cpab * T06)
        T0n, P0n, gn, cpn, Rn = T06, P06, gab, cpab, Rab
        out.update(P06=P06, fab=fab)

    def nozzle(T0, P0, g, cp, R, eta, mdot, kind):
        crit = 1 / (1 - (1 / eta) * (g - 1) / (g + 1)) ** (g / (g - 1))
        npr = P0 / Pa
        if kind == "convergent" and npr >= crit:
            T9 = 2 * T0 / (g + 1)
            P9 = P0 / crit
            u9 = math.sqrt(g * R * T9)
            choked = True
        else:
            P9 = Pa
            T9s = T0 * (Pa / P0) ** ((g - 1) / g)
            T9 = T0 - eta * (T0 - T9s)
            u9 = math.sqrt(2 * cp * (T0 - T9))
            choked = npr >= crit
        rho9 = P9 / (R * T9)
        A_per_mdot = 1 / (rho9 * u9)
        Fp = mdot * (P9 - Pa) * A_per_mdot
        ueff = u9 + (P9 - Pa) * A_per_mdot
        return dict(T9=T9, P9=P9, u9=u9, choked=choked, crit=crit, npr=npr,
                    pressureThrust=Fp, ueff=ueff, mdot=mdot)

    core = nozzle(T0n, P0n, gn, cpn, Rn, c["etan"], 1 + f + fab, c.get("coreNozzle", "convergent"))
    F = core["mdot"] * core["u9"] + core["pressureThrust"] - u0
    dKE = core["mdot"] * core["ueff"] ** 2 - u0**2
    if B > 0:
        fan = nozzle(T013, P013, gc, cpc, Rc, c["etafn"], B, c.get("fanNozzle", "convergent"))
        F += B * fan["u9"] + fan["pressureThrust"] - B * u0
        dKE += B * fan["ueff"] ** 2 - B * u0**2
        out["fan"] = fan
    dKE *= 0.5
    Q = (f + fab) * c["QR"]
    out.update(core=core, specificThrust=F, tsfc=(f + fab) / F,
               etaTh=dKE / Q, etaP=F * u0 / dKE, etaO=F * u0 / Q)
    return out


def main():
    ref = {}
    ref["ideal_turbojet"] = ideal_turbojet(M0=2.0, T0=216.7, Tt4=1666.7, pic=10, hPR=42.8e6)
    ref["ideal_turbojet_static"] = ideal_turbojet(M0=0.0, T0=288.15, Tt4=1666.7, pic=10, hPR=42.8e6)
    ref["ideal_ab_turbojet"] = ideal_turbojet(M0=2.0, T0=216.7, Tt4=1666.7, pic=10, hPR=42.8e6, Tt7=2222.2)
    ref["ideal_turbofan"] = ideal_turbofan(M0=0.8, T0=216.7, Tt4=1666.7, pic=24, pif=2.0, alpha=8, hPR=42.8e6)

    # R1 — real turbojet (Saravanamuttoo Ex. 3.1-style cruise point; u0 = 260 m/s at Ta=223.3 K, Pa=0.265 bar)
    gc, cpc = 1.4, 1005.0
    a0 = math.sqrt(gc * cpc * (gc - 1) / gc * 223.3)
    R1 = dict(Ta=223.3, Pa=26500.0, M0=260.0 / a0, gc=gc, cpc=cpc, gt=4 / 3, cpt=1148.0,
              pic=8.0, Tt4=1200.0, etad=0.93, etac=0.87, etab=0.98, pib=0.94, etat=0.90,
              etam=0.99, etan=0.95, QR=43.1e6, coreNozzle="convergent")
    ref["real_turbojet"] = real_engine(R1) | {"M0": R1["M0"]}

    # R2 — same core with afterburner (convergent nozzle)
    R2 = R1 | dict(Tt6=1800.0, etaab=0.95, piab=0.97, gab=1.30, cpab=1244.0)
    ref["real_ab_turbojet"] = real_engine(R2) | {"M0": R2["M0"]}

    # R3 — real separate-exhaust high-bypass turbofan, ISA 11 km, M0 0.85
    Ta, Pa = isa(11000)
    R3 = dict(Ta=Ta, Pa=Pa, M0=0.85, gc=1.4, cpc=1004.5, gt=1.333, cpt=1150.0,
              pic=25.0, pif=1.65, B=5.0, Tt4=1450.0, etad=0.97, etaf=0.90, etac=0.88,
              etab=0.99, pib=0.96, etat=0.92, etam=0.99, etan=0.98, etafn=0.98, QR=43.0e6,
              coreNozzle="convergent", fanNozzle="convergent")
    ref["real_turbofan"] = real_engine(R3) | {"Ta": Ta, "Pa": Pa}

    # R4 — real low-bypass turbofan with core afterburner (F100-like), adapted core nozzle
    R4 = R3 | dict(M0=0.9, pic=24.0, pif=3.0, B=0.7, Tt4=1670.0, Tt6=2000.0, etaab=0.95,
                   piab=0.97, gab=1.30, cpab=1244.0, coreNozzle="adapted", fanNozzle="convergent")
    ref["real_ab_turbofan"] = real_engine(R4) | {"Ta": Ta, "Pa": Pa}

    print(json.dumps(ref, indent=2, default=float))


if __name__ == "__main__":
    main()
