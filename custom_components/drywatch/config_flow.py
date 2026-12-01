"""Einrichtung im UI: ein Eintrag je Heustock. Zuerst nur Name, Höhe und Fläche; Quellen und Lüfter wählt man danach in der
Card (⚙) oder als Rückfall in den Optionen."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.const import CONF_NAME
from homeassistant.core import callback
from homeassistant.helpers import selector

from .const import (
    CONF_FLAECHE, CONF_HOEHE, CONF_LUEFTER, CONF_QUELLEN, DOMAIN, GROESSEN, Q_HAND, Q_SENSOR, standard_quellen,
)
from .stock import konfig

_SEL = {
    "temperatur": selector.EntitySelector(selector.EntitySelectorConfig(domain="sensor", device_class="temperature")),
    "feuchte": selector.EntitySelector(selector.EntitySelectorConfig(domain="sensor", device_class="humidity")),
    "druck": selector.EntitySelector(
        selector.EntitySelectorConfig(domain="sensor", device_class=["pressure", "atmospheric_pressure"])
    ),
    "sensor": selector.EntitySelector(selector.EntitySelectorConfig(domain="sensor")),
}


def _zahl(minimum: float, maximum: float, schritt: float, einheit: str) -> selector.NumberSelector:
    return selector.NumberSelector(
        selector.NumberSelectorConfig(min=minimum, max=maximum, step=schritt, unit_of_measurement=einheit,
                                      mode=selector.NumberSelectorMode.BOX)
    )


def _anlage(v: dict[str, Any]) -> dict[Any, Any]:
    return {
        vol.Required(CONF_HOEHE, default=v.get(CONF_HOEHE, 600)): _zahl(0, 3000, 10, "m"),
        vol.Required(CONF_FLAECHE, default=v.get(CONF_FLAECHE, 100)): _zahl(1, 2000, 1, "m²"),
    }


def _sensor_selector(g: str) -> selector.EntitySelector:
    if g.startswith("t_"):
        return _SEL["temperatur"]
    if g.startswith("rf_"):
        return _SEL["feuchte"]
    if g == "druck":
        return _SEL["druck"]
    return _SEL["sensor"]


class DrywatchConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 2

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(
                title=user_input[CONF_NAME],
                data={CONF_NAME: user_input[CONF_NAME]},
                options={
                    CONF_HOEHE: user_input[CONF_HOEHE],
                    CONF_FLAECHE: user_input[CONF_FLAECHE],
                    CONF_QUELLEN: standard_quellen(),
                    CONF_LUEFTER: None,
                },
            )
        schema = vol.Schema({vol.Required(CONF_NAME, default="Heustock"): str, **_anlage({})})
        return self.async_show_form(step_id="user", data_schema=schema)

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return DrywatchOptionsFlow()


class DrywatchOptionsFlow(OptionsFlow):
    """Rückfall zur Card: je Grösse ein Sensor (leer = von Hand), Höhe und Fläche. Lüfter, «keine» und «Kennlinie»
    bleiben, wie sie in der Card gesetzt wurden, solange man hier keinen Sensor wählt."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        cfg = konfig(self.config_entry)
        if user_input is not None:
            quellen = {}
            for g, alt in cfg[CONF_QUELLEN].items():
                entity = user_input.get(g)
                if entity:
                    quellen[g] = {"quelle": Q_SENSOR, "entity": entity}
                elif alt["quelle"] == Q_SENSOR:
                    quellen[g] = {"quelle": Q_HAND}
                else:
                    quellen[g] = alt
            return self.async_create_entry(data={
                **self.config_entry.options,
                CONF_HOEHE: user_input[CONF_HOEHE],
                CONF_FLAECHE: user_input[CONF_FLAECHE],
                CONF_QUELLEN: quellen,
            })
        felder: dict[Any, Any] = {}
        for g in GROESSEN:
            vorschlag = cfg[CONF_QUELLEN][g].get("entity") if cfg[CONF_QUELLEN][g]["quelle"] == Q_SENSOR else None
            felder[vol.Optional(g, description={"suggested_value": vorschlag})] = _sensor_selector(g)
        felder.update(_anlage(cfg))
        return self.async_show_form(step_id="init", data_schema=vol.Schema(felder))
