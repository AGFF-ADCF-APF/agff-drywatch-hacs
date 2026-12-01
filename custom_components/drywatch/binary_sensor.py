"""Kontrolle fällig: an, wenn seit der letzten Kontrolle mehr Zeit vergangen ist, als Stufe, Stocktemperatur und Phase
erlauben (24 h, 12 h, 4 h; noch nie geprüft = fällig). Für Erinnerungen per Automation."""

from __future__ import annotations

from typing import Any

from homeassistant.components.binary_sensor import BinarySensorDeviceClass, BinarySensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .number import geraet
from .stock import Stock


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, add: AddEntitiesCallback) -> None:
    stock: Stock = entry.runtime_data
    e = KontrolleFaellig(stock)
    stock.entitaeten.append(e)
    add([e])


class KontrolleFaellig(BinarySensorEntity):
    _attr_has_entity_name = True
    _attr_should_poll = False
    _attr_translation_key = "kontrolle_faellig"
    _attr_device_class = BinarySensorDeviceClass.PROBLEM
    _attr_icon = "mdi:clipboard-alert-outline"

    def __init__(self, stock: Stock) -> None:
        self._s = stock
        self._attr_unique_id = f"{stock.entry.entry_id}_kontrolle_faellig"
        self._attr_device_info = geraet(stock.entry)

    @property
    def is_on(self) -> bool:
        return self._s.kontrolle()["faellig"]

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        k = self._s.kontrolle()
        return {"naechste": k["naechste"].isoformat() if k["naechste"] else None, "intervall_h": k["intervall_h"]}
