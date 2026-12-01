"""Handwerte: je Grösse eine Zahl, die man von Hand setzt (Grösse ohne Sensor) oder mit der man einen Sensor übersteuert.
Gemerkt werden Wert, Zeitpunkt und wer ihn gesetzt hat; alles übersteht einen Neustart."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from homeassistant.components.number import NumberEntity, NumberMode
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_platform
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.restore_state import RestoreEntity
from homeassistant.util import dt as dt_util

from .const import CONF_HAND_START, DOMAIN, GROESSEN, SERVICE_HANDWERT_LOESCHEN, VERSION
from .stock import Stock


def geraet(entry: ConfigEntry) -> DeviceInfo:
    return DeviceInfo(
        identifiers={(DOMAIN, entry.entry_id)},
        name=entry.title,
        manufacturer="AGFF",
        model="DryWatch Heubelüftung",
        sw_version=VERSION,
    )


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, add: AddEntitiesCallback) -> None:
    stock: Stock = entry.runtime_data
    gruppen = [g for g in GROESSEN if stock.braucht_handwert(g)]
    # Handwerte von Grössen, die keine mehr brauchen (Quelle «keine» oder «Kennlinie»), aus der Registry entfernen
    reg = er.async_get(hass)
    for eintrag in er.async_entries_for_config_entry(reg, entry.entry_id):
        if eintrag.domain == "number" and eintrag.unique_id.startswith(f"{entry.entry_id}_hand_"):
            if eintrag.unique_id.removeprefix(f"{entry.entry_id}_hand_") not in gruppen:
                reg.async_remove(eintrag.entity_id)
    add([HandWert(stock, g) for g in gruppen])

    entity_platform.async_get_current_platform().async_register_entity_service(
        SERVICE_HANDWERT_LOESCHEN, None, "async_loeschen"
    )


class HandWert(NumberEntity, RestoreEntity):
    _attr_has_entity_name = True
    _attr_should_poll = False
    _attr_mode = NumberMode.BOX

    def __init__(self, stock: Stock, groesse: str) -> None:
        self._stock = stock
        self._g = groesse
        d = GROESSEN[groesse]
        self._attr_unique_id = f"{stock.entry.entry_id}_hand_{groesse}"
        self._attr_translation_key = f"hand_{groesse}"
        self._attr_native_unit_of_measurement = d["einheit"]
        self._attr_native_min_value = d["min"]
        self._attr_native_max_value = d["max"]
        self._attr_native_step = d["schritt"]
        self._attr_icon = "mdi:hand-back-right"
        self._attr_device_info = geraet(stock.entry)
        self._attr_native_value: float | None = None
        self.gesetzt: datetime | None = None
        self.gesetzt_von: str | None = None

    @property
    def groesse(self) -> str:
        return self._g

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {
            "groesse": self._g,
            "gesetzt": self.gesetzt.isoformat() if self.gesetzt else None,
            "gesetzt_von": self.gesetzt_von,
        }

    async def async_added_to_hass(self) -> None:
        letzter = await self.async_get_last_state()
        if letzter is not None and letzter.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            try:
                self._attr_native_value = float(letzter.state)
            except ValueError:
                self._attr_native_value = None
            self.gesetzt = dt_util.parse_datetime(letzter.attributes.get("gesetzt") or "") or letzter.last_changed
            self.gesetzt_von = letzter.attributes.get("gesetzt_von")
        elif letzter is None:
            start = (self._stock.entry.options.get(CONF_HAND_START) or {}).get(self._g)
            if start is not None:
                self._attr_native_value = float(start)
                self.gesetzt = dt_util.utcnow()
        self._stock.hand[self._g] = self

    async def async_will_remove_from_hass(self) -> None:
        if self._stock.hand.get(self._g) is self:
            del self._stock.hand[self._g]

    async def async_set_native_value(self, value: float) -> None:
        self._attr_native_value = value
        self.gesetzt = dt_util.utcnow()
        self.gesetzt_von = await self._benutzer()
        self.async_write_ha_state()
        self._stock.aktualisiere()

    async def async_loeschen(self) -> None:
        """Handwert zurücknehmen (bei Sensor-Grössen: wieder der Sensor)."""
        if self._attr_native_value is None:
            return
        self._attr_native_value = None
        self.gesetzt = None
        self.gesetzt_von = None
        self.async_write_ha_state()
        self._stock.aktualisiere()

    async def _benutzer(self) -> str | None:
        user_id = self._context.user_id if self._context else None
        if not user_id:
            return None
        user = await self.hass.auth.async_get_user(user_id)
        return user.name if user else None
