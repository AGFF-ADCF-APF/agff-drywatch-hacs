"""DryWatch Heubelüftung (AGFF): je Heustock ein Eintrag. Berechnet Wasserentzug, Trocknungsphase und Empfehlung aus
Sensoren oder Handwerten und bringt die Lovelace-Cards drywatch-card und drywatch-uebersicht mit."""

from __future__ import annotations

import logging
from pathlib import Path

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_NAME, Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType

from .const import (
    CARD_URL, CONF_FLAECHE, CONF_HAND_START, CONF_HOEHE, CONF_LUEFTER, CONF_QUELLEN, DOMAIN, PFLICHT,
    Q_HAND, Q_KEINE, Q_SENSOR, VERSION,
)
from .journal import Journal
from .stock import Stock

_LOGGER = logging.getLogger(__name__)
PLATFORMS = [Platform.NUMBER, Platform.SENSOR, Platform.BINARY_SENSOR]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Card einmal als Frontend-Modul anmelden, WebSocket-Befehle für die Card."""
    from .websocket import async_registrieren  # noqa: PLC0415 (erst hier, damit Tests ohne Frontend importieren können)

    async_registrieren(hass)
    await _card_anmelden(hass)
    return True


async def _card_anmelden(hass: HomeAssistant) -> None:
    daten = hass.data.setdefault(DOMAIN, {})
    if daten.get("card"):
        return
    datei = Path(__file__).parent / "frontend" / "drywatch-card.js"
    await hass.http.async_register_static_paths([StaticPathConfig(CARD_URL, str(datei), False)])
    add_extra_js_url(hass, f"{CARD_URL}?v={VERSION}")
    daten["card"] = True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    await _card_anmelden(hass)
    stock = Stock(hass, entry)
    stock.journal = Journal(hass, entry.entry_id)
    await stock.journal.async_laden()
    entry.runtime_data = stock
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    stock.starte()
    entry.async_on_unload(stock.stoppe)
    entry.async_on_unload(entry.add_update_listener(_neu_laden))
    return True


async def _neu_laden(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Stock gelöscht: sein Journal mit."""
    await Journal(hass, entry.entry_id).async_entfernen()


async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Version 1 (Sensoren flach in data/options) → Version 2 (Quellen je Grösse in options)."""
    if entry.version > 2:
        return False
    if entry.version == 1:
        alt = dict(entry.options) if entry.options else dict(entry.data)
        quellen: dict[str, dict] = {}
        for g in ("t_aussen", "rf_aussen", "t_zuluft", "rf_zuluft", "t_abluft", "rf_abluft", "luftmenge"):
            if alt.get(g):
                quellen[g] = {"quelle": Q_SENSOR, "entity": alt[g]}
            else:
                quellen[g] = {"quelle": Q_HAND if g in PFLICHT else Q_KEINE}
        quellen["druck"] = {"quelle": Q_KEINE}
        hand_start = {}
        if not alt.get("luftmenge") and alt.get("luftmenge_fix") is not None:
            quellen["luftmenge"] = {"quelle": Q_HAND}
            hand_start["luftmenge"] = alt["luftmenge_fix"]
        optionen = {
            CONF_HOEHE: alt.get(CONF_HOEHE, 600),
            CONF_FLAECHE: alt.get(CONF_FLAECHE, 100),
            CONF_QUELLEN: quellen,
            CONF_LUEFTER: None,
        }
        if hand_start:
            optionen[CONF_HAND_START] = hand_start
        hass.config_entries.async_update_entry(
            entry, data={CONF_NAME: entry.data.get(CONF_NAME, entry.title)}, options=optionen, version=2
        )
        _LOGGER.info("DryWatch: Eintrag %s auf Version 2 überführt", entry.title)
    return True
