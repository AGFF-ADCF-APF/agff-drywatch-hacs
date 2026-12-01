# Plan A – Heustock als Einheit: Quellen je Grösse, Handwerte, Druck, mehrere Stöcke

Stand 01.12.2026: von Martin freigegeben mit den Vorschlägen zu allen vier Entscheiden, umgesetzt in 0.2.0. Teil B (Werte prüfen, Journal) baut darauf auf.

## Grundsatz

Die Integration ist die einzige Wahrheit. Ein Heustock = ein Eintrag (Config-Entry) mit Name, Höhe, Fläche, Lüfter und je
Grösse einer Quelle. Die Card zeigt einen oder mehrere Stöcke an und ändert sie; sie hat keine eigene Sensorliste mehr.

## Datenmodell je Heustock (Config-Entry, Version 2)

| Grösse | Einheit | mögliche Quellen |
|---|---|---|
| `t_aussen`, `rf_aussen` | °C, % | Sensor · Hand · keine |
| `t_zuluft`, `rf_zuluft` | °C, % | Sensor · Hand |
| `t_abluft`, `rf_abluft` | °C, % | Sensor · Hand |
| `druck` (neu, statischer Druck) | mbar (Pa/hPa werden umgerechnet) | Sensor · Hand · keine |
| `luftmenge` | m³/s (m³/h wird umgerechnet) | Sensor · Hand · aus Druck + Lüfterkennlinie · keine |

Dazu: `hoehe`, `flaeche`, `luefter` (gewählter Lüfter aus der Liste Bund/FAT; die Kennlinienpunkte werden beim Wählen in den
Eintrag kopiert, die Integration braucht die CSV nicht).

- **Handwerte** sind `number`-Entitäten der Integration (`number.<stock>_<grösse>_hand`), nur für Grössen mit Quelle Hand.
  Sie überstehen Neustarts, haben Verlauf und sind in Automationen nutzbar. Wer sie wann gesetzt hat, steht in HA
  (Kontext mit Benutzer, Zeitpunkt `last_changed`).
- **Sensor übersteuern:** Hat eine Grösse einen Sensor, kann man trotzdem einen Handwert setzen (z. B. Sensor defekt).
  Der Handwert gilt dann, bis man ihn zurücknimmt oder bis er abläuft (Vorschlag: 24 h). → Entscheid Martin.
- Die Ergebnis-Sensoren (Wasserentzug, je m³, TS, Phase, Empfehlung, Geschwindigkeit) bekommen Attribute
  `quellen` (je Grösse sensor/hand/kennlinie/keine), `handwerte` (Liste mit Alter) und `handwert_alt` (true, wenn ein
  Handwert älter als die Grenze ist).
- Neue Sensoren: `druck` (wie gemessen oder von Hand) und `luftmenge` (inkl. Schätzung aus Kennlinie), damit beides in der
  Übersicht und in Automationen auftaucht.
- **Altersgrenzen für Handwerte** (Vorschlag): Temperatur und Feuchte 6 h, Druck und Luftmenge 7 Tage. → Entscheid Martin.
- Migration: bestehende Einträge (Version 1, Sensoren in `data`) werden beim Start in Version 2 überführt.

## Schnittstelle Card ↔ Integration (WebSocket)

- `drywatch/stoecke` → alle Stöcke: Eintrag-ID, Name, Höhe, Fläche, Lüfter, je Grösse Quelle + Sensor-/Hand-Entität,
  Entitäten der Ergebnis-Sensoren. Jeder angemeldete Benutzer.
- `drywatch/stock_aendern` → Quellen, Sensoren, Höhe, Fläche, Lüfter eines Stocks ändern. **Nur Admins.**
- Handwerte setzt die Card mit dem normalen Dienst `number.set_value` (alle Benutzer). → Entscheid Martin, ob auch hier nur Admins.

## Card

```yaml
type: custom:drywatch-card
stock: Heustock Ost        # Name oder Eintrag-ID; fehlt er und gibt es nur einen Stock, wird dieser gezeigt
# ansicht: tabs            # alle Stöcke als Reiter in einer Card
# wissen: false
```

```yaml
type: custom:drywatch-uebersicht   # neue Kachel: eine Zeile je Stock
```

- **Markierung der Herkunft** an jedem Feld:
  - Sensor: blaues Schild «Sensor», Feld nicht editierbar;
  - Hand: oranger Rahmen, Schild «Hand · vor 2 h», bei Überschreiten der Altersgrenze rot «Hand · veraltet»;
  - Sensor übersteuert: orange und durchgestrichener Sensorwert daneben, Knopf «zurück zum Sensor»;
  - geschätzt: Schild «aus Kennlinie» bei der Luftmenge.
  Im Ergebnis ein Hinweisband «Berechnung stützt sich auf 3 Handwerte», sobald Handwerte mitrechnen.
- **⚙ Einstellungen** (nur für Admins sichtbar): Modal je Stock mit Name, Höhe, Fläche, je Grösse Quelle wählen
  (Sensor aus einer durchsuchbaren Liste passender Sensoren, nach Geräteklasse gefiltert · Hand · keine) und Lüfterwahl
  (zuerst Marken, dann Modelle, freie Suche über Marke, Modell, kW, m³/s – wie die neue Auswahl in agff-app-drywatch).
  Eigene Auswahllisten statt HA-interner Bausteine (`ha-entity-picker`), damit die Card bei HA-Updates nicht bricht.
- **Mehrere Stöcke:** mehrere Cards nebeneinander (HA-Raster) oder `ansicht: tabs`. Neuer Stock: Knopf im Modal
  «Stock hinzufügen» führt in den Einrichtungsdialog der Integration.
- **Übersichtskachel:** je Stock Phase, Empfehlung, Wasserentzug l/h, Druck, Warnungen, Anzahl Handwerte (veraltete rot).
  Klick öffnet den Stock (Reiter oder Dashboard-Pfad aus der Konfiguration). In Teil B kommt «letzte Kontrolle» dazu.
- Die bisherige Card-Konfiguration mit `entities:` fällt weg (0.x, noch keine Benutzer ausser Test). → Entscheid Martin.

## Gemeinsamer Kern und Grav

- `<agff-drywatch>` bekommt je Feld eine Herkunft (`sensor`/`hand`/`kennlinie`/`uebersteuert`) und das Alter; zeigt die
  Markierungen an und meldet Eingaben als Ereignis (die Card schreibt sie dann in HA, Grav speichert wie heute im Browser).
- Druckfeld und Lüfterwahl kommen in den Kern; Grav erhält sie damit auch (Luftmenge aus Druck + Lüfter). Mehrere Stöcke
  und Einstellungs-Modal bleiben HA-only.
- Python: `betriebspunkt` (Kennlinie) wird nach `physik.py` portiert und gegen neue Vektoren in `test/vektoren.json`
  geprüft, gleich wie heute der Wasserentzug.

## Einrichtung in HA

- Einrichtungsdialog nur noch: Name, Höhe, Fläche. Alle Grössen starten mit Quelle Hand (Klima-Werte leer, also noch kein
  Ergebnis); Sensoren und Lüfter wählt man danach im Modal der Card oder in den Optionen.
- Optionen-Dialog in HA bleibt als Rückfall (gleiche Felder, ohne Lüfterwahl).

## Umsetzung in Schritten (je ein Commit, Tests grün)

1. **Integration:** Datenmodell v2 + Migration, Quellen, `number`-Handwerte, Übersteuern mit Ablauf, Druck, Luftmenge aus
   Kennlinie (Python-Port + Vektoren), neue Attribute und Sensoren. HA-Tests erweitern.
2. **WebSocket:** `drywatch/stoecke`, `drywatch/stock_aendern` (Admin-Prüfung). Tests inkl. Nicht-Admin wird abgewiesen.
3. **Kern/Panel:** Herkunft und Alter je Feld, Markierungen, Druckfeld, Lüfterwahl. JS-Tests.
4. **Card:** Bindung an Stock, Handwerte schreiben, Einstellungs-Modal, Reiter, Übersichtskachel.
5. **Abschluss:** Test-HA mit zwei Stöcken (einer mit Sensoren, einer nur von Hand), README, AENDERUNGEN, Version 0.2.0,
   Prüfung durch Martin im Test-HA, dann Push.

## Entscheide von Martin vor dem Start

1. Altersgrenzen Handwerte: Temperatur/Feuchte 6 h, Druck/Luftmenge 7 Tage?
2. Sensor übersteuern erlaubt, Ablauf nach 24 h?
3. Handwerte setzen: alle HA-Benutzer (Vorschlag) oder nur Admins? Einstellungen: nur Admins.
4. Alte Card-Konfiguration `entities:` ersatzlos streichen?
