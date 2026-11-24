"""Integrationstests in einem echten Home Assistant (ohne UI). Aufruf: scripts/ha-test.sh"""

from __future__ import annotations

import pytest
from homeassistant import config_entries
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.drywatch import physik
from custom_components.drywatch.const import CARD_URL, DOMAIN

QUELLEN = {
    "t_zuluft": "sensor.zuluft_t",
    "rf_zuluft": "sensor.zuluft_rf",
    "t_abluft": "sensor.abluft_t",
    "rf_abluft": "sensor.abluft_rf",
}


def _setze(hass: HomeAssistant, t2=22.0, h2=50.0, t3=18.0, h3=85.0, luftmenge=None, einheit="m³/s") -> None:
    hass.states.async_set("sensor.zuluft_t", t2, {"device_class": "temperature", "unit_of_measurement": "°C"})
    hass.states.async_set("sensor.zuluft_rf", h2, {"device_class": "humidity", "unit_of_measurement": "%"})
    hass.states.async_set("sensor.abluft_t", t3, {"device_class": "temperature", "unit_of_measurement": "°C"})
    hass.states.async_set("sensor.abluft_rf", h3, {"device_class": "humidity", "unit_of_measurement": "%"})
    if luftmenge is not None:
        hass.states.async_set("sensor.luftmenge", luftmenge, {"unit_of_measurement": einheit})


def _id(hass: HomeAssistant, entry: MockConfigEntry, schluessel: str) -> str:
    reg = er.async_get(hass)
    eid = reg.async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_{schluessel}")
    assert eid, schluessel
    return eid


async def _einrichten(hass: HomeAssistant, **daten) -> MockConfigEntry:
    entry = MockConfigEntry(domain=DOMAIN, title="Heustock", data={"name": "Heustock", **QUELLEN,
                                                                   "hoehe": 600, "flaeche": 100, **daten})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


async def test_config_flow(hass: HomeAssistant) -> None:
    _setze(hass)
    r = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    assert r["type"] is FlowResultType.FORM
    r = await hass.config_entries.flow.async_configure(
        r["flow_id"], {"name": "Stock Ost", **QUELLEN, "hoehe": 800, "flaeche": 120, "luftmenge_fix": 13}
    )
    assert r["type"] is FlowResultType.CREATE_ENTRY
    assert r["title"] == "Stock Ost"
    await hass.async_block_till_done()
    assert len(hass.states.async_entity_ids("sensor")) == 4 + 6


async def test_werte_und_aenderung(hass: HomeAssistant) -> None:
    _setze(hass, luftmenge=10)
    entry = await _einrichten(hass, luftmenge="sensor.luftmenge")

    p = physik.luftdruck(600)
    erwartet = physik.wasserentzug(22, 50, 18, 85, p, 10)
    assert float(hass.states.get(_id(hass, entry, "wasser_pro_m3")).state) == pytest.approx(erwartet["wasser_pro_m3"])
    assert float(hass.states.get(_id(hass, entry, "wasserentzug")).state) == pytest.approx(erwartet["wasser_lh"])
    assert float(hass.states.get(_id(hass, entry, "geschwindigkeit")).state) == pytest.approx(0.1)
    assert hass.states.get(_id(hass, entry, "ts_schaetzung")).state == "75"
    assert hass.states.get(_id(hass, entry, "phase")).state == "haupt"
    assert hass.states.get(_id(hass, entry, "empfehlung")).state in ("dauer", "ineffizient")

    # Abluft trocken → Lagerphase, Lüfter aus
    hass.states.async_set("sensor.abluft_rf", 55, {"device_class": "humidity", "unit_of_measurement": "%"})
    await hass.async_block_till_done()
    assert hass.states.get(_id(hass, entry, "phase")).state == "lager"
    assert hass.states.get(_id(hass, entry, "empfehlung")).state == "aus"


async def test_luftmenge_m3h(hass: HomeAssistant) -> None:
    _setze(hass, luftmenge=36000, einheit="m³/h")
    entry = await _einrichten(hass, luftmenge="sensor.luftmenge")
    assert float(hass.states.get(_id(hass, entry, "geschwindigkeit")).state) == pytest.approx(0.1)


async def test_feste_luftmenge(hass: HomeAssistant) -> None:
    _setze(hass)
    entry = await _einrichten(hass, luftmenge_fix=5)
    assert float(hass.states.get(_id(hass, entry, "geschwindigkeit")).state) == pytest.approx(0.05)


async def test_ohne_luftmenge(hass: HomeAssistant) -> None:
    _setze(hass)
    entry = await _einrichten(hass)
    assert hass.states.get(_id(hass, entry, "wasserentzug")).state == "unavailable"
    assert hass.states.get(_id(hass, entry, "wasser_pro_m3")).state != "unavailable"


async def test_quelle_fehlt(hass: HomeAssistant) -> None:
    _setze(hass)
    entry = await _einrichten(hass)
    hass.states.async_set("sensor.abluft_t", "unavailable")
    await hass.async_block_till_done()
    assert hass.states.get(_id(hass, entry, "phase")).state == "unavailable"
    hass.states.async_set("sensor.abluft_t", 18, {"device_class": "temperature"})
    await hass.async_block_till_done()
    assert hass.states.get(_id(hass, entry, "phase")).state == "haupt"


async def test_options_freiwilligen_sensor_entfernen(hass: HomeAssistant) -> None:
    _setze(hass, luftmenge=10)
    entry = await _einrichten(hass, luftmenge="sensor.luftmenge")
    assert hass.states.get(_id(hass, entry, "wasserentzug")).state != "unavailable"

    r = await hass.config_entries.options.async_init(entry.entry_id)
    assert r["type"] is FlowResultType.FORM
    r = await hass.config_entries.options.async_configure(r["flow_id"], {**QUELLEN, "hoehe": 600, "flaeche": 100})
    assert r["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    # Luftmengen-Sensor entfernt, keine feste Luftmenge → kein l/h mehr
    assert hass.states.get(_id(hass, entry, "wasserentzug")).state == "unavailable"


async def test_entladen(hass: HomeAssistant) -> None:
    _setze(hass)
    entry = await _einrichten(hass)
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    assert hass.states.get(_id(hass, entry, "phase")).state == "unavailable"


async def test_card_wird_ausgeliefert(hass: HomeAssistant, hass_client) -> None:
    _setze(hass)
    await _einrichten(hass)
    client = await hass_client()
    antwort = await client.get(CARD_URL)
    assert antwort.status == 200
    text = await antwort.text()
    assert "drywatch-card" in text
