"""Ein Heustock: liest je Grösse die gewählte Quelle (Sensor, Handwert, Kennlinie) und rechnet einmal für alle Entitäten."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, callback
from homeassistant.helpers.event import async_track_state_change_event, async_track_time_interval
from homeassistant.util import dt as dt_util

from . import physik
from .const import (
    ALTER_GRENZE_H, CONF_FLAECHE, CONF_HOEHE, CONF_LUEFTER, CONF_QUELLEN, GROESSEN, PFLICHT,
    Q_HAND, Q_KEINE, Q_KENNLINIE, Q_SENSOR, Q_UEBERSTEUERT, UEBERSTEUERN_H, standard_quellen,
)

if TYPE_CHECKING:
    from .journal import Journal
    from .number import HandWert

# Umrechnung von Sensor-Einheiten in die Einheit der Grösse
_TEMP = {"°C": lambda v: v, "°F": lambda v: (v - 32) * 5 / 9, "K": lambda v: v - 273.15}
_DRUCK = {"mbar": 1, "hPa": 1, "Pa": 0.01, "kPa": 10, "bar": 1000, "psi": 68.9476, "mmH₂O": 0.0980665}
_LUFT = {"m³/s": 1, "m³/h": 1 / 3600, "m³/min": 1 / 60, "L/s": 1e-3, "L/min": 1 / 60000, "ft³/min": 0.000471947}


def umrechnen(groesse: str, wert: float, einheit: str | None) -> float | None:
    """Sensorwert in °C, %, mbar oder m³/s. Unbekannte Einheit: Wert unverändert (wie bisher), None bei nicht umrechenbar."""
    if groesse.startswith("t_"):
        f = _TEMP.get(einheit or "°C")
        return f(wert) if f else wert
    if groesse == "druck":
        return wert * _DRUCK.get(einheit or "mbar", 1)
    if groesse == "luftmenge":
        return wert * _LUFT.get(einheit or "m³/s", 1)
    return wert


def konfig(entry: ConfigEntry) -> dict[str, Any]:
    """Konfiguration eines Stocks (Version 2) mit Vorgaben für fehlende Teile."""
    o = entry.options
    quellen = standard_quellen()
    for g, q in (o.get(CONF_QUELLEN) or {}).items():
        if g in quellen and isinstance(q, dict) and q.get("quelle") in GROESSEN[g]["quellen"]:
            quellen[g] = dict(q)
    return {
        CONF_HOEHE: float(o.get(CONF_HOEHE, 600)),
        CONF_FLAECHE: float(o.get(CONF_FLAECHE, 100)),
        CONF_QUELLEN: quellen,
        CONF_LUEFTER: o.get(CONF_LUEFTER) or None,
    }


class Stock:
    """Laufzeit eines Heustocks (entry.runtime_data)."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.cfg = konfig(entry)
        self.hand: dict[str, HandWert] = {}
        self.entitaeten: list = []  # alle Ergebnis-Sensoren, werden nach jeder Rechnung geschrieben
        self.werte: dict[str, dict[str, Any]] = {}
        self.ergebnis: dict[str, Any] | None = None
        self.journal: Journal | None = None
        self._abmelden: list[CALLBACK_TYPE] = []

    # --- Quellen -------------------------------------------------------------------------------------------------

    def quelle(self, g: str) -> str:
        return self.cfg[CONF_QUELLEN][g]["quelle"]

    def sensor_von(self, g: str) -> str | None:
        q = self.cfg[CONF_QUELLEN][g]
        return q.get("entity") if q["quelle"] == Q_SENSOR else None

    def braucht_handwert(self, g: str) -> bool:
        """Handwert-Entität gibt es für Grössen von Hand und für Sensoren (zum Übersteuern)."""
        return self.quelle(g) in (Q_HAND, Q_SENSOR)

    def _sensorwert(self, g: str) -> float | None:
        entity = self.sensor_von(g)
        if not entity:
            return None
        s = self.hass.states.get(entity)
        if s is None or s.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            return None
        try:
            v = float(s.state)
        except ValueError:
            return None
        return umrechnen(g, v, s.attributes.get("unit_of_measurement"))

    def _wert(self, g: str, jetzt: datetime) -> dict[str, Any]:
        q = self.quelle(g)
        h = self.hand.get(g)
        hw = h.native_value if h is not None else None
        alter_h = (jetzt - h.gesetzt).total_seconds() / 3600 if h is not None and h.gesetzt and hw is not None else None
        if q == Q_SENSOR:
            if hw is not None and alter_h is not None and alter_h < UEBERSTEUERN_H:
                return {"wert": hw, "herkunft": Q_UEBERSTEUERT, "alter_h": alter_h, "veraltet": False,
                        "sensor_wert": self._sensorwert(g)}
            if hw is not None:
                # Übersteuerung abgelaufen: Handwert zurücknehmen, wieder der Sensor
                self.hass.async_create_task(h.async_loeschen())
            return {"wert": self._sensorwert(g), "herkunft": Q_SENSOR}
        if q == Q_HAND:
            return {"wert": hw, "herkunft": Q_HAND, "alter_h": alter_h,
                    "veraltet": alter_h is not None and alter_h > ALTER_GRENZE_H[g]}
        return {"wert": None, "herkunft": q}  # keine, kennlinie (Luftmenge wird in rechne bestimmt)

    # --- Rechnen -------------------------------------------------------------------------------------------------

    def rechne(self) -> None:
        jetzt = dt_util.utcnow()
        w = {g: self._wert(g, jetzt) for g in GROESSEN}
        druck = w["druck"]["wert"]
        luefter = self.cfg[CONF_LUEFTER]
        if w["luftmenge"]["herkunft"] == Q_KENNLINIE:
            if luefter and druck is not None:
                bp = physik.betriebspunkt(luefter, druck)
                w["luftmenge"].update(wert=bp["luftmenge"], leistung=bp["leistung"], moeglich=bp["moeglich"])
        self.werte = w
        luftmenge = w["luftmenge"]["wert"]

        if any(w[g]["wert"] is None for g in PFLICHT):
            self.ergebnis = None
            return
        p = physik.luftdruck(self.cfg[CONF_HOEHE])
        r = physik.wasserentzug(w["t_zuluft"]["wert"], w["rf_zuluft"]["wert"], w["t_abluft"]["wert"],
                                w["rf_abluft"]["wert"], p, luftmenge)
        ts = physik.ts_schaetzung(w["rf_abluft"]["wert"])
        ph = physik.phase(ts)
        flaeche = self.cfg[CONF_FLAECHE]
        self.ergebnis = {
            **r,
            "wasser_lh": r["wasser_lh"] if luftmenge is not None else None,
            "ts": ts,
            "phase": ph,
            "empfehlung": physik.empfehlung(ph, r["wasser_pro_m3"]),
            "geschwindigkeit": luftmenge / flaeche if luftmenge is not None and flaeche > 0 else None,
            "luftdruck": p,
        }

    def handwerte(self) -> dict[str, Any]:
        """Zusammenfassung für den Sensor «Handwerte» und die Card."""
        benutzt = {g: v for g, v in self.werte.items() if v["herkunft"] in (Q_HAND, Q_UEBERSTEUERT) and v["wert"] is not None}
        return {
            "anzahl": len(benutzt),
            "veraltet": sorted(g for g, v in benutzt.items() if v.get("veraltet")),
            "quellen": {g: v["herkunft"] for g, v in self.werte.items()},
            "alter_h": {g: round(v["alter_h"], 2) for g, v in benutzt.items() if v.get("alter_h") is not None},
        }

    def kontrolle(self) -> dict[str, Any]:
        """Letzte Kontrolle und wann die nächste fällig ist (nie geprüft = fällig)."""
        letzte = self.journal.letzte if self.journal else None
        phase = self.ergebnis["phase"] if self.ergebnis else None
        if not letzte:
            return {"letzte": None, "faellig": True, "naechste": None, "intervall_h": None}
        zeit = dt_util.parse_datetime(letzte["zeit"])
        intervall = physik.faellig_nach_h(letzte.get("stufe"), letzte.get("max_temp"), phase)
        naechste = zeit + timedelta(hours=intervall)
        return {"letzte": letzte, "zeit": zeit, "faellig": dt_util.utcnow() >= naechste, "naechste": naechste,
                "intervall_h": intervall}

    @callback
    def aktualisiere(self, *_: Any) -> None:
        self.rechne()
        for e in self.entitaeten:
            if e.hass is not None:
                e.async_write_ha_state()

    # --- Lebenszyklus --------------------------------------------------------------------------------------------

    @callback
    def starte(self) -> None:
        sensoren = [e for g in GROESSEN if (e := self.sensor_von(g))]
        if sensoren:
            self._abmelden.append(async_track_state_change_event(self.hass, sensoren, self._sensor_geaendert))
        # Alter der Handwerte und Ablauf der Übersteuerung laufen auch ohne neue Messwerte weiter
        self._abmelden.append(async_track_time_interval(self.hass, self.aktualisiere, timedelta(minutes=5)))
        self.aktualisiere()

    @callback
    def _sensor_geaendert(self, _event: Event) -> None:
        self.aktualisiere()

    @callback
    def stoppe(self) -> None:
        while self._abmelden:
            self._abmelden.pop()()
