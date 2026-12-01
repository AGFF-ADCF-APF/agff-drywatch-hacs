"""Berechnete Sensoren: Wasserentzug (l/h, g/m³), TS-Schätzung, Phase, Empfehlung, Luftgeschwindigkeit, dazu Druck,
Luftmenge (auch aus der Kennlinie) und die Zusammenfassung der Handwerte."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Callable

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import PERCENTAGE, EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import physik
from .number import geraet
from .stock import Stock


def _erg(schluessel: str) -> Callable[[Stock], Any]:
    return lambda s: s.ergebnis[schluessel] if s.ergebnis else None


def _wert(groesse: str) -> Callable[[Stock], Any]:
    return lambda s: s.werte.get(groesse, {}).get("wert")


@dataclass(frozen=True)
class Art:
    schluessel: str
    einheit: str | None
    nachkomma: int | None
    wert: Callable[[Stock], Any]
    enum: tuple[str, ...] | None = None
    icon: str | None = None
    device_class: SensorDeviceClass | None = None
    kategorie: EntityCategory | None = None


ARTEN = (
    Art("wasserentzug", "L/h", 1, _erg("wasser_lh"), icon="mdi:water-minus"),
    Art("wasser_pro_m3", "g/m³", 2, _erg("wasser_pro_m3"), icon="mdi:water-percent"),
    Art("ts_schaetzung", PERCENTAGE, 0, _erg("ts"), icon="mdi:grass"),
    Art("phase", None, None, _erg("phase"), enum=physik.PHASEN, icon="mdi:progress-clock"),
    Art("empfehlung", None, None, _erg("empfehlung"), enum=physik.EMPFEHLUNGEN, icon="mdi:fan"),
    Art("geschwindigkeit", "m/s", 2, _erg("geschwindigkeit"), icon="mdi:weather-windy"),
    Art("druck", "mbar", 1, _wert("druck"), icon="mdi:gauge", device_class=SensorDeviceClass.PRESSURE),
    Art("luftmenge", "m³/s", 1, _wert("luftmenge"), icon="mdi:fan-chevron-up"),
    Art("handwerte", None, None, lambda s: s.handwerte()["anzahl"], icon="mdi:hand-back-right",
        kategorie=EntityCategory.DIAGNOSTIC),
    Art("letzte_kontrolle", None, None, lambda s: s.kontrolle().get("zeit"), icon="mdi:clipboard-check-outline",
        device_class=SensorDeviceClass.TIMESTAMP),
    Art("kontrolle_stufe", None, None, lambda s: (s.kontrolle()["letzte"] or {}).get("stufe"), enum=physik.STUFEN,
        icon="mdi:traffic-light"),
)
IMMER_DA = ("handwerte", "letzte_kontrolle", "kontrolle_stufe")  # ohne Wert «unbekannt» statt «nicht verfügbar»


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, add: AddEntitiesCallback) -> None:
    stock: Stock = entry.runtime_data
    entities = [DrywatchSensor(stock, art) for art in ARTEN]
    stock.entitaeten.extend(entities)
    add(entities)


class DrywatchSensor(SensorEntity):
    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(self, stock: Stock, art: Art) -> None:
        self._s = stock
        self._art = art
        self._attr_unique_id = f"{stock.entry.entry_id}_{art.schluessel}"
        self._attr_translation_key = art.schluessel
        self._attr_icon = art.icon
        self._attr_native_unit_of_measurement = art.einheit
        self._attr_suggested_display_precision = art.nachkomma
        self._attr_entity_category = art.kategorie
        if art.enum:
            self._attr_device_class = SensorDeviceClass.ENUM
            self._attr_options = list(art.enum)
        else:
            self._attr_device_class = art.device_class
            if art.device_class != SensorDeviceClass.TIMESTAMP:
                self._attr_state_class = SensorStateClass.MEASUREMENT
        self._attr_device_info = geraet(stock.entry)

    @property
    def available(self) -> bool:
        if self._art.schluessel in IMMER_DA:
            return True
        return self._art.wert(self._s) is not None

    @property
    def native_value(self) -> Any:
        return self._art.wert(self._s)

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        if self._art.schluessel == "handwerte":
            h = self._s.handwerte()
            return {"veraltet": h["veraltet"], "quellen": h["quellen"], "alter_h": h["alter_h"]}
        if self._art.schluessel == "luftmenge":
            w = self._s.werte.get("luftmenge", {})
            return {"herkunft": w.get("herkunft"), "leistung_kw": w.get("leistung")}
        if self._art.schluessel == "druck":
            return {"herkunft": self._s.werte.get("druck", {}).get("herkunft")}
        if self._art.schluessel == "letzte_kontrolle":
            k = self._s.kontrolle()
            letzte = k["letzte"] or {}
            return {"person": letzte.get("person"), "stufe": letzte.get("stufe"), "max_temp": letzte.get("max_temp"),
                    "naechste": k["naechste"].isoformat() if k["naechste"] else None}
        return None
