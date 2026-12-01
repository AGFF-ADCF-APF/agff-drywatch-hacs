"""WebSocket-Befehle für die Card: Stöcke lesen (alle Angemeldeten) und ändern (nur Admins).
Handwerte setzt die Card mit den normalen Diensten number.set_value und drywatch.handwert_loeschen."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er

from .const import CONF_FLAECHE, CONF_HOEHE, CONF_LUEFTER, CONF_QUELLEN, DOMAIN, GROESSEN, Q_SENSOR
from .sensor import ARTEN
from .stock import Stock, konfig


@callback
def async_registrieren(hass: HomeAssistant) -> None:
    websocket_api.async_register_command(hass, ws_stoecke)
    websocket_api.async_register_command(hass, ws_stock_aendern)


def _stock_daten(hass: HomeAssistant, entry) -> dict[str, Any]:
    reg = er.async_get(hass)
    cfg = konfig(entry)

    def eid(plattform: str, unique: str) -> str | None:
        return reg.async_get_entity_id(plattform, DOMAIN, f"{entry.entry_id}_{unique}")

    stock: Stock | None = getattr(entry, "runtime_data", None)
    return {
        "entry_id": entry.entry_id,
        "name": entry.title,
        "hoehe": cfg[CONF_HOEHE],
        "flaeche": cfg[CONF_FLAECHE],
        "luefter": cfg[CONF_LUEFTER],
        "quellen": cfg[CONF_QUELLEN],
        "hand": {g: e for g in GROESSEN if (e := eid("number", f"hand_{g}"))},
        "sensoren": {a.schluessel: e for a in ARTEN if (e := eid("sensor", a.schluessel))},
        "geladen": entry.state is ConfigEntryState.LOADED and isinstance(stock, Stock),
    }


@websocket_api.websocket_command({vol.Required("type"): "drywatch/stoecke"})
@callback
def ws_stoecke(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    eintraege = sorted(hass.config_entries.async_entries(DOMAIN), key=lambda e: e.title.lower())
    connection.send_result(msg["id"], {
        "stoecke": [_stock_daten(hass, e) for e in eintraege],
        "admin": bool(connection.user and connection.user.is_admin),
    })


_PUNKT = vol.Schema({vol.Required("p"): vol.Coerce(float), vol.Required("q"): vol.Coerce(float),
                     vol.Optional("kw"): vol.Any(None, vol.Coerce(float))}, extra=vol.REMOVE_EXTRA)
_LUEFTER = vol.Any(None, vol.Schema({
    vol.Required("name"): str,
    vol.Optional("marke"): str,
    vol.Optional("kw"): vol.Any(None, vol.Coerce(float)),
    vol.Required("pmax"): vol.Coerce(float),
    vol.Required("punkte"): vol.All([_PUNKT], vol.Length(min=1)),
}, extra=vol.REMOVE_EXTRA))


def _quellen_pruefen(quellen: dict[str, Any]) -> dict[str, dict[str, Any]]:
    neu = {}
    for g, q in quellen.items():
        if g not in GROESSEN or not isinstance(q, dict):
            raise vol.Invalid(f"unbekannte Grösse: {g}")
        art = q.get("quelle")
        if art not in GROESSEN[g]["quellen"]:
            raise vol.Invalid(f"Quelle {art} ist für {g} nicht möglich")
        if art == Q_SENSOR:
            entity = q.get("entity")
            if not isinstance(entity, str) or not entity.startswith("sensor."):
                raise vol.Invalid(f"{g}: Sensor fehlt")
            neu[g] = {"quelle": art, "entity": entity}
        else:
            neu[g] = {"quelle": art}
    return neu


@websocket_api.websocket_command({
    vol.Required("type"): "drywatch/stock_aendern",
    vol.Required("entry_id"): str,
    vol.Optional("name"): vol.All(str, vol.Length(min=1, max=60)),
    vol.Optional("hoehe"): vol.All(vol.Coerce(float), vol.Range(min=0, max=3000)),
    vol.Optional("flaeche"): vol.All(vol.Coerce(float), vol.Range(min=1, max=2000)),
    vol.Optional("quellen"): dict,
    vol.Optional("luefter"): _LUEFTER,
})
@websocket_api.require_admin
@callback
def ws_stock_aendern(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    entry = hass.config_entries.async_get_entry(msg["entry_id"])
    if entry is None or entry.domain != DOMAIN:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "Heustock nicht gefunden")
        return
    cfg = konfig(entry)
    optionen = dict(entry.options)
    try:
        if "quellen" in msg:
            optionen[CONF_QUELLEN] = {**cfg[CONF_QUELLEN], **_quellen_pruefen(msg["quellen"])}
    except vol.Invalid as fehler:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, str(fehler))
        return
    for schluessel in (CONF_HOEHE, CONF_FLAECHE, CONF_LUEFTER):
        if schluessel in msg:
            optionen[schluessel] = msg[schluessel]
    aenderung: dict[str, Any] = {"options": optionen}
    if msg.get("name") and msg["name"] != entry.title:
        aenderung["title"] = msg["name"]
        aenderung["data"] = {**entry.data, CONF_NAME: msg["name"]}
    hass.config_entries.async_update_entry(entry, **aenderung)
    connection.send_result(msg["id"], _stock_daten(hass, entry))
