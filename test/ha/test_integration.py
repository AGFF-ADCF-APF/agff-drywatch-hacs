"""Integrationstests in einem echten Home Assistant (ohne UI). Aufruf: scripts/ha-test.sh"""

from __future__ import annotations

from datetime import timedelta

import pytest
from homeassistant import config_entries
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed

from custom_components.drywatch import physik
from custom_components.drywatch.const import CARD_URL, DOMAIN, standard_quellen

SENSOREN = {
    "t_zuluft": "sensor.zuluft_t",
    "rf_zuluft": "sensor.zuluft_rf",
    "t_abluft": "sensor.abluft_t",
    "rf_abluft": "sensor.abluft_rf",
}
LUEFTER = {"name": "Test-Lüfter", "pmax": 8, "punkte": [{"p": 2, "q": 14, "kw": 7}, {"p": 4, "q": 12, "kw": 7.5},
                                                          {"p": 6, "q": 9, "kw": 7.8}]}


def _setze(hass: HomeAssistant, t2=22.0, h2=50.0, t3=18.0, h3=85.0) -> None:
    hass.states.async_set("sensor.zuluft_t", t2, {"device_class": "temperature", "unit_of_measurement": "°C"})
    hass.states.async_set("sensor.zuluft_rf", h2, {"device_class": "humidity", "unit_of_measurement": "%"})
    hass.states.async_set("sensor.abluft_t", t3, {"device_class": "temperature", "unit_of_measurement": "°C"})
    hass.states.async_set("sensor.abluft_rf", h3, {"device_class": "humidity", "unit_of_measurement": "%"})


def _quellen(**aenderung) -> dict:
    q = standard_quellen()
    for g, e in SENSOREN.items():
        q[g] = {"quelle": "sensor", "entity": e}
    q["t_aussen"] = q["rf_aussen"] = q["druck"] = q["luftmenge"] = {"quelle": "keine"}
    q.update(aenderung)
    return q


async def _einrichten(hass: HomeAssistant, quellen: dict | None = None, luefter=None, titel="Heustock") -> MockConfigEntry:
    entry = MockConfigEntry(domain=DOMAIN, title=titel, version=2, data={"name": titel},
                            options={"hoehe": 600, "flaeche": 100, "quellen": quellen or _quellen(), "luefter": luefter})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


def _id(hass: HomeAssistant, entry: MockConfigEntry, unique: str, plattform: str = "sensor") -> str:
    eid = er.async_get(hass).async_get_entity_id(plattform, DOMAIN, f"{entry.entry_id}_{unique}")
    assert eid, unique
    return eid


def _zustand(hass: HomeAssistant, entry: MockConfigEntry, unique: str):
    return hass.states.get(_id(hass, entry, unique))


async def _hand(hass: HomeAssistant, entry: MockConfigEntry, g: str, wert: float) -> None:
    await hass.services.async_call("number", "set_value", {"entity_id": _id(hass, entry, f"hand_{g}", "number"),
                                                           "value": wert}, blocking=True)
    await hass.async_block_till_done()


# --- Einrichtung ---------------------------------------------------------------------------------------------------

async def test_config_flow_alles_von_hand(hass: HomeAssistant) -> None:
    r = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    assert r["type"] is FlowResultType.FORM
    r = await hass.config_entries.flow.async_configure(r["flow_id"], {"name": "Stock Ost", "hoehe": 800, "flaeche": 120})
    assert r["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    assert entry.version == 2
    assert all(q["quelle"] == "hand" for q in entry.options["quellen"].values())
    assert len(hass.states.async_entity_ids("number")) == 8
    # Noch keine Werte: kein Ergebnis, aber der Stock läuft
    assert _zustand(hass, entry, "phase").state == "unavailable"
    assert _zustand(hass, entry, "handwerte").state == "0"

    for g, v in {"t_zuluft": 22, "rf_zuluft": 50, "t_abluft": 18, "rf_abluft": 85, "luftmenge": 10}.items():
        await _hand(hass, entry, g, v)
    assert _zustand(hass, entry, "phase").state == "haupt"
    erwartet = physik.wasserentzug(22, 50, 18, 85, physik.luftdruck(800), 10)
    assert float(_zustand(hass, entry, "wasserentzug").state) == pytest.approx(erwartet["wasser_lh"])
    hw = _zustand(hass, entry, "handwerte")
    assert hw.state == "5"
    assert hw.attributes["quellen"]["t_zuluft"] == "hand"
    nummer = hass.states.get(_id(hass, entry, "hand_t_zuluft", "number"))
    assert nummer.attributes["gesetzt"]


async def test_sensoren_und_aenderung(hass: HomeAssistant) -> None:
    _setze(hass)
    entry = await _einrichten(hass)
    p = physik.luftdruck(600)
    erwartet = physik.wasserentzug(22, 50, 18, 85, p, None)
    assert float(_zustand(hass, entry, "wasser_pro_m3").state) == pytest.approx(erwartet["wasser_pro_m3"])
    assert _zustand(hass, entry, "wasserentzug").state == "unavailable"  # Luftmenge: keine
    assert _zustand(hass, entry, "ts_schaetzung").state == "75"
    assert _zustand(hass, entry, "handwerte").state == "0"

    hass.states.async_set("sensor.abluft_rf", 55, {"device_class": "humidity", "unit_of_measurement": "%"})
    await hass.async_block_till_done()
    assert _zustand(hass, entry, "phase").state == "lager"
    assert _zustand(hass, entry, "empfehlung").state == "aus"


async def test_quelle_fehlt(hass: HomeAssistant) -> None:
    _setze(hass)
    entry = await _einrichten(hass)
    hass.states.async_set("sensor.abluft_t", "unavailable")
    await hass.async_block_till_done()
    assert _zustand(hass, entry, "phase").state == "unavailable"
    hass.states.async_set("sensor.abluft_t", 18, {"device_class": "temperature"})
    await hass.async_block_till_done()
    assert _zustand(hass, entry, "phase").state == "haupt"


# --- Einheiten ------------------------------------------------------------------------------------------------------

async def test_einheiten_umrechnen(hass: HomeAssistant) -> None:
    _setze(hass)
    hass.states.async_set("sensor.druck", 350, {"unit_of_measurement": "Pa"})
    hass.states.async_set("sensor.luft", 36000, {"unit_of_measurement": "m³/h"})
    hass.states.async_set("sensor.zuluft_f", 71.6, {"unit_of_measurement": "°F"})
    entry = await _einrichten(hass, _quellen(
        druck={"quelle": "sensor", "entity": "sensor.druck"},
        luftmenge={"quelle": "sensor", "entity": "sensor.luft"},
        t_zuluft={"quelle": "sensor", "entity": "sensor.zuluft_f"},
    ))
    assert float(_zustand(hass, entry, "druck").state) == pytest.approx(3.5)
    assert float(_zustand(hass, entry, "luftmenge").state) == pytest.approx(10)
    assert float(_zustand(hass, entry, "geschwindigkeit").state) == pytest.approx(0.1)
    erwartet = physik.wasserentzug(22, 50, 18, 85, physik.luftdruck(600), 10)
    assert float(_zustand(hass, entry, "wasserentzug").state) == pytest.approx(erwartet["wasser_lh"])


# --- Handwerte: Übersteuern, Ablauf, Alter --------------------------------------------------------------------------

async def test_sensor_uebersteuern_und_zuruecknehmen(hass: HomeAssistant) -> None:
    _setze(hass)
    entry = await _einrichten(hass)
    await _hand(hass, entry, "rf_abluft", 55)
    assert _zustand(hass, entry, "phase").state == "lager"
    hw = _zustand(hass, entry, "handwerte")
    assert hw.state == "1"
    assert hw.attributes["quellen"]["rf_abluft"] == "uebersteuert"

    await hass.services.async_call(DOMAIN, "handwert_loeschen",
                                   {"entity_id": _id(hass, entry, "hand_rf_abluft", "number")}, blocking=True)
    await hass.async_block_till_done()
    assert _zustand(hass, entry, "phase").state == "haupt"
    assert _zustand(hass, entry, "handwerte").attributes["quellen"]["rf_abluft"] == "sensor"
    assert hass.states.get(_id(hass, entry, "hand_rf_abluft", "number")).state == "unknown"


async def test_uebersteuern_laeuft_nach_24h_ab(hass: HomeAssistant, freezer) -> None:
    _setze(hass)
    entry = await _einrichten(hass)
    await _hand(hass, entry, "rf_abluft", 55)
    assert _zustand(hass, entry, "phase").state == "lager"
    freezer.tick(timedelta(hours=24, minutes=6))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert _zustand(hass, entry, "phase").state == "haupt"
    assert hass.states.get(_id(hass, entry, "hand_rf_abluft", "number")).state == "unknown"


async def test_handwert_veraltet(hass: HomeAssistant, freezer) -> None:
    _setze(hass)
    entry = await _einrichten(hass, _quellen(t_zuluft={"quelle": "hand"}, luftmenge={"quelle": "hand"}))
    await _hand(hass, entry, "t_zuluft", 22)
    await _hand(hass, entry, "luftmenge", 10)
    assert _zustand(hass, entry, "handwerte").attributes["veraltet"] == []
    freezer.tick(timedelta(hours=6, minutes=6))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    # Temperatur nach 6 h veraltet, Luftmenge erst nach 7 Tagen
    assert _zustand(hass, entry, "handwerte").attributes["veraltet"] == ["t_zuluft"]
    assert _zustand(hass, entry, "phase").state == "haupt"  # veraltet rechnet weiter, ist nur markiert


# --- Druck und Kennlinie --------------------------------------------------------------------------------------------

async def test_luftmenge_aus_kennlinie(hass: HomeAssistant) -> None:
    _setze(hass)
    entry = await _einrichten(hass, _quellen(druck={"quelle": "hand"}, luftmenge={"quelle": "kennlinie"}),
                              luefter=LUEFTER)
    assert _zustand(hass, entry, "luftmenge").state == "unavailable"  # noch kein Druck
    await _hand(hass, entry, "druck", 3)
    bp = physik.betriebspunkt(LUEFTER, 3)
    luft = _zustand(hass, entry, "luftmenge")
    assert float(luft.state) == pytest.approx(bp["luftmenge"]) == pytest.approx(13)
    assert luft.attributes["herkunft"] == "kennlinie"
    assert float(_zustand(hass, entry, "geschwindigkeit").state) == pytest.approx(0.13)
    # Kennlinie braucht keinen Handwert für die Luftmenge
    assert er.async_get(hass).async_get_entity_id("number", DOMAIN, f"{entry.entry_id}_hand_luftmenge") is None


# --- Migration und Optionen -----------------------------------------------------------------------------------------

async def test_migration_von_version_1(hass: HomeAssistant) -> None:
    _setze(hass)
    entry = MockConfigEntry(domain=DOMAIN, title="Alt", version=1,
                            data={"name": "Alt", **SENSOREN, "hoehe": 700, "flaeche": 80, "luftmenge_fix": 8})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.version == 2
    q = entry.options["quellen"]
    assert q["t_zuluft"] == {"quelle": "sensor", "entity": "sensor.zuluft_t"}
    assert q["t_aussen"] == {"quelle": "keine"}
    assert q["luftmenge"] == {"quelle": "hand"}
    assert float(_zustand(hass, entry, "luftmenge").state) == pytest.approx(8)
    assert float(_zustand(hass, entry, "geschwindigkeit").state) == pytest.approx(0.1)


async def test_options_sensor_waehlen_und_entfernen(hass: HomeAssistant) -> None:
    _setze(hass)
    hass.states.async_set("sensor.luft", 10, {"unit_of_measurement": "m³/s"})
    entry = await _einrichten(hass)
    r = await hass.config_entries.options.async_init(entry.entry_id)
    r = await hass.config_entries.options.async_configure(r["flow_id"], {**SENSOREN, "luftmenge": "sensor.luft",
                                                                         "hoehe": 600, "flaeche": 100})
    assert r["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert entry.options["quellen"]["luftmenge"] == {"quelle": "sensor", "entity": "sensor.luft"}
    assert _zustand(hass, entry, "wasserentzug").state != "unavailable"

    r = await hass.config_entries.options.async_init(entry.entry_id)
    r = await hass.config_entries.options.async_configure(r["flow_id"], {**SENSOREN, "hoehe": 600, "flaeche": 100})
    await hass.async_block_till_done()
    # Sensor weg → Hand (noch ohne Wert)
    assert entry.options["quellen"]["luftmenge"] == {"quelle": "hand"}
    assert _zustand(hass, entry, "wasserentzug").state == "unavailable"


async def test_quelle_keine_entfernt_handwert(hass: HomeAssistant) -> None:
    _setze(hass)
    entry = await _einrichten(hass, _quellen(t_aussen={"quelle": "hand"}))
    assert er.async_get(hass).async_get_entity_id("number", DOMAIN, f"{entry.entry_id}_hand_t_aussen")
    hass.config_entries.async_update_entry(entry, options={**entry.options, "quellen": _quellen()})
    await hass.async_block_till_done()
    assert er.async_get(hass).async_get_entity_id("number", DOMAIN, f"{entry.entry_id}_hand_t_aussen") is None


# --- WebSocket --------------------------------------------------------------------------------------------------------

async def test_ws_stoecke_und_aendern(hass: HomeAssistant, hass_ws_client) -> None:
    _setze(hass)
    ost = await _einrichten(hass, titel="Ost")
    await _einrichten(hass, titel="West")
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": "drywatch/stoecke"})
    r = await ws.receive_json()
    assert r["success"]
    assert r["result"]["admin"] is True
    namen = [s["name"] for s in r["result"]["stoecke"]]
    assert namen == ["Ost", "West"]
    s = r["result"]["stoecke"][0]
    assert s["quellen"]["t_zuluft"] == {"quelle": "sensor", "entity": "sensor.zuluft_t"}
    assert s["sensoren"]["phase"].startswith("sensor.")
    assert s["hand"]["t_zuluft"].startswith("number.")
    assert s["geladen"] is True

    await ws.send_json({"id": 2, "type": "drywatch/stock_aendern", "entry_id": ost.entry_id, "name": "Ost neu",
                        "flaeche": 50, "quellen": {"druck": {"quelle": "hand"}, "luftmenge": {"quelle": "kennlinie"}},
                        "luefter": LUEFTER})
    r = await ws.receive_json()
    assert r["success"], r
    await hass.async_block_till_done()
    assert ost.title == "Ost neu"
    assert ost.options["flaeche"] == 50
    assert ost.options["quellen"]["luftmenge"] == {"quelle": "kennlinie"}
    assert ost.options["quellen"]["t_zuluft"]["quelle"] == "sensor"  # nicht genannte Grössen bleiben
    assert ost.options["luefter"]["pmax"] == 8
    await _hand(hass, ost, "druck", 3)
    assert float(_zustand(hass, ost, "geschwindigkeit").state) == pytest.approx(13 / 50)

    await ws.send_json({"id": 3, "type": "drywatch/stock_aendern", "entry_id": ost.entry_id,
                        "quellen": {"t_zuluft": {"quelle": "keine"}}})
    r = await ws.receive_json()
    assert not r["success"]  # Zuluft muss einen Wert haben


async def test_ws_aendern_nur_admin(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token) -> None:
    _setze(hass)
    entry = await _einrichten(hass)
    ws = await hass_ws_client(hass, hass_read_only_access_token)
    await ws.send_json({"id": 1, "type": "drywatch/stoecke"})
    r = await ws.receive_json()
    assert r["success"] and r["result"]["admin"] is False
    await ws.send_json({"id": 2, "type": "drywatch/stock_aendern", "entry_id": entry.entry_id, "flaeche": 10})
    r = await ws.receive_json()
    assert not r["success"]
    assert r["error"]["code"] == "unauthorized"


# --- Sonstiges --------------------------------------------------------------------------------------------------------

async def test_entladen(hass: HomeAssistant) -> None:
    _setze(hass)
    entry = await _einrichten(hass)
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    assert _zustand(hass, entry, "phase").state == "unavailable"


async def test_card_wird_ausgeliefert(hass: HomeAssistant, hass_client) -> None:
    _setze(hass)
    await _einrichten(hass)
    client = await hass_client()
    antwort = await client.get(CARD_URL)
    assert antwort.status == 200
    assert "drywatch-card" in await antwort.text()


# --- Journal («Werte prüfen») -----------------------------------------------------------------------------------------

def _kontrolle(entry, **mehr) -> dict:
    return {"type": "drywatch/kontrolle_speichern", "entry_id": entry.entry_id, "person": "Test Person",
            "kontrolle": {"messstellen": [{"name": "Mitte", "t": 47}], "sinne": {"griff": ["zaeh"]}},
            "stufe": "orange", "max_temp": 47,
            "befunde": [{"schritt": "messstellen", "stufe": "orange", "text": "b.temp_orange", "werte": {"name": "Mitte", "t": "47.0"}}],
            "notiz": "Nest über Kanal Nord", **mehr}


async def test_kontrolle_speichern_journal_und_faellig(hass: HomeAssistant, hass_ws_client,
                                                       hass_read_only_access_token, freezer) -> None:
    _setze(hass)
    entry = await _einrichten(hass, _quellen(t_zuluft={"quelle": "hand"}))
    faellig = er.async_get(hass).async_get_entity_id("binary_sensor", DOMAIN, f"{entry.entry_id}_kontrolle_faellig")
    assert hass.states.get(faellig).state == "on"  # noch nie geprüft
    assert _zustand(hass, entry, "letzte_kontrolle").state == "unknown"

    ereignisse = []
    hass.bus.async_listen("drywatch_kontrolle", lambda e: ereignisse.append(e.data))
    # Nur Leserechte: Kontrolle wird gespeichert, Handwerte darf diese Person aber nicht setzen
    nur_lesen = await hass_ws_client(hass, hass_read_only_access_token)
    await nur_lesen.send_json({"id": 1, **_kontrolle(entry, stufe="gruen", befunde=[], uebernehmen={"t_zuluft": 30})})
    r = await nur_lesen.receive_json()
    assert r["success"], r
    assert r["result"]["uebernommen"] == {} and r["result"]["nicht_uebernommen"] == ["t_zuluft"]
    await hass.async_block_till_done()
    assert hass.states.get(_id(hass, entry, "hand_t_zuluft", "number")).state == "unknown"

    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, **_kontrolle(entry, uebernehmen={"t_zuluft": 21.5, "rf_abluft": 70})})
    r = await ws.receive_json()
    assert r["success"], r
    await hass.async_block_till_done()
    assert r["result"]["person"] == "Test Person"
    assert r["result"]["uebernommen"] == {"t_zuluft": 21.5, "rf_abluft": 70}
    assert [e["stufe"] for e in ereignisse] == ["gruen", "orange"]

    # Handwert gesetzt (Hand), Sensor übersteuert (rf_abluft), mit Person aus dem Login
    hand = hass.states.get(_id(hass, entry, "hand_t_zuluft", "number"))
    assert float(hand.state) == 21.5
    assert hand.attributes["gesetzt_von"]
    assert _zustand(hass, entry, "handwerte").attributes["quellen"]["rf_abluft"] == "uebersteuert"

    assert _zustand(hass, entry, "kontrolle_stufe").state == "orange"
    lk = _zustand(hass, entry, "letzte_kontrolle")
    assert lk.state not in ("unknown", "unavailable")
    assert lk.attributes["person"] == "Test Person"
    # orange → nächste nach 12 h
    assert hass.states.get(faellig).state == "off"
    assert hass.states.get(faellig).attributes["intervall_h"] == 12
    freezer.tick(timedelta(hours=12, minutes=6))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert hass.states.get(faellig).state == "on"

    await nur_lesen.send_json({"id": 2, "type": "drywatch/journal", "entry_id": entry.entry_id})
    r = await nur_lesen.receive_json()
    assert r["success"] and len(r["result"]["eintraege"]) == 2 and r["result"]["mehr"] is False
    eid = r["result"]["eintraege"][0]["id"]
    assert r["result"]["eintraege"][0]["kontrolle"]["messstellen"][0]["t"] == 47

    # Löschen nur für Admins
    await nur_lesen.send_json({"id": 3, "type": "drywatch/journal_loeschen", "entry_id": entry.entry_id, "eintrag": eid})
    r = await nur_lesen.receive_json()
    assert not r["success"] and r["error"]["code"] == "unauthorized"


async def test_journal_bleibt_und_geht_mit_dem_stock(hass: HomeAssistant, hass_ws_client) -> None:
    _setze(hass)
    entry = await _einrichten(hass)
    ws = await hass_ws_client(hass)
    for i in range(3):
        await ws.send_json({"id": i + 1, **_kontrolle(entry, stufe="gruen", befunde=[], max_temp=None)})
        assert (await ws.receive_json())["success"]
    # Seitenweise
    await ws.send_json({"id": 10, "type": "drywatch/journal", "entry_id": entry.entry_id, "limit": 2})
    r = (await ws.receive_json())["result"]
    assert len(r["eintraege"]) == 2 and r["mehr"] is True
    # Neu laden: Journal bleibt
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    await ws.send_json({"id": 11, "type": "drywatch/journal", "entry_id": entry.entry_id})
    r = (await ws.receive_json())["result"]
    assert len(r["eintraege"]) == 3
    # Admin löscht einen Eintrag
    await ws.send_json({"id": 12, "type": "drywatch/journal_loeschen", "entry_id": entry.entry_id, "eintrag": r["eintraege"][0]["id"]})
    assert (await ws.receive_json())["success"]
    # Ungültige Stufe wird abgewiesen
    await ws.send_json({"id": 13, **_kontrolle(entry, stufe="lila")})
    assert not (await ws.receive_json())["success"]
    # Stock entfernen → Journal weg
    assert await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    from custom_components.drywatch.journal import Journal
    j = Journal(hass, entry.entry_id)
    await j.async_laden()
    assert j.eintraege == []
