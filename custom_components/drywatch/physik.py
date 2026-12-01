"""Physik und Auswertung, Port von src/core (physik.js, auswertung.js). Ohne Home-Assistant-Abhängigkeit,
damit die Tests (tests/test_physik.py) dieselben Referenzwerte wie der JS-Kern prüfen können."""

from __future__ import annotations

import math

TS_ANWELK = 60
TS_HAUPT = 80
TS_END = 88
WASSER_MIN_HAUPT = 0.5  # g/m³

PHASEN = ("start", "haupt", "end", "lager")
EMPFEHLUNGEN = ("dauer_pflicht", "dauer", "ineffizient", "intervall", "aus")


def saettigungsdruck(t: float) -> float:
    """Sättigungsdampfdruck in hPa (Magnus)."""
    return 6.1078 * math.exp((17.08 * t) / (234.2 + t))


def luftdruck(hoehe: float) -> float:
    """Luftdruck in hPa aus der Höhe in m ü. M."""
    return 1013.25 * math.pow(1 - 2.25e-5 * hoehe, 5.25)


def luftdichte(t: float, p: float) -> float:
    """Luftdichte in kg/m³."""
    return (p * 100) / (287.05 * (t + 273.15))


def absolute_feuchte(t: float, rf: float, p: float) -> float:
    """Absolute Feuchte x in g/kg trockene Luft."""
    pd = saettigungsdruck(t) * rf / 100
    return (622 * pd) / (p - pd)


def wasserentzug(t2: float, h2: float, t3: float, h3: float, p: float, luftmenge: float | None) -> dict:
    """Wasserentzug: dx g/kg, dichte kg/m³, wasser_pro_m3 g/m³, wasser_lh l/h (negativ = Befeuchtung)."""
    dichte = luftdichte(t2, p)
    dx = absolute_feuchte(t3, h3, p) - absolute_feuchte(t2, h2, p)
    pro_m3 = dx * dichte
    return {
        "dx": dx,
        "dichte": dichte,
        "wasser_pro_m3": pro_m3,
        "wasser_lh": pro_m3 * (luftmenge or 0) * 3.6,
    }


def ts_schaetzung(rf_abluft: float) -> int:
    """Grobe TS-Schätzung in % aus der Abluftfeuchte."""
    for grenze, ts in ((95, 55), (90, 65), (80, 75), (70, 82), (60, 86)):
        if rf_abluft > grenze:
            return ts
    return 88


def phase(ts: float) -> str:
    if ts < TS_ANWELK:
        return "start"
    if ts < TS_HAUPT:
        return "haupt"
    if ts < TS_END:
        return "end"
    return "lager"


def empfehlung(ph: str, wasser_pro_m3: float) -> str:
    if ph == "start":
        return "dauer_pflicht"
    if ph == "haupt":
        return "ineffizient" if wasser_pro_m3 < WASSER_MIN_HAUPT else "dauer"
    if ph == "end":
        return "intervall"
    return "aus"


def betriebspunkt(luefter: dict | None, druck_mbar: float) -> dict:
    """Betriebspunkt eines Lüfters bei gegebenem Gegendruck (Port von luefter.js, lineare Interpolation der Kennlinie).
    luefter = {"pmax": mbar, "punkte": [{"p": mbar, "q": m³/s, "kw": kW}, …]} → luftmenge m³/s, leistung kW, moeglich."""
    ziel = max(0.0, float(druck_mbar or 0))
    pmax = float((luefter or {}).get("pmax") or 0)
    pts = sorted(
        (
            {"p": float(pt.get("p") or 0), "q": float(pt.get("q") or 0), "kw": float(pt.get("kw") or 0)}
            for pt in (luefter or {}).get("punkte") or []
        ),
        key=lambda pt: pt["p"],
    )
    pts = [pt for pt in pts if pt["q"] >= 0]
    if not pts or (pmax > 0 and ziel >= pmax):
        return {"luftmenge": 0.0, "leistung": 0.0, "moeglich": False}
    p1, p2 = pts[0], pts[-1]
    for a, b in zip(pts, pts[1:]):
        if a["p"] <= ziel <= b["p"]:
            p1, p2 = a, b
            break
    if ziel < p1["p"]:
        p1, p2 = {"p": 0.0, "q": p1["q"], "kw": p1["kw"]}, p1
    nenner = p2["p"] - p1["p"]
    r = 0.0 if abs(nenner) < 1e-6 else (ziel - p1["p"]) / nenner
    luftmenge = max(0.0, p1["q"] + (p2["q"] - p1["q"]) * r)
    leistung = max(0.0, p1["kw"] + (p2["kw"] - p1["kw"]) * r)
    return {"luftmenge": luftmenge, "leistung": leistung, "moeglich": luftmenge > 0}


STUFEN = ("gruen", "gelb", "orange", "rot", "alarm")
FAELLIG_H = {"normal": 24, "start": 12, "orange": 12, "rot": 4}  # wie src/core/pruefung.js


def faellig_nach_h(stufe: str | None = None, max_temp: float | None = None, phase: str | None = None) -> int:
    """Stunden bis zur nächsten Kontrolle (Port von faelligNachH)."""
    rang = STUFEN.index(stufe) if stufe in STUFEN else 0
    if rang >= STUFEN.index("rot") or (max_temp is not None and max_temp > 60):
        return FAELLIG_H["rot"]
    if rang >= STUFEN.index("orange") or (max_temp is not None and max_temp >= 45):
        return FAELLIG_H["orange"]
    if phase == "start":
        return FAELLIG_H["start"]
    return FAELLIG_H["normal"]
