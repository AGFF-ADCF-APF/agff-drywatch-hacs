"""Journal der Kontrollen eines Heustocks («Werte prüfen»). Eigene Ablage in .storage (also in jedem HA-Backup);
Namen der prüfenden Personen bleiben auf dem Betrieb."""

from __future__ import annotations

import uuid
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN

MAX_EINTRAEGE = 5000  # ältere fallen weg (bei täglicher Kontrolle über 10 Jahre)


class Journal:
    def __init__(self, hass: HomeAssistant, entry_id: str) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, 1, f"{DOMAIN}.journal.{entry_id}")
        self.eintraege: list[dict[str, Any]] = []  # neueste zuerst

    async def async_laden(self) -> None:
        daten = await self._store.async_load()
        self.eintraege = list((daten or {}).get("eintraege", []))

    async def _speichern(self) -> None:
        await self._store.async_save({"eintraege": self.eintraege})

    @property
    def letzte(self) -> dict[str, Any] | None:
        return self.eintraege[0] if self.eintraege else None

    async def async_hinzufuegen(self, eintrag: dict[str, Any]) -> dict[str, Any]:
        neu = {"id": uuid.uuid4().hex, "zeit": dt_util.utcnow().isoformat(), **eintrag}
        self.eintraege.insert(0, neu)
        del self.eintraege[MAX_EINTRAEGE:]
        await self._speichern()
        return neu

    async def async_loeschen(self, eintrag_id: str) -> bool:
        vorher = len(self.eintraege)
        self.eintraege = [e for e in self.eintraege if e.get("id") != eintrag_id]
        if len(self.eintraege) == vorher:
            return False
        await self._speichern()
        return True

    def seite(self, limit: int, vor: str | None = None) -> tuple[list[dict[str, Any]], bool]:
        """Einträge älter als «vor» (ISO-Zeit), höchstens limit; dazu, ob es noch ältere gibt."""
        liste = [e for e in self.eintraege if vor is None or e["zeit"] < vor]
        return liste[:limit], len(liste) > limit

    async def async_entfernen(self) -> None:
        await self._store.async_remove()
