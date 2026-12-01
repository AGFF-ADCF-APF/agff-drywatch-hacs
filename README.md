# DryWatch Heubelüftung – Home Assistant und Grav

Rechner für die Heubelüftung der AGFF: Wasserentzug (l/h und g/m³), grobe TS-Schätzung, Trocknungsphase und
Betriebsempfehlung, dazu Hintergrundwissen (Phasen, Druck, Luftmengen, Einlagerung, Luftaufbereitung, Formeln).
Berechnung und Texte stammen aus [agff-app-drywatch](https://github.com/AGFF-ADCF-APF/agff-app-drywatch).

Ein gemeinsamer JS-Kern, zwei Wege zu den Leuten:

| | Home Assistant (HACS) | Grav (graswachstum.ch) |
|---|---|---|
| Eingabe | Sensoren (Temperatur/Feuchte Zuluft, Abluft, aussen; Luftmenge) oder von Hand | nur von Hand |
| Oberfläche | Lovelace-Card `custom:drywatch-card` | Baustein `[drywatch]` in einer Seite |
| Zusätzlich | Sensoren für Automationen: Wasserentzug, je m³, TS-Schätzung, Phase, Empfehlung, Luftgeschwindigkeit | – |
| Auslieferung | dieses Repo über HACS (Kategorie Integration) | `grav-plugin-agff-drywatch-<version>.zip` |

## Aufbau

```
src/core/          Berechnung, reine Funktionen ohne DOM (physik, lager, luefter, auswertung, konfig, pruefung)
src/ui/            Web Component <agff-drywatch>: Eingaben, Herkunft der Werte, Ergebnis, Wissen; Texte de/fr/it/en (rm → de)
                   <agff-luefter-wahl>: Lüfter wählen (Marken → Modelle, Suche über Marke, Modell, kW, m³/s)
src/card/          Lovelace-Cards drywatch-card (Stock, Reiter, ⚙ Einstellungen, Werte prüfen, Journal) und drywatch-uebersicht
src/grav/          Einstieg für das Grav-Plugin
src/daten/         Wissenstexte (Markdown) und Heulüfterliste Bund/FAT (CSV)
custom_components/drywatch/   HA-Integration (Python): Einrichtung im UI, berechnete Sensoren, liefert die Card aus
                              frontend/drywatch-card.js ist gebaut und eingecheckt (HACS lädt das Repo, nicht den Build)
grav/              Grav-Plugin agff-drywatch (PHP, Blueprint); assets/ entsteht beim Bauen
test/              node --test für den Kern, unittest für den Python-Port; beide prüfen vektoren.json
demo/              Testseite für die Web Component
```

Die Physik gibt es zweimal: im JS-Kern (Card, Grav) und als schlanker Python-Port in `custom_components/drywatch/physik.py`
(für die HA-Sensoren). Beide werden gegen dieselben Referenzwerte aus `evaporation.php` geprüft (`test/vektoren.json`).

## Bauen und testen

Auf dem Heimserver ist kein Node installiert; das Skript nimmt einen festgenagelten Node-Container.

```bash
scripts/build.sh          # Tests (JS + Python), Card, Grav-Asset, dist/grav-plugin-agff-drywatch-<version>.zip
scripts/build.sh test     # nur Tests
scripts/ha-test.sh        # Integration in einem echten Home Assistant (pytest, ohne UI), im Python-Container
scripts/browser-test.sh   # Cards im Browser (Playwright) mit nachgebautem Home Assistant, Bilder in dist/browser/
```

`scripts/ha-test.sh` nimmt Home Assistant 2026.10.4. Die Mindestversion aus `hacs.json` (2024.12.0) prüft man mit
`PY_IMAGE=python:3.12.8-slim PAKET="pytest-homeassistant-custom-component==0.13.190 josepy<2" scripts/ha-test.sh`;
dort meldet der alte Testrahmen beim Card-Test einen Fehler beim Aufräumen (übrig gebliebener Thread), die Tests selbst laufen durch.

Nach Änderungen an `src/` immer bauen und `custom_components/drywatch/frontend/drywatch-card.js` mitcommitten.
Version überall gleich halten: `package.json`, `custom_components/drywatch/manifest.json`, `custom_components/drywatch/const.py`, `grav/blueprints.yaml`.

Test-Home-Assistant mit Schiebereglern statt echter Sensoren: `cd ha-test && docker compose up -d`, dann
http://192.168.0.73:8123 (nur LAN; sonst SSH-Tunnel `ssh -N -L 8123:127.0.0.1:8123 dev@192.168.0.73` und http://localhost:8123),
Testkonto im Browser anlegen, Integration DryWatch hinzufügen, Dashboard «DryWatch Test». Nach Änderungen an der Integration
`docker compose restart`.

Ausprobieren ohne HA und Grav: nach dem Bauen `python3 -m http.server` im Repo-Ordner, dann `/demo/` öffnen.

## Home Assistant

1. HACS → Benutzerdefinierte Repositories → `https://github.com/AGFF-ADCF-APF/agff-drywatch-hacs`, Kategorie *Integration*.
2. Installieren, HA neu starten, *Einstellungen → Geräte & Dienste → Integration hinzufügen → DryWatch*: Name, Höhe und
   Stockfläche. Ein Eintrag je Heustock; weitere Stöcke genauso (oder in der Card unter ⚙).
3. Card ins Dashboard (die Integration meldet sie selbst als Frontend-Modul an):

```yaml
type: custom:drywatch-card
stock: Heustock Ost      # ohne Angabe: der einzige Stock, bei mehreren alle als Reiter
# ansicht: tabs          # alle Stöcke als Reiter
# wissen: false          # Hintergrundwissen ausblenden
```

```yaml
type: custom:drywatch-uebersicht   # alle Stöcke in einer Tabelle: Phase, Empfehlung, Wasserentzug, Druck, Handwerte
# ziel: /dashboard-heu/0           # Klick auf eine Zeile öffnet dieses Dashboard (sonst die Empfehlung)
```

4. In der Card unter **⚙ Einstellungen** (nur Admins) je Wert die Quelle wählen: **Sensor**, **von Hand** oder **keine**
   (aussen, Druck, Luftmenge); die Luftmenge auch **aus Druck + Lüfter** (Kennlinie des gewählten Lüfters aus der Liste
   Bund/FAT). Dort auch Name, Höhe, Fläche und Lüfter.

**Handwerte** sind Entitäten der Integration (`number.<stock>_…_hand`): Sie gelten für alle Geräte, haben einen Verlauf und
merken sich Zeitpunkt und Person. In der Card sind sie orange markiert, mit Alter; Temperatur und Feuchte gelten nach 6 h als
veraltet, Druck und Luftmenge nach 7 Tagen (dann rot). Einen Sensor kann man mit **✎ von Hand** übersteuern (z. B. defekt);
der Handwert läuft nach 24 h ab oder wird mit **↺ Sensor** zurückgenommen (Dienst `drywatch.handwert_loeschen`).
Handwerte darf jede angemeldete Person setzen.

**Werte prüfen:** Knopf in der Card, für alle Angemeldeten. Führt vor Ort durch Zuluft und Abluft (Handmessgerät,
Vergleich mit den Sensoren), Stocktemperatur an Messstellen (Heusonde), Wärmebild, Sinnesprüfung (Griff, Geruch, Sicht)
und Lüfter; bewertet jeden Schritt (in Ordnung, beobachten, handeln, kritisch, Alarm) und speichert die Kontrolle mit
Person und Notiz im **Journal** des Stocks (Ablage in `.storage`, also im HA-Backup). Gemessene Werte kann man dabei als
Handwerte übernehmen. Grenzwerte und Begründung: `docs/plan-b.md`. Wird ein Stock gelöscht, geht sein Journal mit –
vorher in der Card als CSV sichern.

Für Erinnerungen: `binary_sensor.<stock>_kontrolle_faellig` (an nach 24 h; bei 45–60 °C oder in der Startphase nach 12 h;
über 60 °C nach 4 h; noch nie geprüft = an) und das Ereignis `drywatch_kontrolle` (Daten: `stock`, `stufe`, `person`,
`max_temp`), z. B. Benachrichtigung bei `stufe: alarm`.

Sensoren je Stock: Wasserentzug (l/h), Wasserentzug je m³, TS-Schätzung, Phase, Empfehlung, Luftgeschwindigkeit, Druck,
Luftmenge (Attribut `herkunft`), *Handwerte in Gebrauch* (Attribute `quellen`, `veraltet`, `alter_h`), *Letzte Kontrolle*
(Person, Stufe, höchste Temperatur, nächste) und *Kontrolle Stufe*.
Einheiten werden umgerechnet (Pa/hPa/kPa/bar → mbar, m³/h → m³/s, °F → °C).

## Grav

ZIP unter `user/plugins/` entpacken (Ordner `agff-drywatch`), dann in einer Seite:

```
[drywatch]
[drywatch hoehe=800 flaeche=120 luftmenge=13 wissen=nein]
```

Alle Werte gibt man von Hand ein (im Browser gespeichert). Mit gewähltem Lüfter und Druck rechnet die Seite die Luftmenge aus
der Kennlinie. Das Skript wird nur auf Seiten mit dem Baustein geladen. Sprache = aktive Grav-Sprache. Merkblätter und Bilder im Wissen
verlinken auf `datei_basis` (Vorgabe: die Unterlagen bei apps.graswachstum.ch/drywatch).

## Lizenz

Code: © 2026 AGFF – Arbeitsgemeinschaft zur Förderung des Futterbaues, lizenziert unter der EUPL-1.2 (Datei `LICENSE`).
Nicht unter die Lizenz fallen die Inhalte (Merkblätter, Zeichnungen, Fotos, Tabellen); die Rechte liegen bei der jeweiligen
Quelle, meist bei der AGFF. Die Heulüfterliste stammt von Bund/FAT (heute Agroscope).
